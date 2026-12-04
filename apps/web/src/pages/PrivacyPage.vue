<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { FileText } from 'lucide-vue-next';
import Card from '@/components/ui/Card.vue';
import PageHeader from '@/components/ui/PageHeader.vue';
import { legalContent, type SupportedLegalLocale } from '@/content/legal';

const { locale, t } = useI18n();

const currentLocale = computed<SupportedLegalLocale>(() => (locale.value === 'en' ? 'en' : 'it'));
const doc = computed(() => legalContent[currentLocale.value].privacy);

const sections = computed(() =>
  doc.value.sections.map((section, index) => ({
    id: `privacy-section-${index}`,
    title: section.title,
    blocks: section.body.split('\n\n').map((raw) => {
      const lines = raw.split('\n');
      const isList = lines.length > 0 && lines.every((line) => line.startsWith('• '));
      return isList
        ? { isList: true, items: lines.map((line) => line.slice(2)), text: '' }
        : { isList: false, items: [] as string[], text: raw };
    }),
  })),
);

function scrollTo(id: string): void {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
</script>

<template>
  <div class="mx-auto max-w-5xl space-y-6">
    <PageHeader
      :eyebrow="t('footer.legal')"
      :title="doc.title"
      :subtitle="doc.updated"
      :icon="FileText"
    />

    <div class="grid gap-6 lg:grid-cols-[14rem_minmax(0,1fr)] lg:items-start">
      <aside class="hidden lg:sticky lg:top-24 lg:block">
        <p class="eyebrow mb-2 px-3">{{ t('legal.toc') }}</p>
        <nav class="space-y-0.5">
          <button
            v-for="section in sections"
            :key="section.id"
            type="button"
            class="block w-full rounded-lg px-3 py-1.5 text-left text-[0.8125rem] text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
            @click="scrollTo(section.id)"
          >
            {{ section.title }}
          </button>
        </nav>
      </aside>

      <Card padding="lg" class="space-y-8">
        <section
          v-for="section in sections"
          :id="section.id"
          :key="section.id"
          class="scroll-mt-24 space-y-3"
        >
          <h2 class="text-lg font-semibold tracking-tight">{{ section.title }}</h2>
          <template v-for="(block, index) in section.blocks" :key="index">
            <ul
              v-if="block.isList"
              class="list-disc space-y-1.5 pl-5 text-sm leading-7 text-foreground/85"
            >
              <li v-for="(item, itemIndex) in block.items" :key="itemIndex">{{ item }}</li>
            </ul>
            <p v-else class="whitespace-pre-line text-sm leading-7 text-foreground/85">
              {{ block.text }}
            </p>
          </template>
        </section>
      </Card>
    </div>
  </div>
</template>
