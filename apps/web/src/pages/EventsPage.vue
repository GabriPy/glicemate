<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { Droplet, FileText, Plus, Trash2, Utensils } from 'lucide-vue-next';
import Card from '@/components/ui/Card.vue';
import Button from '@/components/ui/Button.vue';
import Input from '@/components/ui/Input.vue';
import Label from '@/components/ui/Label.vue';
import Textarea from '@/components/ui/Textarea.vue';
import Alert from '@/components/ui/Alert.vue';
import { ApiError } from '@/lib/api';
import { translateError } from '@/i18n';
import {
  eventsApi,
  type InsulinKind,
  type TimelineItem,
  type TimelineItemType,
} from '@/api/events';

const { t, d } = useI18n();

type ComposerTab = 'insulin' | 'carbs' | 'note';

const INSULIN_KINDS: InsulinKind[] = ['bolus', 'basal', 'correction', 'other'];

const tab = ref<ComposerTab>('insulin');
const error = ref<string | null>(null);
const notice = ref<string | null>(null);
const saving = ref(false);
const loading = ref(true);
const items = ref<TimelineItem[]>([]);

// Campi del composer
const insulinUnits = ref<string>('');
const insulinKind = ref<InsulinKind>('bolus');
const insulinNote = ref('');
const carbGrams = ref<string>('');
const carbNote = ref('');
const noteText = ref('');
const takenAtLocal = ref(currentLocalInput());

function currentLocalInput(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 16);
}

function kindLabel(kind: InsulinKind): string {
  return t(`events.kind_${kind}`);
}

function handleError(err: unknown): void {
  if (err instanceof ApiError) error.value = translateError(err.code);
  else error.value = translateError('NETWORK_ERROR');
}

function typeIcon(type: TimelineItemType) {
  if (type === 'insulin') return Droplet;
  if (type === 'carbs') return Utensils;
  return FileText;
}

function itemTitle(item: TimelineItem): string {
  if (item.type === 'insulin') {
    return `${item.units} U · ${kindLabel((item.kind as InsulinKind) ?? 'bolus')}`;
  }
  if (item.type === 'carbs') return `${item.grams} g`;
  return item.text ?? '';
}

async function load(): Promise<void> {
  try {
    const res = await eventsApi.timeline({ limit: 100 });
    items.value = res.items;
  } catch (err) {
    handleError(err);
  }
}

onMounted(async () => {
  await load();
  loading.value = false;
});

async function submit(): Promise<void> {
  error.value = null;
  notice.value = null;
  saving.value = true;
  const takenAt = new Date(takenAtLocal.value).toISOString();
  try {
    if (tab.value === 'insulin') {
      await eventsApi.createInsulin({
        units: Number(insulinUnits.value),
        kind: insulinKind.value,
        ...(insulinNote.value ? { note: insulinNote.value } : {}),
        takenAt,
      });
      insulinUnits.value = '';
      insulinNote.value = '';
    } else if (tab.value === 'carbs') {
      await eventsApi.createCarbs({
        grams: Number(carbGrams.value),
        ...(carbNote.value ? { note: carbNote.value } : {}),
        takenAt,
      });
      carbGrams.value = '';
      carbNote.value = '';
    } else {
      await eventsApi.createNote({ text: noteText.value, takenAt });
      noteText.value = '';
    }
    takenAtLocal.value = currentLocalInput();
    await load();
    notice.value = t('events.added');
  } catch (err) {
    handleError(err);
  } finally {
    saving.value = false;
  }
}

async function remove(item: TimelineItem): Promise<void> {
  if (!window.confirm(t('events.deleteConfirm'))) return;
  error.value = null;
  notice.value = null;
  try {
    if (item.type === 'insulin') await eventsApi.deleteInsulin(item.id);
    else if (item.type === 'carbs') await eventsApi.deleteCarbs(item.id);
    else await eventsApi.deleteNote(item.id);
    await load();
  } catch (err) {
    handleError(err);
  }
}

const canSubmit = computed(() => {
  if (tab.value === 'insulin') return Number(insulinUnits.value) > 0;
  if (tab.value === 'carbs') return Number(carbGrams.value) > 0;
  return noteText.value.trim().length > 0;
});
</script>

<template>
  <div class="space-y-6">
    <div>
      <h1 class="text-2xl font-semibold">{{ t('events.title') }}</h1>
      <p class="text-muted-foreground">{{ t('events.subtitle') }}</p>
    </div>

    <Alert v-if="error" variant="destructive">{{ error }}</Alert>
    <Alert v-if="notice" variant="success">{{ notice }}</Alert>

    <!-- Composer -->
    <Card class="p-6">
      <div class="flex flex-wrap gap-2">
        <Button
          v-for="item in (['insulin', 'carbs', 'note'] as ComposerTab[])"
          :key="item"
          size="sm"
          :variant="tab === item ? 'default' : 'outline'"
          @click="tab = item"
        >
          <component :is="typeIcon(item)" class="h-4 w-4" />
          {{ t(`events.tab_${item}`) }}
        </Button>
      </div>

      <form class="mt-6 space-y-4" @submit.prevent="submit">
        <template v-if="tab === 'insulin'">
          <div class="grid gap-4 sm:grid-cols-2">
            <div class="space-y-2">
              <Label for="units">{{ t('events.units') }}</Label>
              <Input
                id="units"
                v-model="insulinUnits"
                type="number"
                min="0"
                step="0.1"
                inputmode="decimal"
                required
              />
            </div>
            <div class="space-y-2">
              <Label for="kind">{{ t('events.kind') }}</Label>
              <select
                id="kind"
                v-model="insulinKind"
                class="flex h-10 w-full rounded-md border border-input bg-surface-muted px-3 py-2 text-sm"
              >
                <option v-for="k in INSULIN_KINDS" :key="k" :value="k">
                  {{ kindLabel(k) }}
                </option>
              </select>
            </div>
          </div>
          <div class="space-y-2">
            <Label for="insulinNote">{{ t('events.note') }} <span class="text-muted-foreground">({{ t('common.optional') }})</span></Label>
            <Input id="insulinNote" v-model="insulinNote" />
          </div>
        </template>

        <template v-else-if="tab === 'carbs'">
          <div class="space-y-2">
            <Label for="grams">{{ t('events.grams') }}</Label>
            <Input
              id="grams"
              v-model="carbGrams"
              type="number"
              min="1"
              step="1"
              inputmode="numeric"
              required
            />
          </div>
          <div class="space-y-2">
            <Label for="carbNote">{{ t('events.note') }} <span class="text-muted-foreground">({{ t('common.optional') }})</span></Label>
            <Input id="carbNote" v-model="carbNote" />
          </div>
        </template>

        <template v-else>
          <div class="space-y-2">
            <Label for="noteText">{{ t('events.textLabel') }}</Label>
            <Textarea id="noteText" v-model="noteText" :placeholder="t('events.textPlaceholder')" required />
          </div>
        </template>

        <div class="space-y-2">
          <Label for="takenAt">{{ t('events.when') }}</Label>
          <Input id="takenAt" v-model="takenAtLocal" type="datetime-local" />
        </div>

        <Button type="submit" :loading="saving" :disabled="!canSubmit">
          <Plus class="h-4 w-4" />
          {{ t('events.add') }}
        </Button>
      </form>
    </Card>

    <!-- Timeline -->
    <Card class="p-6">
      <h2 class="text-lg font-medium">{{ t('events.timeline') }}</h2>
      <p v-if="loading" class="mt-4 text-sm text-muted-foreground">{{ t('common.loading') }}</p>
      <p v-else-if="!items.length" class="mt-4 text-sm text-muted-foreground">
        {{ t('events.empty') }}
      </p>
      <ul v-else class="mt-4 divide-y divide-border">
        <li
          v-for="item in items"
          :key="`${item.type}-${item.id}`"
          class="flex items-center justify-between gap-4 py-3"
        >
          <div class="flex min-w-0 items-center gap-3">
            <div class="rounded-full bg-primary/10 p-2">
              <component :is="typeIcon(item.type)" class="h-4 w-4 text-primary" />
            </div>
            <div class="min-w-0">
              <p class="truncate text-sm font-medium">{{ itemTitle(item) }}</p>
              <p class="text-xs text-muted-foreground">
                {{ d(new Date(item.at), 'long') }}
                <template v-if="item.note"> · {{ item.note }}</template>
              </p>
            </div>
          </div>
          <Button size="icon" variant="ghost" :aria-label="t('events.delete')" @click="remove(item)">
            <Trash2 class="h-4 w-4" />
          </Button>
        </li>
      </ul>
    </Card>
  </div>
</template>
