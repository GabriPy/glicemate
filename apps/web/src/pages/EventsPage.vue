<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import {
  Clock3,
  Droplet,
  FileText,
  ListOrdered,
  NotebookPen,
  Plus,
  ShieldCheck,
  Syringe,
  Trash2,
  Utensils,
} from 'lucide-vue-next';
import Card from '@/components/ui/Card.vue';
import Button from '@/components/ui/Button.vue';
import Input from '@/components/ui/Input.vue';
import Label from '@/components/ui/Label.vue';
import Textarea from '@/components/ui/Textarea.vue';
import Alert from '@/components/ui/Alert.vue';
import Badge from '@/components/ui/Badge.vue';
import PageHeader from '@/components/ui/PageHeader.vue';
import EmptyState from '@/components/ui/EmptyState.vue';
import { ApiError } from '@/lib/api';
import { translateError } from '@/i18n';
import { dayKey, formatClock } from '@/lib/format';
import {
  eventsApi,
  type InsulinKind,
  type TimelineItem,
  type TimelineItemType,
} from '@/api/events';

const { t, locale } = useI18n();
const route = useRoute();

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

function kindLabel(kind: InsulinKind | string): string {
  return t(`events.kind_${kind}`);
}

const lastInsulin = computed(() =>
  items.value.find((item) => item.type === 'insulin'),
);
const lastCarbs = computed(() => items.value.find((item) => item.type === 'carbs'));

function repeatLastInsulin(): void {
  const last = lastInsulin.value;
  if (!last || last.type !== 'insulin') return;
  insulinUnits.value = String(last.units);
  insulinKind.value = (last.kind as InsulinKind) ?? 'bolus';
  insulinNote.value = '';
  takenAtLocal.value = currentLocalInput();
}

function repeatLastCarbs(): void {
  const last = lastCarbs.value;
  if (!last || last.type !== 'carbs') return;
  carbGrams.value = String(last.grams);
  carbNote.value = '';
  takenAtLocal.value = currentLocalInput();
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

const TYPE_STYLE: Record<
  TimelineItemType,
  { chip: string; icon: string; badge: 'primary' | 'accent' | 'neutral' }
> = {
  insulin: {
    chip: 'bg-primary/10 text-primary',
    icon: 'text-primary',
    badge: 'primary',
  },
  carbs: {
    chip: 'bg-accent/10 text-accent',
    icon: 'text-accent',
    badge: 'accent',
  },
  note: {
    chip: 'bg-surface-muted text-muted-foreground',
    icon: 'text-muted-foreground',
    badge: 'neutral',
  },
};

function itemTitle(item: TimelineItem): string {
  if (item.type === 'insulin') {
    return `${item.units} ${t('events.unitsShort')} · ${kindLabel((item.kind as InsulinKind) ?? 'bolus')}`;
  }
  if (item.type === 'carbs') return `${item.grams} ${t('events.gramsShort')}`;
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

function syncTabFromQuery(): void {
  const query = route.query.type;
  if (query === 'insulin' || query === 'carbs' || query === 'note') {
    tab.value = query;
  }
}

onMounted(async () => {
  syncTabFromQuery();
  await load();
  loading.value = false;
});

watch(
  () => route.query.type,
  () => syncTabFromQuery(),
);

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

const todayKey = computed(() => dayKey(Date.now()));
const yesterdayKey = computed(() => dayKey(Date.now() - 86_400_000));

const todayItems = computed(() =>
  items.value.filter((item) => dayKey(item.at) === todayKey.value),
);

const todayBolus = computed(() =>
  todayItems.value.reduce(
    (sum, item) =>
      sum +
      (item.type === 'insulin' && item.kind !== 'basal' ? (item.units ?? 0) : 0),
    0,
  ),
);
const todayBasal = computed(() =>
  todayItems.value.reduce(
    (sum, item) =>
      sum +
      (item.type === 'insulin' && item.kind === 'basal' ? (item.units ?? 0) : 0),
    0,
  ),
);

const todayCarbs = computed(() =>
  todayItems.value.reduce((sum, item) => sum + (item.type === 'carbs' ? (item.grams ?? 0) : 0), 0),
);

interface DayGroup {
  key: string;
  label: string;
  items: TimelineItem[];
}

const groups = computed<DayGroup[]>(() => {
  const map = new Map<string, DayGroup>();
  for (const item of items.value) {
    const key = dayKey(item.at);
    let group = map.get(key);
    if (!group) {
      let label: string;
      if (key === todayKey.value) label = t('events.today');
      else if (key === yesterdayKey.value) label = t('events.yesterday');
      else {
        const formatted = new Intl.DateTimeFormat(locale.value, {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
        }).format(new Date(`${key}T12:00:00`));
        label = formatted.charAt(0).toUpperCase() + formatted.slice(1);
      }
      group = { key, label, items: [] };
      map.set(key, group);
    }
    group.items.push(item);
  }
  return [...map.values()];
});

const tabs: { value: ComposerTab; labelKey: string; icon: typeof Droplet }[] = [
  { value: 'insulin', labelKey: 'events.tab_insulin', icon: Droplet },
  { value: 'carbs', labelKey: 'events.tab_carbs', icon: Utensils },
  { value: 'note', labelKey: 'events.tab_note', icon: FileText },
];
</script>

<template>
  <div class="space-y-6">
    <PageHeader
      :eyebrow="t('nav.events')"
      :title="t('events.title')"
      :subtitle="t('events.subtitle')"
      :icon="NotebookPen"
    />

    <Alert v-if="error" variant="destructive">{{ error }}</Alert>
    <Alert v-if="notice" variant="success">{{ notice }}</Alert>

    <div class="grid gap-5 lg:grid-cols-[minmax(0,23rem)_minmax(0,1fr)] lg:items-start">
      <!-- Composer -->
      <Card padding="lg" class="min-w-0 lg:sticky lg:top-24">
        <div class="flex items-center gap-2">
          <span
            class="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary"
          >
            <Plus class="h-4 w-4" />
          </span>
          <h2 class="text-base font-semibold">{{ t('events.composerTitle') }}</h2>
        </div>

        <div
          class="mt-5 grid grid-cols-3 gap-1 rounded-xl border border-border bg-surface-muted/60 p-1"
          role="tablist"
        >
          <button
            v-for="entry in tabs"
            :key="entry.value"
            type="button"
            role="tab"
            :aria-selected="tab === entry.value"
            class="inline-flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-[0.8125rem] font-medium transition-colors"
            :class="
              tab === entry.value
                ? 'bg-surface text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            "
            @click="tab = entry.value"
          >
            <component :is="entry.icon" class="h-3.5 w-3.5" />
            {{ t(entry.labelKey) }}
          </button>
        </div>

        <button
          v-if="tab === 'insulin' && lastInsulin && lastInsulin.type === 'insulin'"
          type="button"
          class="mt-4 flex w-full items-center justify-between gap-2 rounded-xl border border-primary/20 bg-primary/[0.05] px-3 py-2 text-left text-xs transition-colors hover:bg-primary/[0.09]"
          @click="repeatLastInsulin"
        >
          <span class="inline-flex items-center gap-2 font-medium text-primary">
            <Droplet class="h-3.5 w-3.5" />
            {{ t('events.repeatLast') }}
          </span>
          <span class="text-muted-foreground">
            {{ lastInsulin.units }} U · {{ kindLabel(lastInsulin.kind ?? 'bolus') }}
          </span>
        </button>
        <button
          v-else-if="tab === 'carbs' && lastCarbs && lastCarbs.type === 'carbs'"
          type="button"
          class="mt-4 flex w-full items-center justify-between gap-2 rounded-xl border border-accent/20 bg-accent/[0.05] px-3 py-2 text-left text-xs transition-colors hover:bg-accent/[0.09]"
          @click="repeatLastCarbs"
        >
          <span class="inline-flex items-center gap-2 font-medium text-accent">
            <Utensils class="h-3.5 w-3.5" />
            {{ t('events.repeatLast') }}
          </span>
          <span class="text-muted-foreground">{{ lastCarbs.grams }} g</span>
        </button>

        <form class="mt-5 space-y-4" @submit.prevent="submit">
          <template v-if="tab === 'insulin'">
            <div class="grid grid-cols-2 gap-3">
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
                  class="h-11 w-full rounded-xl border border-input bg-surface px-3 text-sm shadow-sm focus-visible:border-primary focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/10"
                >
                  <option v-for="k in INSULIN_KINDS" :key="k" :value="k">
                    {{ kindLabel(k) }}
                  </option>
                </select>
              </div>
            </div>
            <div class="space-y-2">
              <Label for="insulinNote">
                {{ t('events.note') }}
                <span class="font-normal text-muted-foreground">({{ t('common.optional') }})</span>
              </Label>
              <Input id="insulinNote" v-model="insulinNote" />
            </div>
            <p class="text-xs text-muted-foreground">{{ t('events.insulinHint') }}</p>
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
              <Label for="carbNote">
                {{ t('events.note') }}
                <span class="font-normal text-muted-foreground">({{ t('common.optional') }})</span>
              </Label>
              <Input id="carbNote" v-model="carbNote" />
            </div>
            <p class="text-xs text-muted-foreground">{{ t('events.carbsHint') }}</p>
          </template>

          <template v-else>
            <div class="space-y-2">
              <Label for="noteText">{{ t('events.textLabel') }}</Label>
              <Textarea
                id="noteText"
                v-model="noteText"
                :placeholder="t('events.textPlaceholder')"
                required
              />
            </div>
            <p class="text-xs text-muted-foreground">{{ t('events.noteHint') }}</p>
          </template>

          <div class="space-y-2">
            <Label for="takenAt">{{ t('events.when') }}</Label>
            <Input id="takenAt" v-model="takenAtLocal" type="datetime-local" />
          </div>

          <Button type="submit" class="w-full" :loading="saving" :disabled="!canSubmit">
            <Plus class="h-4 w-4" />
            {{ t('events.add') }}
          </Button>
        </form>

        <div
          class="mt-4 hidden items-start gap-2 rounded-xl border border-border/70 bg-surface-muted/50 p-3 text-xs leading-relaxed text-muted-foreground lg:flex"
        >
          <ShieldCheck class="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <p>{{ t('app.privacyBadgeText') }}</p>
        </div>
      </Card>

      <div class="min-w-0 space-y-5">
        <!-- Riepilogo di oggi -->
        <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div class="card-surface min-w-0 p-4">
            <div class="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
              <Droplet class="h-3.5 w-3.5 text-primary" />
              {{ t('events.summaryBolus') }}
            </div>
            <p class="num mt-2 text-2xl font-semibold tracking-tight">
              {{ todayBolus }}
              <span class="text-sm font-medium text-muted-foreground">
                {{ t('events.unitsShort') }}
              </span>
            </p>
          </div>
          <div class="card-surface min-w-0 p-4">
            <div class="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
              <Syringe class="h-3.5 w-3.5 text-primary" />
              {{ t('events.summaryBasal') }}
            </div>
            <p class="num mt-2 text-2xl font-semibold tracking-tight">
              {{ todayBasal }}
              <span class="text-sm font-medium text-muted-foreground">
                {{ t('events.unitsShort') }}
              </span>
            </p>
          </div>
          <div class="card-surface min-w-0 p-4">
            <div class="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
              <Utensils class="h-3.5 w-3.5 text-accent" />
              {{ t('events.summaryCarbs') }}
            </div>
            <p class="num mt-2 text-2xl font-semibold tracking-tight">
              {{ todayCarbs }}
              <span class="text-sm font-medium text-muted-foreground">
                {{ t('events.gramsShort') }}
              </span>
            </p>
          </div>
          <div class="card-surface min-w-0 p-4">
            <div class="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
              <ListOrdered class="h-3.5 w-3.5" />
              {{ t('events.summaryEntries') }}
            </div>
            <p class="num mt-2 text-2xl font-semibold tracking-tight">
              {{ todayItems.length }}
            </p>
          </div>
        </div>

        <!-- Timeline -->
        <Card padding="lg">
          <div class="flex items-center justify-between gap-3">
            <h2 class="text-base font-semibold">{{ t('events.timeline') }}</h2>
            <Badge variant="neutral">{{ items.length }}</Badge>
          </div>

          <p v-if="loading" class="mt-6 text-sm text-muted-foreground">
            {{ t('common.loading') }}
          </p>

          <EmptyState
            v-else-if="!items.length"
            class="py-14"
            :icon="Clock3"
            :title="t('events.emptyTitle')"
            :description="t('events.empty')"
          />

          <div v-else class="mt-5 space-y-6">
            <section v-for="group in groups" :key="group.key">
              <div class="mb-2 flex items-center gap-3">
                <p class="text-xs font-semibold text-foreground">{{ group.label }}</p>
                <span class="h-px flex-1 bg-border/70" />
              </div>
              <ul class="space-y-1">
                <li
                  v-for="item in group.items"
                  :key="`${item.type}-${item.id}`"
                  class="group flex items-center gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-surface-muted/60"
                >
                  <span
                    class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                    :class="TYPE_STYLE[item.type].chip"
                  >
                    <component :is="typeIcon(item.type)" class="h-4 w-4" />
                  </span>
                  <div class="min-w-0 flex-1">
                    <p class="truncate text-sm font-medium">{{ itemTitle(item) }}</p>
                    <p class="truncate text-xs text-muted-foreground">
                      {{ formatClock(item.at, locale) }}
                      <template v-if="item.note"> · {{ item.note }}</template>
                    </p>
                  </div>
                  <Badge size="sm" :variant="TYPE_STYLE[item.type].badge" class="hidden sm:inline-flex">
                    {{ t(`events.tab_${item.type}`) }}
                  </Badge>
                  <Button
                    size="icon"
                    variant="ghost"
                    class="h-8 w-8 text-muted-foreground opacity-100 transition-opacity hover:text-destructive sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
                    :aria-label="t('events.delete')"
                    @click="remove(item)"
                  >
                    <Trash2 class="h-3.5 w-3.5" />
                  </Button>
                </li>
              </ul>
            </section>
          </div>
        </Card>
      </div>
    </div>
  </div>
</template>
