<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { GlucoseRanges } from '@/api/settings';
import type { ProfileBucket } from '@/lib/report';
import {
  formatGlucose,
  fromMgdl,
  mmolToMgdl,
  type GlucoseUnit,
} from '@/lib/glucose';
import { formatClock } from '@/lib/format';

const props = withDefaults(
  defineProps<{
    profile: ProfileBucket[];
    ranges: GlucoseRanges;
    unit: GlucoseUnit;
    height?: number;
    bucketMinutes?: number;
  }>(),
  { height: 280, bucketMinutes: 30 },
);

const { locale, t } = useI18n();

const host = ref<HTMLDivElement | null>(null);
const width = ref(
  Math.min(720, Math.max(220, (typeof window !== 'undefined' ? window.innerWidth : 720) - 96)),
);

let observer: ResizeObserver | null = null;

onMounted(() => {
  if (!host.value) return;
  observer = new ResizeObserver((entries) => {
    const entry = entries[0];
    if (entry) width.value = Math.max(220, entry.contentRect.width);
  });
  observer.observe(host.value);
});

onBeforeUnmount(() => observer?.disconnect());

const pad = computed(() => ({ top: 16, right: 14, bottom: 30, left: 44 }));
const plot = computed(() => ({
  width: Math.max(40, width.value - pad.value.left - pad.value.right),
  height: Math.max(40, props.height - pad.value.top - pad.value.bottom),
}));

const yDomain = computed<{ min: number; max: number }>(() => {
  const active = props.profile.filter((bucket) => bucket.count > 0);
  const dataMin = active.length ? Math.min(...active.map((bucket) => bucket.p10)) : props.ranges.low;
  const dataMax = active.length ? Math.max(...active.map((bucket) => bucket.p90)) : props.ranges.high;
  const low = Math.min(dataMin, props.ranges.low) - 20;
  const high = Math.max(dataMax, props.ranges.high) + 20;
  let min = Math.max(0, Math.floor(low / 20) * 20);
  let max = Math.min(450, Math.ceil(high / 20) * 20);
  if (max - min < 120) max = min + 120;
  return { min, max };
});

function xFor(minute: number): number {
  return pad.value.left + (minute / 1440) * plot.value.width;
}

function yFor(valueMgdl: number): number {
  const span = Math.max(1, yDomain.value.max - yDomain.value.min);
  return pad.value.top + (1 - (valueMgdl - yDomain.value.min) / span) * plot.value.height;
}

interface ProfilePoint {
  x: number;
  p10: number;
  p25: number;
  p50: number;
  p75: number;
  p90: number;
}

const segments = computed<ProfilePoint[][]>(() => {
  const result: ProfilePoint[][] = [];
  let current: ProfilePoint[] = [];
  for (const bucket of props.profile) {
    if (bucket.count === 0) {
      if (current.length) result.push(current);
      current = [];
      continue;
    }
    current.push({
      x: xFor(bucket.minute + props.bucketMinutes / 2),
      p10: yFor(bucket.p10),
      p25: yFor(bucket.p25),
      p50: yFor(bucket.p50),
      p75: yFor(bucket.p75),
      p90: yFor(bucket.p90),
    });
  }
  if (current.length) result.push(current);
  return result;
});

const hasData = computed(() => segments.value.length > 0);

function linePath(points: ProfilePoint[], key: keyof Omit<ProfilePoint, 'x'>): string {
  if (points.length === 0) return '';
  return points
    .map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point[key]}`)
    .join(' ');
}

function bandPath(points: ProfilePoint[], top: 'p75' | 'p90', bottom: 'p25' | 'p10'): string {
  if (points.length < 2) return '';
  const topPath = points
    .map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point[top]}`)
    .join(' ');
  const bottomPath = [...points]
    .reverse()
    .map((point) => `L ${point.x} ${point[bottom]}`)
    .join(' ');
  return `${topPath} ${bottomPath} Z`;
}

const iqrPaths = computed(() =>
  segments.value.filter((segment) => segment.length > 1).map((segment) => bandPath(segment, 'p75', 'p25')),
);
const rangePaths = computed(() =>
  segments.value.filter((segment) => segment.length > 1).map((segment) => bandPath(segment, 'p90', 'p10')),
);
const medianPaths = computed(() =>
  segments.value.filter((segment) => segment.length > 1).map((segment) => linePath(segment, 'p50')),
);
const p25Paths = computed(() =>
  segments.value.filter((segment) => segment.length > 1).map((segment) => linePath(segment, 'p25')),
);
const p75Paths = computed(() =>
  segments.value.filter((segment) => segment.length > 1).map((segment) => linePath(segment, 'p75')),
);

interface AxisTick {
  y: number;
  label: string;
}

const yTicks = computed<AxisTick[]>(() => {
  const ticks: AxisTick[] = [];
  if (props.unit === 'mmol_l') {
    const min = fromMgdl(yDomain.value.min, props.unit);
    const max = fromMgdl(yDomain.value.max, props.unit);
    let value = Math.ceil(min / 2) * 2;
    while (value <= max) {
      ticks.push({ y: yFor(mmolToMgdl(value)), label: value.toFixed(0) });
      value += 2;
    }
    return ticks;
  }
  let value = Math.ceil(yDomain.value.min / 40) * 40;
  while (value <= yDomain.value.max) {
    ticks.push({ y: yFor(value), label: String(value) });
    value += 40;
  }
  return ticks;
});

const xTicks = computed(() => {
  const base = new Date(2000, 0, 1, 0, 0, 0).getTime();
  return [0, 360, 720, 1080, 1440].map((minute) => ({
    x: xFor(minute),
    label: formatClock(base + minute * 60_000, locale.value),
  }));
});

function label(valueMgdl: number): string {
  return formatGlucose(valueMgdl, props.unit);
}
</script>

<template>
  <div ref="host" class="relative w-full min-w-0 select-none" :style="{ height: `${height}px` }">
    <svg
      :width="width"
      :height="height"
      :viewBox="`0 0 ${width} ${height}`"
      class="block max-w-full overflow-visible"
      role="img"
      :aria-label="t('report.ariaProfile')"
    >
      <!-- Banda target -->
      <rect
        :x="pad.left"
        :y="yFor(ranges.high)"
        :width="plot.width"
        :height="Math.max(0, yFor(ranges.low) - yFor(ranges.high))"
        fill="hsl(var(--glucose-in-range))"
        opacity="0.09"
      />

      <!-- Griglia e asse Y -->
      <g>
        <template v-for="tick in yTicks" :key="`y-${tick.label}`">
          <line
            :x1="pad.left"
            :x2="pad.left + plot.width"
            :y1="tick.y"
            :y2="tick.y"
            stroke="hsl(var(--border))"
            stroke-width="1"
            stroke-dasharray="3 5"
            opacity="0.9"
          />
          <text
            :x="pad.left - 9"
            :y="tick.y + 3.5"
            text-anchor="end"
            font-size="10.5"
            fill="hsl(var(--muted-foreground))"
            style="font-variant-numeric: tabular-nums"
          >
            {{ tick.label }}
          </text>
        </template>
      </g>

      <!-- Fasce percentili -->
      <path
        v-for="(path, index) in rangePaths"
        :key="`range-${index}`"
        :d="path"
        fill="hsl(var(--primary))"
        opacity="0.07"
      />
      <path
        v-for="(path, index) in iqrPaths"
        :key="`iqr-${index}`"
        :d="path"
        fill="hsl(var(--primary))"
        opacity="0.17"
      />

      <!-- Percentili 25/75 -->
      <path
        v-for="(path, index) in p25Paths"
        :key="`p25-${index}`"
        :d="path"
        fill="none"
        stroke="hsl(var(--primary))"
        stroke-width="1"
        stroke-dasharray="4 4"
        opacity="0.35"
      />
      <path
        v-for="(path, index) in p75Paths"
        :key="`p75-${index}`"
        :d="path"
        fill="none"
        stroke="hsl(var(--primary))"
        stroke-width="1"
        stroke-dasharray="4 4"
        opacity="0.35"
      />

      <!-- Mediana -->
      <path
        v-for="(path, index) in medianPaths"
        :key="`median-${index}`"
        :d="path"
        fill="none"
        stroke="hsl(var(--primary))"
        stroke-width="2.4"
        stroke-linecap="round"
        stroke-linejoin="round"
      />

      <!-- Asse X -->
      <g>
        <line
          :x1="pad.left"
          :x2="pad.left + plot.width"
          :y1="pad.top + plot.height"
          :y2="pad.top + plot.height"
          stroke="hsl(var(--border))"
          stroke-width="1"
        />
        <text
          v-for="tick in xTicks"
          :key="`x-${tick.x}`"
          :x="tick.x"
          :y="pad.top + plot.height + 18"
          text-anchor="middle"
          font-size="10.5"
          fill="hsl(var(--muted-foreground))"
          style="font-variant-numeric: tabular-nums"
        >
          {{ tick.label }}
        </text>
      </g>

      <!-- Etichette target -->
      <text
        :x="pad.left + plot.width - 4"
        :y="yFor(ranges.high) - 5"
        text-anchor="end"
        font-size="9.5"
        fill="hsl(var(--glucose-in-range))"
        opacity="0.8"
      >
        {{ label(ranges.high) }}
      </text>
      <text
        :x="pad.left + plot.width - 4"
        :y="yFor(ranges.low) + 11"
        text-anchor="end"
        font-size="9.5"
        fill="hsl(var(--glucose-in-range))"
        opacity="0.8"
      >
        {{ label(ranges.low) }}
      </text>
    </svg>

    <div
      v-if="!hasData"
      class="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-muted-foreground"
    >
      {{ t('report.empty') }}
    </div>
  </div>
</template>
