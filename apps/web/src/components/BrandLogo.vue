<script setup lang="ts">
import { APP_NAME } from '@/lib/branding';

withDefaults(defineProps<{ size?: number; showName?: boolean; inverted?: boolean }>(), {
  size: 32,
  showName: true,
  inverted: false,
});
</script>

<template>
  <div class="inline-flex items-center gap-2.5">
    <img
      src="/logo.svg"
      :width="size"
      :height="size"
      :alt="APP_NAME"
      class="shrink-0 rounded-[0.7rem] shadow-sm ring-1 ring-black/5"
    />
    <span
      v-if="showName"
      class="text-[1.0625rem] font-semibold tracking-tight"
      :class="inverted ? 'text-white' : 'text-foreground'"
    >
      {{ APP_NAME }}
    </span>
  </div>
</template>
