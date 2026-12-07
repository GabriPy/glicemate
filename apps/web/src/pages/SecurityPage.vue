<script setup lang="ts">
import {
  Check,
  Database,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  MonitorSmartphone,
  ServerCog,
  ShieldCheck,
  Users,
} from 'lucide-vue-next';
import { useI18n } from 'vue-i18n';
import Card from '@/components/ui/Card.vue';
import Badge from '@/components/ui/Badge.vue';
import PageHeader from '@/components/ui/PageHeader.vue';

const { t } = useI18n();

const measures = [
  { icon: Lock, titleKey: 'security.m1Title', textKey: 'security.m1Text' },
  { icon: KeyRound, titleKey: 'security.m2Title', textKey: 'security.m2Text' },
  { icon: Database, titleKey: 'security.m3Title', textKey: 'security.m3Text' },
  { icon: Users, titleKey: 'security.m4Title', textKey: 'security.m4Text' },
  { icon: EyeOff, titleKey: 'security.m5Title', textKey: 'security.m5Text' },
  { icon: ServerCog, titleKey: 'security.m6Title', textKey: 'security.m6Text' },
  {
    icon: MonitorSmartphone,
    titleKey: 'security.m7Title',
    textKey: 'security.m7Text',
  },
];

const providers = [
  { nameKey: 'security.provider1Name', textKey: 'security.provider1Text' },
  { nameKey: 'security.provider2Name', textKey: 'security.provider2Text' },
  { nameKey: 'security.provider3Name', textKey: 'security.provider3Text' },
  { nameKey: 'security.provider4Name', textKey: 'security.provider4Text' },
];

const userTips = ['security.user1', 'security.user2', 'security.user3', 'security.user4', 'security.user5'];
</script>

<template>
  <div class="mx-auto max-w-4xl space-y-6">
    <PageHeader
      :eyebrow="t('footer.legal')"
      :title="t('security.title')"
      :subtitle="t('security.subtitle')"
      :icon="ShieldCheck"
    >
      <template #actions>
        <Badge variant="success" dot>{{ t('security.updated') }}</Badge>
      </template>
    </PageHeader>

    <Card padding="lg">
      <div class="flex items-start gap-3">
        <span
          class="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"
        >
          <ShieldCheck class="h-5 w-5" />
        </span>
        <div>
          <h2 class="text-base font-semibold">{{ t('security.introTitle') }}</h2>
          <p class="mt-1.5 text-sm leading-relaxed text-muted-foreground">
            {{ t('security.introText') }}
          </p>
        </div>
      </div>
    </Card>

    <section>
      <div>
        <p class="eyebrow">{{ t('security.measuresTitle') }}</p>
        <h2 class="mt-2 text-xl font-semibold tracking-tight">{{ t('security.measuresSubtitle') }}</h2>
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

    <Card padding="lg">
      <h2 class="text-base font-semibold">{{ t('security.providersTitle') }}</h2>
      <p class="mt-1 text-sm leading-relaxed text-muted-foreground">
        {{ t('security.providersText') }}
      </p>
      <ul class="mt-4 divide-y divide-border/70 rounded-xl border border-border/70">
        <li
          v-for="provider in providers"
          :key="provider.nameKey"
          class="flex flex-col gap-1 p-3 text-sm sm:flex-row sm:items-center sm:justify-between"
        >
          <span class="font-medium">{{ t(provider.nameKey) }}</span>
          <span class="text-xs text-muted-foreground">{{ t(provider.textKey) }}</span>
        </li>
      </ul>
      <RouterLink
        to="/privacy"
        class="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
      >
        {{ t('security.privacyLink') }}
      </RouterLink>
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
            <h2 class="text-base font-semibold">{{ t('security.disclosureTitle') }}</h2>
            <p class="mt-1 text-sm leading-relaxed text-muted-foreground">
              {{ t('security.disclosureText') }}
            </p>
            <a
              href="mailto:ghibiri@gmail.com?subject=Security%20report%20Glicemate"
              class="mt-3 inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-border bg-surface px-3.5 text-[0.8125rem] font-medium transition-colors hover:border-primary/40 hover:bg-primary/5"
            >
              <Mail class="h-4 w-4" />
              {{ t('security.disclosureButton') }}
            </a>
          </div>
        </div>
      </Card>

      <Card padding="lg">
        <div class="flex items-start gap-3">
          <span
            class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"
          >
            <KeyRound class="h-4 w-4" />
          </span>
          <div>
            <h2 class="text-base font-semibold">{{ t('security.userTitle') }}</h2>
            <ul class="mt-3 space-y-2">
              <li
                v-for="tip in userTips"
                :key="tip"
                class="flex items-start gap-2 text-sm leading-relaxed text-muted-foreground"
              >
                <Check class="mt-0.5 h-4 w-4 shrink-0 text-glucose-inRange" />
                {{ t(tip) }}
              </li>
            </ul>
          </div>
        </div>
      </Card>
    </div>

    <p class="text-[0.7rem] leading-relaxed text-muted-foreground">{{ t('security.note') }}</p>
  </div>
</template>
