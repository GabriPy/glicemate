<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import type { Component } from 'vue';
import { useI18n } from 'vue-i18n';
import {
  BarChart3,
  BookOpen,
  CalendarDays,
  LayoutDashboard,
  NotebookPen,
  Settings,
  ShieldCheck,
  Syringe,
  Users,
} from 'lucide-vue-next';
import BrandLogo from '@/components/BrandLogo.vue';
import ThemeToggle from '@/components/ThemeToggle.vue';
import LanguageSwitcher from '@/components/LanguageSwitcher.vue';
import UserMenu from '@/components/UserMenu.vue';
import LegalReacceptModal from '@/components/LegalReacceptModal.vue';
import { useAuthStore } from '@/stores/auth';
import { APP_NAME } from '@/lib/branding';
import { APP_VERSION, GIT_COMMIT } from '@/lib/version';

interface NavItem {
  name: string;
  to: string;
  labelKey: string;
  icon: Component;
}

const auth = useAuthStore();
const route = useRoute();
const { t } = useI18n();

const isCaregiver = computed(() => auth.user?.role === 'caregiver');

const ownerNav: NavItem[] = [
  { name: 'dashboard', to: '/', labelKey: 'nav.dashboard', icon: LayoutDashboard },
  { name: 'day', to: '/day', labelKey: 'nav.day', icon: CalendarDays },
  { name: 'events', to: '/events', labelKey: 'nav.events', icon: NotebookPen },
  { name: 'devices', to: '/devices', labelKey: 'nav.devices', icon: Syringe },
  { name: 'settings', to: '/settings', labelKey: 'nav.settings', icon: Settings },
];

const caregiverNav: NavItem[] = [
  { name: 'caregiver-home', to: '/caregiver', labelKey: 'nav.people', icon: Users },
  { name: 'settings', to: '/settings', labelKey: 'nav.settings', icon: Settings },
  { name: 'guide', to: '/guide', labelKey: 'nav.guide', icon: BookOpen },
];

const navItems = computed(() => (isCaregiver.value ? caregiverNav : ownerNav));

const ownerTools: NavItem[] = [
  { name: 'report', to: '/report', labelKey: 'nav.report', icon: BarChart3 },
  { name: 'guide', to: '/guide', labelKey: 'nav.guide', icon: BookOpen },
];

const toolItems = computed(() => (isCaregiver.value ? [] : ownerTools));

const homePath = computed(() => (isCaregiver.value ? '/caregiver' : '/'));

function isActive(name: string): boolean {
  return route.name === name;
}
</script>

<template>
  <div class="min-h-screen bg-background">
    <a
      href="#main"
      class="sr-only rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50"
    >
      {{ t('app.skipToContent') }}
    </a>

    <!-- Sidebar desktop -->
    <aside
      class="fixed inset-y-0 left-0 z-30 hidden w-[17rem] flex-col border-r border-border/70 bg-surface print:hidden lg:flex"
    >
      <div class="flex h-20 items-center px-6">
        <RouterLink :to="homePath" class="rounded-xl focus-visible:ring-2 focus-visible:ring-ring">
          <BrandLogo :size="34" />
        </RouterLink>
      </div>

      <nav class="flex-1 space-y-1 overflow-y-auto px-3" :aria-label="t('nav.menu')">
        <p class="eyebrow px-3 pb-2 pt-2">{{ t('nav.menu') }}</p>
        <RouterLink
          v-for="item in navItems"
          :key="item.name"
          :to="item.to"
          class="group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors"
          :class="
            isActive(item.name)
              ? 'bg-primary/10 text-primary'
              : 'text-muted-foreground hover:bg-surface-muted hover:text-foreground'
          "
          :aria-current="isActive(item.name) ? 'page' : undefined"
        >
          <component
            :is="item.icon"
            class="h-[1.125rem] w-[1.125rem] shrink-0"
            :class="isActive(item.name) ? 'text-primary' : 'text-muted-foreground group-hover:text-foreground'"
          />
          {{ t(item.labelKey) }}
          <span
            v-if="isActive(item.name)"
            class="ml-auto h-1.5 w-1.5 rounded-full bg-primary"
            aria-hidden="true"
          />
        </RouterLink>

        <div v-if="toolItems.length" class="mt-3 border-t border-border/60 pt-3">
          <p class="eyebrow px-3 pb-2">{{ t('nav.tools') }}</p>
          <RouterLink
            v-for="item in toolItems"
            :key="item.name"
            :to="item.to"
            class="group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors"
            :class="
              isActive(item.name)
                ? 'bg-primary/10 text-primary'
                : 'text-muted-foreground hover:bg-surface-muted hover:text-foreground'
            "
            :aria-current="isActive(item.name) ? 'page' : undefined"
          >
            <component
              :is="item.icon"
              class="h-[1.125rem] w-[1.125rem] shrink-0"
              :class="isActive(item.name) ? 'text-primary' : 'text-muted-foreground group-hover:text-foreground'"
            />
            {{ t(item.labelKey) }}
          </RouterLink>
        </div>
      </nav>

      <div class="px-3 pb-3">
        <div
          class="rounded-2xl border border-primary/15 bg-gradient-to-br from-primary/[0.08] via-surface to-accent/[0.07] p-4"
        >
          <span
            class="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary"
          >
            <ShieldCheck class="h-4 w-4" />
          </span>
          <p class="mt-2.5 text-[0.8125rem] font-semibold leading-snug">
            {{ t('app.privacyBadgeTitle') }}
          </p>
          <p class="mt-1 text-[0.7rem] leading-relaxed text-muted-foreground">
            {{ t('app.privacyBadgeText') }}
          </p>
        </div>
      </div>

      <div class="space-y-2 border-t border-border/70 p-3">
        <div class="flex items-center gap-2">
          <LanguageSwitcher />
          <ThemeToggle />
        </div>
        <UserMenu v-if="auth.isAuthenticated" align="up" />
      </div>
    </aside>

    <div class="print:pl-0 lg:pl-[17rem]">
      <!-- Header mobile -->
      <header class="glass-bar sticky top-0 z-20 border-b print:hidden lg:hidden">
        <div class="flex h-16 items-center justify-between gap-3 px-4">
          <RouterLink :to="homePath" class="rounded-xl">
            <BrandLogo :size="30" />
          </RouterLink>
          <div class="flex items-center gap-2">
            <ThemeToggle />
            <UserMenu v-if="auth.isAuthenticated" compact />
          </div>
        </div>
      </header>

      <main
        id="main"
        class="mx-auto w-full max-w-6xl px-4 pb-28 pt-6 sm:px-6 lg:px-10 lg:pb-12 lg:pt-10 print:mx-0 print:max-w-none print:p-0"
      >
        <slot />
      </main>

      <footer class="mx-auto w-full max-w-6xl px-4 pb-28 sm:px-6 lg:px-10 lg:pb-8 print:hidden">
        <div
          class="flex flex-col gap-3 border-t border-border/70 pt-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between"
        >
          <p :title="`commit ${GIT_COMMIT}`">
            © {{ new Date().getFullYear() }} {{ APP_NAME }}
            <span class="ml-1 text-muted-foreground/70">v{{ APP_VERSION }}</span>
          </p>
          <nav class="flex flex-wrap items-center gap-4">
            <RouterLink to="/guide" class="transition-colors hover:text-foreground">
              {{ t('nav.guide') }}
            </RouterLink>
            <RouterLink to="/security" class="transition-colors hover:text-foreground">
              {{ t('nav.security') }}
            </RouterLink>
            <RouterLink to="/accessibility" class="transition-colors hover:text-foreground">
              {{ t('nav.accessibility') }}
            </RouterLink>
            <RouterLink to="/privacy" class="transition-colors hover:text-foreground">
              {{ t('nav.privacy') }}
            </RouterLink>
            <RouterLink to="/terms" class="transition-colors hover:text-foreground">
              {{ t('nav.terms') }}
            </RouterLink>
          </nav>
        </div>
        <p class="mt-3 max-w-4xl text-[0.7rem] leading-relaxed text-muted-foreground/80">
          {{ t('disclaimer.text', { app: APP_NAME }) }}
        </p>
      </footer>
    </div>

    <!-- Navigazione mobile -->
    <nav
      class="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-border/70 bg-surface/95 backdrop-blur-xl print:hidden lg:hidden"
      :aria-label="t('nav.menu')"
    >
      <div class="mx-auto flex max-w-md items-stretch justify-around px-2 pb-1 pt-1.5">
        <RouterLink
          v-for="item in navItems"
          :key="item.name"
          :to="item.to"
          class="flex flex-1 flex-col items-center gap-0.5 rounded-lg px-0.5 py-1.5 text-[0.6rem] font-medium transition-colors"
          :class="isActive(item.name) ? 'text-primary' : 'text-muted-foreground'"
          :aria-current="isActive(item.name) ? 'page' : undefined"
        >
          <span
            class="inline-flex h-8 w-12 items-center justify-center rounded-full transition-colors"
            :class="isActive(item.name) ? 'bg-primary/10' : ''"
          >
            <component :is="item.icon" class="h-[1.1rem] w-[1.1rem]" />
          </span>
          {{ t(item.labelKey) }}
        </RouterLink>
      </div>
    </nav>

    <LegalReacceptModal />
  </div>
</template>
