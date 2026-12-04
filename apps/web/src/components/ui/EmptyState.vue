<script setup lang="ts">
import type { Component } from 'vue';

withDefaults(
  defineProps<{
    icon?: Component;
    title: string;
    description?: string;
    class?: string;
  }>(),
  {},
);
</script>

<template>
  <div
    :class="[
      'flex flex-col items-center justify-center px-4 py-12 text-center',
      $props.class,
    ]"
  >
    <div
      v-if="icon"
      class="mb-4 inline-flex h-14 w-14 items-center justify-center rounded-2xl border border-border/70 bg-surface-muted text-muted-foreground"
    >
      <component :is="icon" class="h-6 w-6" />
    </div>
    <h3 class="text-base font-semibold">{{ title }}</h3>
    <p v-if="description" class="mt-1 max-w-sm text-sm text-muted-foreground">
      {{ description }}
    </p>
    <div v-if="$slots.default" class="mt-5">
      <slot />
    </div>
  </div>
</template>
