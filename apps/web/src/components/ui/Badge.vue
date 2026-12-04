<script setup lang="ts">
import { computed } from 'vue';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium leading-none',
  {
    variants: {
      variant: {
        neutral: 'border-border bg-surface-muted text-muted-foreground',
        primary: 'border-primary/20 bg-primary/10 text-primary',
        accent: 'border-accent/25 bg-accent/10 text-accent',
        success: 'border-glucose-inRange/25 bg-glucose-inRange/10 text-glucose-inRange',
        warning: 'border-glucose-high/30 bg-glucose-high/10 text-glucose-high',
        danger: 'border-glucose-veryLow/25 bg-glucose-veryLow/10 text-glucose-veryLow',
        outline: 'border-border bg-transparent text-foreground',
      },
      size: {
        default: 'px-2.5 py-1 text-xs',
        sm: 'px-2 py-0.5 text-[0.6875rem]',
      },
    },
    defaultVariants: { variant: 'neutral', size: 'default' },
  },
);

type BadgeVariants = VariantProps<typeof badgeVariants>;

const props = withDefaults(
  defineProps<{
    variant?: BadgeVariants['variant'];
    size?: BadgeVariants['size'];
    dot?: boolean;
    class?: string;
  }>(),
  { variant: 'neutral', size: 'default', dot: false },
);

const classes = computed(() =>
  cn(badgeVariants({ variant: props.variant, size: props.size }), props.class),
);
</script>

<template>
  <span :class="classes">
    <span
      v-if="dot"
      class="h-1.5 w-1.5 rounded-full bg-current"
      aria-hidden="true"
    />
    <slot />
  </span>
</template>
