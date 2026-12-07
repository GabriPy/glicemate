<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import {
  Activity,
  BarChart3,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Droplet,
  FileText,
  Loader2,
  Plus,
  RefreshCw,
  Syringe,
  Utensils,
} from 'lucide-vue-next';
import Card from '@/components/ui/Card.vue';
import Button from '@/components/ui/Button.vue';
import Badge from '@/components/ui/Badge.vue';
import Alert from '@/components/ui/Alert.vue';
import PageHeader from '@/components/ui/PageHeader.vue';
import StatCard from '@/components/ui/StatCard.vue';
import EmptyState from '@/components/ui/EmptyState.vue';
import GlucoseChart from '@/components/GlucoseChart.vue';
import DataQualityCard from '@/components/DataQualityCard.vue';
import { glucoseApi, type ConnectionStatus, type Reading } from '@/api/glucose';
import { eventsApi, type TimelineItem } from '@/api/events';
import { devicesApi, type Device } from '@/api/devices';
import { settingsApi, type GlucoseRanges } from '@/api/settings';
import { ApiError } from '@/lib/api';
import { downsampleReadings } from '@/lib/downsample';
import { translateError } from '@/i18n';
import { computeGlucoseStats } from '@/lib/glucoseStats';
import {
  formatGlucose,
  glucoseUnitLabel,
  type GlucoseUnit,
} from '@/lib/glucose';
import { formatClock, formatRelative, formatWeekday } from '@/lib/format';
import EventBadge from '@/components/EventBadge.vue';
import type { ChartEvent } from '@/lib/chart';

const { t, locale } = useI18n();

function localDateInput(date: Date): string {
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 10);
}

const todayInput = localDateInput(new Date());
const selectedDate = ref(todayInput);
const loading = ref(true);
const syncing = ref(false);
const error = ref<string | null>(null);

const unit = ref<GlucoseUnit>('mg_dl');
const ranges = ref<GlucoseRanges>({ veryLow: 54, low: 70, high: 180, veryHigh: 250 });
const readings = ref<Reading[]>([]);
const timeline = ref<TimelineItem[]>([]);
const devices = ref<Device[]>([]);
const connection = ref<ConnectionStatus | null>(null);

const dayStart = computed(() => new Date(`${selectedDate.value}T00:00:00`).getTime());
const dayEnd = computed(() => new Date(`${selectedDate.value}T23:59:59.999`).getTime());
const dayStartIso = computed(() => new Date(dayStart.value).toISOString());
const dayEndIso = computed(() => new Date(dayEnd.value).toISOString());
const isToday = computed(() => selectedDate.value === todayInput);

const title = computed(() =>
  formatWeekday(new Date(`${selectedDate.value}T12:00:00`), locale.value),
);

const dayReadings = computed(() =>
  [...readings.value]
    .filter((reading) => {
      const time = new Date(reading.measuredAt).getTime();
      return time >= dayStart.value && time <= dayEnd.value;
    })
    .sort((a, b) => new Date(a.measuredAt).getTime() - new Date(b.measuredAt).getTime()),
);

const dayEvents = computed(() =>
  [...timeline.value]
    .filter((item) => {
      const time = new Date(item.at).getTime();
      return time >= dayStart.value && time <= dayEnd.value;
    })
    .sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime()),
);

const chartEvents = computed<ChartEvent[]>(() =>
  dayEvents.value.map((item) => ({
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

const chartReadings = computed(() => downsampleReadings(dayReadings.value, 600));

const stats = computed(() => computeGlucoseStats(dayReadings.value, ranges.value));
const insulinBolusTotal = computed(() =>
  dayEvents.value.reduce(
    (sum, item) =>
      sum +
      (item.type === 'insulin' && item.kind !== 'basal' ? (item.units ?? 0) : 0),
    0,
  ),
);
const insulinBasalTotal = computed(() =>
  dayEvents.value.reduce(
    (sum, item) =>
      sum +
      (item.type === 'insulin' && item.kind === 'basal' ? (item.units ?? 0) : 0),
    0,
  ),
);

const carbsTotal = computed(() =>
  dayEvents.value.reduce(
    (sum, item) => sum + (item.type === 'carbs' ? (item.grams ?? 0) : 0),
    0,
  ),
);

const activeDevices = computed(() =>
  devices.value
    .filter((device) => {
      const start = new Date(device.startedAt).getTime();
      const end = device.endedAt ? new Date(device.endedAt).getTime() : Infinity;
      return start <= dayEnd.value && end >= dayStart.value;
    })
    .sort((a, b) => (a.kind === 'sensor' ? -1 : 1) - (b.kind === 'sensor' ? -1 : 1)),
);

const activeSensor = computed(
  () =>
    activeDevices.value.find(
      (device) =>
        device.kind === 'sensor' &&
        (device.status === 'active' || device.status === 'expiring'),
    ) ?? null,
);

const qualityEnd = computed(() => Math.min(dayEnd.value, Date.now()));

const hasAnyData = computed(() => dayReadings.value.length > 0 || dayEvents.value.length > 0);

function eventTitle(item: TimelineItem): string {
  if (item.type === 'insulin') {
    return `${item.units ?? 0} ${t('events.unitsShort')} · ${t(
      `events.kind_${item.kind ?? 'bolus'}`,
    )}`;
  }
  if (item.type === 'carbs') return `${item.grams ?? 0} ${t('events.gramsShort')}`;
  return item.text ?? '';
}

function eventIcon(type: TimelineItem['type']) {
  if (type === 'insulin') return Droplet;
  if (type === 'carbs') return Utensils;
  return FileText;
}

const EVENT_STYLE: Record<TimelineItem['type'], string> = {
  insulin: 'bg-primary/10 text-primary',
  carbs: 'bg-accent/10 text-accent',
  note: 'bg-surface-muted text-muted-foreground',
};

const statusVariant = (status: Device['status']) => {
  if (status === 'active') return 'success' as const;
  if (status === 'expiring') return 'warning' as const;
  if (status === 'expired') return 'danger' as const;
  return 'neutral' as const;
};

function handleError(err: unknown): void {
  error.value =
    err instanceof ApiError ? translateError(err.code) : translateError('NETWORK_ERROR');
}

async function load(): Promise<void> {
  loading.value = true;
  error.value = null;
  try {
    const [settingsRes, readingsRes, timelineRes, devicesRes, connectionRes] = await Promise.all([
      settingsApi.get(),
      glucoseApi.readings({ from: dayStartIso.value, to: dayEndIso.value, limit: 2016 }),
      eventsApi.timeline({ from: dayStartIso.value, to: dayEndIso.value, limit: 1000 }),
      devicesApi.list({}),
      glucoseApi.getConnection(),
    ]);
    unit.value = settingsRes.settings.glucoseUnit;
    ranges.value = settingsRes.settings.glucoseRanges;
    readings.value = readingsRes.readings;
    timeline.value = timelineRes.items;
    devices.value = devicesRes.devices;
    connection.value = connectionRes.connection;
  } catch (err) {
    handleError(err);
  } finally {
    loading.value = false;
  }
}

onMounted(load);
watch(selectedDate, load);

function shiftDay(offset: number): void {
  const date = new Date(`${selectedDate.value}T12:00:00`);
  date.setDate(date.getDate() + offset);
  selectedDate.value = localDateInput(date);
}

function goToday(): void {
  selectedDate.value = todayInput;
}

async function syncNow(): Promise<void> {
  syncing.value = true;
  error.value = null;
  try {
    await glucoseApi.sync();
    await load();
  } catch (err) {
    handleError(err);
  } finally {
    syncing.value = false;
  }
}
</script>

<template>
  <div class="space-y-6">
    <PageHeader
      :eyebrow="t('nav.day')"
      :title="title"
      :subtitle="t('day.subtitle')"
      :icon="CalendarDays"
    >
      <template #actions>
        <div class="flex items-center gap-1 rounded-xl border border-border bg-surface p-1">
          <Button
            size="icon"
            variant="ghost"
            class="h-8 w-8"
            :aria-label="t('day.previous')"
            :title="t('day.previous')"
            @click="shiftDay(-1)"
          >
            <ChevronLeft class="h-4 w-4" />
          </Button>
          <input
            v-model="selectedDate"
            type="date"
            :max="todayInput"
            :aria-label="t('day.date')"
            class="h-8 rounded-lg border-0 bg-transparent px-1 text-sm text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <Button
            size="icon"
            variant="ghost"
            class="h-8 w-8"
            :aria-label="t('day.next')"
            :title="t('day.next')"
            :disabled="isToday"
            @click="shiftDay(1)"
          >
            <ChevronRight class="h-4 w-4" />
          </Button>
        </div>
        <Button v-if="!isToday" size="sm" variant="outline" @click="goToday">
          {{ t('day.today') }}
        </Button>
        <RouterLink
          to="/events"
          class="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-[0.8125rem] font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-primary/5"
        >
          <Plus class="h-4 w-4" />
          {{ t('day.addEvent') }}
        </RouterLink>
        <RouterLink
          to="/report"
          class="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-[0.8125rem] font-medium text-primary transition-colors hover:border-primary/40 hover:bg-primary/5"
        >
          <BarChart3 class="h-4 w-4" />
          {{ t('day.openReport') }}
        </RouterLink>
      </template>
    </PageHeader>

    <Alert v-if="error" variant="destructive">{{ error }}</Alert>

    <div v-if="loading" class="grid gap-5 lg:grid-cols-3">
      <div
        v-for="index in 3"
        :key="index"
        class="h-32 animate-pulse rounded-2xl border border-border/70 bg-surface-muted/60"
      />
    </div>

    <template v-else-if="!hasAnyData">
      <Card padding="lg">
        <EmptyState
          :icon="CalendarDays"
          :title="t('day.noData')"
          :description="t('day.noDataHint')"
        >
          <Button :loading="syncing" @click="syncNow">
            <RefreshCw class="h-4 w-4" />
            {{ t('glucose.syncNow') }}
          </Button>
        </EmptyState>
      </Card>
    </template>

    <template v-else>
      <section :aria-label="t('day.summary')" class="grid grid-cols-2 gap-3 xl:grid-cols-5 xl:gap-4">
        <StatCard
          :label="t('stats.timeInRange')"
          :value="stats.count ? `${Math.round(stats.timeInRange)}%` : '—'"
          :hint="t('stats.timeInRangeHint')"
          :icon="Activity"
          :tone="stats.timeInRange >= 70 ? 'success' : 'warning'"
          :progress="stats.timeInRange"
        />
        <StatCard
          :label="t('stats.average')"
          :value="stats.count ? formatGlucose(stats.average, unit) : '—'"
          :unit="glucoseUnitLabel(unit)"
          :hint="stats.count ? `${stats.count} ${t('day.readings').toLowerCase()}` : undefined"
          :icon="Activity"
        />
        <StatCard
          :label="t('day.insulinBolus')"
          :value="insulinBolusTotal.toFixed(1).replace('.0', '')"
          :unit="t('events.unitsShort')"
          :icon="Droplet"
        />
        <StatCard
          :label="t('day.insulinBasal')"
          :value="insulinBasalTotal.toFixed(1).replace('.0', '')"
          :unit="t('events.unitsShort')"
          :icon="Syringe"
        />
        <StatCard
          :label="t('day.carbsTotal')"
          :value="String(carbsTotal)"
          :unit="t('events.gramsShort')"
          :icon="Utensils"
        />
      </section>

      <Card padding="lg">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 class="text-base font-semibold">{{ t('day.chartTitle') }}</h2>
            <p class="mt-0.5 text-xs text-muted-foreground">{{ t('day.chartSubtitle') }}</p>
          </div>
          <Badge variant="neutral">{{ t('glucose.range24h') }}</Badge>
        </div>
        <div class="mt-4">
          <GlucoseChart
            :readings="chartReadings"
            :ranges="ranges"
            :unit="unit"
            :window-hours="null"
            :domain-start="dayStartIso"
            :domain-end="dayEndIso"
            :events="chartEvents"
            :height="330"
          />
        </div>
        <div class="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-[0.6875rem] text-muted-foreground">
          <span class="inline-flex items-center gap-1.5">
            <span class="h-0.5 w-4 rounded-full bg-glucose-inRange" />
            {{ t('chart.target') }}
          </span>
          <span class="inline-flex items-center gap-1.5">
            <span class="h-0.5 w-4 rounded-full bg-gradient-to-r from-glucose-high to-glucose-veryLow" />
            {{ t('chart.outOfRange') }}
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
          <span class="ml-auto num">{{ stats.count }} {{ t('day.readings').toLowerCase() }}</span>
        </div>
      </Card>

      <div class="grid gap-5 lg:grid-cols-[1.25fr_minmax(0,0.9fr)]">
        <Card padding="lg">
          <div class="flex items-center justify-between gap-3">
            <h2 class="text-base font-semibold">{{ t('day.events') }}</h2>
            <Badge variant="neutral">{{ dayEvents.length }}</Badge>
          </div>
          <p v-if="!dayEvents.length" class="mt-6 text-sm text-muted-foreground">
            {{ t('day.noEvents') }}
          </p>
          <ul v-else class="mt-4 divide-y divide-border/70">
            <li
              v-for="item in dayEvents"
              :key="`${item.type}-${item.id}`"
              class="flex items-start gap-3 py-3"
            >
              <span
                class="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                :class="EVENT_STYLE[item.type]"
              >
                <component :is="eventIcon(item.type)" class="h-4 w-4" />
              </span>
              <div class="min-w-0 flex-1">
                <p class="text-sm font-medium">{{ eventTitle(item) }}</p>
                <p class="mt-0.5 text-xs text-muted-foreground">
                  {{ formatClock(item.at, locale) }}
                  <template v-if="item.note"> · {{ item.note }}</template>
                </p>
              </div>
              <Badge size="sm" variant="neutral">{{ t(`events.tab_${item.type}`) }}</Badge>
            </li>
          </ul>
        </Card>

        <div class="space-y-5">
          <DataQualityCard
            :readings="dayReadings"
            :window-start="dayStart"
            :window-end="qualityEnd"
            :sensor="activeSensor"
            :last-sync-at="connection?.lastSyncAt ?? null"
          />

          <Card padding="lg">
            <div class="flex items-center gap-2">
              <span
                class="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary"
              >
                <Syringe class="h-4 w-4" />
              </span>
              <h2 class="text-base font-semibold">{{ t('day.devices') }}</h2>
            </div>
            <p v-if="!activeDevices.length" class="mt-4 text-sm text-muted-foreground">
              {{ t('day.noDevices') }}
            </p>
            <ul v-else class="mt-4 space-y-2">
              <li
                v-for="device in activeDevices"
                :key="device.id"
                class="flex items-center justify-between gap-3 rounded-xl border border-border/70 p-3 text-sm"
              >
                <div class="min-w-0">
                  <p class="truncate font-medium">
                    {{ device.label || t(`devices.tab_${device.kind}`) }}
                  </p>
                  <p class="mt-0.5 text-xs text-muted-foreground">
                    {{ t(`devices.status_${device.status}`) }}
                    <template v-if="device.status === 'active' || device.status === 'expiring'">
                      · {{ t('devices.daysLeft', { count: device.daysLeft }, device.daysLeft) }}
                    </template>
                  </p>
                </div>
                <Badge size="sm" :variant="statusVariant(device.status)">
                  {{ t(`devices.tab_${device.kind}`) }}
                </Badge>
              </li>
            </ul>
          </Card>
        </div>
      </div>

      <p class="text-[0.7rem] leading-relaxed text-muted-foreground">
        {{ t('glucose.lastSync') }}: {{ connection?.lastSyncAt ? formatRelative(connection.lastSyncAt, locale) : t('glucose.never') }}
      </p>
    </template>
  </div>
</template>
