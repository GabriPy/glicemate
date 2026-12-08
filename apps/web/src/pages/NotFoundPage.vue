<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { Compass } from 'lucide-vue-next';
import Button from '@/components/ui/Button.vue';

const { t } = useI18n();
const router = useRouter();
</script>

<template>
  <div class="mx-auto flex max-w-xl flex-col items-center px-4 py-24 text-center">
    <span class="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
      <Compass class="h-7 w-7" />
    </span>
    <p class="eyebrow mt-6">404</p>
    <h1 class="mt-2 text-3xl font-semibold tracking-tight">{{ t('notFound.title') }}</h1>
    <p class="mt-3 text-sm leading-relaxed text-muted-foreground">
      {{ t('notFound.text') }}
    </p>
    <div class="mt-6 flex flex-wrap justify-center gap-3">
      <Button @click="router.push('/')">{{ t('notFound.home') }}</Button>
      <Button variant="outline" @click="router.back()">{{ t('notFound.back') }}</Button>
    </div>
  </div>
</template>
