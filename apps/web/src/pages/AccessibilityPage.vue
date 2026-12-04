<script setup lang="ts">
import {
  Accessibility,
  BookOpen,
  Check,
  Contrast,
  Keyboard,
  Languages,
  Mail,
  MonitorSmartphone,
  Move,
  Tag,
} from 'lucide-vue-next';
import { useI18n } from 'vue-i18n';
import Card from '@/components/ui/Card.vue';
import Badge from '@/components/ui/Badge.vue';
import PageHeader from '@/components/ui/PageHeader.vue';

const { t } = useI18n();

const measures = [
  { icon: Keyboard, titleKey: 'accessibility.m1Title', textKey: 'accessibility.m1Text' },
  { icon: Contrast, titleKey: 'accessibility.m2Title', textKey: 'accessibility.m2Text' },
  { icon: Tag, titleKey: 'accessibility.m3Title', textKey: 'accessibility.m3Text' },
  { icon: Move, titleKey: 'accessibility.m4Title', textKey: 'accessibility.m4Text' },
  { icon: MonitorSmartphone, titleKey: 'accessibility.m5Title', textKey: 'accessibility.m5Text' },
  { icon: Languages, titleKey: 'accessibility.m6Title', textKey: 'accessibility.m6Text' },
];

const limits = ['accessibility.limit1', 'accessibility.limit2', 'accessibility.limit3'];
</script>

<template>
  <div class="mx-auto max-w-4xl space-y-6">
    <PageHeader
      :eyebrow="t('footer.legal')"
      :title="t('accessibility.title')"
      :subtitle="t('accessibility.subtitle')"
      :icon="Accessibility"
    >
      <template #actions>
        <Badge variant="neutral">{{ t('accessibility.updated') }}</Badge>
      </template>
    </PageHeader>

    <Card padding="lg">
      <div class="flex items-start gap-3">
        <span
          class="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"
        >
          <Accessibility class="h-5 w-5" />
        </span>
        <div>
          <h2 class="text-base font-semibold">{{ t('accessibility.introTitle') }}</h2>
          <p class="mt-1.5 text-sm leading-relaxed text-muted-foreground">
            {{ t('accessibility.introText') }}
          </p>
        </div>
      </div>
    </Card>

    <section>
      <div>
        <p class="eyebrow">{{ t('accessibility.measuresTitle') }}</p>
        <h2 class="mt-2 text-xl font-semibold tracking-tight">{{ t('accessibility.measuresSubtitle') }}</h2>
      </div>
      <div class="mt-4 grid gap-3 sm:grid-cols-2">
        <Card v-for="measure in measures" :key="measure.titleKey" padding="md" class="flex gap-3">
          <span
            class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"
          >
            <component :is="measure.icon" class="h-4 w-4" />
          </span>
          <div>
            <h3 class="text-sm font-semibold">{{ t(measure.titleKey) }}</h3>
            <p class="mt-1 text-xs leading-relaxed text-muted-foreground">
              {{ t(measure.textKey) }}
            </p>
          </div>
        </Card>
      </div>
    </section>

    <Card padding="lg" class="border-glucose-high/30">
      <h2 class="text-base font-semibold">{{ t('accessibility.limitsTitle') }}</h2>
      <p class="mt-1 text-sm leading-relaxed text-muted-foreground">
        {{ t('accessibility.limitsText') }}
      </p>
      <ul class="mt-4 space-y-2">
        <li
          v-for="limit in limits"
          :key="limit"
          class="flex items-start gap-2 text-sm leading-relaxed text-muted-foreground"
        >
          <span class="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-glucose-high" />
          {{ t(limit) }}
        </li>
      </ul>
    </Card>

    <div class="grid gap-5 lg:grid-cols-2">
      <Card padding="lg">
        <div class="flex items-start gap-3">
          <span
            class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"
          >
            <Mail class="h-4 w-4" />
          </span>
          <div>
            <h2 class="text-base font-semibold">{{ t('accessibility.feedbackTitle') }}</h2>
            <p class="mt-1 text-sm leading-relaxed text-muted-foreground">
              {{ t('accessibility.feedbackText') }}
            </p>
            <a
              href="mailto:ghibiri@gmail.com?subject=Accessibilit%C3%A0%20Glicemate"
              class="mt-3 inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-border bg-surface px-3.5 text-[0.8125rem] font-medium transition-colors hover:border-primary/40 hover:bg-primary/5"
            >
              <Mail class="h-4 w-4" />
              {{ t('accessibility.feedbackButton') }}
            </a>
          </div>
        </div>
      </Card>

      <Card padding="lg">
        <div class="flex items-start gap-3">
          <span
            class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"
          >
            <BookOpen class="h-4 w-4" />
          </span>
          <div>
            <h2 class="text-base font-semibold">{{ t('accessibility.guideTitle') }}</h2>
            <p class="mt-1 text-sm leading-relaxed text-muted-foreground">
              {{ t('accessibility.guideText') }}
            </p>
            <RouterLink
              to="/guide"
              class="mt-3 inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-border bg-surface px-3.5 text-[0.8125rem] font-medium transition-colors hover:border-primary/40 hover:bg-primary/5"
            >
              <BookOpen class="h-4 w-4" />
              {{ t('accessibility.guideButton') }}
            </RouterLink>
          </div>
        </div>
      </Card>
    </div>

    <div class="flex items-start gap-2 rounded-xl border border-border/70 bg-surface-muted/50 p-4 text-xs leading-relaxed text-muted-foreground">
      <Check class="mt-0.5 h-4 w-4 shrink-0 text-glucose-inRange" />
      <p>{{ t('accessibility.note') }}</p>
    </div>
  </div>
</template>
