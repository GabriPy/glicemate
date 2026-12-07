<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import {
  Activity,
  ArrowLeft,
  Eye,
  Gauge,
  LineChart,
  Loader2,
  Target,
  TrendingUp,
} from 'lucide-vue-next';
import Card from '@/components/ui/Card.vue';
import Button from '@/components/ui/Button.vue';
import Alert from '@/components/ui/Alert.vue';
import Badge from '@/components/ui/Badge.vue';
import StatCard from '@/components/ui/StatCard.vue';
import EmptyState from '@/components/ui/EmptyState.vue';
import GlucoseChart from '@/components/GlucoseChart.vue';
import { sharingApi, type SharedOverview } from '@/api/sharing';
import { settingsApi } from '@/api/settings';
import { downsampleReadings } from '@/lib/downsample';
import { ApiError } from '@/lib/api';
import { translateError } from '@/i18n';
import {
  bandBadgeVariant,
  bandLabelKey,
  bandTextClass,
  formatGlucose,
  glucoseUnitLabel,
  type GlucoseBand,
  type GlucoseUnit,
} from '@/lib/glucose';
import { computeGlucoseStats } from '@/lib/glucoseStats';
import { formatClock, formatRelative } from '@/lib/format';
import EventBadge from '@/components/EventBadge.vue';
import type { ChartEvent } from '@/lib/chart';

const { t, locale } = useI18n();
const route = useRoute();
const router = useRouter();

const loading = ref(true);
const error = ref<string | null>(null);
const overview = ref<SharedOverview | null>(null);
const unit = ref<GlucoseUnit>('mg_dl');

const ownerName = computed(
  () => overview.value?.owner.displayName || overview.value?.owner.username || '',
);

const chronological = computed(() =>
  [...(overview.value?.readings ?? [])].sort(
    (a, b) => new Date(a.measuredAt).getTime() - new Date(b.measuredAt).getTime(),
  ),
);

const latest = computed(() => overview.value?.latest ?? null);

const stats = computed(() => {
  if (!overview.value) return null;
  return computeGlucoseStats(overview.value.readings, overview.value.ranges);
});

const chartEvents = computed<ChartEvent[]>(() =>
  (overview.value?.timeline ?? []).map((item) => ({
    id: `${item.type}-${item.id}`,
    type: item.type,
    at: item.at,
    kind: item.kind,
    label:
      item.type === 'insulin'
        ? `${item.units ?? 0} U · ${t(item.kind === 'basal' ? 'events.kind_basal' : 'events.kind_bolus')}`
        : item.type === 'carbs'
          ? `${item.grams ?? 0} g`
          : (item.text ?? ''),
  })),
);

const legendBolus: ChartEvent = { id: 'legend-bolus', type: 'insulin', at: '', kind: 'bolus' };
const legendBasal: ChartEvent = { id: 'legend-basal', type: 'insulin', at: '', kind: 'basal' };
const legendCarbs: ChartEvent = { id: 'legend-carbs', type: 'carbs', at: '' };

const hasBolus = computed(() =>
  chartEvents.value.some((event) => event.type === 'insulin' && event.kind !== 'basal'),
);
const hasBasal = computed(() =>
  chartEvents.value.some((event) => event.type === 'insulin' && event.kind === 'basal'),
);
const hasCarbs = computed(() => chartEvents.value.some((event) => event.type === 'carbs'));

const chartReadings = computed(() => downsampleReadings(chronological.value, 600));

const latestRelative = computed(() =>
  latest.value ? formatRelative(latest.value.reading.measuredAt, locale.value) : '',
);

function bandLabel(band: GlucoseBand): string {
  return t(`glucose.${bandLabelKey(band)}`);
}

function timelineLabel(item: { type: string; units?: number; grams?: number; text?: string }): string {
  if (item.type === 'insulin') return `${item.units} ${t('events.unitsShort')}`;
  if (item.type === 'carbs') return `${item.grams} ${t('events.gramsShort')}`;
  return item.text ?? '';
}

function timelineTypeLabel(type: string): string {
  if (type === 'insulin') return t('events.tab_insulin');
  if (type === 'carbs') return t('events.tab_carbs');
  return t('events.tab_note');
}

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
  <div class="mx-auto max-w-5xl space-y-6">
    <div class="flex items-start gap-3">
      <Button
        variant="ghost"
        size="icon"
        :aria-label="t('sharing.backToPeople')"
        :title="t('sharing.backToPeople')"
        @click="router.push('/caregiver')"
      >
        <ArrowLeft class="h-4 w-4" />
      </Button>
      <div class="min-w-0">
        <p class="eyebrow">{{ t('sharing.viewTitle') }}</p>
        <h1 class="mt-1 truncate text-2xl font-semibold tracking-tight sm:text-3xl">
          {{ ownerName || t('sharing.viewTitle') }}
        </h1>
        <p class="mt-1 text-sm text-muted-foreground">{{ t('sharing.readOnlyNotice') }}</p>
      </div>
      <Badge variant="primary" class="ml-auto hidden sm:inline-flex">
        <Eye class="h-3.5 w-3.5" />
        {{ t('sharing.viewerBadge') }}
      </Badge>
    </div>

    <Alert v-if="error" variant="destructive">{{ error }}</Alert>
    <Alert variant="warning" class="sm:hidden">{{ t('sharing.readOnlyNotice') }}</Alert>

    <div v-if="loading" class="flex items-center gap-2 py-10 text-sm text-muted-foreground">
      <Loader2 class="h-4 w-4 animate-spin" /> {{ t('common.loading') }}
    </div>

    <template v-else-if="overview">
      <div class="grid gap-5 xl:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
        <Card padding="lg">
          <div class="flex items-center justify-between gap-3">
            <p class="text-sm font-medium text-muted-foreground">{{ t('glucose.latest') }}</p>
            <Badge v-if="latest" :variant="bandBadgeVariant(latest.band)" dot>
              {{ bandLabel(latest.band) }}
            </Badge>
          </div>
          <template v-if="latest">
            <div class="mt-4 flex items-end gap-2">
              <span
                class="num text-6xl font-semibold leading-none tracking-tight"
                :class="bandTextClass(latest.band)"
              >
                {{ formatGlucose(latest.reading.valueMgdl, unit) }}
              </span>
              <span class="mb-1.5 text-base font-medium text-muted-foreground">
                {{ glucoseUnitLabel(unit) }}
              </span>
            </div>
            <p class="mt-2 text-xs text-muted-foreground">{{ latestRelative }}</p>
            <dl class="mt-5 grid grid-cols-2 gap-3 border-t border-border/70 pt-4 text-xs">
              <div>
                <dt class="text-muted-foreground">{{ t('glucose.target') }}</dt>
                <dd class="num mt-0.5 font-medium">
                  {{ formatGlucose(overview.ranges.low, unit) }}–{{
                    formatGlucose(overview.ranges.high, unit)
                  }}
                  {{ glucoseUnitLabel(unit) }}
                </dd>
              </div>
              <div>
                <dt class="text-muted-foreground">{{ t('stats.readings') }}</dt>
                <dd class="num mt-0.5 font-medium">{{ overview.readings.length }}</dd>
              </div>
            </dl>
          </template>
          <EmptyState
            v-else
            class="py-8"
            :icon="Activity"
            :title="t('dashboard.noReadingsTitle')"
            :description="t('dashboard.noReadingsText')"
          />
        </Card>

        <Card padding="lg" class="min-w-0">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 class="text-base font-semibold">{{ t('glucose.chartTitle') }}</h2>
              <p class="mt-0.5 text-xs text-muted-foreground">{{ t('glucose.chartSubtitle') }}</p>
            </div>
            <Badge variant="neutral">{{ t('glucose.range24h') }}</Badge>
          </div>
          <div class="mt-4">
            <GlucoseChart
              :readings="chartReadings"
              :ranges="overview.ranges"
              :unit="unit"
              :window-hours="24"
              :events="chartEvents"
              :height="260"
            />
          </div>
          <div class="mt-3 flex flex-wrap items-center gap-4 text-[0.6875rem] text-muted-foreground">
            <span class="inline-flex items-center gap-1.5">
              <span class="h-0.5 w-4 rounded-full bg-glucose-inRange" />
              {{ t('chart.target') }}
            </span>
            <span v-if="hasBolus" class="inline-flex items-center gap-1.5">
              <EventBadge :events="[legendBolus]" size="sm" />
              {{ t('events.kind_bolus') }}
            </span>
            <span v-if="hasBasal" class="inline-flex items-center gap-1.5">
              <EventBadge :events="[legendBasal]" size="sm" />
              {{ t('events.kind_basal') }}
            </span>
            <span v-if="hasCarbs" class="inline-flex items-center gap-1.5">
              <EventBadge :events="[legendCarbs]" size="sm" />
              {{ t('events.tab_carbs') }}
            </span>
          </div>
        </Card>
      </div>

      <section v-if="stats" class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          :label="t('stats.average')"
          :value="stats.count ? formatGlucose(stats.average, unit) : '—'"
          :unit="glucoseUnitLabel(unit)"
          :icon="Gauge"
        />
        <StatCard
          :label="t('stats.timeInRange')"
          :value="stats.count ? `${Math.round(stats.timeInRange)}%` : '—'"
          :icon="Target"
          :tone="stats.timeInRange >= 70 ? 'success' : 'warning'"
          :progress="stats.timeInRange"
        />
        <StatCard
          :label="t('stats.variability')"
          :value="stats.count ? `${Math.round(stats.cv)}%` : '—'"
          :icon="TrendingUp"
          :tone="stats.cv > 0 && stats.cv < 36 ? 'success' : 'warning'"
        />
        <StatCard
          :label="t('stats.gmi')"
          :value="stats.count ? `${stats.gmi.toFixed(1)}%` : '—'"
          :icon="LineChart"
        />
      </section>

      <div class="grid gap-5 lg:grid-cols-2">
        <Card padding="lg" class="min-w-0">
          <h2 class="text-base font-semibold">{{ t('events.timeline') }}</h2>
          <p v-if="!overview.timeline.length" class="mt-4 text-sm text-muted-foreground">
            {{ t('events.empty') }}
          </p>
          <ul v-else class="mt-4 divide-y divide-border/70">
            <li
              v-for="item in overview.timeline.slice(0, 12)"
              :key="`${item.type}-${item.id}`"
              class="flex min-w-0 items-center justify-between gap-3 py-2.5 text-sm"
            >
              <span class="min-w-0 text-muted-foreground">
                {{ formatClock(item.at, locale) }} · {{ timelineTypeLabel(item.type) }}
              </span>
              <span class="min-w-0 truncate font-medium">{{ timelineLabel(item) }}</span>
            </li>
          </ul>
        </Card>

        <Card padding="lg" class="min-w-0">
          <h2 class="text-base font-semibold">{{ t('devices.history') }}</h2>
          <p v-if="!overview.devices.length" class="mt-4 text-sm text-muted-foreground">
            {{ t('devices.empty') }}
          </p>
          <ul v-else class="mt-4 divide-y divide-border/70">
            <li
              v-for="device in overview.devices"
              :key="device.id"
              class="flex min-w-0 items-center justify-between gap-3 py-2.5 text-sm"
            >
              <span class="min-w-0 truncate text-muted-foreground">
                {{ device.kind === 'sensor' ? t('devices.tab_sensor') : t('devices.tab_pen') }}
                · {{ device.label ?? '—' }}
              </span>
              <Badge
                size="sm"
                :variant="
                  device.status === 'active'
                    ? 'success'
                    : device.status === 'expiring'
                      ? 'warning'
                      : device.status === 'expired'
                        ? 'danger'
                        : 'neutral'
                "
              >
                {{ t(`devices.status_${device.status}`) }}
              </Badge>
            </li>
          </ul>
        </Card>
      </div>
    </template>
  </div>
</template>
