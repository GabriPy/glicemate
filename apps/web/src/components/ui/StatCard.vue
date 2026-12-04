<script setup lang="ts">
import { computed, type Component } from 'vue';
import { cn } from '@/lib/utils';

const props = withDefaults(
  defineProps<{
    label: string;
    value: string;
    unit?: string;
    hint?: string;
    icon?: Component;
    tone?: 'default' | 'success' | 'warning' | 'danger';
    progress?: number | null;
    class?: string;
  }>(),
  { tone: 'default', progress: null },
);

const toneClass = computed(() => {
  if (props.tone === 'success') return 'text-glucose-inRange';
  if (props.tone === 'warning') return 'text-glucose-high';
  if (props.tone === 'danger') return 'text-glucose-veryLow';
  return 'text-foreground';
});

const barClass = computed(() => {
  if (props.tone === 'success') return 'bg-glucose-inRange';
  if (props.tone === 'warning') return 'bg-glucose-high';
  if (props.tone === 'danger') return 'bg-glucose-veryLow';
  return 'bg-primary';
});

const width = computed(() => Math.max(0, Math.min(100, props.progress ?? 0)));
</script>

<template>
  <div :class="cn('card-surface p-5', $props.class)">
    <div class="flex items-start justify-between gap-3">
      <p class="text-[0.8125rem] font-medium text-muted-foreground">{{ label }}</p>
      <span
        v-if="icon"
        class="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-surface-muted text-muted-foreground"
      >
        <component :is="icon" class="h-4 w-4" />
      </span>
    </div>
    <div class="mt-3 flex items-baseline gap-1.5">
      <span class="num text-[1.75rem] font-semibold tracking-tight" :class="toneClass">
        {{ value }}
      </span>
      <span v-if="unit" class="text-sm font-medium text-muted-foreground">{{ unit }}</span>
    </div>
    <div v-if="progress !== null" class="mt-3">
      <div class="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
        <div
          class="h-full rounded-full transition-all duration-700"
          :class="barClass"
          :style="{ width: `${width}%` }"
        />
      </div>
    </div>
    <p v-if="hint" class="mt-2 text-xs leading-relaxed text-muted-foreground">{{ hint }}</p>
  </div>
</template>
