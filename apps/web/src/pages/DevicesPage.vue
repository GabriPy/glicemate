<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { Activity, CheckCircle2, Plus, Syringe, Trash2 } from 'lucide-vue-next';
import Card from '@/components/ui/Card.vue';
import Button from '@/components/ui/Button.vue';
import Input from '@/components/ui/Input.vue';
import Label from '@/components/ui/Label.vue';
import Alert from '@/components/ui/Alert.vue';
import { ApiError } from '@/lib/api';
import { translateError } from '@/i18n';
import {
  devicesApi,
  type Device,
  type DeviceDefaults,
  type DeviceKind,
  type DeviceStatus,
} from '@/api/devices';

const { t, d } = useI18n();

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

const STATUS_CLASS: Record<DeviceStatus, string> = {
  active: 'text-glucose-inRange',
  expiring: 'text-glucose-high',
  expired: 'text-glucose-veryLow',
  ended: 'text-muted-foreground',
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
    <div>
      <h1 class="text-2xl font-semibold">{{ t('devices.title') }}</h1>
      <p class="text-muted-foreground">{{ t('devices.subtitle') }}</p>
    </div>

    <Alert v-if="error" variant="destructive">{{ error }}</Alert>
    <Alert v-if="notice" variant="success">{{ notice }}</Alert>

    <div class="flex flex-wrap gap-2">
      <Button
        v-for="k in (['sensor', 'pen'] as DeviceKind[])"
        :key="k"
        size="sm"
        :variant="tab === k ? 'default' : 'outline'"
        @click="tab = k"
      >
        <component :is="typeIcon(k)" class="h-4 w-4" />
        {{ t(`devices.tab_${k}`) }}
      </Button>
    </div>

    <div class="grid gap-6 lg:grid-cols-2">
      <!-- Form -->
      <Card class="p-6">
        <h2 class="text-lg font-medium">{{ t(`devices.new_${tab}`) }}</h2>
        <form class="mt-4 space-y-4" @submit.prevent="submit">
          <div class="space-y-2">
            <Label for="label">{{ t('devices.label') }} <span class="text-muted-foreground">({{ t('common.optional') }})</span></Label>
            <Input
              id="label"
              v-model="label"
              :placeholder="tab === 'sensor' ? t('devices.sensorPlaceholder') : t('devices.penPlaceholder')"
            />
          </div>
          <div class="space-y-2">
            <Label for="startedAt">{{ tab === 'sensor' ? t('devices.appliedAt') : t('devices.openedAt') }}</Label>
            <Input id="startedAt" v-model="startedAtLocal" type="datetime-local" />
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
            <Label for="note">{{ t('devices.note') }} <span class="text-muted-foreground">({{ t('common.optional') }})</span></Label>
            <Input id="note" v-model="note" />
          </div>
          <Button type="submit" :loading="saving">
            <Plus class="h-4 w-4" />
            {{ t('devices.add') }}
          </Button>
        </form>
      </Card>

      <!-- Elenco -->
      <Card class="p-6">
        <h2 class="text-lg font-medium">{{ t('devices.history') }}</h2>
        <p v-if="loading" class="mt-4 text-sm text-muted-foreground">{{ t('common.loading') }}</p>
        <p v-else-if="!items.length" class="mt-4 text-sm text-muted-foreground">
          {{ t('devices.empty') }}
        </p>
        <ul v-else class="mt-4 divide-y divide-border">
          <li v-for="device in items" :key="device.id" class="py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="flex min-w-0 items-start gap-3">
                <div class="rounded-full bg-primary/10 p-2">
                  <component :is="typeIcon((device.kind as DeviceKind))" class="h-4 w-4 text-primary" />
                </div>
                <div class="min-w-0">
                  <p class="truncate text-sm font-medium">
                    {{ device.label || t(`devices.tab_${device.kind}`) }}
                  </p>
                  <p class="text-xs text-muted-foreground">
                    {{ d(new Date(device.startedAt), 'short') }}
                    → {{ d(new Date(device.expiresAt), 'short') }}
                    · {{ device.durationDays }} {{ t('devices.days') }}
                  </p>
                  <p class="mt-0.5 text-xs font-medium" :class="STATUS_CLASS[device.status]">
                    {{ statusLabel(device.status) }}
                    <template v-if="device.status === 'active' || device.status === 'expiring'">
                      · {{ t('devices.daysLeft', { count: device.daysLeft }) }}
                    </template>
                  </p>
                </div>
              </div>
              <div class="flex shrink-0 items-center gap-1">
                <Button
                  v-if="!device.endedAt"
                  size="icon"
                  variant="ghost"
                  :aria-label="t('devices.end')"
                  @click="endDevice(device)"
                >
                  <CheckCircle2 class="h-4 w-4" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  :aria-label="t('devices.delete')"
                  @click="remove(device)"
                >
                  <Trash2 class="h-4 w-4" />
                </Button>
              </div>
            </div>
          </li>
        </ul>
      </Card>
    </div>
  </div>
</template>
