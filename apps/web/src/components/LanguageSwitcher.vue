<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { Globe2 } from 'lucide-vue-next';
import Select from '@/components/ui/Select.vue';
import { SUPPORTED_LOCALES, setLocale, type SupportedLocale } from '@/i18n';

const { locale } = useI18n();
const current = computed(() => locale.value as SupportedLocale);
const labels: Record<SupportedLocale, string> = { it: 'Italiano', en: 'English' };
const options = computed(() =>
  SUPPORTED_LOCALES.map((value) => ({
    value,
    label: labels[value],
    flag: value,
  })),
);

function onChange(value: string): void {
  setLocale(value as SupportedLocale);
}
</script>

<template>
  <div class="relative inline-flex items-center">
    <Globe2
      class="pointer-events-none absolute left-2.5 z-10 h-4 w-4 text-muted-foreground"
      aria-hidden="true"
    />
    <Select
      :model-value="current"
      :options="options"
      :aria-label="$t('common.language')"
      class="w-[9.5rem]"
      button-class="h-9 !rounded-lg !pl-8 !pr-7 text-[0.8125rem]"
      @update:model-value="onChange"
    />
  </div>
</template>
