<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { FileText } from 'lucide-vue-next';
import Card from '@/components/ui/Card.vue';
import Alert from '@/components/ui/Alert.vue';

const { t } = useI18n();
const sections = [1, 2, 3, 4, 5, 6, 7, 8];
</script>

<template>
  <div class="mx-auto max-w-2xl space-y-6">
    <div class="flex items-center gap-3">
      <FileText class="h-6 w-6 text-primary" />
      <h1 class="text-2xl font-semibold">{{ t('privacy.title') }}</h1>
    </div>

    <Alert variant="warning">{{ t('privacy.draftNotice') }}</Alert>

    <Card class="p-6">
      <h2 class="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
        {{ t('privacy.sectionsTitle') }}
      </h2>
      <ol class="mt-4 space-y-3">
        <li
          v-for="n in sections"
          :key="n"
          class="flex items-start gap-3 border-b border-border/50 pb-3 last:border-0 last:pb-0"
        >
          <span
            class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-surface-muted text-xs font-medium"
          >
            {{ n }}
          </span>
          <span class="text-sm">{{ t(`privacy.section${n}`) }}</span>
        </li>
      </ol>
    </Card>
  </div>
</template>
