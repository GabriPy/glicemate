<script setup lang="ts">
import type { Component } from 'vue';
import {
  Activity,
  ArrowRight,
  BarChart3,
  BookOpen,
  CalendarDays,
  ExternalLink,
  Gauge,
  Info,
  KeyRound,
  LineChart,
  Link2,
  Mail,
  ShieldCheck,
  Target,
  TrendingUp,
  TriangleAlert,
} from 'lucide-vue-next';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import Card from '@/components/ui/Card.vue';
import Badge from '@/components/ui/Badge.vue';
import Button from '@/components/ui/Button.vue';
import Alert from '@/components/ui/Alert.vue';
import PageHeader from '@/components/ui/PageHeader.vue';
import GlucoseChart from '@/components/GlucoseChart.vue';
import { createDemoReadings, DEMO_RANGES } from '@/lib/demo';
import type { ChartEvent } from '@/lib/chart';

const { t } = useI18n();
const router = useRouter();

const demoDayEnd = new Date();
demoDayEnd.setHours(0, 0, 0, 0);
const demoLastReading = new Date(demoDayEnd.getTime() - 15 * 60_000);
const demoDayStart = new Date(demoLastReading);
demoDayStart.setHours(0, 0, 0, 0);
const demoReadings = createDemoReadings(24, 15, demoLastReading.getTime());
const demoStartIso = demoDayStart.toISOString();
const demoEndIso = new Date(demoDayEnd.getTime() - 1).toISOString();

const demoEvents: ChartEvent[] = [
  {
    id: 'demo-insulin-breakfast',
    type: 'insulin',
    at: new Date(demoDayStart.getTime() + 8.5 * 3_600_000).toISOString(),
    label: '6 U',
  },
  {
    id: 'demo-carbs-breakfast',
    type: 'carbs',
    at: new Date(demoDayStart.getTime() + 8.7 * 3_600_000).toISOString(),
    label: '45 g',
  },
  {
    id: 'demo-insulin-lunch',
    type: 'insulin',
    at: new Date(demoDayStart.getTime() + 13 * 3_600_000).toISOString(),
    label: '7 U',
  },
  {
    id: 'demo-carbs-lunch',
    type: 'carbs',
    at: new Date(demoDayStart.getTime() + 13.2 * 3_600_000).toISOString(),
    label: '60 g',
  },
];

interface Metric {
  icon: Component;
  titleKey: string;
  textKey: string;
}

const metrics: Metric[] = [
  { icon: Target, titleKey: 'guide.tirTitle', textKey: 'guide.tirText' },
  { icon: Gauge, titleKey: 'guide.averageTitle', textKey: 'guide.averageText' },
  { icon: TrendingUp, titleKey: 'guide.cvTitle', textKey: 'guide.cvText' },
  { icon: LineChart, titleKey: 'guide.gmiTitle', textKey: 'guide.gmiText' },
  { icon: Activity, titleKey: 'guide.coverageTitle', textKey: 'guide.coverageText' },
];

const chartPoints = [
  'guide.chartPoint1',
  'guide.chartPoint2',
  'guide.chartPoint3',
  'guide.chartPoint4',
];

const limits = ['guide.limit1', 'guide.limit2', 'guide.limit3', 'guide.limit4'];

const faqs = [
  { q: 'landing.faq1Q', a: 'landing.faq1A' },
  { q: 'landing.faq2Q', a: 'landing.faq2A' },
  { q: 'landing.faq4Q', a: 'landing.faq4A' },
  { q: 'guide.faq5Q', a: 'guide.faq5A' },
  { q: 'guide.faq6Q', a: 'guide.faq6A' },
  { q: 'guide.faq7Q', a: 'guide.faq7A' },
];

const libreSteps = [
  { titleKey: 'guide.libreStep1Title', textKey: 'guide.libreStep1Text' },
  { titleKey: 'guide.libreStep2Title', textKey: 'guide.libreStep2Text' },
  { titleKey: 'guide.libreStep3Title', textKey: 'guide.libreStep3Text' },
  { titleKey: 'guide.libreStep4Title', textKey: 'guide.libreStep4Text' },
];
</script>

<template>
  <div class="mx-auto max-w-4xl space-y-6">
    <PageHeader
      :eyebrow="t('nav.guide')"
      :title="t('guide.title')"
      :subtitle="t('guide.subtitle')"
      :icon="BookOpen"
    >
      <template #actions>
        <Button variant="outline" size="sm" @click="router.push('/report')">
          <BarChart3 class="h-4 w-4" />
          {{ t('guide.openReport') }}
        </Button>
        <Button variant="outline" size="sm" @click="router.push('/day')">
          <CalendarDays class="h-4 w-4" />
          {{ t('guide.openDay') }}
        </Button>
      </template>
    </PageHeader>

    <Card padding="lg">
      <div class="flex items-start gap-3">
        <span
          class="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"
        >
          <Info class="h-5 w-5" />
        </span>
        <div>
          <h2 class="text-base font-semibold">{{ t('guide.introTitle') }}</h2>
          <p class="mt-1.5 text-sm leading-relaxed text-muted-foreground">
            {{ t('guide.introText') }}
          </p>
        </div>
      </div>
    </Card>

    <Card padding="lg">
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 class="text-base font-semibold">{{ t('guide.chartTitle') }}</h2>
          <p class="mt-0.5 text-xs text-muted-foreground">
            {{ t('guide.chartSubtitle') }}
          </p>
        </div>
        <Badge variant="neutral">{{ t('guide.demoLabel') }}</Badge>
      </div>

      <div class="mt-4">
        <GlucoseChart
          :readings="demoReadings"
          :ranges="DEMO_RANGES"
          unit="mg_dl"
          :window-hours="null"
          :domain-start="demoStartIso"
          :domain-end="demoEndIso"
          :events="demoEvents"
          :height="240"
          :interactive="false"
        />
      </div>

      <div class="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-[0.6875rem] text-muted-foreground">
        <span class="inline-flex items-center gap-1.5">
          <span class="h-0.5 w-4 rounded-full bg-glucose-inRange" />
          {{ t('glucose.bandInRange') }}
        </span>
        <span class="inline-flex items-center gap-1.5">
          <span class="h-0.5 w-4 rounded-full bg-glucose-high" />
          {{ t('glucose.bandHigh') }} / {{ t('glucose.bandLow') }}
        </span>
        <span class="inline-flex items-center gap-1.5">
          <span class="h-0.5 w-4 rounded-full bg-glucose-veryLow" />
          {{ t('glucose.bandVeryHigh') }} / {{ t('glucose.bandVeryLow') }}
        </span>
      </div>

      <ul class="mt-5 space-y-2.5 border-t border-border/70 pt-4">
        <li
          v-for="point in chartPoints"
          :key="point"
          class="flex items-start gap-2 text-sm leading-relaxed text-muted-foreground"
        >
          <span class="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
          {{ t(point) }}
        </li>
      </ul>
    </Card>

    <section id="libre" class="scroll-mt-24">
      <Card padding="lg" class="space-y-5">
        <div class="flex items-start gap-3">
          <span
            class="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"
          >
            <Link2 class="h-5 w-5" />
          </span>
          <div>
            <h2 class="text-base font-semibold">{{ t('guide.libreTitle') }}</h2>
            <p class="mt-1 text-sm leading-relaxed text-muted-foreground">
              {{ t('guide.libreSubtitle') }}
            </p>
          </div>
        </div>

        <Alert variant="warning" :title="t('guide.libreWarningTitle')">
          {{ t('guide.libreWarning') }}
        </Alert>

        <ol class="space-y-4">
          <li v-for="(step, index) in libreSteps" :key="step.titleKey" class="flex gap-3">
            <span
              class="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary"
            >
              {{ index + 1 }}
            </span>
            <div class="min-w-0">
              <h3 class="text-sm font-semibold">{{ t(step.titleKey) }}</h3>
              <p class="mt-1 text-sm leading-relaxed text-muted-foreground">
                {{ t(step.textKey) }}
              </p>
            </div>
          </li>
        </ol>

        <div class="rounded-xl border border-border/70 bg-surface-muted/40 p-4">
          <div class="flex items-start gap-2.5">
            <KeyRound class="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <div>
              <h3 class="text-sm font-semibold">{{ t('guide.libreSecurityTitle') }}</h3>
              <p class="mt-1 text-sm leading-relaxed text-muted-foreground">
                {{ t('guide.libreSecurityText') }}
              </p>
            </div>
          </div>
        </div>

        <p class="text-sm leading-relaxed text-muted-foreground">
          {{ t('guide.libreNotMedical') }}
        </p>

        <div class="flex flex-wrap gap-3 border-t border-border/70 pt-4">
          <a
            href="https://gluroo.com/support/libre-cgm-troubleshooting/"
            target="_blank"
            rel="noopener noreferrer"
            class="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
          >
            {{ t('guide.libreDocs') }}
            <ExternalLink class="h-3.5 w-3.5" />
          </a>
          <a
            href="https://gluroo.com/support/gluroo-global-connect-ggc-nightscout-compatible-api/"
            target="_blank"
            rel="noopener noreferrer"
            class="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
          >
            {{ t('guide.libreGgcDocs') }}
            <ExternalLink class="h-3.5 w-3.5" />
          </a>
        </div>
      </Card>
    </section>

    <section>
      <div>
        <p class="eyebrow">{{ t('guide.metricsTitle') }}</p>
        <h2 class="mt-2 text-xl font-semibold tracking-tight">{{ t('guide.metricsSubtitle') }}</h2>
      </div>
      <div class="mt-4 grid gap-3 sm:grid-cols-2">
        <Card v-for="metric in metrics" :key="metric.titleKey" padding="md" class="flex gap-3">
          <span
            class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"
          >
            <component :is="metric.icon" class="h-4 w-4" />
          </span>
          <div>
            <h3 class="text-sm font-semibold">{{ t(metric.titleKey) }}</h3>
            <p class="mt-1 text-xs leading-relaxed text-muted-foreground">
              {{ t(metric.textKey) }}
            </p>
          </div>
        </Card>
      </div>
    </section>

    <Card padding="lg">
      <div class="flex items-start gap-3">
        <span
          class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent"
        >
          <LineChart class="h-4 w-4" />
        </span>
        <div>
          <h2 class="text-base font-semibold">{{ t('guide.agpTitle') }}</h2>
          <p class="mt-1 text-sm leading-relaxed text-muted-foreground">{{ t('guide.agpText') }}</p>
        </div>
      </div>
    </Card>

    <Card padding="lg" class="border-glucose-high/30">
      <div class="flex items-start gap-3">
        <span
          class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-glucose-high/10 text-glucose-high"
        >
          <TriangleAlert class="h-4 w-4" />
        </span>
        <div>
          <h2 class="text-base font-semibold">{{ t('guide.limitsTitle') }}</h2>
          <ul class="mt-3 space-y-2">
            <li
              v-for="limit in limits"
              :key="limit"
              class="flex items-start gap-2 text-sm leading-relaxed text-muted-foreground"
            >
              <span class="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-glucose-high" />
              {{ t(limit) }}
            </li>
          </ul>
        </div>
      </div>
    </Card>

    <Card class="divide-y divide-border/70" padding="none">
      <div class="px-5 py-4 sm:px-6">
        <h2 class="text-base font-semibold">{{ t('guide.faqTitle') }}</h2>
      </div>
      <details v-for="faq in faqs" :key="faq.q" class="group">
        <summary
          class="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-left text-sm font-medium transition-colors hover:text-primary [&::-webkit-details-marker]:hidden sm:px-6"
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
        <p class="px-5 pb-4 text-sm leading-relaxed text-muted-foreground sm:px-6">
          {{ t(faq.a) }}
        </p>
      </details>
    </Card>

    <Card padding="lg" class="bg-gradient-to-br from-primary/[0.06] to-accent/[0.05]">
      <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div class="flex items-start gap-3">
          <span
            class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"
          >
            <Mail class="h-4 w-4" />
          </span>
          <div>
            <h2 class="text-base font-semibold">{{ t('guide.supportTitle') }}</h2>
            <p class="mt-1 max-w-xl text-sm leading-relaxed text-muted-foreground">
              {{ t('guide.supportText') }}
            </p>
          </div>
        </div>
        <a
          href="mailto:ghibiri@gmail.com"
          class="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-[0.8125rem] font-medium transition-colors hover:border-primary/40 hover:bg-primary/5"
        >
          {{ t('guide.supportButton') }}
          <ArrowRight class="h-4 w-4" />
        </a>
      </div>
    </Card>

    <div
      class="flex items-start gap-2 rounded-xl border border-border/70 bg-surface-muted/50 p-4 text-xs leading-relaxed text-muted-foreground"
    >
      <ShieldCheck class="mt-0.5 h-4 w-4 shrink-0 text-primary" />
      <p>{{ t('guide.disclaimer') }}</p>
    </div>
  </div>
</template>
