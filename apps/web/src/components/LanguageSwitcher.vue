<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { SUPPORTED_LOCALES, setLocale, type SupportedLocale } from '@/i18n';

const { locale } = useI18n();
const current = computed(() => locale.value as SupportedLocale);
const labels: Record<SupportedLocale, string> = { it: 'Italiano', en: 'English' };

function onChange(event: Event): void {
  setLocale((event.target as HTMLSelectElement).value as SupportedLocale);
}
</script>

<template>
  <select
    :value="current"
    class="rounded-md border border-input bg-surface-muted px-2 py-1 text-sm"
    :aria-label="$t('common.language')"
    @change="onChange"
  >
    <option v-for="l in SUPPORTED_LOCALES" :key="l" :value="l">
      {{ labels[l] }}
    </option>
  </select>
</template>
