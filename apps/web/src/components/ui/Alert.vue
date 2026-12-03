<script setup lang="ts">
import { computed } from 'vue';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const alertVariants = cva('relative w-full rounded-lg border p-4 text-sm', {
  variants: {
    variant: {
      default: 'border-border bg-surface-muted text-foreground',
      destructive: 'border-destructive/40 bg-destructive/10 text-destructive',
      info: 'border-primary/40 bg-primary/10 text-foreground',
      warning: 'border-glucose-high/40 bg-glucose-high/10 text-foreground',
      success: 'border-glucose-inRange/40 bg-glucose-inRange/10 text-foreground',
    },
  },
  defaultVariants: { variant: 'default' },
});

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
    <p v-if="title" class="mb-1 font-semibold">{{ title }}</p>
    <slot />
  </div>
</template>
