<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { Globe2 } from 'lucide-vue-next';
import { SUPPORTED_LOCALES, setLocale, type SupportedLocale } from '@/i18n';

const { locale } = useI18n();
const current = computed(() => locale.value as SupportedLocale);
const labels: Record<SupportedLocale, string> = { it: 'Italiano', en: 'English' };

function onChange(event: Event): void {
  setLocale((event.target as HTMLSelectElement).value as SupportedLocale);
}
</script>

<template>
  <div class="relative inline-flex items-center">
    <Globe2
      class="pointer-events-none absolute left-2.5 h-4 w-4 text-muted-foreground"
      aria-hidden="true"
    />
    <select
      :value="current"
      class="h-9 cursor-pointer appearance-none rounded-lg border border-border bg-surface py-1 pl-8 pr-7 text-[0.8125rem] font-medium text-foreground transition-colors hover:border-primary/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      :aria-label="$t('common.language')"
      @change="onChange"
    >
      <option v-for="l in SUPPORTED_LOCALES" :key="l" :value="l">
        {{ labels[l] }}
      </option>
    </select>
    <svg
      class="pointer-events-none absolute right-2 h-3.5 w-3.5 text-muted-foreground"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      stroke-width="1.8"
      aria-hidden="true"
    >
      <path d="m6 8 4 4 4-4" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
  </div>
</template>
