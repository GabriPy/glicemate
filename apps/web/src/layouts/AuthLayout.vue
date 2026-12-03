<script setup lang="ts">
import { AlertTriangle } from 'lucide-vue-next';
import BrandLogo from '@/components/BrandLogo.vue';
import LanguageSwitcher from '@/components/LanguageSwitcher.vue';
import { APP_NAME } from '@/lib/branding';
</script>

<template>
  <div class="relative flex min-h-screen flex-col items-center justify-center px-4 py-10">
    <!-- Sfondo decorativo sobrio (nessuna risorsa esterna). -->
    <div
      class="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(60rem_40rem_at_50%_-10%,hsl(var(--primary)/0.16),transparent)]"
    />

    <div class="absolute right-4 top-4 flex items-center gap-2">
      <LanguageSwitcher />
    </div>

    <div class="mb-6 animate-fade-in">
      <BrandLogo :size="40" />
    </div>

    <main class="w-full max-w-md animate-fade-in">
      <slot />
    </main>

    <div
      class="mt-6 flex max-w-md items-start gap-2 rounded-lg border border-border/70 bg-surface/60 p-3 text-xs text-muted-foreground"
    >
      <AlertTriangle class="mt-0.5 h-4 w-4 shrink-0" />
      <p>{{ $t('disclaimer.text', { app: APP_NAME }) }}</p>
    </div>
  </div>
</template>
