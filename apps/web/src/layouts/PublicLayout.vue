<script setup lang="ts">
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import BrandLogo from '@/components/BrandLogo.vue';
import ThemeToggle from '@/components/ThemeToggle.vue';
import LanguageSwitcher from '@/components/LanguageSwitcher.vue';
import Button from '@/components/ui/Button.vue';
import { APP_NAME } from '@/lib/branding';

const router = useRouter();
const { t } = useI18n();
</script>

<template>
  <div class="flex min-h-screen flex-col overflow-x-clip">
    <header class="sticky top-0 z-20 border-b border-border/60 bg-background/80 backdrop-blur">
      <div class="container flex h-16 items-center justify-between gap-4">
        <RouterLink to="/welcome" class="shrink-0">
          <BrandLogo :size="30" />
        </RouterLink>

        <div class="flex items-center gap-2">
          <LanguageSwitcher />
          <ThemeToggle />
          <Button size="sm" variant="ghost" @click="router.push('/login')">
            {{ t('nav.login') }}
          </Button>
          <Button size="sm" @click="router.push('/register')">
            {{ t('nav.register') }}
          </Button>
        </div>
      </div>
    </header>

    <main class="container flex-1 py-12">
      <slot />
    </main>

    <footer class="border-t border-border/60 py-6">
      <div
        class="container flex flex-col gap-3 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between"
      >
        <p>© {{ new Date().getFullYear() }} {{ APP_NAME }}</p>
        <nav class="flex flex-wrap items-center gap-4">
          <RouterLink to="/privacy" class="hover:text-foreground">
            {{ t('nav.privacy') }}
          </RouterLink>
          <RouterLink to="/terms" class="hover:text-foreground">
            {{ t('nav.terms') }}
          </RouterLink>
        </nav>
      </div>
      <div class="container mt-3">
        <p class="text-xs text-muted-foreground">{{ t('disclaimer.text', { app: APP_NAME }) }}</p>
      </div>
    </footer>
  </div>
</template>
