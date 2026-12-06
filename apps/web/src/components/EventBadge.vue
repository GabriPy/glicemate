<script setup lang="ts">
import { computed, type Component } from 'vue';
import { Droplet, FileText, Syringe, Utensils } from 'lucide-vue-next';
import type { ChartEvent } from '@/lib/chart';

const props = withDefaults(
  defineProps<{
    events: ChartEvent[];
    size?: 'sm' | 'md';
  }>(),
  { size: 'md' },
);

interface Visual {
  icon: Component;
  bg: string;
  fg: string;
}

function visual(event: ChartEvent): Visual {
  if (event.type === 'carbs') {
    return { icon: Utensils, bg: 'bg-accent', fg: 'text-accent-foreground' };
  }
  if (event.type === 'note') {
    return {
      icon: FileText,
      bg: 'bg-surface-muted',
      fg: 'text-muted-foreground',
    };
  }
  if (event.kind === 'basal') {
    return { icon: Syringe, bg: 'bg-primary/15', fg: 'text-primary' };
  }
  return { icon: Droplet, bg: 'bg-primary', fg: 'text-primary-foreground' };
}

const single = computed(() => (props.events.length === 1 ? props.events[0]! : null));
const singleVisual = computed(() => (single.value ? visual(single.value) : null));
const shown = computed(() => props.events.slice(0, 2));
const extra = computed(() => Math.max(0, props.events.length - 2));

const boxClass = computed(() => (props.size === 'sm' ? 'h-5 w-5' : 'h-6 w-6'));
const singleIconClass = computed(() =>
  props.size === 'sm' ? 'h-3 w-3' : 'h-3.5 w-3.5',
);
const splitIconClass = computed(() => (props.size === 'sm' ? 'h-1.5 w-1.5' : 'h-2 w-2'));
</script>

<template>
  <span
    v-if="single && singleVisual"
    class="inline-flex shrink-0 items-center justify-center rounded-full border-2 border-surface shadow-sm"
    :class="[boxClass, singleVisual.bg]"
  >
    <component :is="singleVisual.icon" :class="[singleIconClass, singleVisual.fg]" />
  </span>

  <span
    v-else-if="shown.length > 1"
    class="relative inline-flex shrink-0 overflow-hidden rounded-full border-2 border-surface shadow-sm"
    :class="boxClass"
  >
    <span
      v-for="(event, index) in shown"
      :key="index"
      class="flex h-full w-1/2 items-center justify-center overflow-hidden"
      :class="[visual(event).bg, index === 0 ? 'border-r border-surface/80' : '']"
    >
      <component :is="visual(event).icon" :class="[splitIconClass, visual(event).fg]" />
    </span>
    <span
      v-if="extra"
      class="absolute -right-1 -top-1 inline-flex h-3.5 min-w-3.5 items-center justify-center rounded-full border border-surface bg-foreground px-0.5 text-[0.5rem] font-bold leading-none text-background"
    >
      +{{ extra }}
    </span>
  </span>
</template>
