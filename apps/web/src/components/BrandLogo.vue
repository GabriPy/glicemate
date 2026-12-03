<script setup lang="ts">
import { APP_NAME } from '@/lib/branding';

withDefaults(defineProps<{ size?: number; showName?: boolean }>(), {
  size: 32,
  showName: true,
});
</script>

<template>
  <div class="inline-flex items-center gap-2">
    <img
      src="/logo.svg"
      :width="size"
      :height="size"
      :alt="APP_NAME"
      class="rounded-lg"
    />
    <span v-if="showName" class="text-lg font-semibold tracking-tight">{{ APP_NAME }}</span>
  </div>
</template>
