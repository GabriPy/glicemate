<script setup lang="ts">
import type { Component } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import {
  ArrowRight,
  BellRing,
  CalendarClock,
  Check,
  ChevronRight,
  Fingerprint,
  LineChart,
  ShieldCheck,
  Sparkles,
  Syringe,
} from 'lucide-vue-next';
import Button from '@/components/ui/Button.vue';
import Card from '@/components/ui/Card.vue';
import Badge from '@/components/ui/Badge.vue';
import GlucoseChart from '@/components/GlucoseChart.vue';
import { createDemoReadings, DEMO_RANGES } from '@/lib/demo';
import { computeGlucoseStats } from '@/lib/glucoseStats';

const router = useRouter();
const { t } = useI18n();

interface Feature {
  icon: Component;
  titleKey: string;
  textKey: string;
  tone: string;
}

const features: Feature[] = [
  {
    icon: LineChart,
    titleKey: 'landing.f1Title',
    textKey: 'landing.f1Text',
    tone: 'bg-primary/10 text-primary',
  },
  {
    icon: Syringe,
    titleKey: 'landing.f2Title',
    textKey: 'landing.f2Text',
    tone: 'bg-accent/10 text-accent',
  },
  {
    icon: CalendarClock,
    titleKey: 'landing.f3Title',
    textKey: 'landing.f3Text',
    tone: 'bg-primary/10 text-primary',
  },
  {
    icon: BellRing,
    titleKey: 'landing.f4Title',
    textKey: 'landing.f4Text',
    tone: 'bg-accent/10 text-accent',
  },
];

const steps = [
  { number: '01', titleKey: 'landing.step1Title', textKey: 'landing.step1Text' },
  { number: '02', titleKey: 'landing.step2Title', textKey: 'landing.step2Text' },
  { number: '03', titleKey: 'landing.step3Title', textKey: 'landing.step3Text' },
];

const privacyPoints = [
  'landing.privacyPoint1',
  'landing.privacyPoint2',
  'landing.privacyPoint3',
];

const faqs = [
  { q: 'landing.faq1Q', a: 'landing.faq1A' },
  { q: 'landing.faq2Q', a: 'landing.faq2A' },
  { q: 'landing.faq3Q', a: 'landing.faq3A' },
  { q: 'landing.faq4Q', a: 'landing.faq4A' },
];

const demoReadings = createDemoReadings(24, 15);
const demoStats = computeGlucoseStats(demoReadings, DEMO_RANGES);
const demoTir = Math.round(demoStats.timeInRange);
const demoAverage = Math.round(demoStats.average);

const trust = [
  { key: 'landing.trust1', icon: Fingerprint },
  { key: 'landing.trust2', icon: ShieldCheck },
  { key: 'landing.trust3', icon: Check },
];
</script>

<template>
  <div class="relative overflow-x-clip">
    <!-- Decorazioni di sfondo -->
    <div
      class="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[46rem] overflow-hidden"
      aria-hidden="true"
    >
      <div
        class="absolute left-1/2 top-[-16rem] h-[38rem] w-[60rem] -translate-x-1/2 rounded-full bg-primary/20 blur-[130px]"
      />
      <div
        class="absolute left-[8%] top-[14rem] h-72 w-72 rounded-full bg-accent/15 blur-[110px]"
      />
      <div
        class="absolute right-[6%] top-[6rem] h-80 w-80 rounded-full bg-primary/15 blur-[120px]"
      />
      <div class="absolute inset-0 bg-dot-grid opacity-40 [mask-image:linear-gradient(to_bottom,black,transparent_75%)]" />
    </div>

    <!-- Hero -->
    <section class="container relative pb-16 pt-12 sm:pt-16 lg:pb-24 lg:pt-20">
      <div class="grid items-center gap-12 lg:grid-cols-[1.02fr_1fr] lg:gap-16">
        <div class="animate-fade-up">
          <span
            class="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/[0.06] px-3 py-1.5 text-xs font-medium text-primary"
          >
            <ShieldCheck class="h-3.5 w-3.5" />
            {{ t('landing.badge') }}
          </span>

          <h1
            class="font-display mt-5 max-w-2xl text-balance text-[2.6rem] leading-[1.04] tracking-tight sm:text-5xl lg:text-[3.75rem]"
          >
            {{ t('landing.heroTitle') }}
          </h1>
          <p class="mt-5 max-w-xl text-pretty text-base leading-relaxed text-muted-foreground sm:text-lg">
            {{ t('landing.heroSubtitle') }}
          </p>

          <div class="mt-8 flex flex-col gap-3 sm:flex-row">
            <Button size="lg" @click="router.push('/register')">
              {{ t('landing.ctaPrimary') }}
              <ArrowRight class="h-4 w-4" />
            </Button>
            <Button size="lg" variant="outline" @click="router.push('/login')">
              {{ t('landing.ctaSecondary') }}
            </Button>
          </div>

          <ul class="mt-8 flex flex-wrap gap-x-6 gap-y-2.5">
            <li
              v-for="item in trust"
              :key="item.key"
              class="inline-flex items-center gap-2 text-xs font-medium text-muted-foreground"
            >
              <span class="inline-flex h-5 w-5 items-center justify-center rounded-full bg-glucose-inRange/10 text-glucose-inRange">
                <component :is="item.icon" class="h-3 w-3" />
              </span>
              {{ t(item.key) }}
            </li>
          </ul>
        </div>

        <!-- Anteprima prodotto -->
        <div class="relative animate-fade-up lg:pl-4" style="animation-delay: 120ms">
          <div
            class="pointer-events-none absolute -inset-5 rounded-[2.75rem] bg-gradient-to-br from-primary/25 via-accent/20 to-transparent blur-2xl"
            aria-hidden="true"
          />

          <Card padding="none" variant="default" class="relative overflow-hidden shadow-lift">
            <!-- Chrome della finestra -->
            <div class="flex items-center gap-2 border-b border-border/70 bg-surface-muted/60 px-4 py-2.5">
              <span class="flex gap-1.5" aria-hidden="true">
                <span class="h-2.5 w-2.5 rounded-full bg-destructive/60" />
                <span class="h-2.5 w-2.5 rounded-full bg-glucose-high/60" />
                <span class="h-2.5 w-2.5 rounded-full bg-glucose-inRange/60" />
              </span>
              <span class="mx-auto rounded-md bg-surface px-3 py-0.5 text-[0.65rem] text-muted-foreground">
                glicemate.it
              </span>
              <Badge size="sm" variant="neutral">{{ t('landing.previewBadge') }}</Badge>
            </div>

            <div class="p-5 sm:p-6">
              <div class="flex items-start justify-between gap-3">
                <div>
                  <p class="text-xs font-medium text-muted-foreground">{{ t('glucose.latest') }}</p>
                  <div class="mt-1 flex items-end gap-1.5">
                    <span class="num text-4xl font-semibold leading-none tracking-tight">112</span>
                    <span class="mb-0.5 text-xs text-muted-foreground">mg/dL</span>
                  </div>
                </div>
                <Badge variant="success" dot>{{ t('glucose.bandInRange') }}</Badge>
              </div>

              <div class="mt-4">
                <GlucoseChart
                  :readings="demoReadings"
                  :ranges="DEMO_RANGES"
                  unit="mg_dl"
                  :window-hours="24"
                  :height="180"
                  :interactive="false"
                />
              </div>

              <div class="mt-4 grid grid-cols-3 gap-2 border-t border-border/70 pt-4">
                <div>
                  <p class="text-[0.6rem] uppercase tracking-wider text-muted-foreground">
                    {{ t('stats.timeInRange') }}
                  </p>
                  <p class="num mt-0.5 text-sm font-semibold">{{ demoTir }}%</p>
                </div>
                <div>
                  <p class="text-[0.6rem] uppercase tracking-wider text-muted-foreground">
                    {{ t('stats.average') }}
                  </p>
                  <p class="num mt-0.5 text-sm font-semibold">{{ demoAverage }} mg/dL</p>
                </div>
                <div>
                  <p class="text-[0.6rem] uppercase tracking-wider text-muted-foreground">
                    {{ t('stats.gmi') }}
                  </p>
                  <p class="num mt-0.5 text-sm font-semibold">{{ demoStats.gmi.toFixed(1) }}%</p>
                </div>
              </div>
            </div>
          </Card>

          <!-- Etichette fluttuanti -->
          <div
            class="absolute -bottom-6 -left-6 hidden items-center gap-3 rounded-2xl border border-border/70 bg-surface p-3 shadow-lift sm:flex"
          >
            <span class="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-glucose-inRange/10 text-glucose-inRange">
              <ShieldCheck class="h-4 w-4" />
            </span>
            <div>
              <p class="text-[0.65rem] text-muted-foreground">{{ t('stats.timeInRange') }}</p>
              <p class="text-sm font-semibold">{{ demoTir }}%</p>
            </div>
          </div>
          <div
            class="absolute -right-4 -top-4 hidden items-center gap-2 rounded-full border border-border/70 bg-surface px-3 py-1.5 shadow-soft sm:flex"
          >
            <span class="h-1.5 w-1.5 animate-pulse-soft rounded-full bg-glucose-inRange" />
            <span class="text-[0.65rem] font-medium">{{ t('glucose.connected') }}</span>
          </div>
        </div>
      </div>
    </section>

    <!-- Funzioni -->
    <section id="funzioni" class="container scroll-mt-28 py-14 lg:py-20">
      <div class="mx-auto max-w-2xl text-center">
        <p class="eyebrow">{{ t('landing.navFeatures') }}</p>
        <h2 class="font-display mt-3 text-balance text-3xl tracking-tight sm:text-4xl">
          {{ t('landing.featuresTitle') }}
        </h2>
        <p class="mt-3 text-pretty text-sm leading-relaxed text-muted-foreground sm:text-base">
          {{ t('landing.featuresSubtitle') }}
        </p>
      </div>

      <div class="mt-10 grid gap-4 sm:grid-cols-2">
        <Card
          v-for="feature in features"
          :key="feature.titleKey"
          padding="lg"
          class="card-interactive group"
        >
          <div
            class="inline-flex h-11 w-11 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-105"
            :class="feature.tone"
          >
            <component :is="feature.icon" class="h-5 w-5" />
          </div>
          <h3 class="mt-5 text-base font-semibold">{{ t(feature.titleKey) }}</h3>
          <p class="mt-2 text-sm leading-relaxed text-muted-foreground">
            {{ t(feature.textKey) }}
          </p>
        </Card>
      </div>
    </section>

    <!-- Come funziona -->
    <section id="come-funziona" class="scroll-mt-28 py-14 lg:py-20">
      <div class="container">
        <div class="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
          <div>
            <p class="eyebrow">{{ t('landing.navHow') }}</p>
            <h2 class="font-display mt-3 text-balance text-3xl tracking-tight sm:text-4xl">
              {{ t('landing.howTitle') }}
            </h2>
            <p class="mt-3 max-w-sm text-sm leading-relaxed text-muted-foreground">
              {{ t('landing.howSubtitle') }}
            </p>
          </div>

          <ol class="relative space-y-3">
            <li
              v-for="(step, index) in steps"
              :key="step.number"
              class="relative flex gap-4 rounded-2xl border border-border/70 bg-surface p-5 shadow-soft sm:gap-5 sm:p-6"
            >
              <span
                class="font-display flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-sm font-semibold text-primary"
              >
                {{ step.number }}
              </span>
              <div>
                <h3 class="text-base font-semibold">{{ t(step.titleKey) }}</h3>
                <p class="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                  {{ t(step.textKey) }}
                </p>
              </div>
              <ChevronRight
                v-if="index < steps.length - 1"
                class="absolute -bottom-4 left-[2.1rem] hidden h-4 w-4 rotate-90 text-border sm:block"
                aria-hidden="true"
              />
            </li>
          </ol>
        </div>
      </div>
    </section>

    <!-- Sicurezza -->
    <section id="sicurezza" class="container scroll-mt-28 py-14 lg:py-20">
      <div
        class="relative overflow-hidden rounded-3xl bg-[#0a1020] px-6 py-10 text-white shadow-lift sm:px-10 lg:px-14 lg:py-14"
      >
        <div
          class="pointer-events-none absolute inset-0 opacity-90"
          aria-hidden="true"
          style="
            background:
              radial-gradient(40rem 26rem at 10% 0%, rgba(43, 82, 232, 0.45), transparent 60%),
              radial-gradient(32rem 24rem at 95% 100%, rgba(124, 77, 255, 0.35), transparent 65%);
          "
        />
        <div class="pointer-events-none absolute inset-0 bg-dot-grid opacity-[0.12]" aria-hidden="true" />

        <div class="relative grid gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
          <div>
            <span
              class="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium text-white/80"
            >
              <ShieldCheck class="h-3.5 w-3.5" />
              {{ t('landing.navPrivacy') }}
            </span>
            <h2 class="font-display mt-5 max-w-lg text-balance text-3xl tracking-tight sm:text-4xl">
              {{ t('landing.privacyTitle') }}
            </h2>
            <p class="mt-4 max-w-lg text-sm leading-relaxed text-white/65">
              {{ t('landing.privacyText') }}
            </p>

            <ul class="mt-7 space-y-3">
              <li
                v-for="point in privacyPoints"
                :key="point"
                class="flex items-start gap-3 text-sm text-white/85"
              >
                <span
                  class="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/10"
                >
                  <Check class="h-3 w-3" />
                </span>
                {{ t(point) }}
              </li>
            </ul>

            <RouterLink
              to="/privacy"
              class="mt-8 inline-flex items-center gap-1.5 text-sm font-medium text-white/80 transition-colors hover:text-white"
            >
              {{ t('privacy.title') }}
              <ArrowRight class="h-4 w-4" />
            </RouterLink>
          </div>

          <div class="grid gap-3">
            <div class="rounded-2xl border border-white/15 bg-white/[0.07] p-5 backdrop-blur">
              <div class="flex items-center gap-2 text-xs text-white/60">
                <Fingerprint class="h-4 w-4" />
                {{ t('app.privacyBadgeTitle') }}
              </div>
              <p class="mt-2 text-sm leading-relaxed text-white/85">
                {{ t('app.privacyBadgeText') }}
              </p>
            </div>
            <div class="rounded-2xl border border-white/15 bg-white/[0.07] p-5 backdrop-blur">
              <div class="flex items-center gap-2 text-xs text-white/60">
                <Sparkles class="h-4 w-4" />
                {{ t('consent.title') }}
              </div>
              <p class="mt-2 text-sm leading-relaxed text-white/85">
                {{ t('consent.revokeConsequences') }}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- FAQ -->
    <section class="container py-14 lg:py-20">
      <div class="mx-auto max-w-3xl">
        <div class="text-center">
          <p class="eyebrow">FAQ</p>
          <h2 class="font-display mt-3 text-3xl tracking-tight sm:text-4xl">
            {{ t('landing.faqTitle') }}
          </h2>
        </div>

        <Card class="mt-8 divide-y divide-border/70" padding="none">
          <details v-for="faq in faqs" :key="faq.q" class="group">
            <summary
              class="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-5 text-left text-sm font-medium transition-colors hover:text-primary [&::-webkit-details-marker]:hidden sm:px-6"
            >
              {{ t(faq.q) }}
              <span
                class="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-border text-muted-foreground transition-transform duration-300 group-open:rotate-45"
              >
                <svg viewBox="0 0 16 16" class="h-3 w-3" fill="none" stroke="currentColor" stroke-width="1.8">
                  <path d="M8 3v10M3 8h10" stroke-linecap="round" />
                </svg>
              </span>
            </summary>
            <p class="px-5 pb-5 text-sm leading-relaxed text-muted-foreground sm:px-6">
              {{ t(faq.a) }}
            </p>
          </details>
        </Card>
      </div>
    </section>

    <!-- CTA finale -->
    <section class="container pb-8 pt-6 lg:pb-16">
      <div
        class="relative overflow-hidden rounded-3xl border border-primary/15 bg-gradient-to-br from-primary/[0.10] via-surface to-accent/[0.10] px-6 py-12 text-center sm:px-10 lg:py-16"
      >
        <div
          class="pointer-events-none absolute -left-20 -top-20 h-64 w-64 rounded-full bg-primary/15 blur-3xl"
          aria-hidden="true"
        />
        <div
          class="pointer-events-none absolute -bottom-24 -right-16 h-72 w-72 rounded-full bg-accent/15 blur-3xl"
          aria-hidden="true"
        />

        <div class="relative mx-auto max-w-xl">
          <span
            class="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-gradient text-white shadow-glow"
          >
            <Sparkles class="h-5 w-5" />
          </span>
          <h2 class="font-display mt-5 text-balance text-3xl tracking-tight sm:text-4xl">
            {{ t('landing.ctaTitle') }}
          </h2>
          <p class="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
            {{ t('landing.ctaText') }}
          </p>
          <div class="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Button size="lg" @click="router.push('/register')">
              {{ t('landing.ctaButton') }}
              <ArrowRight class="h-4 w-4" />
            </Button>
            <Button size="lg" variant="ghost" @click="router.push('/login')">
              {{ t('landing.ctaSecondary') }}
            </Button>
          </div>
          <p class="mt-4 text-xs text-muted-foreground">{{ t('landing.ctaNote') }}</p>
        </div>
      </div>
    </section>
  </div>
</template>
