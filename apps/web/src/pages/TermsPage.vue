<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { ScrollText } from 'lucide-vue-next';
import Card from '@/components/ui/Card.vue';
import { legalContent, type SupportedLegalLocale } from '@/content/legal';

const { locale } = useI18n();

const currentLocale = computed<SupportedLegalLocale>(() => (locale.value === 'en' ? 'en' : 'it'));
const doc = computed(() => legalContent[currentLocale.value].terms);

const sections = computed(() =>
  doc.value.sections.map((section) => ({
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
</script>

<template>
  <div class="mx-auto max-w-2xl space-y-6">
    <div class="flex items-center gap-3">
      <ScrollText class="h-6 w-6 text-primary" />
      <h1 class="text-2xl font-semibold">{{ doc.title }}</h1>
    </div>

    <p class="text-sm text-muted-foreground">{{ doc.updated }}</p>

    <Card class="space-y-8 p-6">
      <section v-for="(section, si) in sections" :key="si" class="space-y-3">
        <h2 class="text-lg font-semibold">{{ section.title }}</h2>
        <template v-for="(block, bi) in section.blocks" :key="bi">
          <ul v-if="block.isList" class="list-disc space-y-1 pl-5 text-sm leading-relaxed text-foreground/90">
            <li v-for="(item, ii) in block.items" :key="ii">{{ item }}</li>
          </ul>
          <p v-else class="whitespace-pre-line text-sm leading-relaxed text-foreground/90">
            {{ block.text }}
          </p>
        </template>
      </section>
    </Card>
  </div>
</template>
