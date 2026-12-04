<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { AlertTriangle, ArrowUpRight, LineChart, ShieldCheck, Sparkles } from 'lucide-vue-next';
import BrandLogo from '@/components/BrandLogo.vue';
import LanguageSwitcher from '@/components/LanguageSwitcher.vue';
import ThemeToggle from '@/components/ThemeToggle.vue';
import { APP_NAME } from '@/lib/branding';

const { t } = useI18n();

const points = [
  'auth.panelPoint1',
  'auth.panelPoint2',
  'auth.panelPoint3',
];
</script>

<template>
  <div class="min-h-screen lg:grid lg:grid-cols-[1.05fr_1fr]">
    <!-- Pannello di marca (solo desktop) -->
    <aside
      class="relative hidden flex-col justify-between overflow-hidden bg-[#0a1020] p-12 text-white lg:flex"
    >
      <div
        class="pointer-events-none absolute inset-0 opacity-90"
        aria-hidden="true"
        style="
          background:
            radial-gradient(48rem 32rem at 15% 0%, rgba(43, 82, 232, 0.5), transparent 60%),
            radial-gradient(36rem 28rem at 90% 90%, rgba(124, 77, 255, 0.42), transparent 65%);
        "
      />
      <div
        class="pointer-events-none absolute inset-0 bg-dot-grid opacity-[0.15]"
        aria-hidden="true"
      />

      <div class="relative">
        <BrandLogo :size="36" inverted />
      </div>

      <div class="relative max-w-md">
        <span
          class="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium text-white/80 backdrop-blur"
        >
          <Sparkles class="h-3.5 w-3.5" />
          {{ t('auth.panelBadge') }}
        </span>
        <h2 class="font-display mt-6 text-[2.75rem] leading-[1.08] tracking-tight text-white">
          {{ t('auth.panelTitle') }}
        </h2>
        <p class="mt-4 text-sm leading-relaxed text-white/65">
          {{ t('auth.panelSubtitle') }}
        </p>

        <ul class="mt-7 space-y-3">
          <li
            v-for="point in points"
            :key="point"
            class="flex items-start gap-3 text-sm text-white/80"
          >
            <span
              class="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/10 text-white"
            >
              <ShieldCheck class="h-3 w-3" />
            </span>
            {{ t(point) }}
          </li>
        </ul>
      </div>

      <!-- Anteprima illustrativa del prodotto -->
      <div class="relative max-w-md">
        <div
          class="rounded-2xl border border-white/15 bg-white/[0.07] p-5 shadow-2xl backdrop-blur-xl"
        >
          <div class="flex items-center justify-between text-xs text-white/60">
            <span class="inline-flex items-center gap-1.5">
              <LineChart class="h-3.5 w-3.5" />
              {{ t('auth.panelPreview') }}
            </span>
            <span class="inline-flex items-center gap-1 text-glucose-inRange">
              <ArrowUpRight class="h-3.5 w-3.5" />
              78% {{ t('auth.panelStat') }}
            </span>
          </div>
          <svg viewBox="0 0 320 96" class="mt-3 h-24 w-full" aria-hidden="true">
            <defs>
              <linearGradient id="auth-chart-line" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stop-color="#7c9bff" />
                <stop offset="1" stop-color="#b79cff" />
              </linearGradient>
              <linearGradient id="auth-chart-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stop-color="#7c9bff" stop-opacity="0.35" />
                <stop offset="1" stop-color="#7c9bff" stop-opacity="0" />
              </linearGradient>
            </defs>
            <rect x="0" y="34" width="320" height="34" fill="#34d399" fill-opacity="0.12" />
            <path
              d="M0 58 C 18 54, 28 40, 46 44 S 76 66, 94 60 S 122 30, 142 36 S 172 62, 192 50 S 220 28, 240 34 S 272 54, 292 42 S 310 34, 320 36 L 320 96 L 0 96 Z"
              fill="url(#auth-chart-fill)"
            />
            <path
              d="M0 58 C 18 54, 28 40, 46 44 S 76 66, 94 60 S 122 30, 142 36 S 172 62, 192 50 S 220 28, 240 34 S 272 54, 292 42 S 310 34, 320 36"
              fill="none"
              stroke="url(#auth-chart-line)"
              stroke-width="2.5"
              stroke-linecap="round"
            />
            <circle cx="320" cy="36" r="4" fill="#fff" />
          </svg>
          <div class="mt-1 flex items-end justify-between">
            <div>
              <p class="text-[0.65rem] uppercase tracking-wider text-white/50">
                {{ t('glucose.latest') }}
              </p>
              <p class="num text-2xl font-semibold text-white">
                112 <span class="text-sm font-normal text-white/50">mg/dL</span>
              </p>
            </div>
            <span
              class="rounded-full border border-glucose-inRange/30 bg-glucose-inRange/15 px-2.5 py-1 text-[0.65rem] font-medium text-glucose-inRange"
            >
              {{ t('glucose.bandInRange') }}
            </span>
          </div>
        </div>
      </div>
    </aside>

    <!-- Form -->
    <div class="relative flex min-h-screen flex-col">
      <div
        class="pointer-events-none absolute inset-x-0 top-0 -z-10 h-64 bg-[radial-gradient(40rem_24rem_at_70%_-20%,hsl(var(--primary)/0.14),transparent)]"
        aria-hidden="true"
      />

      <header class="flex items-center justify-between gap-3 px-5 py-5 sm:px-8">
        <RouterLink to="/welcome" class="rounded-xl lg:invisible">
          <BrandLogo :size="30" />
        </RouterLink>
        <div class="flex items-center gap-2">
          <LanguageSwitcher />
          <ThemeToggle />
        </div>
      </header>

      <main class="flex flex-1 items-center justify-center px-5 pb-10 sm:px-8">
        <div class="w-full max-w-md animate-fade-up">
          <slot />
        </div>
      </main>

      <footer class="px-5 pb-8 sm:px-8">
        <div
          class="mx-auto flex max-w-md items-start gap-2 rounded-xl border border-border/70 bg-surface-muted/60 p-3 text-[0.7rem] leading-relaxed text-muted-foreground"
        >
          <AlertTriangle class="mt-0.5 h-4 w-4 shrink-0" />
          <p>{{ t('disclaimer.text', { app: APP_NAME }) }}</p>
        </div>
      </footer>
    </div>
  </div>
</template>
