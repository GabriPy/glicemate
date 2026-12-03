<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { Loader2, RotateCcw } from 'lucide-vue-next';
import Card from '@/components/ui/Card.vue';
import Input from '@/components/ui/Input.vue';
import Label from '@/components/ui/Label.vue';
import Button from '@/components/ui/Button.vue';
import Alert from '@/components/ui/Alert.vue';
import { settingsApi, type UserSettings, type GlucoseUnit } from '@/api/settings';
import { ApiError } from '@/lib/api';
import { translateError, setLocale, SUPPORTED_LOCALES, type SupportedLocale } from '@/i18n';
import { useTheme, type Theme } from '@/composables/useTheme';
import { fromMgdl, toMgdl } from '@/lib/glucose';

const { t } = useI18n();
const { setTheme } = useTheme();

const loading = ref(true);
const saving = ref(false);
const saved = ref(false);
const error = ref<string | null>(null);

const timezones = ((): string[] => {
  try {
    const intl = Intl as unknown as { supportedValuesOf?: (k: string) => string[] };
    if (typeof intl.supportedValuesOf === 'function') {
      return intl.supportedValuesOf('timeZone');
    }
  } catch {
    /* fallback sotto */
  }
  return ['Europe/Rome', 'Europe/London', 'UTC', 'America/New_York'];
})();

const form = reactive({
  locale: 'it' as SupportedLocale,
  timezone: 'Europe/Rome',
  glucoseUnit: 'mg_dl' as GlucoseUnit,
  theme: 'system' as Theme,
  ranges: { veryLow: 54, low: 70, high: 180, veryHigh: 250 },
});

const unitLabel = computed(() => (form.glucoseUnit === 'mmol_l' ? 'mmol/L' : 'mg/dL'));

/** Valori dei limiti nell'unita' corrente, per gli input. */
const rangeInputs = reactive({
  veryLow: 0,
  low: 0,
  high: 0,
  veryHigh: 0,
});

function syncRangeInputs(): void {
  rangeInputs.veryLow = fromMgdl(form.ranges.veryLow, form.glucoseUnit);
  rangeInputs.low = fromMgdl(form.ranges.low, form.glucoseUnit);
  rangeInputs.high = fromMgdl(form.ranges.high, form.glucoseUnit);
  rangeInputs.veryHigh = fromMgdl(form.ranges.veryHigh, form.glucoseUnit);
}

function applySettings(s: UserSettings): void {
  form.locale = s.locale as SupportedLocale;
  form.timezone = s.timezone;
  form.glucoseUnit = s.glucoseUnit;
  form.theme = s.theme;
  form.ranges = { ...s.glucoseRanges };
  syncRangeInputs();
}

onMounted(async () => {
  try {
    const { settings } = await settingsApi.get();
    applySettings(settings);
  } catch (err) {
    error.value =
      err instanceof ApiError ? translateError(err.code) : translateError('NETWORK_ERROR');
  } finally {
    loading.value = false;
  }
});

async function save(): Promise<void> {
  saving.value = true;
  saved.value = false;
  error.value = null;
  try {
    const { settings } = await settingsApi.update({
      locale: form.locale,
      timezone: form.timezone,
      glucoseUnit: form.glucoseUnit,
      theme: form.theme,
      glucoseRanges: {
        veryLow: toMgdl(rangeInputs.veryLow, form.glucoseUnit),
        low: toMgdl(rangeInputs.low, form.glucoseUnit),
        high: toMgdl(rangeInputs.high, form.glucoseUnit),
        veryHigh: toMgdl(rangeInputs.veryHigh, form.glucoseUnit),
      },
    });
    applySettings(settings);
    setLocale(form.locale);
    setTheme(form.theme);
    saved.value = true;
  } catch (err) {
    error.value =
      err instanceof ApiError ? translateError(err.code) : translateError('NETWORK_ERROR');
  } finally {
    saving.value = false;
  }
}

async function resetRanges(): Promise<void> {
  const { settings } = await settingsApi.resetRanges();
  applySettings(settings);
}
</script>

<template>
  <div class="mx-auto max-w-2xl space-y-6">
    <h1 class="text-2xl font-semibold">{{ t('settings.title') }}</h1>

    <Alert v-if="error" variant="destructive">{{ error }}</Alert>
    <Alert v-if="saved" variant="info">{{ t('settings.saved') }}</Alert>

    <div v-if="loading" class="flex items-center gap-2 text-sm text-muted-foreground">
      <Loader2 class="h-4 w-4 animate-spin" /> {{ t('common.loading') }}
    </div>

    <form v-else class="space-y-6" @submit.prevent="save">
      <Card class="space-y-4 p-6">
        <h2 class="text-lg font-medium">{{ t('settings.preferences') }}</h2>

        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div class="space-y-2">
            <Label for="locale">{{ t('settings.language') }}</Label>
            <select
              id="locale"
              v-model="form.locale"
              class="h-10 w-full rounded-md border border-input bg-surface-muted px-3 text-sm"
            >
              <option v-for="l in SUPPORTED_LOCALES" :key="l" :value="l">
                {{ l === 'it' ? 'Italiano' : 'English' }}
              </option>
            </select>
          </div>

          <div class="space-y-2">
            <Label for="timezone">{{ t('settings.timezone') }}</Label>
            <select
              id="timezone"
              v-model="form.timezone"
              class="h-10 w-full rounded-md border border-input bg-surface-muted px-3 text-sm"
            >
              <option v-for="tz in timezones" :key="tz" :value="tz">{{ tz }}</option>
            </select>
          </div>

          <div class="space-y-2">
            <Label for="unit">{{ t('settings.glucoseUnit') }}</Label>
            <select
              id="unit"
              v-model="form.glucoseUnit"
              class="h-10 w-full rounded-md border border-input bg-surface-muted px-3 text-sm"
              @change="syncRangeInputs"
            >
              <option value="mg_dl">{{ t('settings.unitMgdl') }}</option>
              <option value="mmol_l">{{ t('settings.unitMmol') }}</option>
            </select>
          </div>

          <div class="space-y-2">
            <Label for="theme">{{ t('settings.theme') }}</Label>
            <select
              id="theme"
              v-model="form.theme"
              class="h-10 w-full rounded-md border border-input bg-surface-muted px-3 text-sm"
            >
              <option value="system">{{ t('settings.themeSystem') }}</option>
              <option value="light">{{ t('settings.themeLight') }}</option>
              <option value="dark">{{ t('settings.themeDark') }}</option>
            </select>
          </div>
        </div>
      </Card>

      <Card class="space-y-4 p-6">
        <div class="flex items-center justify-between">
          <h2 class="text-lg font-medium">{{ t('settings.ranges') }} ({{ unitLabel }})</h2>
          <Button type="button" variant="outline" size="sm" @click="resetRanges">
            <RotateCcw class="h-4 w-4" />
            {{ t('settings.resetRanges') }}
          </Button>
        </div>

        <div class="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div class="space-y-2">
            <Label for="rVeryLow">{{ t('settings.rangeVeryLow') }}</Label>
            <Input id="rVeryLow" v-model.number="rangeInputs.veryLow" type="number" step="any" />
          </div>
          <div class="space-y-2">
            <Label for="rLow">{{ t('settings.rangeLow') }}</Label>
            <Input id="rLow" v-model.number="rangeInputs.low" type="number" step="any" />
          </div>
          <div class="space-y-2">
            <Label for="rHigh">{{ t('settings.rangeHigh') }}</Label>
            <Input id="rHigh" v-model.number="rangeInputs.high" type="number" step="any" />
          </div>
          <div class="space-y-2">
            <Label for="rVeryHigh">{{ t('settings.rangeVeryHigh') }}</Label>
            <Input id="rVeryHigh" v-model.number="rangeInputs.veryHigh" type="number" step="any" />
          </div>
        </div>
      </Card>

      <div class="flex justify-end">
        <Button type="submit" :loading="saving">
          <Loader2 v-if="saving" class="h-4 w-4 animate-spin" />
          {{ t('common.save') }}
        </Button>
      </div>
    </form>
  </div>
</template>
