<script setup lang="ts">
import type { Component } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import {
  ArrowRight,
  BellRing,
  CalendarClock,
  Check,
  LineChart,
  ShieldCheck,
  Syringe,
} from 'lucide-vue-next';
import Button from '@/components/ui/Button.vue';
import Card from '@/components/ui/Card.vue';

const router = useRouter();
const { t } = useI18n();

interface Feature {
  icon: Component;
  titleKey: string;
  textKey: string;
}

const features: Feature[] = [
  { icon: LineChart, titleKey: 'landing.f1Title', textKey: 'landing.f1Text' },
  { icon: Syringe, titleKey: 'landing.f2Title', textKey: 'landing.f2Text' },
  { icon: CalendarClock, titleKey: 'landing.f3Title', textKey: 'landing.f3Text' },
  { icon: BellRing, titleKey: 'landing.f4Title', textKey: 'landing.f4Text' },
];

const privacyPoints = [
  'landing.privacyPoint1',
  'landing.privacyPoint2',
  'landing.privacyPoint3',
];
</script>

<template>
  <div class="relative">
    <!-- Sfondo decorativo full-bleed: aloni morbidi dietro l'hero (nessuna risorsa esterna). -->
    <div
      class="pointer-events-none absolute left-1/2 top-0 -z-10 h-[34rem] w-screen -translate-x-1/2 overflow-hidden"
    >
      <div
        class="absolute left-1/2 top-[-12rem] h-[34rem] w-[34rem] -translate-x-1/2 rounded-full bg-primary/25 blur-[120px]"
      />
      <div
        class="absolute left-[12%] top-[3rem] h-64 w-64 rounded-full bg-primary/15 blur-[100px]"
      />
      <div
        class="absolute right-[12%] top-[5rem] h-72 w-72 rounded-full bg-primary/15 blur-[110px]"
      />
    </div>

    <!-- Hero -->
    <section class="mx-auto max-w-3xl text-center animate-fade-in">
      <span
        class="inline-flex items-center gap-2 rounded-full border border-border/70 bg-surface/60 px-3 py-1 text-xs text-muted-foreground backdrop-blur"
      >
        <ShieldCheck class="h-3.5 w-3.5 text-primary" />
        {{ t('landing.badge') }}
      </span>

      <h1 class="mt-5 text-3xl font-semibold tracking-tight sm:text-4xl md:text-5xl">
        {{ t('landing.heroTitle') }}
      </h1>
      <p class="mx-auto mt-4 max-w-2xl text-base text-muted-foreground sm:text-lg">
        {{ t('landing.heroSubtitle') }}
      </p>

      <div class="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
        <Button size="lg" class="w-full sm:w-auto" @click="router.push('/register')">
          {{ t('landing.ctaPrimary') }}
          <ArrowRight class="h-4 w-4" />
        </Button>
        <Button
          size="lg"
          variant="outline"
          class="w-full sm:w-auto"
          @click="router.push('/login')"
        >
          {{ t('landing.ctaSecondary') }}
        </Button>
      </div>
    </section>

    <!-- Punti di forza -->
    <section class="mt-16">
      <h2 class="text-center text-xl font-semibold sm:text-2xl">
        {{ t('landing.featuresTitle') }}
      </h2>
      <div class="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card v-for="f in features" :key="f.titleKey" class="p-5">
          <div
            class="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary"
          >
            <component :is="f.icon" class="h-5 w-5" />
          </div>
          <h3 class="mt-4 font-medium">{{ t(f.titleKey) }}</h3>
          <p class="mt-1 text-sm text-muted-foreground">{{ t(f.textKey) }}</p>
        </Card>
      </div>
    </section>

    <!-- Privacy -->
    <section class="mt-16">
      <Card class="p-6 sm:p-8">
        <div class="grid items-center gap-6 md:grid-cols-2">
          <div>
            <div
              class="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary"
            >
              <ShieldCheck class="h-6 w-6" />
            </div>
            <h2 class="mt-4 text-xl font-semibold sm:text-2xl">
              {{ t('landing.privacyTitle') }}
            </h2>
            <p class="mt-2 text-sm text-muted-foreground sm:text-base">
              {{ t('landing.privacyText') }}
            </p>
          </div>
          <ul class="space-y-3">
            <li
              v-for="point in privacyPoints"
              :key="point"
              class="flex items-start gap-3 text-sm"
            >
              <span
                class="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary"
              >
                <Check class="h-3 w-3" />
              </span>
              <span>{{ t(point) }}</span>
            </li>
          </ul>
        </div>
      </Card>
    </section>
  </div>
</template>
