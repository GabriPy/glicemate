<script setup lang="ts">
import { cn } from '@/lib/utils';

defineProps<{
  modelValue: boolean;
  id?: string;
  class?: string;
}>();
const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>();
</script>

<template>
  <input
    :id="id"
    type="checkbox"
    :checked="modelValue"
    :class="
      cn(
        'h-4 w-4 shrink-0 cursor-pointer rounded border-input bg-surface-muted accent-[hsl(var(--primary))]',
        $props.class,
      )
    "
    @change="emit('update:modelValue', ($event.target as HTMLInputElement).checked)"
  />
</template>
