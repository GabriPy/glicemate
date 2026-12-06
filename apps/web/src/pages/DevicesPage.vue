<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import {
  Activity,
  CheckCircle2,
  Plus,
  Syringe,
  Trash2,
} from 'lucide-vue-next';
import Card from '@/components/ui/Card.vue';
import Button from '@/components/ui/Button.vue';
import Input from '@/components/ui/Input.vue';
import Label from '@/components/ui/Label.vue';
import Alert from '@/components/ui/Alert.vue';
import Badge from '@/components/ui/Badge.vue';
import PageHeader from '@/components/ui/PageHeader.vue';
import EmptyState from '@/components/ui/EmptyState.vue';
import { ApiError } from '@/lib/api';
import { translateError } from '@/i18n';
import { formatDay } from '@/lib/format';
import {
  devicesApi,
  type Device,
  type DeviceDefaults,
  type DeviceKind,
  type DeviceStatus,
} from '@/api/devices';

const { t, locale } = useI18n();

const tab = ref<DeviceKind>('sensor');
const error = ref<string | null>(null);
const notice = ref<string | null>(null);
const saving = ref(false);
const loading = ref(true);
const items = ref<Device[]>([]);
const defaults = ref<DeviceDefaults>({ sensor: 14, pen: 28 });

// Campi del form
const label = ref('');
const durationDays = ref<string>('');
const note = ref('');
const startedAtLocal = ref(currentLocalInput());

function currentLocalInput(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 16);
}

const STATUS_VARIANT: Record<DeviceStatus, 'success' | 'warning' | 'danger' | 'neutral'> = {
  active: 'success',
  expiring: 'warning',
  expired: 'danger',
  ended: 'neutral',
};

const STATUS_BAR: Record<DeviceStatus, string> = {
  active: 'bg-glucose-inRange',
  expiring: 'bg-glucose-high',
  expired: 'bg-glucose-veryLow',
  ended: 'bg-muted-foreground/40',
};

function statusLabel(status: DeviceStatus): string {
  return t(`devices.status_${status}`);
}

function typeIcon(kind: DeviceKind) {
  return kind === 'sensor' ? Activity : Syringe;
}

function handleError(err: unknown): void {
  if (err instanceof ApiError) error.value = translateError(err.code);
  else error.value = translateError('NETWORK_ERROR');
}

async function load(): Promise<void> {
  try {
    const res = await devicesApi.list({ kind: tab.value });
    items.value = res.devices;
    defaults.value = res.defaults;
  } catch (err) {
    handleError(err);
  }
}

onMounted(async () => {
  await load();
  loading.value = false;
});

// La durata di default segue il tipo selezionato finche' l'utente non la altera.
watch(tab, () => {
  durationDays.value = '';
  label.value = '';
  note.value = '';
  void load();
});

const effectiveDuration = computed(() =>
  durationDays.value ? Number(durationDays.value) : defaults.value[tab.value],
);

const activeCount = computed(() => items.value.filter((d) => d.status === 'active').length);
const expiringCount = computed(() => items.value.filter((d) => d.status === 'expiring').length);

function progress(device: Device): number {
  if (device.status === 'ended' || device.status === 'expired') return 100;
  const start = new Date(device.startedAt).getTime();
  const end = new Date(device.expiresAt).getTime();
  if (end <= start) return 100;
  return Math.min(100, Math.max(0, ((Date.now() - start) / (end - start)) * 100));
}

async function submit(): Promise<void> {
  error.value = null;
  notice.value = null;
  saving.value = true;
  try {
    await devicesApi.create({
      kind: tab.value,
      ...(label.value ? { label: label.value } : {}),
      startedAt: new Date(startedAtLocal.value).toISOString(),
      ...(durationDays.value ? { durationDays: Number(durationDays.value) } : {}),
      ...(note.value ? { note: note.value } : {}),
    });
    label.value = '';
    durationDays.value = '';
    note.value = '';
    startedAtLocal.value = currentLocalInput();
    await load();
    notice.value = t('devices.added');
  } catch (err) {
    handleError(err);
  } finally {
    saving.value = false;
  }
}

async function endDevice(device: Device): Promise<void> {
  if (!window.confirm(t('devices.endConfirm'))) return;
  error.value = null;
  try {
    await devicesApi.end(device.id);
    await load();
  } catch (err) {
    handleError(err);
  }
}

async function remove(device: Device): Promise<void> {
  if (!window.confirm(t('devices.deleteConfirm'))) return;
  error.value = null;
  try {
    await devicesApi.remove(device.id);
    await load();
  } catch (err) {
    handleError(err);
  }
}
</script>

<template>
  <div class="space-y-6">
    <PageHeader
      :eyebrow="t('nav.devices')"
      :title="t('devices.title')"
      :subtitle="t('devices.subtitle')"
      :icon="Syringe"
    />

    <Alert v-if="error" variant="destructive">{{ error }}</Alert>
    <Alert v-if="notice" variant="success">{{ notice }}</Alert>

    <div class="flex flex-wrap items-center gap-3">
      <div
        class="inline-flex w-full max-w-xs rounded-xl border border-border bg-surface-muted/60 p-1"
        role="tablist"
      >
        <button
          v-for="k in (['sensor', 'pen'] as DeviceKind[])"
          :key="k"
          type="button"
          role="tab"
          :aria-selected="tab === k"
          class="inline-flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors"
          :class="
            tab === k
              ? 'bg-surface text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          "
          @click="tab = k"
        >
          <component :is="typeIcon(k)" class="h-4 w-4" />
          {{ t(`devices.tab_${k}`) }}
        </button>
      </div>
      <div class="flex items-center gap-2 text-xs">
        <Badge size="sm" variant="success" dot>
          {{ t('devices.summaryActive', { count: activeCount }, activeCount) }}
        </Badge>
        <Badge v-if="expiringCount" size="sm" variant="warning" dot>
          {{ t('devices.summaryExpiring', { count: expiringCount }, expiringCount) }}
        </Badge>
      </div>
    </div>

    <div class="grid gap-5 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:items-start">
      <!-- Form nuovo dispositivo -->
      <Card padding="lg" class="lg:sticky lg:top-24">
        <div class="flex items-center gap-2">
          <span
            class="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary"
          >
            <Plus class="h-4 w-4" />
          </span>
          <h2 class="text-base font-semibold">{{ t(`devices.new_${tab}`) }}</h2>
        </div>

        <form class="mt-5 space-y-4" @submit.prevent="submit">
          <div class="space-y-2">
            <Label for="label">
              {{ t('devices.label') }}
              <span class="font-normal text-muted-foreground">({{ t('common.optional') }})</span>
            </Label>
            <Input
              id="label"
              v-model="label"
              :placeholder="
                tab === 'sensor' ? t('devices.sensorPlaceholder') : t('devices.penPlaceholder')
              "
            />
          </div>
          <div class="min-w-0 space-y-2">
            <Label for="startedAt">
              {{ tab === 'sensor' ? t('devices.appliedAt') : t('devices.openedAt') }}
            </Label>
            <Input
              id="startedAt"
              v-model="startedAtLocal"
              type="datetime-local"
              class="w-full max-w-full min-w-0"
            />
          </div>
          <div class="space-y-2">
            <Label for="duration">{{ t('devices.durationDays') }}</Label>
            <Input
              id="duration"
              v-model="durationDays"
              type="number"
              min="1"
              max="365"
              step="1"
              :placeholder="String(defaults[tab])"
            />
            <p class="text-xs text-muted-foreground">
              {{ t('devices.durationHint', { days: effectiveDuration }) }}
            </p>
          </div>
          <div class="space-y-2">
            <Label for="note">
              {{ t('devices.note') }}
              <span class="font-normal text-muted-foreground">({{ t('common.optional') }})</span>
            </Label>
            <Input id="note" v-model="note" />
          </div>
          <Button type="submit" class="w-full" :loading="saving">
            <Plus class="h-4 w-4" />
            {{ t('devices.add') }}
          </Button>
        </form>
      </Card>

      <!-- Elenco -->
      <Card padding="lg">
        <div class="flex items-center justify-between gap-3">
          <h2 class="text-base font-semibold">{{ t('devices.history') }}</h2>
          <Badge variant="neutral">{{ items.length }}</Badge>
        </div>

        <p v-if="loading" class="mt-6 text-sm text-muted-foreground">
          {{ t('common.loading') }}
        </p>

        <EmptyState
          v-else-if="!items.length"
          class="py-14"
          :icon="typeIcon(tab)"
          :title="t('devices.emptyTitle')"
          :description="t('devices.empty')"
        />

        <ul v-else class="mt-4 space-y-3">
          <li
            v-for="device in items"
            :key="device.id"
            class="rounded-xl border border-border/70 bg-surface p-4 transition-colors hover:border-primary/25"
          >
            <div class="flex items-start gap-3">
              <span
                class="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"
              >
                <component :is="typeIcon(device.kind as DeviceKind)" class="h-5 w-5" />
              </span>
              <div class="min-w-0 flex-1">
                <div class="flex flex-wrap items-center gap-2">
                  <p class="truncate text-sm font-semibold">
                    {{ device.label || t(`devices.tab_${device.kind}`) }}
                  </p>
                  <Badge size="sm" :variant="STATUS_VARIANT[device.status]">
                    {{ statusLabel(device.status) }}
                  </Badge>
                </div>
                <p class="mt-1 text-xs text-muted-foreground">
                  {{ formatDay(device.startedAt, locale) }}
                  →
                  {{
                    device.endedAt
                      ? t('devices.endedOn', { date: formatDay(device.endedAt, locale) })
                      : t('devices.expiresOn', { date: formatDay(device.expiresAt, locale) })
                  }}
                  · {{ device.durationDays }} {{ t('devices.days') }}
                </p>
                <p v-if="device.note" class="mt-1 truncate text-xs text-muted-foreground">
                  {{ device.note }}
                </p>
              </div>
              <div class="flex shrink-0 items-center gap-1">
                <Button
                  v-if="!device.endedAt"
                  size="icon"
                  variant="ghost"
                  class="h-8 w-8"
                  :aria-label="t('devices.end')"
                  :title="t('devices.end')"
                  @click="endDevice(device)"
                >
                  <CheckCircle2 class="h-4 w-4" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  class="h-8 w-8 text-muted-foreground hover:text-destructive"
                  :aria-label="t('devices.delete')"
                  :title="t('devices.delete')"
                  @click="remove(device)"
                >
                  <Trash2 class="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div class="mt-3">
              <div class="flex items-center justify-between text-[0.6875rem] text-muted-foreground">
                <span>{{ t('devices.progress') }}</span>
                <span v-if="device.status === 'active' || device.status === 'expiring'" class="font-medium">
                  {{ t('devices.daysLeft', { count: device.daysLeft }, device.daysLeft) }}
                </span>
              </div>
              <div class="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-muted">
                <div
                  class="h-full rounded-full transition-all duration-500"
                  :class="STATUS_BAR[device.status]"
                  :style="{ width: `${progress(device)}%` }"
                />
              </div>
            </div>
          </li>
        </ul>
      </Card>
    </div>
  </div>
</template>
