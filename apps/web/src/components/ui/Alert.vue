<script setup lang="ts">
import { computed } from 'vue';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const alertVariants = cva(
  'relative flex w-full items-start gap-3 rounded-xl border p-4 text-sm leading-relaxed',
  {
    variants: {
      variant: {
        default: 'border-border bg-surface-muted text-foreground',
        destructive: 'border-destructive/30 bg-destructive/[0.07] text-foreground',
        info: 'border-primary/30 bg-primary/[0.06] text-foreground',
        warning: 'border-glucose-high/35 bg-glucose-high/[0.08] text-foreground',
        success: 'border-glucose-inRange/30 bg-glucose-inRange/[0.07] text-foreground',
      },
    },
    defaultVariants: { variant: 'default' },
  },
);

type AlertVariants = VariantProps<typeof alertVariants>;

const props = defineProps<{
  variant?: AlertVariants['variant'];
  title?: string;
  class?: string;
}>();

const classes = computed(() => cn(alertVariants({ variant: props.variant }), props.class));
</script>

<template>
  <div role="alert" :class="classes">
    <slot name="icon" />
    <div class="min-w-0 flex-1">
      <p v-if="title" class="mb-1 font-semibold">{{ title }}</p>
      <slot />
    </div>
  </div>
</template>
