<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import EventBadge from '@/components/EventBadge.vue';
import type { Reading } from '@/api/glucose';
import type { GlucoseRanges } from '@/api/settings';
import {
  bandLabelKey,
  classifyGlucose,
  formatGlucose,
  fromMgdl,
  glucoseUnitLabel,
  mmolToMgdl,
  type GlucoseBand,
  type GlucoseUnit,
} from '@/lib/glucose';
import { formatClock } from '@/lib/format';
import type { ChartEvent } from '@/lib/chart';

const props = withDefaults(
  defineProps<{
    readings: Reading[];
    ranges: GlucoseRanges;
    unit: GlucoseUnit;
    /** Finestra temporale in ore; se assente usa l'estensione dei dati. */
    windowHours?: number | null;
    /** Intervallo esplicito (es. una giornata): prevale su windowHours. */
    domainStart?: string | null;
    domainEnd?: string | null;
    height?: number;
    events?: ChartEvent[];
    variant?: 'full' | 'spark';
    interactive?: boolean;
  }>(),
  {
    windowHours: 24,
    domainStart: null,
    domainEnd: null,
    height: 288,
    events: () => [],
    variant: 'full',
    interactive: true,
  },
);

const { locale, t } = useI18n();

const host = ref<HTMLDivElement | null>(null);
const width = ref(
  Math.min(720, Math.max(220, (typeof window !== 'undefined' ? window.innerWidth : 720) - 96)),
);
const nowMs = ref(Date.now());
const hoveredIndex = ref<number | null>(null);

const uid = `glc-${Math.random().toString(36).slice(2, 8)}`;
const isFull = computed(() => props.variant === 'full');
const hasEvents = computed(() => isFull.value && props.events.length > 0);

let observer: ResizeObserver | null = null;
let clock: ReturnType<typeof setInterval> | null = null;

onMounted(() => {
  if (host.value) {
    observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) width.value = Math.max(220, entry.contentRect.width);
    });
    observer.observe(host.value);
  }
  clock = setInterval(() => {
    nowMs.value = Date.now();
  }, 60_000);
});

onBeforeUnmount(() => {
  observer?.disconnect();
  if (clock) clearInterval(clock);
});

const pad = computed(() => {
  if (!isFull.value) {
    return { top: 6, right: 4, bottom: 6, left: 4 };
  }
  return {
    top: 16,
    right: 14,
    bottom: hasEvents.value ? 64 : 30,
    left: 44,
  };
});

const plot = computed(() => ({
  width: Math.max(40, width.value - pad.value.left - pad.value.right),
  height: Math.max(40, props.height - pad.value.top - pad.value.bottom),
}));

const sorted = computed(() =>
  [...props.readings].sort(
    (a, b) => new Date(a.measuredAt).getTime() - new Date(b.measuredAt).getTime(),
  ),
);

const domain = computed<{ start: number; end: number }>(() => {
  const last = sorted.value.at(-1);
  const fallbackEnd = last ? new Date(last.measuredAt).getTime() : nowMs.value;
  if (props.domainStart && props.domainEnd) {
    const start = new Date(props.domainStart).getTime();
    const end = new Date(props.domainEnd).getTime();
    return { start, end: Math.max(end, start + 60_000) };
  }
  if (!props.windowHours) {
    const first = sorted.value[0];
    const start = first ? new Date(first.measuredAt).getTime() : fallbackEnd - 86_400_000;
    return { start, end: Math.max(fallbackEnd, start + 60_000) };
  }
  const end = nowMs.value;
  return { start: end - props.windowHours * 3_600_000, end };
});

const visible = computed(() =>
  sorted.value.filter((reading) => {
    const time = new Date(reading.measuredAt).getTime();
    return time >= domain.value.start && time <= domain.value.end;
  }),
);

const yDomain = computed<{ min: number; max: number }>(() => {
  const values = visible.value.map((reading) => reading.valueMgdl);
  const dataMin = values.length ? Math.min(...values) : props.ranges.low;
  const dataMax = values.length ? Math.max(...values) : props.ranges.high;
  // Sparkline: scala sui dati, così anche piccole variazioni restano leggibili.
  if (!isFull.value) {
    const spread = Math.max(12, dataMax - dataMin);
    return {
      min: Math.max(0, dataMin - spread * 0.6),
      max: dataMax + spread * 0.6,
    };
  }
  const low = Math.min(dataMin, props.ranges.low) - 20;
  const high = Math.max(dataMax, props.ranges.high) + 20;
  let min = Math.max(0, Math.floor(low / 20) * 20);
  let max = Math.min(450, Math.ceil(high / 20) * 20);
  if (max - min < 120) max = min + 120;
  return { min, max };
});

function xFor(time: number): number {
  const span = Math.max(1, domain.value.end - domain.value.start);
  return pad.value.left + ((time - domain.value.start) / span) * plot.value.width;
}

function yFor(valueMgdl: number): number {
  const span = Math.max(1, yDomain.value.max - yDomain.value.min);
  return (
    pad.value.top +
    (1 - (valueMgdl - yDomain.value.min) / span) * plot.value.height
  );
}

interface Point {
  x: number;
  y: number;
  time: number;
  value: number;
  band: GlucoseBand;
  reading: Reading;
}

const points = computed<Point[]>(() =>
  visible.value.map((reading) => {
    const time = new Date(reading.measuredAt).getTime();
    return {
      x: xFor(time),
      y: yFor(reading.valueMgdl),
      time,
      value: reading.valueMgdl,
      band: classifyGlucose(reading.valueMgdl, props.ranges),
      reading,
    };
  }),
);

const hasData = computed(() => points.value.length > 0);

/** Spezza la linea quando manca un dato (nessuna interpolazione ingannevole). */
const segments = computed<Point[][]>(() => {
  const list = points.value;
  if (list.length === 0) return [];
  const result: Point[][] = [];
  let current: Point[] = [list[0]!];
  for (let i = 1; i < list.length; i += 1) {
    const previous = list[i - 1]!;
    const point = list[i]!;
    if (point.time - previous.time > 20 * 60_000) {
      result.push(current);
      current = [point];
    } else {
      current.push(point);
    }
  }
  result.push(current);
  return result;
});

function smoothPath(list: Point[]): string {
  if (list.length === 0) return '';
  if (list.length < 3) {
    return list.map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`).join(' ');
  }
  const tension = 0.55;
  let path = `M ${list[0]!.x} ${list[0]!.y}`;
  for (let i = 0; i < list.length - 1; i += 1) {
    const p0 = list[i - 1] ?? list[i]!;
    const p1 = list[i]!;
    const p2 = list[i + 1]!;
    const p3 = list[i + 2] ?? p2;
    const c1x = p1.x + ((p2.x - p0.x) / 6) * tension;
    const c1y = p1.y + ((p2.y - p0.y) / 6) * tension;
    const c2x = p2.x - ((p3.x - p1.x) / 6) * tension;
    const c2y = p2.y - ((p3.y - p1.y) / 6) * tension;
    path += ` C ${c1x} ${c1y}, ${c2x} ${c2y}, ${p2.x} ${p2.y}`;
  }
  return path;
}

const BAND_COLOR: Record<GlucoseBand, string> = {
  very_low: 'hsl(var(--glucose-very-low))',
  low: 'hsl(var(--glucose-high))',
  in_range: 'hsl(var(--glucose-in-range))',
  high: 'hsl(var(--glucose-high))',
  very_high: 'hsl(var(--glucose-very-high))',
};

/** Singolo tratto di curva (stessa smussatura della linea completa). */
function segmentCurve(list: Point[], index: number): string {
  const p0 = list[index - 1] ?? list[index]!;
  const p1 = list[index]!;
  const p2 = list[index + 1]!;
  const p3 = list[index + 2] ?? p2;
  const tension = 0.55;
  const c1x = p1.x + ((p2.x - p0.x) / 6) * tension;
  const c1y = p1.y + ((p2.y - p0.y) / 6) * tension;
  const c2x = p2.x - ((p3.x - p1.x) / 6) * tension;
  const c2y = p2.y - ((p3.y - p1.y) / 6) * tension;
  return `M ${p1.x} ${p1.y} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${p2.x} ${p2.y}`;
}

interface ColoredLine {
  key: string;
  d: string;
  color: string;
}

const lineSegments = computed<ColoredLine[]>(() => {
  const result: ColoredLine[] = [];
  const thresholds = [
    props.ranges.veryLow,
    props.ranges.low,
    props.ranges.high,
    props.ranges.veryHigh,
  ];

  segments.value.forEach((segment, segmentIndex) => {
    for (let index = 0; index < segment.length - 1; index += 1) {
      const from = segment[index]!;
      const to = segment[index + 1]!;
      const fromBand = from.band;
      const toBand = to.band;

      // Stessa fascia: manteniamo la curva smussata originale.
      if (fromBand === toBand) {
        result.push({
          key: `${segmentIndex}-${index}`,
          d: segmentCurve(segment, index),
          color: BAND_COLOR[fromBand],
        });
        continue;
      }

      // Cambio fascia: spezziamo il tratto esattamente sulla soglia, così il
      // colore non anticipa il superamento del limite.
      const crossings = thresholds
        .filter(
          (threshold) =>
            (threshold > from.value && threshold < to.value) ||
            (threshold < from.value && threshold > to.value),
        )
        .map((threshold) => ({
          ratio: (threshold - from.value) / (to.value - from.value),
          value: threshold,
        }))
        .filter((crossing) => crossing.ratio > 0 && crossing.ratio < 1)
        .sort((a, b) => a.ratio - b.ratio);

      const nodes = [
        { x: from.x, y: from.y, value: from.value },
        ...crossings.map((crossing) => ({
          x: from.x + (to.x - from.x) * crossing.ratio,
          y: yFor(crossing.value),
          value: crossing.value,
        })),
        { x: to.x, y: to.y, value: to.value },
      ];

      for (let nodeIndex = 0; nodeIndex < nodes.length - 1; nodeIndex += 1) {
        const start = nodes[nodeIndex]!;
        const end = nodes[nodeIndex + 1]!;
        const midValue = (start.value + end.value) / 2;
        result.push({
          key: `${segmentIndex}-${index}-${nodeIndex}`,
          d: `M ${start.x} ${start.y} L ${end.x} ${end.y}`,
          color: BAND_COLOR[classifyGlucose(midValue, props.ranges)],
        });
      }
    }
  });
  return result;
});

const areaPaths = computed(() =>
  segments.value
    .filter((segment) => segment.length > 1)
    .map((segment) => {
      const bottom = pad.value.top + plot.value.height;
      return `${smoothPath(segment)} L ${segment.at(-1)!.x} ${bottom} L ${segment[0]!.x} ${bottom} Z`;
    }),
);

interface AxisTick {
  y: number;
  label: string;
}

const yTicks = computed<AxisTick[]>(() => {
  if (!isFull.value) return [];
  const ticks: AxisTick[] = [];
  const unit = props.unit;
  if (unit === 'mmol_l') {
    const min = fromMgdl(yDomain.value.min, unit);
    const max = fromMgdl(yDomain.value.max, unit);
    let value = Math.ceil(min / 2) * 2;
    while (value <= max) {
      ticks.push({
        y: yFor(mmolToMgdl(value)),
        label: value.toFixed(0),
      });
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

interface TimeTick {
  x: number;
  label: string;
}

const xTicks = computed<TimeTick[]>(() => {
  if (!isFull.value) return [];
  const count = width.value < 420 ? 3 : 5;
  const ticks: TimeTick[] = [];
  for (let i = 0; i < count; i += 1) {
    const ratio = i / (count - 1);
    const time = domain.value.start + (domain.value.end - domain.value.start) * ratio;
    ticks.push({
      x: pad.value.left + ratio * plot.value.width,
      label: formatClock(time, locale.value),
    });
  }
  return ticks;
});

interface EventMarker {
  x: number;
  at: string;
  events: ChartEvent[];
}

const EVENT_CLUSTER_MS = 15 * 60_000;
const EVENT_CLUSTER_MAX_SPAN_MS = 4 * 60 * 60_000;
const EVENT_CLUSTER_MAX_GAP_PX = 26;

const eventMarkers = computed<EventMarker[]>(() => {
  if (!hasEvents.value) return [];

  const items = props.events
    .map((event) => ({ event, time: new Date(event.at).getTime() }))
    .filter(({ time }) => time >= domain.value.start && time <= domain.value.end)
    .sort((a, b) => a.time - b.time);

  interface Cluster {
    at: string;
    events: ChartEvent[];
    firstTime: number;
    lastTime: number;
    lastX: number;
  }

  const clusters: Cluster[] = [];
  for (const item of items) {
    const x = xFor(item.time);
    const last = clusters.at(-1);
    if (last) {
      const withinSpan = item.time - last.firstTime <= EVENT_CLUSTER_MAX_SPAN_MS;
      const sameTime = item.time - last.lastTime <= EVENT_CLUSTER_MS;
      const wouldOverlap =
        withinSpan && Math.abs(x - last.lastX) < EVENT_CLUSTER_MAX_GAP_PX;

      if (withinSpan && (sameTime || wouldOverlap)) {
        last.events.push(item.event);
        last.at = item.event.at;
        last.lastTime = item.time;
        last.lastX = x;
        continue;
      }
    }

    clusters.push({
      at: item.event.at,
      events: [item.event],
      firstTime: item.time,
      lastTime: item.time,
      lastX: x,
    });
  }

  return clusters.map((cluster) => {
    const times = cluster.events.map((event) => new Date(event.at).getTime());
    const average = times.reduce((sum, time) => sum + time, 0) / times.length;
    return { x: xFor(average), at: cluster.at, events: cluster.events };
  });
});

function markerTitle(marker: EventMarker): string {
  return marker.events
    .map((event) => `${event.label ?? event.type} · ${formatClock(event.at, locale.value)}`)
    .join(' | ');
}

const eventLaneY = computed(() => props.height - 22);

const hovered = computed<Point | null>(() => {
  if (hoveredIndex.value === null) return null;
  return points.value[hoveredIndex.value] ?? null;
});

const tooltipLeft = computed(() => {
  if (!hovered.value) return 0;
  return Math.min(Math.max(hovered.value.x, 64), Math.max(64, width.value - 64));
});

function onPointerMove(event: PointerEvent): void {
  if (!props.interactive || !isFull.value || !hasData.value) return;
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
  const x = event.clientX - rect.left;
  let nearest = -1;
  let distance = Number.POSITIVE_INFINITY;
  points.value.forEach((point, index) => {
    const delta = Math.abs(point.x - x);
    if (delta < distance) {
      distance = delta;
      nearest = index;
    }
  });
  hoveredIndex.value = distance <= 48 ? nearest : null;
}

function onPointerLeave(): void {
  hoveredIndex.value = null;
}

const ariaLabel = computed(() =>
  t('chart.ariaLabel', { count: props.readings.length }),
);

const bandLabel = (band: GlucoseBand): string => t(`glucose.${bandLabelKey(band)}`);
</script>

<template>
  <div
    ref="host"
    class="relative w-full min-w-0 select-none"
    :style="{ height: `${height}px` }"
    @pointermove="onPointerMove"
    @pointerleave="onPointerLeave"
  >
    <svg
      :width="width"
      :height="height"
      :viewBox="`0 0 ${width} ${height}`"
      class="block max-w-full overflow-visible"
      role="img"
      :aria-label="ariaLabel"
    >
      <defs>
        <linearGradient :id="`${uid}-fill`" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="hsl(var(--primary))" stop-opacity="0.24" />
          <stop offset="100%" stop-color="hsl(var(--primary))" stop-opacity="0" />
        </linearGradient>
        <clipPath :id="`${uid}-clip`">
          <rect
            :x="pad.left"
            :y="pad.top"
            :width="plot.width"
            :height="plot.height"
            rx="10"
          />
        </clipPath>
      </defs>

      <!-- Zone cliniche -->
      <g v-if="isFull" :clip-path="`url(#${uid}-clip)`">
        <rect
          :x="pad.left"
          :y="yFor(ranges.veryHigh)"
          :width="plot.width"
          :height="Math.max(0, pad.top + plot.height - yFor(ranges.veryHigh))"
          fill="hsl(var(--glucose-very-high))"
          opacity="0.04"
        />
        <rect
          :x="pad.left"
          :y="yFor(ranges.high)"
          :width="plot.width"
          :height="Math.max(0, yFor(ranges.veryHigh) - yFor(ranges.high))"
          fill="hsl(var(--glucose-high))"
          opacity="0.05"
        />
        <rect
          :x="pad.left"
          :y="yFor(ranges.high)"
          :width="plot.width"
          :height="Math.max(0, yFor(ranges.low) - yFor(ranges.high))"
          fill="hsl(var(--glucose-in-range))"
          opacity="0.09"
        />
        <rect
          :x="pad.left"
          :y="yFor(ranges.low)"
          :width="plot.width"
          :height="Math.max(0, yFor(ranges.veryLow) - yFor(ranges.low))"
          fill="hsl(var(--glucose-low))"
          opacity="0.05"
        />
        <rect
          :x="pad.left"
          :y="yFor(ranges.veryLow)"
          :width="plot.width"
          :height="Math.max(0, pad.top + plot.height - yFor(ranges.veryLow))"
          fill="hsl(var(--glucose-very-low))"
          opacity="0.04"
        />
      </g>

      <!-- Linee guida orizzontali -->
      <g v-if="isFull">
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

      <!-- Limiti del target -->
      <g v-if="isFull" :clip-path="`url(#${uid}-clip)`">
        <line
          :x1="pad.left"
          :x2="pad.left + plot.width"
          :y1="yFor(ranges.high)"
          :y2="yFor(ranges.high)"
          stroke="hsl(var(--glucose-in-range))"
          stroke-width="1.25"
          stroke-dasharray="5 5"
          opacity="0.45"
        />
        <line
          :x1="pad.left"
          :x2="pad.left + plot.width"
          :y1="yFor(ranges.low)"
          :y2="yFor(ranges.low)"
          stroke="hsl(var(--glucose-in-range))"
          stroke-width="1.25"
          stroke-dasharray="5 5"
          opacity="0.45"
        />
      </g>

      <!-- Area e linea colorata per fascia glicemica -->
      <g :clip-path="`url(#${uid}-clip)`">
        <path
          v-for="(path, index) in areaPaths"
          :key="`area-${index}`"
          :d="path"
          :fill="`url(#${uid}-fill)`"
        />
        <path
          v-for="segment in lineSegments"
          :key="`line-${segment.key}`"
          :d="segment.d"
          fill="none"
          :stroke="segment.color"
          :stroke-width="isFull ? 2.6 : 2.2"
          stroke-linecap="round"
        />
      </g>

      <!-- Assi tempo -->
      <g v-if="isFull">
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

      <!-- Lane eventi (i bollini con icona sono in overlay HTML) -->
      <g v-if="hasEvents">
        <line
          :x1="pad.left"
          :x2="pad.left + plot.width"
          :y1="eventLaneY"
          :y2="eventLaneY"
          stroke="hsl(var(--border))"
          stroke-width="1"
          stroke-dasharray="2 6"
          opacity="0.8"
        />
      </g>

      <!-- Crosshair -->
      <g v-if="hovered">
        <line
          :x1="hovered.x"
          :x2="hovered.x"
          :y1="pad.top"
          :y2="pad.top + plot.height"
          stroke="hsl(var(--foreground))"
          stroke-width="1"
          stroke-dasharray="3 4"
          opacity="0.35"
        />
        <circle
          :cx="hovered.x"
          :cy="hovered.y"
          r="5"
          fill="hsl(var(--surface))"
          :stroke="BAND_COLOR[hovered.band]"
          stroke-width="2.5"
        />
      </g>
    </svg>

    <!-- Eventi: un unico badge, diviso a metà se gli eventi sono ravvicinati -->
    <div
      v-for="(marker, index) in eventMarkers"
      :key="`event-badge-${index}`"
      class="pointer-events-none absolute z-[1] -translate-x-1/2 -translate-y-1/2"
      :style="{ left: `${marker.x}px`, top: `${eventLaneY}px` }"
      :title="markerTitle(marker)"
    >
      <EventBadge :events="marker.events" />
    </div>

    <div
      v-if="!hasData && isFull"
      class="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1 text-center"
    >
      <p class="text-sm font-medium text-foreground/80">{{ t('chart.empty') }}</p>
      <p class="text-xs text-muted-foreground">{{ t('chart.emptyHint') }}</p>
    </div>

    <!-- Tooltip -->
    <div
      v-if="hovered"
      class="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full"
      :style="{ left: `${tooltipLeft}px`, top: `${hovered.y - 14}px` }"
    >
      <div
        class="min-w-[7rem] rounded-xl border border-border/80 bg-surface/95 px-3 py-2 text-center shadow-lift backdrop-blur"
      >
        <p class="num text-base font-semibold leading-none">
          {{ formatGlucose(hovered.value, unit) }}
          <span class="text-[0.65rem] font-medium text-muted-foreground">
            {{ glucoseUnitLabel(unit) }}
          </span>
        </p>
        <p class="mt-1 text-[0.65rem] text-muted-foreground">
          {{ formatClock(hovered.time, locale) }} · {{ bandLabel(hovered.band) }}
        </p>
      </div>
    </div>
  </div>
</template>
