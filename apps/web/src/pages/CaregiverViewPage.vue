<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { Activity, ArrowLeft, Loader2 } from 'lucide-vue-next';
import Card from '@/components/ui/Card.vue';
import Button from '@/components/ui/Button.vue';
import Alert from '@/components/ui/Alert.vue';
import { sharingApi, type SharedOverview } from '@/api/sharing';
import { settingsApi } from '@/api/settings';
import { ApiError } from '@/lib/api';
import { translateError } from '@/i18n';
import {
  bandTextClass,
  formatGlucose,
  glucoseUnitLabel,
  type GlucoseBand,
  type GlucoseUnit,
} from '@/lib/glucose';
import type { TimelineItem } from '@/api/events';

const { t, d } = useI18n();
const route = useRoute();
const router = useRouter();

const loading = ref(true);
const error = ref<string | null>(null);
const overview = ref<SharedOverview | null>(null);
const unit = ref<GlucoseUnit>('mg_dl');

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

function timelineLabel(item: TimelineItem): string {
  if (item.type === 'insulin') {
    return `${item.units} ${t('events.units')} · ${item.kind ? t(`events.kind_${item.kind}`) : ''}`;
  }
  if (item.type === 'carbs') return `${item.grams} ${t('events.grams')}`;
  return item.text ?? '';
}

function timelineTypeLabel(item: TimelineItem): string {
  if (item.type === 'insulin') return t('events.tab_insulin');
  if (item.type === 'carbs') return t('events.tab_carbs');
  return t('events.tab_note');
}

const ownerName = computed(
  () => overview.value?.owner.displayName || overview.value?.owner.username || '',
);

onMounted(async () => {
  const ownerId = route.params.ownerId as string;
  try {
    const [viewRes, settingsRes] = await Promise.all([
      sharingApi.view(ownerId),
      settingsApi.get(),
    ]);
    overview.value = viewRes.overview;
    unit.value = settingsRes.settings.glucoseUnit;
  } catch (err) {
    error.value =
      err instanceof ApiError ? translateError(err.code) : translateError('NETWORK_ERROR');
  } finally {
    loading.value = false;
  }
});
</script>

<template>
  <div class="mx-auto max-w-2xl space-y-6">
    <div class="flex items-center gap-3">
      <Button variant="ghost" size="icon" @click="router.back()">
        <ArrowLeft class="h-4 w-4" />
      </Button>
      <div>
        <h1 class="text-2xl font-semibold">{{ t('sharing.viewTitle') }}</h1>
        <p v-if="ownerName" class="text-muted-foreground">{{ ownerName }}</p>
      </div>
    </div>

    <Alert v-if="error" variant="destructive">{{ error }}</Alert>
    <Alert variant="warning">{{ t('sharing.readOnlyNotice') }}</Alert>

    <div v-if="loading" class="flex items-center gap-2 text-sm text-muted-foreground">
      <Loader2 class="h-4 w-4 animate-spin" /> {{ t('common.loading') }}
    </div>

    <template v-else-if="overview">
      <Card class="p-6">
        <div class="flex items-start justify-between gap-4">
          <div>
            <p class="text-sm text-muted-foreground">{{ t('glucose.latest') }}</p>
            <div v-if="overview.latest" class="mt-1 flex items-baseline gap-2">
              <span
                class="text-5xl font-semibold tabular-nums"
                :class="bandTextClass(overview.latest.band)"
              >
                {{ formatGlucose(overview.latest.reading.valueMgdl, unit) }}
              </span>
              <span class="text-lg text-muted-foreground">{{ glucoseUnitLabel(unit) }}</span>
            </div>
            <p v-else class="mt-2 text-sm text-muted-foreground">{{ t('glucose.noReadings') }}</p>
            <p v-if="overview.latest" class="mt-2 text-sm">
              <span :class="bandTextClass(overview.latest.band)" class="font-medium">
                {{ bandLabel(overview.latest.band) }}
              </span>
              <span class="text-muted-foreground">
                · {{ formatTime(overview.latest.reading.measuredAt) }}
              </span>
            </p>
          </div>
          <div class="rounded-full bg-primary/10 p-3">
            <Activity class="h-5 w-5 text-primary" />
          </div>
        </div>
      </Card>

      <Card v-if="overview.readings.length" class="p-6">
        <h2 class="text-lg font-medium">{{ t('glucose.recent') }}</h2>
        <ul class="mt-4 divide-y divide-border">
          <li
            v-for="reading in overview.readings.slice(0, 24)"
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

      <Card v-if="overview.timeline.length" class="p-6">
        <h2 class="text-lg font-medium">{{ t('events.timeline') }}</h2>
        <ul class="mt-4 divide-y divide-border">
          <li
            v-for="item in overview.timeline.slice(0, 50)"
            :key="`${item.type}-${item.id}`"
            class="flex items-center justify-between py-2 text-sm"
          >
            <span class="text-muted-foreground">
              {{ formatTime(item.at) }} · {{ timelineTypeLabel(item) }}
            </span>
            <span class="font-medium">{{ timelineLabel(item) }}</span>
          </li>
        </ul>
      </Card>

      <Card v-if="overview.devices.length" class="p-6">
        <h2 class="text-lg font-medium">{{ t('devices.history') }}</h2>
        <ul class="mt-4 divide-y divide-border">
          <li
            v-for="device in overview.devices"
            :key="device.id"
            class="flex items-center justify-between py-2 text-sm"
          >
            <span class="text-muted-foreground">
              {{ device.kind === 'sensor' ? t('devices.tab_sensor') : t('devices.tab_pen') }}
              · {{ device.label ?? '—' }}
            </span>
            <span class="font-medium">{{ t(`devices.status_${device.status}`) }}</span>
          </li>
        </ul>
      </Card>
    </template>
  </div>
</template>
