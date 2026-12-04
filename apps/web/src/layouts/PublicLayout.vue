<script setup lang="ts">
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { ArrowRight, ShieldCheck } from 'lucide-vue-next';
import BrandLogo from '@/components/BrandLogo.vue';
import ThemeToggle from '@/components/ThemeToggle.vue';
import LanguageSwitcher from '@/components/LanguageSwitcher.vue';
import Button from '@/components/ui/Button.vue';
import { useAuthStore } from '@/stores/auth';
import { APP_NAME } from '@/lib/branding';

const router = useRouter();
const route = useRoute();
const auth = useAuthStore();
const { t } = useI18n();

const sections = [
  { hash: '#funzioni', labelKey: 'landing.navFeatures' },
  { hash: '#come-funziona', labelKey: 'landing.navHow' },
  { hash: '#sicurezza', labelKey: 'landing.navPrivacy' },
];

function goTo(hash: string): void {
  if (route.name === 'landing') {
    document.querySelector(hash)?.scrollIntoView({ behavior: 'smooth' });
    return;
  }
  void router.push({ path: '/welcome', hash });
}
</script>

<template>
  <div class="flex min-h-screen flex-col overflow-x-clip">
    <header class="sticky top-0 z-30">
      <div class="container">
        <div
          class="mt-3 flex h-16 items-center justify-between gap-4 rounded-2xl border border-border/70 bg-surface/80 px-4 shadow-soft backdrop-blur-xl sm:px-5"
        >
          <RouterLink to="/welcome" class="shrink-0 rounded-xl">
            <span class="sm:hidden">
              <BrandLogo :size="30" :show-name="false" />
            </span>
            <span class="hidden sm:inline-flex">
              <BrandLogo :size="32" />
            </span>
          </RouterLink>

          <nav class="hidden items-center gap-1 md:flex" :aria-label="t('nav.menu')">
            <button
              v-for="section in sections"
              :key="section.hash"
              type="button"
              class="rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
              @click="goTo(section.hash)"
            >
              {{ t(section.labelKey) }}
            </button>
          </nav>

          <div class="flex items-center gap-2">
            <div class="md:block">
              <LanguageSwitcher />
            </div>
            <div class="hidden min-[360px]:block">
              <ThemeToggle />
            </div>
            <template v-if="auth.isAuthenticated">
              <Button size="sm" class="ml-1" @click="router.push('/')">
                {{ t('nav.dashboard') }}
                <ArrowRight class="h-4 w-4" />
              </Button>
            </template>
            <template v-else>
              <Button
                size="sm"
                variant="ghost"
                class="hidden sm:inline-flex"
                @click="router.push('/login')"
              >
                {{ t('nav.login') }}
              </Button>
              <Button size="sm" class="ml-1" @click="router.push('/register')">
                {{ t('nav.register') }}
              </Button>
            </template>
          </div>
        </div>
      </div>
    </header>

    <main class="flex-1">
      <slot />
    </main>

    <footer class="mt-20 border-t border-border/70 bg-surface/60">
      <div class="container py-12">
        <div class="grid gap-10 md:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <div class="max-w-xs">
            <BrandLogo :size="32" />
            <p class="mt-4 text-sm leading-relaxed text-muted-foreground">
              {{ t('app.description') }}
            </p>
            <div
              class="mt-5 inline-flex items-center gap-2 rounded-full border border-glucose-inRange/25 bg-glucose-inRange/[0.07] px-3 py-1.5 text-xs font-medium text-glucose-inRange"
            >
              <ShieldCheck class="h-3.5 w-3.5" />
              {{ t('landing.badge') }}
            </div>
          </div>

          <div>
            <p class="eyebrow mb-3">{{ t('footer.product') }}</p>
            <ul class="space-y-2.5 text-sm text-muted-foreground">
              <li>
                <button class="transition-colors hover:text-foreground" @click="goTo('#funzioni')">
                  {{ t('landing.navFeatures') }}
                </button>
              </li>
              <li>
                <button class="transition-colors hover:text-foreground" @click="goTo('#come-funziona')">
                  {{ t('landing.navHow') }}
                </button>
              </li>
              <li>
                <button class="transition-colors hover:text-foreground" @click="goTo('#sicurezza')">
                  {{ t('landing.navPrivacy') }}
                </button>
              </li>
            </ul>
          </div>

          <div>
            <p class="eyebrow mb-3">{{ t('footer.account') }}</p>
            <ul class="space-y-2.5 text-sm text-muted-foreground">
              <li>
                <RouterLink to="/login" class="transition-colors hover:text-foreground">
                  {{ t('nav.login') }}
                </RouterLink>
              </li>
              <li>
                <RouterLink to="/register" class="transition-colors hover:text-foreground">
                  {{ t('nav.register') }}
                </RouterLink>
              </li>
            </ul>
          </div>

          <div>
            <p class="eyebrow mb-3">{{ t('footer.legal') }}</p>
            <ul class="space-y-2.5 text-sm text-muted-foreground">
              <li>
                <RouterLink to="/security" class="transition-colors hover:text-foreground">
                  {{ t('nav.security') }}
                </RouterLink>
              </li>
              <li>
                <RouterLink to="/accessibility" class="transition-colors hover:text-foreground">
                  {{ t('nav.accessibility') }}
                </RouterLink>
              </li>
              <li>
                <RouterLink to="/privacy" class="transition-colors hover:text-foreground">
                  {{ t('nav.privacy') }}
                </RouterLink>
              </li>
              <li>
                <RouterLink to="/terms" class="transition-colors hover:text-foreground">
                  {{ t('nav.terms') }}
                </RouterLink>
              </li>
            </ul>
          </div>
        </div>

        <div
          class="mt-10 flex flex-col gap-3 border-t border-border/70 pt-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between"
        >
          <p>© {{ new Date().getFullYear() }} {{ APP_NAME }}</p>
          <p class="max-w-2xl leading-relaxed sm:text-right">
            {{ t('disclaimer.text', { app: APP_NAME }) }}
          </p>
        </div>
      </div>
    </footer>
  </div>
</template>
