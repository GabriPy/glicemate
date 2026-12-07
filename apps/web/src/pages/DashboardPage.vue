<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  BookOpen,
  Check,
  ChevronRight,
  Droplet,
  Gauge,
  Info,
  LineChart,
  Link2,
  Minus,
  NotebookPen,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  Unlink,
  Utensils,
  X,
} from 'lucide-vue-next';
import Card from '@/components/ui/Card.vue';
import Button from '@/components/ui/Button.vue';
import Input from '@/components/ui/Input.vue';
import Label from '@/components/ui/Label.vue';
import Alert from '@/components/ui/Alert.vue';
import Badge from '@/components/ui/Badge.vue';
import PageHeader from '@/components/ui/PageHeader.vue';
import StatCard from '@/components/ui/StatCard.vue';
import EmptyState from '@/components/ui/EmptyState.vue';
import GlucoseChart from '@/components/GlucoseChart.vue';
import { useAuthStore } from '@/stores/auth';
import { authApi } from '@/api/auth';
import { settingsApi, type GlucoseRanges, type SetupState } from '@/api/settings';
import {
  fetchReadingsWindow,
  glucoseApi,
  type ConnectionStatus,
  type GlucoseBand,
  type Reading,
} from '@/api/glucose';
import { eventsApi, type TimelineItem } from '@/api/events';
import { ApiError } from '@/lib/api';
import { translateError } from '@/i18n';
import { APP_NAME } from '@/lib/branding';
import { downsampleReadings } from '@/lib/downsample';
import {
  bandBadgeVariant,
  bandLabelKey,
  bandTextClass,
  classifyGlucose,
  formatGlucose,
  fromMgdl,
  glucoseUnitLabel,
  type GlucoseUnit,
} from '@/lib/glucose';
import { computeGlucoseStats } from '@/lib/glucoseStats';
import { computeDataQuality } from '@/lib/dataQuality';
import { formatClock, formatRelative, formatWeekday } from '@/lib/format';
import { createDemoReadings, DEMO_RANGES } from '@/lib/demo';
import EventBadge from '@/components/EventBadge.vue';
import type { ChartEvent } from '@/lib/chart';

const auth = useAuthStore();
const { t, locale } = useI18n();

const POLL_MS = 60_000;

const RANGE_OPTIONS = [
  { hours: 3, labelKey: 'glucose.range3h' },
  { hours: 6, labelKey: 'glucose.range6h' },
  { hours: 12, labelKey: 'glucose.range12h' },
  { hours: 24, labelKey: 'glucose.range24h' },
] as const;

const name = computed(
  () => auth.user?.displayName || auth.user?.username || auth.user?.email || '',
);
const showVerify = computed(() => auth.isAuthenticated && !auth.isEmailVerified);

const loading = ref(true);
const error = ref<string | null>(null);
const notice = ref<string | null>(null);
const unit = ref<GlucoseUnit>('mg_dl');
const ranges = ref<GlucoseRanges>({ veryLow: 54, low: 70, high: 180, veryHigh: 250 });
const status = ref<ConnectionStatus | null>(null);
const setupState = ref<SetupState | null>(null);
const route = useRoute();
const router = useRouter();

const readings = ref<Reading[]>([]);
const timeline = ref<TimelineItem[]>([]);
const windowHours = ref<number>(24);
const now = ref(Date.now());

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

const demoReadings = createDemoReadings(24, 15);

let pollTimer: ReturnType<typeof setInterval> | null = null;

const isConnected = computed(() => status.value?.connected === true);
const forceSetup = computed(() => route.query.setup === '1');
const setupVisible = computed(
  () =>
    !loading.value &&
    isConnected.value &&
    setupState.value !== null &&
    (forceSetup.value ||
      (!setupState.value.dismissedAt && !setupState.value.completed)),
);

async function loadSetup(): Promise<void> {
  try {
    setupState.value = await settingsApi.setup();
  } catch {
    setupState.value = null;
  }
}

async function dismissSetup(): Promise<void> {
  try {
    setupState.value = await settingsApi.dismissSetup();
    if (forceSetup.value) {
      await router.replace({ path: route.path, query: {} });
    }
  } catch (err) {
    error.value =
      err instanceof ApiError ? translateError(err.code) : translateError('NETWORK_ERROR');
  }
}

const chronological = computed(() =>
  [...readings.value].sort(
    (a, b) => new Date(a.measuredAt).getTime() - new Date(b.measuredAt).getTime(),
  ),
);

const latest = computed<Reading | null>(() => chronological.value.at(-1) ?? null);
const previous = computed<Reading | null>(() => chronological.value.at(-2) ?? null);
const latestBand = computed<GlucoseBand>(() =>
  latest.value ? classifyGlucose(latest.value.valueMgdl, ranges.value) : 'in_range',
);

const deltaMgdl = computed<number | null>(() =>
  latest.value && previous.value ? latest.value.valueMgdl - previous.value.valueMgdl : null,
);

const deltaText = computed<string | null>(() => {
  if (deltaMgdl.value === null) return null;
  const value = fromMgdl(deltaMgdl.value, unit.value);
  const rounded = unit.value === 'mmol_l' ? value.toFixed(1) : String(Math.round(value));
  return `${value > 0 ? '+' : ''}${rounded}`;
});

const latestRelative = computed(() =>
  latest.value ? formatRelative(latest.value.measuredAt, locale.value, now.value) : '',
);

const trendIcon = computed(() => {
  if (deltaMgdl.value === null) return Minus;
  if (deltaMgdl.value > 0) return ArrowUpRight;
  if (deltaMgdl.value < 0) return ArrowDownRight;
  return Minus;
});

const windowReadings = computed(() => {
  const end = now.value;
  const start = end - windowHours.value * 3_600_000;
  return chronological.value.filter((reading) => {
    const time = new Date(reading.measuredAt).getTime();
    return time >= start && time <= end;
  });
});

const chartReadings = computed(() => downsampleReadings(chronological.value, 600));

const sparkReadings = computed(() => {
  const end = now.value;
  const start = end - 3 * 3_600_000;
  return chronological.value.filter((reading) => {    const time = new Date(reading.measuredAt).getTime();
    return time >= start && time <= end;
  });
});

const stats = computed(() => computeGlucoseStats(windowReadings.value, ranges.value));

const dataQuality = computed(() =>
  computeDataQuality(chronological.value, now.value - 24 * 3_600_000, now.value),
);

const chartEvents = computed<ChartEvent[]>(() =>
  timeline.value.map((item) => ({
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

const recentReadings = computed(() =>  [...readings.value]
    .sort((a, b) => new Date(b.measuredAt).getTime() - new Date(a.measuredAt).getTime())
    .slice(0, 8),
);

const lastSyncRelative = computed(() =>
  status.value?.lastSyncAt
    ? formatRelative(status.value.lastSyncAt, locale.value, now.value)
    : t('glucose.never'),
);

const lastSyncOk = computed(() => status.value?.lastSyncStatus === 'ok');

const tirTone = computed<'success' | 'warning' | 'danger'>(() => {
  if (stats.value.timeInRange >= 70) return 'success';
  if (stats.value.timeInRange >= 50) return 'warning';
  return 'danger';
});

const cvTone = computed<'success' | 'warning'>(() =>
  stats.value.cv > 0 && stats.value.cv < 36 ? 'success' : 'warning',
);

const insight = computed<{ text: string; tone: 'success' | 'warning' } | null>(() => {
  if (stats.value.count === 0) return null;
  const tir = Math.round(stats.value.timeInRange);
  if (tir >= 70) {
    return { text: t('dashboard.insightGood', { percent: tir }), tone: 'success' };
  }
  if (stats.value.lowPercent >= stats.value.highPercent) {
    return {
      text: t('dashboard.insightLow', { percent: Math.round(stats.value.lowPercent) }),
      tone: 'warning',
    };
  }
  return {
    text: t('dashboard.insightHigh', { percent: Math.round(stats.value.highPercent) }),
    tone: 'warning',
  };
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

const bandLegend = computed(() => [
  {
    key: 'veryLow',
    labelKey: 'glucose.bandVeryLow',
    color: 'bg-glucose-veryLow',
    value: bandPercents.value.veryLow,
  },
  {
    key: 'low',
    labelKey: 'glucose.bandLow',
    color: 'bg-glucose-low',
    value: bandPercents.value.low,
  },
  {
    key: 'inRange',
    labelKey: 'glucose.bandInRange',
    color: 'bg-glucose-inRange',
    value: bandPercents.value.inRange,
  },
  {
    key: 'high',
    labelKey: 'glucose.bandHigh',
    color: 'bg-glucose-high',
    value: bandPercents.value.high,
  },
  {
    key: 'veryHigh',
    labelKey: 'glucose.bandVeryHigh',
    color: 'bg-glucose-veryHigh',
    value: bandPercents.value.veryHigh,
  },
]);

const quickActions = [
  {
    to: '/events?type=insulin',
    labelKey: 'dashboard.addInsulin',
    icon: Droplet,
    iconClass: 'bg-primary/10 text-primary',
  },
  {
    to: '/events?type=carbs',
    labelKey: 'dashboard.addCarbs',
    icon: Utensils,
    iconClass: 'bg-accent/10 text-accent',
  },
  {
    to: '/events?type=note',
    labelKey: 'dashboard.addNote',
    icon: NotebookPen,
    iconClass: 'bg-surface-muted text-muted-foreground',
  },
] as const;

function bandLabel(band: GlucoseBand): string {
  return t(`glucose.${bandLabelKey(band)}`);
}

function handleError(err: unknown): void {
  if (err instanceof ApiError) error.value = translateError(err.code);
  else error.value = translateError('NETWORK_ERROR');
}

function percentLabel(value: number): string {
  return `${Math.round(value)}%`;
}

async function loadData(): Promise<void> {
  try {
    const [settingsRes, connRes] = await Promise.all([
      settingsApi.get(),
      glucoseApi.getConnection(),
    ]);
    unit.value = settingsRes.settings.glucoseUnit;
    ranges.value = settingsRes.settings.glucoseRanges;
    status.value = connRes.connection;

    if (connRes.connection.connected) {
      const windowEnd = new Date();
      const windowStart = new Date(windowEnd.getTime() - 24 * 3_600_000);
      const [readingsData, timelineRes] = await Promise.all([
        fetchReadingsWindow(windowStart.toISOString(), windowEnd.toISOString()),
        eventsApi.timeline({ limit: 100 }),
      ]);
      readings.value = readingsData;
      timeline.value = timelineRes.items;
    } else {
      readings.value = [];
      timeline.value = [];
    }
  } catch (err) {
    handleError(err);
  }
}

onMounted(async () => {
  await loadData();
  loading.value = false;
  void loadSetup();
  pollTimer = setInterval(() => {
    now.value = Date.now();
    if (isConnected.value && !connecting.value && !syncing.value) void loadData();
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
    now.value = Date.now();
    await loadData();
    notice.value =
      res.sync.inserted && res.sync.inserted > 0
        ? t('glucose.syncedCount', { count: res.sync.inserted }, res.sync.inserted)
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
    readings.value = [];
    timeline.value = [];
    await loadData();
  } catch (err) {
    handleError(err);
  }
}
</script>

<template>
  <div class="space-y-6">
    <PageHeader
      :eyebrow="formatWeekday(now, locale)"
      :title="t('dashboard.greeting', { name })"
      :subtitle="t('dashboard.subtitle')"
    >
      <template #actions>
        <Badge v-if="isConnected" variant="success" dot class="hidden sm:inline-flex">
          {{ t('glucose.connected') }}
        </Badge>
        <Button
          v-if="isConnected"
          size="sm"
          variant="outline"
          :loading="syncing"
          @click="syncNow"
        >
          <RefreshCw class="h-4 w-4" />
          {{ t('glucose.syncNow') }}
        </Button>
        <Button
          v-if="isConnected"
          size="icon"
          variant="ghost"
          :aria-label="t('glucose.disconnect')"
          :title="t('glucose.disconnect')"
          @click="disconnect"
        >
          <Unlink class="h-4 w-4" />
        </Button>
      </template>
    </PageHeader>

    <Alert v-if="showVerify" variant="warning" class="flex-col sm:flex-row sm:items-center">
      <template #icon>
        <AlertTriangle class="mt-0.5 h-4 w-4 shrink-0 text-glucose-high" />
      </template>
      <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <span>{{ t('dashboard.emailNotVerified') }}</span>
        <Button size="sm" variant="outline" :loading="resending" @click="resend">
          <Send class="h-4 w-4" />
          {{ t('dashboard.resendLink') }}
        </Button>
      </div>
    </Alert>
    <Alert v-if="resent" variant="info">{{ t('auth.resendDone') }}</Alert>
    <Alert v-if="error" variant="destructive">{{ error }}</Alert>
    <Alert v-if="notice" variant="success">{{ notice }}</Alert>

    <Card
      v-if="setupVisible && setupState"
      padding="lg"
      class="border-primary/15 bg-primary/[0.03]"
    >
      <div class="flex items-start justify-between gap-3">
        <div>
          <div class="flex flex-wrap items-center gap-2">
            <p class="eyebrow">{{ t('dashboard.setupEyebrow') }}</p>
            <Badge variant="primary" size="sm">
              {{ setupState.completedCount }}/{{ setupState.total }}
            </Badge>
          </div>
          <h2 class="mt-1 text-base font-semibold">{{ t('dashboard.setupTitle') }}</h2>
          <p class="mt-1 text-xs text-muted-foreground">
            {{
              setupState.completed
                ? t('dashboard.setupAllDone')
                : t('dashboard.setupText')
            }}
          </p>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          :aria-label="t('dashboard.setupDismiss')"
          @click="dismissSetup"
        >
          <X class="h-4 w-4" />
        </Button>
      </div>
      <div class="mt-4 grid gap-2 sm:grid-cols-3">
        <RouterLink
          to="/settings#ranges"
          class="flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-medium transition-colors"
          :class="
            setupState.steps.ranges
              ? 'border-glucose-inRange/30 bg-glucose-inRange/[0.06]'
              : 'border-border/70 bg-surface hover:border-primary/30'
          "
        >
          <Target
            class="h-4 w-4"
            :class="setupState.steps.ranges ? 'text-glucose-inRange' : 'text-primary'"
          />
          {{ t('dashboard.setupRanges') }}
          <Check
            v-if="setupState.steps.ranges"
            class="ml-auto h-3.5 w-3.5 text-glucose-inRange"
          />
          <ChevronRight v-else class="ml-auto h-3.5 w-3.5 text-muted-foreground" />
        </RouterLink>
        <RouterLink
          to="/settings#sharing"
          class="flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-medium transition-colors"
          :class="
            setupState.steps.caregiver
              ? 'border-glucose-inRange/30 bg-glucose-inRange/[0.06]'
              : 'border-border/70 bg-surface hover:border-primary/30'
          "
        >
          <Link2
            class="h-4 w-4"
            :class="setupState.steps.caregiver ? 'text-glucose-inRange' : 'text-primary'"
          />
          {{ t('dashboard.setupCaregiver') }}
          <Check
            v-if="setupState.steps.caregiver"
            class="ml-auto h-3.5 w-3.5 text-glucose-inRange"
          />
          <ChevronRight v-else class="ml-auto h-3.5 w-3.5 text-muted-foreground" />
        </RouterLink>
        <RouterLink
          to="/devices"
          class="flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-medium transition-colors"
          :class="
            setupState.steps.device
              ? 'border-glucose-inRange/30 bg-glucose-inRange/[0.06]'
              : 'border-border/70 bg-surface hover:border-primary/30'
          "
        >
          <NotebookPen
            class="h-4 w-4"
            :class="setupState.steps.device ? 'text-glucose-inRange' : 'text-primary'"
          />
          {{ t('dashboard.setupDevice') }}
          <Check
            v-if="setupState.steps.device"
            class="ml-auto h-3.5 w-3.5 text-glucose-inRange"
          />
          <ChevronRight v-else class="ml-auto h-3.5 w-3.5 text-muted-foreground" />
        </RouterLink>
      </div>
    </Card>

    <!-- Caricamento -->
    <div v-if="loading" class="grid gap-5 lg:grid-cols-3">
      <div
        v-for="index in 3"
        :key="index"
        class="h-40 animate-pulse rounded-2xl border border-border/70 bg-surface-muted/60"
      />
    </div>

    <!-- Non connesso: onboarding -->
    <template v-else-if="!isConnected">
      <div class="grid items-start gap-8 lg:grid-cols-[1fr_1.05fr]">
        <div class="lg:sticky lg:top-24">
          <Badge variant="primary">{{ t('dashboard.onboardingEyebrow') }}</Badge>
          <h2 class="font-display mt-4 text-3xl leading-tight tracking-tight sm:text-4xl">
            {{ t('dashboard.onboardingTitle') }}
          </h2>
          <p class="mt-4 max-w-md text-sm leading-relaxed text-muted-foreground">
            {{ t('dashboard.onboardingText') }}
          </p>
          <ul class="mt-6 space-y-3">
            <li
              v-for="point in [
                'dashboard.onboardingPoint1',
                'dashboard.onboardingPoint2',
                'dashboard.onboardingPoint3',
              ]"
              :key="point"
              class="flex items-start gap-3 text-sm"
            >
              <span
                class="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary"
              >
                <ShieldCheck class="h-3 w-3" />
              </span>
              {{ t(point) }}
            </li>
          </ul>
          <div
            class="mt-7 flex max-w-md items-start gap-3 rounded-xl border border-border/70 bg-surface-muted/60 p-4 text-xs leading-relaxed text-muted-foreground"
          >
            <Link2 class="mt-0.5 h-4 w-4 shrink-0" />
            <p>{{ t('glucose.connectSubtitle') }}</p>
          </div>
        </div>

        <Card padding="lg">
          <div class="flex items-center gap-3">
            <span
              class="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary"
            >
              <Link2 class="h-5 w-5" />
            </span>
            <div>
              <h3 class="text-base font-semibold">{{ t('dashboard.formTitle') }}</h3>
              <p class="text-xs text-muted-foreground">{{ t('glucose.connectSubtitle') }}</p>
            </div>
          </div>

          <RouterLink
            to="/guide#libre"
            class="mt-4 inline-flex items-start gap-1.5 text-xs font-medium text-primary hover:underline"
          >
            <BookOpen class="mt-0.5 h-3.5 w-3.5 shrink-0" />
            {{ t('glucose.libreGuide') }}
          </RouterLink>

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

            <button
              type="button"
              class="text-xs font-medium text-primary hover:underline"
              @click="authMode = authMode === 'token' ? 'basic' : 'token'"
            >
              {{ authMode === 'token' ? t('glucose.useBasicAuth') : t('glucose.useToken') }}
            </button>

            <template v-if="authMode === 'token'">
              <div class="space-y-2">
                <Label for="token">{{ t('glucose.token') }}</Label>
                <Input id="token" v-model="token" type="password" autocomplete="off" />
                <p class="text-xs text-muted-foreground">{{ t('glucose.tokenHint') }}</p>
              </div>
              <div class="space-y-2">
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
            </template>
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

            <Button type="submit" class="w-full" :loading="connecting">
              {{ t('glucose.connect') }}
              <ChevronRight class="h-4 w-4" />
            </Button>
          </form>
        </Card>
      </div>

      <Card padding="lg" class="min-w-0 overflow-hidden">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p class="text-sm font-medium">{{ t('dashboard.previewLabel') }}</p>
            <p class="text-xs text-muted-foreground">
              {{ t('glucose.chartSubtitle') }}
            </p>
          </div>
          <Badge variant="neutral">{{ t('landing.previewBadge') }}</Badge>
        </div>
        <div class="mt-4">
          <GlucoseChart
            :readings="demoReadings"
            :ranges="DEMO_RANGES"
            unit="mg_dl"
            :window-hours="24"
            :height="240"
            :interactive="false"
          />
        </div>
      </Card>
    </template>

    <!-- Connesso ma senza letture -->
    <Card v-else-if="!readings.length" padding="lg">
      <EmptyState
        :icon="Activity"
        :title="t('dashboard.noReadingsTitle')"
        :description="t('dashboard.noReadingsText')"
      >
        <Button :loading="syncing" @click="syncNow">
          <RefreshCw class="h-4 w-4" />
          {{ t('glucose.syncNow') }}
        </Button>
      </EmptyState>
    </Card>

    <!-- Dashboard -->
    <template v-else>
      <div class="grid gap-5 xl:grid-cols-[minmax(0,21rem)_minmax(0,1fr)]">
        <!-- Ultima lettura -->
        <Card padding="lg" class="min-w-0 overflow-hidden">
          <div class="flex items-center justify-between gap-3">
            <p class="text-sm font-medium text-muted-foreground">{{ t('glucose.latest') }}</p>
            <Badge :variant="bandBadgeVariant(latestBand)" dot>
              {{ bandLabel(latestBand) }}
            </Badge>
          </div>

          <template v-if="latest">
            <div class="mt-4 flex items-end gap-2">
              <span
                class="num text-6xl font-semibold leading-none tracking-tight"
                :class="bandTextClass(latestBand)"
              >
                {{ formatGlucose(latest.valueMgdl, unit) }}
              </span>
              <span class="mb-1.5 text-base font-medium text-muted-foreground">
                {{ glucoseUnitLabel(unit) }}
              </span>
            </div>
            <p class="mt-2 text-xs text-muted-foreground">
              {{ latestRelative }}
            </p>

            <div class="mt-4 flex items-center gap-2 text-sm">
              <span
                class="inline-flex items-center gap-1 rounded-lg bg-surface-muted px-2 py-1 text-xs font-medium"
              >
                <component :is="trendIcon" class="h-3.5 w-3.5" />
                <span v-if="deltaText" class="num">{{ deltaText }}</span>
                <span v-else>—</span>
                {{ glucoseUnitLabel(unit) }}
              </span>
              <span class="text-xs text-muted-foreground">
                {{ t('glucose.vsPrevious') }}
              </span>
            </div>

            <div class="mt-5 flex items-center justify-between gap-2">
              <p class="text-[0.6875rem] font-medium text-muted-foreground">
                {{ t('glucose.last3h') }}
              </p>
              <span class="text-[0.65rem] text-muted-foreground/70">
                {{ t('dashboard.miniTrend') }}
              </span>
            </div>

            <div class="mt-2">
              <GlucoseChart
                :readings="sparkReadings"
                :ranges="ranges"
                :unit="unit"
                :window-hours="3"
                :height="72"
                variant="spark"
                :interactive="false"
              />
            </div>

            <dl class="mt-5 grid grid-cols-2 gap-3 border-t border-border/70 pt-4 text-xs">
              <div>
                <dt class="text-muted-foreground">{{ t('glucose.target') }}</dt>
                <dd class="num mt-0.5 font-medium">
                  {{ formatGlucose(ranges.low, unit) }}–{{ formatGlucose(ranges.high, unit) }}
                  {{ glucoseUnitLabel(unit) }}
                </dd>
              </div>
              <div>
                <dt class="text-muted-foreground">{{ t('glucose.lastSync') }}</dt>
                <dd class="mt-0.5 flex items-center gap-1.5 font-medium">
                  <span
                    class="h-1.5 w-1.5 rounded-full"
                    :class="lastSyncOk ? 'bg-glucose-inRange' : 'bg-glucose-veryLow'"
                  />
                  {{ lastSyncRelative }}
                </dd>
              </div>
            </dl>
            <p
              v-if="status?.lastSyncError"
              class="mt-3 rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive"
            >
              {{ t('glucose.syncErrorShort') }}:
              <span class="break-words">{{ status.lastSyncError }}</span>
            </p>
          </template>

          <EmptyState
            v-else
            :icon="Activity"
            :title="t('dashboard.noReadingsTitle')"
            :description="t('dashboard.noReadingsText')"
          >
            <Button size="sm" :loading="syncing" @click="syncNow">
              <RefreshCw class="h-4 w-4" />
              {{ t('glucose.syncNow') }}
            </Button>
          </EmptyState>
        </Card>

        <!-- Grafico -->
        <Card padding="lg" class="min-w-0">
          <div class="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 class="text-base font-semibold">{{ t('glucose.chartTitle') }}</h2>
              <p class="mt-0.5 text-xs text-muted-foreground">
                {{ t('glucose.chartSubtitle') }}
              </p>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <RouterLink
                to="/guide"
                class="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
                :title="t('nav.guide')"
                :aria-label="t('nav.guide')"
              >
                <Info class="h-4 w-4" />
              </RouterLink>
              <RouterLink
                to="/report"
                class="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-primary transition-colors hover:bg-primary/5"
              >
                <BarChart3 class="h-3.5 w-3.5" />
                {{ t('nav.report') }}
              </RouterLink>
              <div
                class="inline-flex rounded-xl border border-border bg-surface-muted/60 p-1"
                role="group"
                :aria-label="t('glucose.chartTitle')"
              >
                <button
                  v-for="option in RANGE_OPTIONS"
                  :key="option.hours"
                  type="button"
                  class="rounded-lg px-3 py-1.5 text-xs font-medium transition-colors"
                  :class="
                    windowHours === option.hours
                      ? 'bg-surface text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  "
                  :aria-pressed="windowHours === option.hours"
                  @click="windowHours = option.hours"
                >
                  {{ t(option.labelKey) }}
                </button>
              </div>
            </div>
          </div>

          <div class="mt-4">
            <GlucoseChart
              :readings="chartReadings"
              :ranges="ranges"
              :unit="unit"
              :window-hours="windowHours"
              :events="chartEvents"
              :height="300"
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
            <span class="ml-auto flex flex-wrap items-center gap-x-3 gap-y-1 num">
              <span>
                {{ t('dashboard.readingsCount', { count: windowReadings.length }, windowReadings.length) }}
              </span>
              <span class="inline-flex items-center gap-1.5">
                <span
                  class="h-1.5 w-1.5 rounded-full"
                  :class="dataQuality.coverage >= 90 ? 'bg-glucose-inRange' : 'bg-glucose-high'"
                />
                {{ t('quality.coverage') }} {{ dataQuality.coverage }}%
              </span>
              <span v-if="dataQuality.gaps" class="text-glucose-high">
                {{ t('quality.gaps', { count: dataQuality.gaps }, dataQuality.gaps) }}
              </span>
            </span>
          </div>
        </Card>
      </div>

      <!-- Statistiche -->
      <section :aria-label="t('dashboard.statsLabel')" class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          :label="t('stats.average')"
          :value="stats.count ? formatGlucose(stats.average, unit) : '—'"
          :unit="glucoseUnitLabel(unit)"
          :hint="t('stats.averageHint')"
          :icon="Gauge"
        />
        <StatCard
          :label="t('stats.timeInRange')"
          :value="stats.count ? percentLabel(stats.timeInRange) : '—'"
          :hint="t('stats.timeInRangeHint')"
          :icon="Target"
          :tone="tirTone"
          :progress="stats.count ? stats.timeInRange : 0"
        />
        <StatCard
          :label="t('stats.variability')"
          :value="stats.count ? percentLabel(stats.cv) : '—'"
          :hint="t('stats.variabilityHint')"
          :icon="TrendingUp"
          :tone="cvTone"
        />
        <StatCard
          :label="t('stats.gmi')"
          :value="stats.count ? `${stats.gmi.toFixed(1)}%` : '—'"
          :hint="t('stats.gmiHint')"
          :icon="LineChart"
        />
      </section>

      <div class="grid gap-5 lg:grid-cols-[1.35fr_minmax(0,0.9fr)]">
        <!-- Letture recenti -->
        <Card padding="lg">
          <div class="flex items-center justify-between gap-3">
            <h2 class="text-base font-semibold">{{ t('glucose.recent') }}</h2>
            <RouterLink
              to="/events"
              class="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              {{ t('dashboard.viewLog') }}
              <ChevronRight class="h-3.5 w-3.5" />
            </RouterLink>
          </div>
          <ul class="mt-4 divide-y divide-border/70">
            <li
              v-for="reading in recentReadings"
              :key="reading.id"
              class="flex items-center gap-3 py-2.5 text-sm"
            >
              <span
                class="h-2 w-2 shrink-0 rounded-full"
                :class="{
                  'bg-glucose-inRange': classifyGlucose(reading.valueMgdl, ranges) === 'in_range',
                  'bg-glucose-high': ['low', 'high'].includes(
                    classifyGlucose(reading.valueMgdl, ranges),
                  ),
                  'bg-glucose-veryLow': ['very_low', 'very_high'].includes(
                    classifyGlucose(reading.valueMgdl, ranges),
                  ),
                }"
              />
              <span class="num w-12 text-xs text-muted-foreground">
                {{ formatClock(reading.measuredAt, locale) }}
              </span>
              <span class="num font-medium">
                {{ formatGlucose(reading.valueMgdl, unit) }}
              </span>
              <span class="text-xs text-muted-foreground">{{ glucoseUnitLabel(unit) }}</span>
              <Badge
                class="ml-auto"
                size="sm"
                :variant="bandBadgeVariant(classifyGlucose(reading.valueMgdl, ranges))"
              >
                {{ bandLabel(classifyGlucose(reading.valueMgdl, ranges)) }}
              </Badge>
            </li>
          </ul>
        </Card>

        <div class="space-y-5">
          <!-- Insight -->
          <Card padding="lg">
            <div class="flex items-center gap-2 text-sm font-semibold">
              <Sparkles
                class="h-4 w-4"
                :class="insight?.tone === 'warning' ? 'text-glucose-high' : 'text-primary'"
              />
              {{ t('dashboard.insightsTitle') }}
            </div>
            <p v-if="insight" class="mt-3 text-sm leading-relaxed text-muted-foreground">
              {{ insight.text }}
            </p>
            <div
              class="mt-4 flex h-3 gap-0.5 overflow-hidden rounded-full bg-surface-muted p-0.5"
              role="img"
              :aria-label="t('stats.timeInRange')"
            >
              <span
                v-for="band in bandLegend"
                :key="band.key"
                class="h-full rounded-full transition-all duration-700"
                :class="band.color"
                :style="{ width: `${band.value}%` }"
                :title="`${t(band.labelKey)}: ${percentLabel(band.value)}`"
              />
            </div>
            <div
              class="mt-3 flex flex-wrap gap-x-3.5 gap-y-1.5 text-[0.6875rem] text-muted-foreground"
            >
              <span
                v-for="band in bandLegend"
                :key="`legend-${band.key}`"
                class="inline-flex items-center gap-1.5"
              >
                <span class="h-2 w-2 rounded-full" :class="band.color" />
                {{ t(band.labelKey) }}
                <span class="num font-medium text-foreground/80">
                  {{ percentLabel(band.value) }}
                </span>
              </span>
            </div>
          </Card>

          <!-- Azioni rapide -->
          <Card padding="lg">
            <h2 class="text-sm font-semibold">{{ t('dashboard.quickActions') }}</h2>
            <div class="mt-3 grid grid-cols-3 gap-2.5">
              <RouterLink
                v-for="action in quickActions"
                :key="action.to"
                :to="action.to"
                class="group flex flex-col items-center gap-2 rounded-xl border border-border/70 bg-surface px-2 py-3 text-center transition-all hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-soft"
              >
                <span
                  class="inline-flex h-10 w-10 items-center justify-center rounded-xl transition-transform group-hover:scale-105"
                  :class="action.iconClass"
                >
                  <component :is="action.icon" class="h-5 w-5" />
                </span>
                <span class="text-xs font-medium">{{ t(action.labelKey) }}</span>
              </RouterLink>
            </div>
          </Card>
        </div>
      </div>
    </template>

    <p class="pt-2 text-[0.7rem] leading-relaxed text-muted-foreground">
      {{ t('disclaimer.text', { app: APP_NAME }) }}
    </p>
  </div>
</template>
