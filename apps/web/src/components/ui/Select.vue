<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { Check, ChevronDown } from 'lucide-vue-next';
import FlagIcon from '@/components/ui/FlagIcon.vue';

interface Option {
  value: string;
  label: string;
  flag?: 'it' | 'en';
}

const props = withDefaults(
  defineProps<{
    modelValue: string;
    options: Option[];
    id?: string;
    ariaLabel?: string;
    class?: string;
    buttonClass?: string;
  }>(),
  { class: '', buttonClass: '' },
);

const emit = defineEmits<{ 'update:modelValue': [value: string] }>();
const open = ref(false);
const root = ref<HTMLElement | null>(null);

const selected = computed(
  () => props.options.find((option) => option.value === props.modelValue),
);

function choose(value: string): void {
  emit('update:modelValue', value);
  open.value = false;
}

function onDocumentClick(event: MouseEvent): void {
  if (!root.value?.contains(event.target as Node)) open.value = false;
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') open.value = false;
}

onMounted(() => {
  document.addEventListener('click', onDocumentClick);
  document.addEventListener('keydown', onKeydown);
});
onUnmounted(() => {
  document.removeEventListener('click', onDocumentClick);
  document.removeEventListener('keydown', onKeydown);
});
</script>

<template>
  <div ref="root" class="relative" :class="props.class">
    <button
      :id="id"
      type="button"
      class="flex h-11 w-full items-center justify-between gap-2 rounded-xl border border-input bg-surface px-3 text-left text-sm shadow-sm transition-colors hover:border-primary/40 focus-visible:border-primary focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/10"
      :class="buttonClass"
      :aria-label="ariaLabel"
      :aria-expanded="open"
      aria-haspopup="listbox"
      @click="open = !open"
    >
      <span class="flex min-w-0 items-center gap-2">
        <FlagIcon v-if="selected?.flag" :code="selected.flag" />
        <span class="truncate">{{ selected?.label }}</span>
      </span>
      <ChevronDown
        class="h-4 w-4 shrink-0 text-muted-foreground transition-transform"
        :class="open ? 'rotate-180' : ''"
      />
    </button>

    <ul
      v-if="open"
      role="listbox"
      class="absolute z-50 mt-1 max-h-64 w-full overflow-y-auto rounded-xl border border-border bg-surface p-1 shadow-xl"
      :aria-labelledby="id"
    >
      <li v-for="option in options" :key="option.value">
        <button
          type="button"
          role="option"
          :aria-selected="option.value === modelValue"
          class="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition-colors hover:bg-primary/10"
          :class="option.value === modelValue ? 'font-medium text-primary' : 'text-foreground'"
          @click="choose(option.value)"
        >
          <span class="flex min-w-0 items-center gap-2">
            <FlagIcon v-if="option.flag" :code="option.flag" />
            <span class="truncate">{{ option.label }}</span>
          </span>
          <Check v-if="option.value === modelValue" class="h-4 w-4 shrink-0" />
        </button>
      </li>
    </ul>
  </div>
</template>
