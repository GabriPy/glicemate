<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import {
  Activity,
  AlertTriangle,
  Link2,
  Loader2,
  RefreshCw,
  Send,
  Unlink,
} from 'lucide-vue-next';
import Card from '@/components/ui/Card.vue';
import Button from '@/components/ui/Button.vue';
import Input from '@/components/ui/Input.vue';
import Label from '@/components/ui/Label.vue';
import Alert from '@/components/ui/Alert.vue';
import { useAuthStore } from '@/stores/auth';
import { authApi } from '@/api/auth';
import { settingsApi } from '@/api/settings';
import {
  glucoseApi,
  type ConnectionStatus,
  type GlucoseBand,
  type Reading,
} from '@/api/glucose';
import { ApiError } from '@/lib/api';
import { translateError } from '@/i18n';
import { APP_NAME } from '@/lib/branding';
import {
  bandTextClass,
  formatGlucose,
  glucoseUnitLabel,
  type GlucoseUnit,
} from '@/lib/glucose';

const auth = useAuthStore();
const { t, d } = useI18n();

const POLL_MS = 60_000;

const name = computed(
  () => auth.user?.displayName || auth.user?.username || auth.user?.email || '',
);
const showVerify = computed(() => auth.isAuthenticated && !auth.isEmailVerified);

const loading = ref(true);
const error = ref<string | null>(null);
const notice = ref<string | null>(null);
const unit = ref<GlucoseUnit>('mg_dl');
const status = ref<ConnectionStatus | null>(null);
const latest = ref<{ reading: Reading; band: GlucoseBand } | null>(null);
const readings = ref<Reading[]>([]);

// Form di connessione
const baseUrl = ref('');
const authMode = ref<'token' | 'basic'>('token');
const token = ref('');
const apiSecretHeader = ref('');
const username = ref('');
const password = ref('');
const connecting = ref(false);
const syncing = ref(false);

// Verifica email
const resending = ref(false);
const resent = ref(false);

let pollTimer: ReturnType<typeof setInterval> | null = null;

const isConnected = computed(() => status.value?.connected === true);

function bandLabel(band: GlucoseBand): string {
  const keys: Record<GlucoseBand, string> = {
    very_low: 'bandVeryLow',
    low: 'bandLow',
    in_range: 'bandInRange',
    high: 'bandHigh',
    very_high: 'bandVeryHigh',
  };
  return t(`glucose.${keys[band]}`);
}

function formatTime(value: string | null): string {
  if (!value) return t('glucose.never');
  return d(new Date(value), 'long');
}

function handleError(err: unknown): void {
  if (err instanceof ApiError) error.value = translateError(err.code);
  else error.value = translateError('NETWORK_ERROR');
}

async function loadData(): Promise<void> {
  try {
    const [settingsRes, connRes] = await Promise.all([
      settingsApi.get(),
      glucoseApi.getConnection(),
    ]);
    unit.value = settingsRes.settings.glucoseUnit;
    status.value = connRes.connection;

    if (connRes.connection.connected) {
      const [{ latest: last }, { readings: list }] = await Promise.all([
        glucoseApi.latest(),
        glucoseApi.readings({ limit: 24 }),
      ]);
      latest.value = last;
      readings.value = list;
    }
  } catch (err) {
    handleError(err);
  }
}

onMounted(async () => {
  await loadData();
  loading.value = false;
  pollTimer = setInterval(() => {
    if (isConnected.value) void loadData();
  }, POLL_MS);
});

onUnmounted(() => {
  if (pollTimer) clearInterval(pollTimer);
});

async function resend(): Promise<void> {
  if (!auth.user) return;
  resending.value = true;
  try {
    await authApi.resendVerification(auth.user.email);
    resent.value = true;
  } finally {
    resending.value = false;
  }
}

async function connect(): Promise<void> {
  error.value = null;
  notice.value = null;
  connecting.value = true;
  try {
    const payload =
      authMode.value === 'token'
        ? {
            baseUrl: baseUrl.value,
            token: token.value || undefined,
            apiSecretHeader: apiSecretHeader.value || undefined,
          }
        : {
            baseUrl: baseUrl.value,
            username: username.value,
            password: password.value,
          };
    const res = await glucoseApi.saveConnection(payload);
    status.value = res.connection;
    if (res.sync.ok && res.connection.lastSyncStatus === 'ok') {
      await loadData();
      notice.value = t('glucose.synced');
    } else {
      error.value = translateError('GLUROO_AUTH_FAILED');
    }
  } catch (err) {
    handleError(err);
  } finally {
    connecting.value = false;
  }
}

async function syncNow(): Promise<void> {
  error.value = null;
  notice.value = null;
  syncing.value = true;
  try {
    const res = await glucoseApi.sync();
    await loadData();
    notice.value =
      res.sync.inserted && res.sync.inserted > 0
        ? t('glucose.syncedCount', { count: res.sync.inserted })
        : t('glucose.synced');
  } catch (err) {
    handleError(err);
  } finally {
    syncing.value = false;
  }
}

async function disconnect(): Promise<void> {
  if (!window.confirm(t('glucose.disconnectConfirm'))) return;
  error.value = null;
  notice.value = null;
  try {
    await glucoseApi.deleteConnection();
    status.value = null;
    latest.value = null;
    readings.value = [];
    await loadData();
  } catch (err) {
    handleError(err);
  }
}
</script>

<template>
  <div class="space-y-6">
    <div>
      <h1 class="text-2xl font-semibold">{{ t('dashboard.greeting', { name }) }}</h1>
      <p class="text-muted-foreground">{{ t('app.tagline') }}</p>
    </div>

    <Alert v-if="showVerify" variant="warning" class="flex items-center justify-between gap-4">
      <div class="flex items-center gap-2">
        <AlertTriangle class="h-4 w-4" />
        {{ t('dashboard.emailNotVerified') }}
      </div>
      <Button size="sm" variant="outline" :loading="resending" @click="resend">
        <Send class="h-4 w-4" />
        {{ t('dashboard.resendLink') }}
      </Button>
    </Alert>
    <Alert v-if="resent" variant="info">{{ t('auth.resendDone') }}</Alert>
    <Alert v-if="error" variant="destructive">{{ error }}</Alert>
    <Alert v-if="notice" variant="success">{{ notice }}</Alert>

    <p v-if="loading" class="text-sm text-muted-foreground">{{ t('common.loading') }}</p>

    <!-- Non connesso: form di collegamento al provider -->
    <Card v-else-if="!isConnected" class="p-6">
      <div class="flex items-center gap-3">
        <div class="rounded-full bg-primary/10 p-3">
          <Link2 class="h-5 w-5 text-primary" />
        </div>
        <div>
          <h2 class="text-lg font-medium">{{ t('glucose.connectTitle') }}</h2>
          <p class="text-sm text-muted-foreground">{{ t('glucose.connectSubtitle') }}</p>
        </div>
      </div>

      <form class="mt-6 space-y-4" @submit.prevent="connect">
        <div class="space-y-2">
          <Label for="baseUrl">{{ t('glucose.baseUrl') }}</Label>
          <Input
            id="baseUrl"
            v-model="baseUrl"
            type="url"
            required
            placeholder="https://nightscout.example.com"
          />
        </div>

        <div class="space-y-2">
          <button
            type="button"
            class="text-xs text-primary hover:underline"
            @click="authMode = authMode === 'token' ? 'basic' : 'token'"
          >
            {{ authMode === 'token' ? t('glucose.useBasicAuth') : t('glucose.useToken') }}
          </button>
        </div>

        <div v-if="authMode === 'token'" class="space-y-2">
          <Label for="token">{{ t('glucose.token') }}</Label>
          <Input id="token" v-model="token" type="password" autocomplete="off" />
          <p class="text-xs text-muted-foreground">
            {{ t('glucose.tokenHint') }}
          </p>
        </div>
        <div v-if="authMode === 'token'" class="space-y-2">
          <Label for="apiSecretHeader">{{ t('glucose.apiSecretHeader') }}</Label>
          <Input
            id="apiSecretHeader"
            v-model="apiSecretHeader"
            type="password"
            autocomplete="off"
          />
          <p class="text-xs text-muted-foreground">
            {{ t('glucose.apiSecretHeaderHint') }}
          </p>
        </div>
        <template v-else>
          <div class="space-y-2">
            <Label for="username">{{ t('glucose.username') }}</Label>
            <Input id="username" v-model="username" autocomplete="username" />
          </div>
          <div class="space-y-2">
            <Label for="password">{{ t('glucose.password') }}</Label>
            <Input
              id="password"
              v-model="password"
              type="password"
              autocomplete="current-password"
            />
          </div>
        </template>

        <Button type="submit" :loading="connecting">
          <Loader2 v-if="connecting" class="h-4 w-4 animate-spin" />
          {{ t('glucose.connect') }}
        </Button>
      </form>
    </Card>

    <!-- Connesso: ultima lettura + letture recenti -->
    <template v-else>
      <Card class="p-6">
        <div class="flex items-start justify-between gap-4">
          <div>
            <p class="text-sm text-muted-foreground">{{ t('glucose.latest') }}</p>
            <div v-if="latest" class="mt-1 flex items-baseline gap-2">
              <span
                class="text-5xl font-semibold tabular-nums"
                :class="bandTextClass(latest.band)"
              >
                {{ formatGlucose(latest.reading.valueMgdl, unit) }}
              </span>
              <span class="text-lg text-muted-foreground">{{ glucoseUnitLabel(unit) }}</span>
            </div>
            <p v-else class="mt-2 text-sm text-muted-foreground">
              {{ t('glucose.noReadings') }}
            </p>
            <p v-if="latest" class="mt-2 text-sm">
              <span :class="bandTextClass(latest.band)" class="font-medium">
                {{ bandLabel(latest.band) }}
              </span>
              <span class="text-muted-foreground">
                · {{ formatTime(latest.reading.measuredAt) }}
              </span>
            </p>
          </div>
          <div class="rounded-full bg-primary/10 p-3">
            <Activity class="h-5 w-5 text-primary" />
          </div>
        </div>

        <div class="mt-6 flex flex-wrap items-center gap-3">
          <Button size="sm" :loading="syncing" @click="syncNow">
            <RefreshCw class="h-4 w-4" :class="{ 'animate-spin': syncing }" />
            {{ t('glucose.syncNow') }}
          </Button>
          <Button size="sm" variant="outline" @click="disconnect">
            <Unlink class="h-4 w-4" />
            {{ t('glucose.disconnect') }}
          </Button>
        </div>

        <p class="mt-4 text-xs text-muted-foreground">
          {{ t('glucose.lastSync') }}: {{ formatTime(status?.lastSyncAt ?? null) }}
          <template v-if="status?.lastSyncStatus">
            ·
            <span :class="status.lastSyncStatus === 'ok' ? 'text-glucose-inRange' : 'text-glucose-veryLow'">
              {{ status.lastSyncStatus === 'ok' ? t('glucose.statusOk') : t('glucose.statusError') }}
            </span>
          </template>
        </p>
      </Card>

      <Card v-if="readings.length" class="p-6">
        <h2 class="text-lg font-medium">{{ t('glucose.recent') }}</h2>
        <ul class="mt-4 divide-y divide-border">
          <li
            v-for="reading in readings"
            :key="reading.id"
            class="flex items-center justify-between py-2 text-sm"
          >
            <span class="text-muted-foreground">{{ formatTime(reading.measuredAt) }}</span>
            <span class="font-medium tabular-nums">
              {{ formatGlucose(reading.valueMgdl, unit) }}
              <span class="text-muted-foreground">{{ glucoseUnitLabel(unit) }}</span>
            </span>
          </li>
        </ul>
      </Card>
    </template>

    <p class="text-xs text-muted-foreground">{{ t('disclaimer.text', { app: APP_NAME }) }}</p>
  </div>
</template>
