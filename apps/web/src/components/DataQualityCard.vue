<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { Activity, Clock3, ShieldCheck } from 'lucide-vue-next';
import Card from '@/components/ui/Card.vue';
import Badge from '@/components/ui/Badge.vue';
import type { Reading } from '@/api/glucose';
import type { Device } from '@/api/devices';
import { computeDataQuality } from '@/lib/dataQuality';
import { formatRelative } from '@/lib/format';

const props = defineProps<{
  readings: Reading[];
  windowStart: number;
  windowEnd: number;
  sensor?: Device | null;
  lastSyncAt?: string | null;
}>();

const { t, locale } = useI18n();

const quality = computed(() =>
  computeDataQuality(props.readings, props.windowStart, props.windowEnd),
);

const tone = computed<'success' | 'warning' | 'danger'>(() => {
  if (quality.value.coverage >= 90) return 'success';
  if (quality.value.coverage >= 70) return 'warning';
  return 'danger';
});

const barClass = computed(() => {
  if (tone.value === 'success') return 'bg-glucose-inRange';
  if (tone.value === 'warning') return 'bg-glucose-high';
  return 'bg-glucose-veryLow';
});

const statusLabel = computed(() => {
  if (tone.value === 'success') return t('quality.good');
  if (tone.value === 'warning') return t('quality.partial');
  return t('quality.poor');
});

const lastReadingLabel = computed(() =>
  quality.value.lastReadingAt
    ? formatRelative(quality.value.lastReadingAt, locale.value)
    : t('glucose.never'),
);

const intervalLabel = computed(() => {
  const value = quality.value.intervalMinutes;
  return Number.isInteger(value)
    ? String(value)
    : value.toLocaleString(locale.value, { maximumFractionDigits: 1 });
});
</script>

<template>
  <Card padding="lg" class="space-y-4">
    <div class="flex items-start justify-between gap-3">
      <div class="flex items-start gap-3">
        <span
          class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"
        >
          <ShieldCheck class="h-4 w-4" />
        </span>
        <div>
          <h2 class="text-base font-semibold">{{ t('quality.title') }}</h2>
          <p class="mt-0.5 text-xs text-muted-foreground">{{ t('quality.subtitle') }}</p>
        </div>
      </div>
      <Badge
        size="sm"
        :variant="tone === 'success' ? 'success' : tone === 'warning' ? 'warning' : 'danger'"
      >
        {{ statusLabel }}
      </Badge>
    </div>

    <div>
      <div class="flex items-end justify-between gap-3">
        <p class="text-xs text-muted-foreground">{{ t('quality.coverage') }}</p>
        <p class="num text-lg font-semibold leading-none">{{ quality.coverage }}%</p>
      </div>
      <div class="mt-2 h-2 overflow-hidden rounded-full bg-surface-muted">
        <div
          class="h-full rounded-full transition-all duration-700"
          :class="barClass"
          :style="{ width: `${quality.coverage}%` }"
        />
      </div>
    </div>

    <dl class="grid grid-cols-2 gap-3 text-xs">
      <div class="rounded-xl border border-border/70 bg-surface-muted/40 p-3">
        <dt class="flex items-center gap-1.5 text-muted-foreground">
          <Activity class="h-3.5 w-3.5" />
          {{ t('quality.readingsLabel') }}
        </dt>
        <dd class="num mt-1 font-medium">
          {{ t('quality.readings', { count: quality.count, expected: quality.expected }) }}
        </dd>
        <p class="mt-0.5 text-[0.65rem] text-muted-foreground">
          {{ t('quality.readingsHint', { minutes: intervalLabel }) }}
        </p>
      </div>
      <div class="rounded-xl border border-border/70 bg-surface-muted/40 p-3">
        <dt class="flex items-center gap-1.5 text-muted-foreground">
          <Clock3 class="h-3.5 w-3.5" />
          {{ t('quality.gapsLabel') }}
        </dt>
        <dd class="num mt-1 font-medium">
          {{ t('quality.gaps', { count: quality.gaps }, quality.gaps) }}
        </dd>
      </div>
    </dl>

    <div class="space-y-1.5 border-t border-border/70 pt-3 text-xs">
      <p class="flex items-center justify-between gap-2">
        <span class="text-muted-foreground">{{ t('quality.sensor') }}</span>
        <span class="font-medium">
          <template v-if="sensor">
            {{ sensor.label || t(`devices.tab_${sensor.kind}`) }} ·
            {{ t('devices.daysLeft', { count: sensor.daysLeft }, sensor.daysLeft) }}
          </template>
          <template v-else>{{ t('quality.noSensor') }}</template>
        </span>
      </p>
      <p class="flex items-center justify-between gap-2">
        <span class="text-muted-foreground">{{ t('quality.lastReading') }}</span>
        <span class="font-medium">{{ lastReadingLabel }}</span>
      </p>
      <p v-if="lastSyncAt" class="flex items-center justify-between gap-2">
        <span class="text-muted-foreground">{{ t('quality.lastSync') }}</span>
        <span class="font-medium">{{ formatRelative(lastSyncAt, locale) }}</span>
      </p>
    </div>
  </Card>
</template>
