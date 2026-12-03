<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { BellOff, BellRing, Download, Eye, Loader2, RotateCcw, Send, Trash2, TriangleAlert, UserPlus } from 'lucide-vue-next';
import Card from '@/components/ui/Card.vue';
import Input from '@/components/ui/Input.vue';
import Label from '@/components/ui/Label.vue';
import Button from '@/components/ui/Button.vue';
import Alert from '@/components/ui/Alert.vue';
import Checkbox from '@/components/ui/Checkbox.vue';
import { settingsApi, type UserSettings, type GlucoseUnit } from '@/api/settings';
import { notificationsApi, type NotificationPreferences } from '@/api/notifications';
import { sharingApi, type OutgoingShare, type IncomingShare } from '@/api/sharing';
import { consentApi, type ConsentStatus } from '@/api/consent';
import { isPushSupported, subscribeToPush, unsubscribeFromPush } from '@/lib/push';
import { ApiError } from '@/lib/api';
import { translateError, setLocale, SUPPORTED_LOCALES, type SupportedLocale } from '@/i18n';
import { useTheme, type Theme } from '@/composables/useTheme';
import { useAuthStore } from '@/stores/auth';
import { fromMgdl, toMgdl } from '@/lib/glucose';

const { t } = useI18n();
const { setTheme } = useTheme();
const auth = useAuthStore();
const router = useRouter();

const loading = ref(true);
const saving = ref(false);
const saved = ref(false);
const error = ref<string | null>(null);

const timezones = ((): string[] => {
  try {
    const intl = Intl as unknown as { supportedValuesOf?: (k: string) => string[] };
    if (typeof intl.supportedValuesOf === 'function') {
      return intl.supportedValuesOf('timeZone');
    }
  } catch {
    /* fallback sotto */
  }
  return ['Europe/Rome', 'Europe/London', 'UTC', 'America/New_York'];
})();

const form = reactive({
  locale: 'it' as SupportedLocale,
  timezone: 'Europe/Rome',
  glucoseUnit: 'mg_dl' as GlucoseUnit,
  theme: 'system' as Theme,
  ranges: { veryLow: 54, low: 70, high: 180, veryHigh: 250 },
});

const unitLabel = computed(() => (form.glucoseUnit === 'mmol_l' ? 'mmol/L' : 'mg/dL'));

/** Valori dei limiti nell'unita' corrente, per gli input. */
const rangeInputs = reactive({
  veryLow: 0,
  low: 0,
  high: 0,
  veryHigh: 0,
});

function syncRangeInputs(): void {
  rangeInputs.veryLow = fromMgdl(form.ranges.veryLow, form.glucoseUnit);
  rangeInputs.low = fromMgdl(form.ranges.low, form.glucoseUnit);
  rangeInputs.high = fromMgdl(form.ranges.high, form.glucoseUnit);
  rangeInputs.veryHigh = fromMgdl(form.ranges.veryHigh, form.glucoseUnit);
}

function applySettings(s: UserSettings): void {
  form.locale = s.locale as SupportedLocale;
  form.timezone = s.timezone;
  form.glucoseUnit = s.glucoseUnit;
  form.theme = s.theme;
  form.ranges = { ...s.glucoseRanges };
  syncRangeInputs();
}

const notif = reactive({
  pushEnabled: false,
  emailAlertsEnabled: false,
  alertCooldownMinutes: 30,
  quietHoursStart: '' as string,
  quietHoursEnd: '' as string,
});

const notifSaved = ref(false);
const notifError = ref<string | null>(null);
const subscriptions = ref(0);
const pushConfigured = ref(false);
const vapidPublicKey = ref<string | null>(null);
const pushSupported = isPushSupported();
const pushBusy = ref(false);
const testing = ref(false);
const testResult = ref<{ push: number; email: boolean } | null>(null);

// Condivisione caregiver
const inviteEmail = ref('');
const inviting = ref(false);
const outgoing = ref<OutgoingShare[]>([]);
const incoming = ref<IncomingShare[]>([]);
const sharingError = ref<string | null>(null);
const sharingNotice = ref<string | null>(null);
const exporting = ref(false);

function sharingErrorFrom(err: unknown): string {
  return err instanceof ApiError ? translateError(err.code) : translateError('NETWORK_ERROR');
}

async function loadSharing(): Promise<void> {
  const [out, inc] = await Promise.all([
    sharingApi.listOutgoing(),
    sharingApi.listIncoming(),
  ]);
  outgoing.value = out.shares;
  incoming.value = inc.shares;
}

async function invite(): Promise<void> {
  if (!inviteEmail.value) return;
  inviting.value = true;
  sharingError.value = null;
  sharingNotice.value = null;
  try {
    await sharingApi.invite(inviteEmail.value);
    inviteEmail.value = '';
    sharingNotice.value = t('sharing.inviteSent');
    await loadSharing();
  } catch (err) {
    sharingError.value = sharingErrorFrom(err);
  } finally {
    inviting.value = false;
  }
}

async function revoke(id: string): Promise<void> {
  if (!window.confirm(t('sharing.revokeConfirm'))) return;
  sharingError.value = null;
  try {
    await sharingApi.revoke(id);
    await loadSharing();
  } catch (err) {
    sharingError.value = sharingErrorFrom(err);
  }
}

async function exportData(): Promise<void> {
  exporting.value = true;
  sharingError.value = null;
  try {
    await sharingApi.exportData();
  } catch (err) {
    sharingError.value = sharingErrorFrom(err);
  } finally {
    exporting.value = false;
  }
}

function statusKey(status: string): string {
  return `sharing.status_${status}`;
}

// Cancellazione account
const deletePassword = ref('');
const deleting = ref(false);
const deleteError = ref<string | null>(null);
const showDeleteConfirm = ref(false);

async function deleteAccount(): Promise<void> {
  if (!deletePassword.value) return;
  deleting.value = true;
  deleteError.value = null;
  try {
    await auth.deleteAccount(deletePassword.value);
    await router.push({ name: 'login' });
  } catch (err) {
    deleteError.value = sharingErrorFrom(err);
  } finally {
    deleting.value = false;
  }
}

// Consenso esplicito ai dati sanitari (art. 9 GDPR)
const consent = ref<ConsentStatus | null>(null);
const consentBusy = ref(false);
const consentError = ref<string | null>(null);
const consentNotice = ref<string | null>(null);

async function loadConsent(): Promise<void> {
  consent.value = await consentApi.get();
}

async function grantConsent(): Promise<void> {
  consentBusy.value = true;
  consentError.value = null;
  consentNotice.value = null;
  try {
    await consentApi.grant();
    consent.value = await consentApi.get();
    consentNotice.value = t('consent.granted');
  } catch (err) {
    consentError.value = sharingErrorFrom(err);
  } finally {
    consentBusy.value = false;
  }
}

async function revokeConsent(): Promise<void> {
  if (!window.confirm(t('consent.revokeConfirm'))) return;
  consentBusy.value = true;
  consentError.value = null;
  consentNotice.value = null;
  try {
    await consentApi.revoke();
    consent.value = await consentApi.get();
    consentNotice.value = t('consent.revoked');
  } catch (err) {
    consentError.value = sharingErrorFrom(err);
  } finally {
    consentBusy.value = false;
  }
}

function applyPreferences(p: NotificationPreferences): void {
  notif.pushEnabled = p.pushEnabled;
  notif.emailAlertsEnabled = p.emailAlertsEnabled;
  notif.alertCooldownMinutes = p.alertCooldownMinutes;
  notif.quietHoursStart = p.quietHoursStart ?? '';
  notif.quietHoursEnd = p.quietHoursEnd ?? '';
}

async function loadNotifications(): Promise<void> {
  const state = await notificationsApi.get();
  applyPreferences(state.preferences);
  subscriptions.value = state.subscriptions;
  pushConfigured.value = state.pushConfigured;
  vapidPublicKey.value = state.vapidPublicKey;
}

onMounted(async () => {
  try {
    const [{ settings }] = await Promise.all([
      settingsApi.get(),
      loadNotifications(),
      loadSharing(),
      loadConsent(),
    ]);
    applySettings(settings);
  } catch (err) {
    error.value =
      err instanceof ApiError ? translateError(err.code) : translateError('NETWORK_ERROR');
  } finally {
    loading.value = false;
  }
});

async function save(): Promise<void> {
  saving.value = true;
  saved.value = false;
  error.value = null;
  notifSaved.value = false;
  notifError.value = null;
  try {
    const [{ settings }, { preferences }] = await Promise.all([
      settingsApi.update({
        locale: form.locale,
        timezone: form.timezone,
        glucoseUnit: form.glucoseUnit,
        theme: form.theme,
        glucoseRanges: {
          veryLow: toMgdl(rangeInputs.veryLow, form.glucoseUnit),
          low: toMgdl(rangeInputs.low, form.glucoseUnit),
          high: toMgdl(rangeInputs.high, form.glucoseUnit),
          veryHigh: toMgdl(rangeInputs.veryHigh, form.glucoseUnit),
        },
      }),
      notificationsApi.update({
        pushEnabled: notif.pushEnabled,
        emailAlertsEnabled: notif.emailAlertsEnabled,
        alertCooldownMinutes: notif.alertCooldownMinutes,
        quietHoursStart: notif.quietHoursStart || null,
        quietHoursEnd: notif.quietHoursEnd || null,
      }),
    ]);
    applySettings(settings);
    applyPreferences(preferences);
    setLocale(form.locale);
    setTheme(form.theme);
    saved.value = true;
    notifSaved.value = true;
  } catch (err) {
    error.value =
      err instanceof ApiError ? translateError(err.code) : translateError('NETWORK_ERROR');
  } finally {
    saving.value = false;
  }
}

async function enableDevicePush(): Promise<void> {
  if (!vapidPublicKey.value) return;
  pushBusy.value = true;
  notifError.value = null;
  try {
    const sub = await subscribeToPush(vapidPublicKey.value);
    if (!sub) {
      notifError.value = t('notifications.permissionDenied');
      return;
    }
    await notificationsApi.subscribe(sub);
    await loadNotifications();
  } catch (err) {
    notifError.value =
      err instanceof ApiError ? translateError(err.code) : translateError('NETWORK_ERROR');
  } finally {
    pushBusy.value = false;
  }
}

async function disableDevicePush(): Promise<void> {
  pushBusy.value = true;
  notifError.value = null;
  try {
    const endpoint = await unsubscribeFromPush();
    if (endpoint) await notificationsApi.unsubscribe(endpoint);
    await loadNotifications();
  } catch (err) {
    notifError.value =
      err instanceof ApiError ? translateError(err.code) : translateError('NETWORK_ERROR');
  } finally {
    pushBusy.value = false;
  }
}

async function sendTest(): Promise<void> {
  testing.value = true;
  testResult.value = null;
  notifError.value = null;
  try {
    const { test } = await notificationsApi.test();
    testResult.value = test;
  } catch (err) {
    notifError.value =
      err instanceof ApiError ? translateError(err.code) : translateError('NETWORK_ERROR');
  } finally {
    testing.value = false;
  }
}

async function resetRanges(): Promise<void> {
  const { settings } = await settingsApi.resetRanges();
  applySettings(settings);
}
</script>

<template>
  <div class="mx-auto max-w-2xl space-y-6">
    <h1 class="text-2xl font-semibold">{{ t('settings.title') }}</h1>

    <Alert v-if="error" variant="destructive">{{ error }}</Alert>
    <Alert v-if="saved" variant="info">{{ t('settings.saved') }}</Alert>

    <div v-if="loading" class="flex items-center gap-2 text-sm text-muted-foreground">
      <Loader2 class="h-4 w-4 animate-spin" /> {{ t('common.loading') }}
    </div>

    <form v-else class="space-y-6" @submit.prevent="save">
      <Card class="space-y-4 p-6">
        <h2 class="text-lg font-medium">{{ t('settings.preferences') }}</h2>

        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div class="space-y-2">
            <Label for="locale">{{ t('settings.language') }}</Label>
            <select
              id="locale"
              v-model="form.locale"
              class="h-10 w-full rounded-md border border-input bg-surface-muted px-3 text-sm"
            >
              <option v-for="l in SUPPORTED_LOCALES" :key="l" :value="l">
                {{ l === 'it' ? 'Italiano' : 'English' }}
              </option>
            </select>
          </div>

          <div class="space-y-2">
            <Label for="timezone">{{ t('settings.timezone') }}</Label>
            <select
              id="timezone"
              v-model="form.timezone"
              class="h-10 w-full rounded-md border border-input bg-surface-muted px-3 text-sm"
            >
              <option v-for="tz in timezones" :key="tz" :value="tz">{{ tz }}</option>
            </select>
          </div>

          <div class="space-y-2">
            <Label for="unit">{{ t('settings.glucoseUnit') }}</Label>
            <select
              id="unit"
              v-model="form.glucoseUnit"
              class="h-10 w-full rounded-md border border-input bg-surface-muted px-3 text-sm"
              @change="syncRangeInputs"
            >
              <option value="mg_dl">{{ t('settings.unitMgdl') }}</option>
              <option value="mmol_l">{{ t('settings.unitMmol') }}</option>
            </select>
          </div>

          <div class="space-y-2">
            <Label for="theme">{{ t('settings.theme') }}</Label>
            <select
              id="theme"
              v-model="form.theme"
              class="h-10 w-full rounded-md border border-input bg-surface-muted px-3 text-sm"
            >
              <option value="system">{{ t('settings.themeSystem') }}</option>
              <option value="light">{{ t('settings.themeLight') }}</option>
              <option value="dark">{{ t('settings.themeDark') }}</option>
            </select>
          </div>
        </div>
      </Card>

      <Card class="space-y-4 p-6">
        <div class="flex items-center justify-between">
          <h2 class="text-lg font-medium">{{ t('settings.ranges') }} ({{ unitLabel }})</h2>
          <Button type="button" variant="outline" size="sm" @click="resetRanges">
            <RotateCcw class="h-4 w-4" />
            {{ t('settings.resetRanges') }}
          </Button>
        </div>

        <div class="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div class="space-y-2">
            <Label for="rVeryLow">{{ t('settings.rangeVeryLow') }}</Label>
            <Input id="rVeryLow" v-model.number="rangeInputs.veryLow" type="number" step="any" />
          </div>
          <div class="space-y-2">
            <Label for="rLow">{{ t('settings.rangeLow') }}</Label>
            <Input id="rLow" v-model.number="rangeInputs.low" type="number" step="any" />
          </div>
          <div class="space-y-2">
            <Label for="rHigh">{{ t('settings.rangeHigh') }}</Label>
            <Input id="rHigh" v-model.number="rangeInputs.high" type="number" step="any" />
          </div>
          <div class="space-y-2">
            <Label for="rVeryHigh">{{ t('settings.rangeVeryHigh') }}</Label>
            <Input id="rVeryHigh" v-model.number="rangeInputs.veryHigh" type="number" step="any" />
          </div>
        </div>
      </Card>

      <Card class="space-y-4 p-6">
        <h2 class="text-lg font-medium">{{ t('notifications.title') }}</h2>
        <p class="text-sm text-muted-foreground">{{ t('notifications.subtitle') }}</p>

        <Alert v-if="notifError" variant="destructive">{{ notifError }}</Alert>
        <Alert v-if="testResult" variant="info">
          {{
            t('notifications.testSent', {
              push: testResult.push,
              email: testResult.email ? t('common.yes') : t('common.no'),
            })
          }}
        </Alert>

        <div class="space-y-3">
          <label class="flex items-center gap-3 text-sm">
            <Checkbox v-model="notif.pushEnabled" />
            {{ t('notifications.pushEnabled') }}
          </label>
          <label class="flex items-center gap-3 text-sm">
            <Checkbox v-model="notif.emailAlertsEnabled" />
            {{ t('notifications.emailAlertsEnabled') }}
          </label>
        </div>

        <div class="rounded-md border border-input bg-surface-muted/50 p-3 text-sm">
          <template v-if="!pushSupported">
            <span class="text-muted-foreground">{{ t('notifications.pushUnsupported') }}</span>
          </template>
          <template v-else-if="!pushConfigured">
            <span class="text-muted-foreground">{{ t('notifications.pushNotConfigured') }}</span>
          </template>
          <template v-else>
            <div class="flex flex-wrap items-center justify-between gap-3">
              <span class="text-muted-foreground">
                {{
                  subscriptions > 0
                    ? t('notifications.deviceSubscribed')
                    : t('notifications.deviceNotSubscribed')
                }}
              </span>
              <Button
                v-if="subscriptions > 0"
                type="button"
                variant="outline"
                size="sm"
                :loading="pushBusy"
                @click="disableDevicePush"
              >
                <BellOff class="h-4 w-4" />
                {{ t('notifications.disableDevice') }}
              </Button>
              <Button
                v-else
                type="button"
                variant="outline"
                size="sm"
                :loading="pushBusy"
                @click="enableDevicePush"
              >
                <BellRing class="h-4 w-4" />
                {{ t('notifications.enableDevice') }}
              </Button>
            </div>
          </template>
        </div>

        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div class="space-y-2">
            <Label for="cooldown">{{ t('notifications.cooldown') }}</Label>
            <Input
              id="cooldown"
              v-model.number="notif.alertCooldownMinutes"
              type="number"
              min="5"
              max="1440"
            />
            <p class="text-xs text-muted-foreground">{{ t('notifications.cooldownHint') }}</p>
          </div>

          <div class="space-y-2">
            <Label>{{ t('notifications.quietHours') }}</Label>
            <div class="flex items-center gap-2">
              <div class="flex-1 space-y-1">
                <span class="text-xs text-muted-foreground">{{ t('notifications.quietFrom') }}</span>
                <Input v-model="notif.quietHoursStart" type="time" />
              </div>
              <div class="flex-1 space-y-1">
                <span class="text-xs text-muted-foreground">{{ t('notifications.quietTo') }}</span>
                <Input v-model="notif.quietHoursEnd" type="time" />
              </div>
            </div>
            <p class="text-xs text-muted-foreground">{{ t('notifications.quietHoursHint') }}</p>
          </div>
        </div>

        <div>
          <Button type="button" variant="outline" size="sm" :loading="testing" @click="sendTest">
            <Send class="h-4 w-4" />
            {{ t('notifications.test') }}
          </Button>
        </div>
      </Card>

      <Card class="space-y-4 p-6">
        <h2 class="text-lg font-medium">{{ t('sharing.title') }}</h2>
        <p class="text-sm text-muted-foreground">{{ t('sharing.subtitle') }}</p>

        <Alert v-if="sharingError" variant="destructive">{{ sharingError }}</Alert>
        <Alert v-if="sharingNotice" variant="success">{{ sharingNotice }}</Alert>

        <form class="flex flex-col gap-2 sm:flex-row" @submit.prevent="invite">
          <Input
            v-model="inviteEmail"
            type="email"
            required
            :placeholder="t('sharing.emailPlaceholder')"
            class="flex-1"
          />
          <Button type="submit" :loading="inviting">
            <UserPlus class="h-4 w-4" />
            {{ t('sharing.invite') }}
          </Button>
        </form>

        <div v-if="outgoing.length" class="space-y-2">
          <p class="text-sm font-medium">{{ t('sharing.outgoing') }}</p>
          <ul class="divide-y divide-border rounded-md border border-input">
            <li
              v-for="share in outgoing"
              :key="share.id"
              class="flex items-center justify-between gap-3 p-3 text-sm"
            >
              <div class="min-w-0">
                <p class="truncate">{{ share.invitedEmail }}</p>
                <p class="text-xs text-muted-foreground">{{ t(statusKey(share.status)) }}</p>
              </div>
              <Button
                v-if="share.status !== 'revoked'"
                type="button"
                variant="ghost"
                size="sm"
                @click="revoke(share.id)"
              >
                <Trash2 class="h-4 w-4" />
                {{ t('sharing.revoke') }}
              </Button>
            </li>
          </ul>
        </div>

        <div v-if="incoming.length" class="space-y-2">
          <p class="text-sm font-medium">{{ t('sharing.incoming') }}</p>
          <ul class="divide-y divide-border rounded-md border border-input">
            <li
              v-for="share in incoming"
              :key="share.id"
              class="flex items-center justify-between gap-3 p-3 text-sm"
            >
              <span class="truncate">
                {{ share.owner.displayName || share.owner.username }}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                @click="router.push(`/caregiver/${share.ownerUserId}`)"
              >
                <Eye class="h-4 w-4" />
                {{ t('sharing.open') }}
              </Button>
            </li>
          </ul>
        </div>
      </Card>

      <Card class="space-y-4 p-6">
        <h2 class="text-lg font-medium">{{ t('sharing.exportTitle') }}</h2>
        <p class="text-sm text-muted-foreground">{{ t('sharing.exportHint') }}</p>
        <div>
          <Button type="button" variant="outline" size="sm" :loading="exporting" @click="exportData">
            <Download class="h-4 w-4" />
            {{ t('sharing.export') }}
          </Button>
        </div>
      </Card>

      <Card class="space-y-4 p-6">
        <h2 class="text-lg font-medium">{{ t('consent.title') }}</h2>
        <p class="text-sm text-muted-foreground">{{ t('consent.subtitle') }}</p>

        <Alert v-if="consentError" variant="destructive">{{ consentError }}</Alert>
        <Alert v-if="consentNotice" variant="success">{{ consentNotice }}</Alert>

        <template v-if="consent">
          <div class="rounded-md border border-input bg-surface-muted/50 p-3 text-sm">
            <p v-if="consent.health.granted" class="text-muted-foreground">
              {{ t('consent.statusGranted', { version: consent.health.version ?? '' }) }}
            </p>
            <p v-else class="text-muted-foreground">{{ t('consent.statusRevoked') }}</p>
            <p v-if="consent.health.requiresRenewal" class="mt-1 text-destructive">
              {{ t('consent.renewalNeeded') }}
            </p>
            <p class="mt-1 text-xs text-muted-foreground">
              {{ t('consent.revokeConsequences') }}
            </p>
          </div>

          <div>
            <Button
              v-if="consent.health.granted"
              type="button"
              variant="outline"
              size="sm"
              :loading="consentBusy"
              @click="revokeConsent"
            >
              {{ t('consent.revoke') }}
            </Button>
            <Button
              v-else
              type="button"
              size="sm"
              :loading="consentBusy"
              @click="grantConsent"
            >
              {{ t('consent.grant') }}
            </Button>
          </div>

          <div v-if="consent.history.length" class="space-y-2">
            <p class="text-sm font-medium">{{ t('consent.history') }}</p>
            <ul class="divide-y divide-border rounded-md border border-input text-sm">
              <li
                v-for="item in consent.history"
                :key="item.id"
                class="flex items-center justify-between gap-3 p-3"
              >
                <span>{{ t(`consent.type_${item.type}`) }} &middot; v{{ item.version }}</span>
                <span class="text-right text-xs text-muted-foreground">
                  {{ new Date(item.acceptedAt).toLocaleString() }}
                  <template v-if="item.revokedAt">
                    <br />
                    {{ t('consent.revokedOn', { date: new Date(item.revokedAt).toLocaleString() }) }}
                  </template>
                </span>
              </li>
            </ul>
          </div>
        </template>
      </Card>

      <Card class="space-y-4 border-destructive/40 p-6">
        <h2 class="flex items-center gap-2 text-lg font-medium text-destructive">
          <TriangleAlert class="h-5 w-5" />
          {{ t('account.deleteTitle') }}
        </h2>
        <p class="text-sm text-muted-foreground">{{ t('account.deleteHint') }}</p>

        <Alert v-if="deleteError" variant="destructive">{{ deleteError }}</Alert>

        <div v-if="!showDeleteConfirm">
          <Button type="button" variant="destructive" size="sm" @click="showDeleteConfirm = true">
            <Trash2 class="h-4 w-4" />
            {{ t('account.delete') }}
          </Button>
        </div>
        <form v-else class="space-y-3" @submit.prevent="deleteAccount">
          <div class="space-y-2">
            <Label for="deletePassword">{{ t('account.password') }}</Label>
            <Input
              id="deletePassword"
              v-model="deletePassword"
              type="password"
              required
              autocomplete="current-password"
            />
          </div>
          <div class="flex gap-2">
            <Button type="submit" variant="destructive" :loading="deleting" :disabled="!deletePassword">
              <Trash2 class="h-4 w-4" />
              {{ t('account.confirmDelete') }}
            </Button>
            <Button type="button" variant="outline" @click="showDeleteConfirm = false">
              {{ t('common.cancel') }}
            </Button>
          </div>
        </form>
      </Card>

      <div class="flex justify-end">
        <Button type="submit" :loading="saving">
          <Loader2 v-if="saving" class="h-4 w-4 animate-spin" />
          {{ t('common.save') }}
        </Button>
      </div>
    </form>
  </div>
</template>
