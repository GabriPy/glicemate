<script setup lang="ts">
import type { Component } from 'vue';

withDefaults(
  defineProps<{
    title: string;
    subtitle?: string;
    eyebrow?: string;
    icon?: Component;
    class?: string;
  }>(),
  {},
);
</script>

<template>
  <div
    :class="[
      'flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between',
      $props.class,
    ]"
  >
    <div class="min-w-0">
      <p v-if="eyebrow" class="eyebrow mb-2">{{ eyebrow }}</p>
      <div class="flex items-center gap-3">
        <span
          v-if="icon"
          class="hidden h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary sm:inline-flex"
        >
          <component :is="icon" class="h-5 w-5" />
        </span>
        <h1 class="text-2xl font-semibold tracking-tight sm:text-[1.75rem]">{{ title }}</h1>
      </div>
      <p v-if="subtitle" class="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted-foreground">
        {{ subtitle }}
      </p>
      <slot name="meta" />
    </div>
    <div v-if="$slots.actions" class="flex flex-wrap items-center gap-2">
      <slot name="actions" />
    </div>
  </div>
</template>
