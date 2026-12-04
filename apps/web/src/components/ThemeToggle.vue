<script setup lang="ts">
import { computed } from 'vue';
import { Moon, Sun, Monitor } from 'lucide-vue-next';
import { useTheme, type Theme } from '@/composables/useTheme';
import { useI18n } from 'vue-i18n';

const { theme, setTheme } = useTheme();
const { t } = useI18n();

const order: Theme[] = ['light', 'system', 'dark'];

const icon = computed(() => {
  if (theme.value === 'light') return Sun;
  if (theme.value === 'dark') return Moon;
  return Monitor;
});

const label = computed(() => {
  if (theme.value === 'light') return t('settings.themeLight');
  if (theme.value === 'dark') return t('settings.themeDark');
  return t('settings.themeSystem');
});

function cycle(): void {
  const idx = order.indexOf(theme.value);
  setTheme(order[(idx + 1) % order.length]!);
}
</script>

<template>
  <button
    type="button"
    class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    :title="label"
    :aria-label="label"
    @click="cycle"
  >
    <component :is="icon" class="h-4 w-4" />
  </button>
</template>
