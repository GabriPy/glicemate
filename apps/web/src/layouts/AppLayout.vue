<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { LayoutDashboard, Settings, LogOut, ChevronDown, NotebookPen, Syringe } from 'lucide-vue-next';
import BrandLogo from '@/components/BrandLogo.vue';
import ThemeToggle from '@/components/ThemeToggle.vue';
import LanguageSwitcher from '@/components/LanguageSwitcher.vue';
import Button from '@/components/ui/Button.vue';
import { useAuthStore } from '@/stores/auth';
import { APP_NAME } from '@/lib/branding';

const auth = useAuthStore();
const router = useRouter();
const { t } = useI18n();
const menuOpen = ref(false);

const displayName = computed(
  () => auth.user?.displayName || auth.user?.username || auth.user?.email || '',
);

async function handleLogout(): Promise<void> {
  await auth.logout();
  menuOpen.value = false;
  await router.push({ name: 'login' });
}
</script>

<template>
  <div class="flex min-h-screen flex-col">
    <header
      class="sticky top-0 z-20 border-b border-border/60 bg-background/80 backdrop-blur"
    >
      <div class="container flex h-16 items-center justify-between gap-4">
        <RouterLink to="/" class="shrink-0">
          <BrandLogo :size="30" />
        </RouterLink>

        <nav v-if="auth.isAuthenticated" class="hidden items-center gap-1 sm:flex">
          <RouterLink
            to="/"
            class="inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
            active-class="!text-foreground"
          >
            <LayoutDashboard class="h-4 w-4" />
            {{ t('nav.dashboard') }}
          </RouterLink>
          <RouterLink
            to="/events"
            class="inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
            active-class="!text-foreground"
          >
            <NotebookPen class="h-4 w-4" />
            {{ t('nav.events') }}
          </RouterLink>
          <RouterLink
            to="/devices"
            class="inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
            active-class="!text-foreground"
          >
            <Syringe class="h-4 w-4" />
            {{ t('nav.devices') }}
          </RouterLink>
          <RouterLink
            to="/settings"
            class="inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
            active-class="!text-foreground"
          >
            <Settings class="h-4 w-4" />
            {{ t('nav.settings') }}
          </RouterLink>
        </nav>

        <div class="flex items-center gap-2">
          <LanguageSwitcher />
          <ThemeToggle />

          <template v-if="auth.isAuthenticated">
            <div class="relative">
              <button
                type="button"
                class="inline-flex items-center gap-1 rounded-md border border-input bg-surface-muted px-3 py-1.5 text-sm"
                @click="menuOpen = !menuOpen"
              >
                <span class="max-w-[10rem] truncate">{{ displayName }}</span>
                <ChevronDown class="h-4 w-4" />
              </button>
              <div
                v-if="menuOpen"
                class="absolute right-0 mt-2 w-44 rounded-md border border-border bg-surface p-1 shadow-lg"
              >
                <button
                  type="button"
                  class="flex w-full items-center gap-2 rounded-sm px-3 py-2 text-left text-sm hover:bg-surface-muted"
                  @click="handleLogout"
                >
                  <LogOut class="h-4 w-4" />
                  {{ t('nav.logout') }}
                </button>
              </div>
            </div>
          </template>
          <template v-else>
            <Button size="sm" variant="ghost" @click="router.push('/login')">
              {{ t('nav.login') }}
            </Button>
            <Button size="sm" @click="router.push('/register')">
              {{ t('nav.register') }}
            </Button>
          </template>
        </div>
      </div>
    </header>

    <main class="container flex-1 py-8">
      <slot />
    </main>

    <footer class="border-t border-border/60 py-6">
      <div class="container flex flex-col gap-3 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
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
