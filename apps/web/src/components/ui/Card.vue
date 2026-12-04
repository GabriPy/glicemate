<script setup lang="ts">
import { computed } from 'vue';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const cardVariants = cva('relative', {
  variants: {
    variant: {
      default: 'card-surface',
      ghost: '',
      highlight:
        'card-surface overflow-hidden border-primary/20 bg-gradient-to-br from-primary/[0.07] via-surface to-surface',
    },
    padding: {
      none: '',
      sm: 'p-4',
      md: 'p-5 sm:p-6',
      lg: 'p-6 sm:p-8',
    },
  },
  defaultVariants: { variant: 'default', padding: 'none' },
});

type CardVariants = VariantProps<typeof cardVariants>;

const props = withDefaults(
  defineProps<{
    variant?: CardVariants['variant'];
    padding?: CardVariants['padding'];
    class?: string;
  }>(),
  { variant: 'default', padding: 'none' },
);

const classes = computed(() =>
  cn(cardVariants({ variant: props.variant, padding: props.padding }), props.class),
);
</script>

<template>
  <div :class="classes">
    <slot />
  </div>
</template>
