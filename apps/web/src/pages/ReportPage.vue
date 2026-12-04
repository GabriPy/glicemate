<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import {
  BarChart3,
  Download,
  Gauge,
  LineChart,
  Loader2,
  Printer,
  Target,
  TrendingUp,
} from 'lucide-vue-next';
import Card from '@/components/ui/Card.vue';
import Button from '@/components/ui/Button.vue';
import Alert from '@/components/ui/Alert.vue';
import Badge from '@/components/ui/Badge.vue';
import PageHeader from '@/components/ui/PageHeader.vue';
import StatCard from '@/components/ui/StatCard.vue';
import EmptyState from '@/components/ui/EmptyState.vue';
import DailyProfileChart from '@/components/DailyProfileChart.vue';
import { glucoseApi, type Reading } from '@/api/glucose';
import { settingsApi, type GlucoseRanges } from '@/api/settings';
import { ApiError } from '@/lib/api';
import { translateError } from '@/i18n';
import { computeGlucoseStats } from '@/lib/glucoseStats';
import { computeDataQuality } from '@/lib/dataQuality';
import { buildDailyProfile, buildDailySummaries } from '@/lib/report';
import {
  formatGlucose,
  glucoseUnitLabel,
  type GlucoseUnit,
} from '@/lib/glucose';
import { formatDay } from '@/lib/format';

const { t, locale } = useI18n();

const RANGE_OPTIONS = [
  { days: 7, labelKey: 'report.range7' },
  { days: 14, labelKey: 'report.range14' },
  { days: 30, labelKey: 'report.range30' },
] as const;

const rangeDays = ref<number>(7);
const loading = ref(true);
const syncing = ref(false);
const error = ref<string | null>(null);
const unit = ref<GlucoseUnit>('mg_dl');
const ranges = ref<GlucoseRanges>({ veryLow: 54, low: 70, high: 180, veryHigh: 250 });
const readings = ref<Reading[]>([]);
const startTs = ref(0);
const endTs = ref(0);

const stats = computed(() => computeGlucoseStats(readings.value, ranges.value));
const summaries = computed(() => buildDailySummaries(readings.value, ranges.value).reverse());
const profile = computed(() => buildDailyProfile(readings.value, 30));
const quality = computed(() =>
  computeDataQuality(readings.value, startTs.value, Math.min(endTs.value, Date.now())),
);

const periodLabel = computed(() => t('report.subtitle', { days: rangeDays.value }));

const tirTone = computed<'success' | 'warning' | 'danger'>(() => {
  if (stats.value.timeInRange >= 70) return 'success';
  if (stats.value.timeInRange >= 50) return 'warning';
  return 'danger';
});

const bandPercents = computed(() => {
  const total = stats.value.count || 1;
  return {
    veryLow: (stats.value.bands.very_low / total) * 100,
    low: (stats.value.bands.low / total) * 100,
    inRange: (stats.value.bands.in_range / total) * 100,
    high: (stats.value.bands.high / total) * 100,
    veryHigh: (stats.value.bands.very_high / total) * 100,
  };
});

const hasData = computed(() => readings.value.length > 0);

function handleError(err: unknown): void {
  error.value =
    err instanceof ApiError ? translateError(err.code) : translateError('NETWORK_ERROR');
}

const CHUNK_MS = 6 * 24 * 3_600_000;

async function fetchReadings(start: number, end: number): Promise<Reading[]> {
  const windows: { from: string; to: string }[] = [];
  let cursor = start;
  while (cursor < end) {
    const chunkEnd = Math.min(end, cursor + CHUNK_MS - 1);
    windows.push({
      from: new Date(cursor).toISOString(),
      to: new Date(chunkEnd).toISOString(),
    });
    cursor = chunkEnd + 1;
  }

  const responses = await Promise.all(
    windows.map((window) => glucoseApi.readings({ ...window, limit: 2016 })),
  );
  const byId = new Map<string, Reading>();
  for (const response of responses) {
    for (const reading of response.readings) byId.set(reading.id, reading);
  }
  return [...byId.values()].sort(
    (a, b) => new Date(a.measuredAt).getTime() - new Date(b.measuredAt).getTime(),
  );
}

async function load(): Promise<void> {
  loading.value = true;
  error.value = null;
  try {
    const end = new Date();
    const start = new Date();
    start.setDate(start.getDate() - (rangeDays.value - 1));
    start.setHours(0, 0, 0, 0);

    const [settingsRes, all] = await Promise.all([
      settingsApi.get(),
      fetchReadings(start.getTime(), end.getTime()),
    ]);

    unit.value = settingsRes.settings.glucoseUnit;
    ranges.value = settingsRes.settings.glucoseRanges;
    readings.value = all;
    startTs.value = start.getTime();
    endTs.value = end.getTime();
  } catch (err) {
    handleError(err);
  } finally {
    loading.value = false;
  }
}

onMounted(load);
watch(rangeDays, load);

async function syncNow(): Promise<void> {
  syncing.value = true;
  try {
    await glucoseApi.sync();
    await load();
  } catch (err) {
    handleError(err);
  } finally {
    syncing.value = false;
  }
}

function exportCsv(): void {
  const header = ['measured_at_utc', 'value_mg_dl', 'value_display', 'unit'];
  const rows = readings.value.map((reading) => [
    new Date(reading.measuredAt).toISOString(),
    String(reading.valueMgdl),
    formatGlucose(reading.valueMgdl, unit.value),
    glucoseUnitLabel(unit.value),
  ]);

  const escape = (value: string): string =>
    /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;

  const csv = [header, ...rows].map((row) => row.map(escape).join(',')).join('\r\n');
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `glicemate-report-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function printReport(): void {
  window.print();
}
</script>

<template>
  <div class="print-exact space-y-6">
    <PageHeader
      :eyebrow="t('nav.report')"
      :title="t('report.title')"
      :subtitle="periodLabel"
      :icon="BarChart3"
    >
      <template #actions>
        <div
          class="inline-flex rounded-xl border border-border bg-surface-muted/60 p-1 print:hidden"
          role="group"
          :aria-label="t('report.title')"
        >
          <button
            v-for="option in RANGE_OPTIONS"
            :key="option.days"
            type="button"
            class="rounded-lg px-3 py-1.5 text-xs font-medium transition-colors"
            :class="
              rangeDays === option.days
                ? 'bg-surface text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            "
            :aria-pressed="rangeDays === option.days"
            @click="rangeDays = option.days"
          >
            {{ t(option.labelKey) }}
          </button>
        </div>
        <Button size="sm" variant="outline" class="print:hidden" @click="printReport">
          <Printer class="h-4 w-4" />
          {{ t('report.print') }}
        </Button>
        <Button size="sm" class="print:hidden" :disabled="!hasData" @click="exportCsv">
          <Download class="h-4 w-4" />
          {{ t('report.exportCsv') }}
        </Button>
      </template>
    </PageHeader>

    <Alert v-if="error" variant="destructive">{{ error }}</Alert>

    <div v-if="loading" class="flex items-center gap-2 py-12 text-sm text-muted-foreground">
      <Loader2 class="h-4 w-4 animate-spin" /> {{ t('common.loading') }}
    </div>

    <Card v-else-if="!hasData" padding="lg">
      <EmptyState
        :icon="BarChart3"
        :title="t('report.empty')"
        :description="t('report.emptyHint')"
      >
        <Button :loading="syncing" @click="syncNow">
          {{ t('glucose.syncNow') }}
        </Button>
      </EmptyState>
    </Card>

    <template v-else>
      <section class="grid grid-cols-2 gap-3 xl:grid-cols-4 xl:gap-4">
        <StatCard
          :label="t('stats.average')"
          :value="formatGlucose(stats.average, unit)"
          :unit="glucoseUnitLabel(unit)"
          :icon="Gauge"
        />
        <StatCard
          :label="t('stats.timeInRange')"
          :value="`${Math.round(stats.timeInRange)}%`"
          :icon="Target"
          :tone="tirTone"
          :progress="stats.timeInRange"
        />
        <StatCard
          :label="t('stats.variability')"
          :value="`${Math.round(stats.cv)}%`"
          :icon="TrendingUp"
          :tone="stats.cv > 0 && stats.cv < 36 ? 'success' : 'warning'"
        />
        <StatCard
          :label="t('stats.gmi')"
          :value="`${stats.gmi.toFixed(1)}%`"
          :icon="LineChart"
        />
      </section>

      <Card padding="lg">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 class="text-base font-semibold">{{ t('report.profileTitle') }}</h2>
            <p class="mt-0.5 text-xs text-muted-foreground">{{ t('report.profileSubtitle') }}</p>
          </div>
          <div class="flex flex-wrap items-center gap-3 text-[0.6875rem] text-muted-foreground">
            <span class="inline-flex items-center gap-1.5">
              <span class="h-0.5 w-4 rounded-full bg-primary" />
              {{ t('report.median') }}
            </span>
            <span class="inline-flex items-center gap-1.5">
              <span class="h-2 w-4 rounded-sm bg-primary/20" />
              {{ t('report.iqr') }}
            </span>
            <span class="inline-flex items-center gap-1.5">
              <span class="h-2 w-4 rounded-sm bg-primary/10" />
              {{ t('report.p10p90') }}
            </span>
          </div>
        </div>
        <div class="mt-4">
          <DailyProfileChart
            :profile="profile"
            :ranges="ranges"
            :unit="unit"
            :height="300"
          />
        </div>
        <div class="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.6875rem] text-muted-foreground">
          <span class="inline-flex items-center gap-1.5">
            <span class="h-2 w-2 rounded-full bg-glucose-inRange" />
            {{ t('report.coverage', { percent: quality.coverage }) }}
          </span>
          <span>{{ t('quality.gapsLabel') }}: {{ t('quality.gaps', { count: quality.gaps }, quality.gaps) }}</span>
          <span class="num">{{ readings.length }} {{ t('day.readings').toLowerCase() }}</span>
        </div>
      </Card>

      <div class="grid gap-5 lg:grid-cols-[1.15fr_minmax(0,0.85fr)]">
        <Card padding="lg">
          <div class="flex items-center justify-between gap-3">
            <h2 class="text-base font-semibold">{{ t('report.tirTitle') }}</h2>
            <Badge variant="neutral">{{ rangeDays }} gg</Badge>
          </div>
          <div class="mt-5 flex h-2.5 overflow-hidden rounded-full bg-surface-muted">
            <span class="h-full bg-glucose-veryLow" :style="{ width: `${bandPercents.veryLow}%` }" />
            <span class="h-full bg-glucose-low" :style="{ width: `${bandPercents.low}%` }" />
            <span class="h-full bg-glucose-inRange" :style="{ width: `${bandPercents.inRange}%` }" />
            <span class="h-full bg-glucose-high" :style="{ width: `${bandPercents.high}%` }" />
            <span class="h-full bg-glucose-veryHigh" :style="{ width: `${bandPercents.veryHigh}%` }" />
          </div>
          <div class="mt-4 space-y-2 text-sm">
            <p class="flex items-center justify-between gap-3">
              <span class="inline-flex items-center gap-2">
                <span class="h-2 w-2 rounded-full bg-glucose-inRange" />
                {{ t('stats.timeInRange') }}
              </span>
              <span class="num font-medium">{{ Math.round(stats.timeInRange) }}%</span>
            </p>
            <p class="flex items-center justify-between gap-3">
              <span class="inline-flex items-center gap-2">
                <span class="h-2 w-2 rounded-full bg-glucose-low" />
                {{ t('glucose.bandLow') }} + {{ t('glucose.bandVeryLow') }}
              </span>
              <span class="num font-medium">{{ Math.round(stats.lowPercent) }}%</span>
            </p>
            <p class="flex items-center justify-between gap-3">
              <span class="inline-flex items-center gap-2">
                <span class="h-2 w-2 rounded-full bg-glucose-high" />
                {{ t('glucose.bandHigh') }} + {{ t('glucose.bandVeryHigh') }}
              </span>
              <span class="num font-medium">{{ Math.round(stats.highPercent) }}%</span>
            </p>
          </div>
          <p class="mt-4 text-xs leading-relaxed text-muted-foreground">
            {{ t('report.tirHint') }}
          </p>
        </Card>

        <Card padding="lg">
          <div class="flex items-center justify-between gap-3">
            <h2 class="text-base font-semibold">{{ t('report.dailyTitle') }}</h2>
            <Badge variant="neutral">{{ summaries.length }}</Badge>
          </div>
          <div class="mt-4 max-h-[22rem] overflow-auto">
            <table class="w-full text-left text-xs">
              <thead class="sticky top-0 bg-surface">
                <tr class="border-b border-border/70 text-muted-foreground">
                  <th class="py-2 pr-2 font-medium">{{ t('report.date') }}</th>
                  <th class="py-2 pr-2 text-right font-medium">{{ t('report.average') }}</th>
                  <th class="py-2 text-right font-medium">{{ t('report.tir') }}</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="day in summaries"
                  :key="day.key"
                  class="border-b border-border/40 last:border-0"
                >
                  <td class="py-2 pr-2">{{ formatDay(`${day.key}T12:00:00`, locale) }}</td>
                  <td class="num py-2 pr-2 text-right">
                    {{ formatGlucose(day.average, unit) }}
                  </td>
                  <td
                    class="num py-2 text-right font-medium"
                    :class="day.timeInRange >= 70 ? 'text-glucose-inRange' : 'text-glucose-high'"
                  >
                    {{ Math.round(day.timeInRange) }}%
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      <p class="print-hint text-[0.7rem] leading-relaxed text-muted-foreground">
        {{ t('report.disclaimer') }}
      </p>
    </template>
  </div>
</template>
