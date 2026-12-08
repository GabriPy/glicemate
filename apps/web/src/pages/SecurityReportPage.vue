<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { CheckCircle2, Send, ShieldCheck } from 'lucide-vue-next';
import Button from '@/components/ui/Button.vue';
import Input from '@/components/ui/Input.vue';
import Label from '@/components/ui/Label.vue';
import Textarea from '@/components/ui/Textarea.vue';
import Checkbox from '@/components/ui/Checkbox.vue';
import Alert from '@/components/ui/Alert.vue';
import Card from '@/components/ui/Card.vue';
import PageHeader from '@/components/ui/PageHeader.vue';
import { securityApi } from '@/api/security';
import { ApiError, ensureCsrf } from '@/lib/api';
import { translateError } from '@/i18n';

const { t } = useI18n();

const name = ref('');
const email = ref('');
const category = ref<'auth' | 'data' | 'xss' | 'ssrf' | 'availability' | 'other'>('other');
const subject = ref('');
const description = ref('');
const affectedUrl = ref('');
const steps = ref('');
const privacyAccepted = ref(false);
const submitting = ref(false);
const error = ref<string | null>(null);
const sent = ref(false);

const categories = [
  { value: 'auth', labelKey: 'securityReport.categoryAuth' },
  { value: 'data', labelKey: 'securityReport.categoryData' },
  { value: 'xss', labelKey: 'securityReport.categoryXss' },
  { value: 'ssrf', labelKey: 'securityReport.categorySsrf' },
  { value: 'availability', labelKey: 'securityReport.categoryAvailability' },
  { value: 'other', labelKey: 'securityReport.categoryOther' },
] as const;

onMounted(() => {
  void ensureCsrf();
});

async function submit(): Promise<void> {
  if (!privacyAccepted.value) return;
  submitting.value = true;
  error.value = null;
  try {
    await securityApi.report({
      name: name.value.trim() || undefined,
      email: email.value.trim(),
      category: category.value,
      subject: subject.value.trim(),
      description: description.value.trim(),
      affectedUrl: affectedUrl.value.trim() || undefined,
      steps: steps.value.trim() || undefined,
      privacyAccepted: true,
    });
    sent.value = true;
  } catch (err) {
    error.value =
      err instanceof ApiError ? translateError(err.code) : translateError('NETWORK_ERROR');
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <div class="mx-auto max-w-3xl space-y-6">
    <PageHeader
      :eyebrow="t('securityReport.eyebrow')"
      :title="t('securityReport.title')"
      :subtitle="t('securityReport.subtitle')"
      :icon="ShieldCheck"
    />

    <Alert variant="info">{{ t('securityReport.intro') }}</Alert>

    <Alert v-if="sent" variant="success">
      <template #icon><CheckCircle2 class="mt-0.5 h-4 w-4 text-glucose-inRange" /></template>
      {{ t('securityReport.sent') }}
    </Alert>

    <Card v-if="!sent" padding="lg">
      <form class="space-y-5" @submit.prevent="submit">
        <div class="grid gap-4 sm:grid-cols-2">
          <div class="space-y-2">
            <Label for="reporterName">{{ t('securityReport.name') }}</Label>
            <Input id="reporterName" v-model="name" autocomplete="name" maxlength="80" />
          </div>
          <div class="space-y-2">
            <Label for="reporterEmail">{{ t('securityReport.email') }}</Label>
            <Input
              id="reporterEmail"
              v-model="email"
              type="email"
              autocomplete="email"
              required
              maxlength="255"
            />
          </div>
        </div>

        <div class="space-y-2">
          <Label for="category">{{ t('securityReport.category') }}</Label>
          <select
            id="category"
            v-model="category"
            class="h-11 w-full rounded-xl border border-input bg-surface px-3 text-sm shadow-sm transition-colors focus-visible:border-primary focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/10"
          >
            <option v-for="entry in categories" :key="entry.value" :value="entry.value">
              {{ t(entry.labelKey) }}
            </option>
          </select>
        </div>

        <div class="space-y-2">
          <Label for="subject">{{ t('securityReport.subject') }}</Label>
          <Input id="subject" v-model="subject" required minlength="5" maxlength="120" />
        </div>

        <div class="space-y-2">
          <Label for="affectedUrl">{{ t('securityReport.affectedUrl') }}</Label>
          <Input
            id="affectedUrl"
            v-model="affectedUrl"
            type="url"
            placeholder="https://glicemate.it/..."
            maxlength="500"
          />
        </div>

        <div class="space-y-2">
          <Label for="description">{{ t('securityReport.description') }}</Label>
          <Textarea
            id="description"
            v-model="description"
            required
            minlength="20"
            maxlength="5000"
            :rows="7"
            :placeholder="t('securityReport.descriptionPlaceholder')"
          />
        </div>

        <div class="space-y-2">
          <Label for="steps">{{ t('securityReport.steps') }}</Label>
          <Textarea
            id="steps"
            v-model="steps"
            maxlength="3000"
            :rows="4"
            :placeholder="t('securityReport.stepsPlaceholder')"
          />
        </div>

        <label class="flex cursor-pointer items-start gap-2.5 rounded-xl border border-border/70 bg-surface-muted/40 p-3 text-xs leading-relaxed">
          <Checkbox v-model="privacyAccepted" class="mt-0.5" />
          <span>
            {{ t('securityReport.privacy') }}
            <RouterLink to="/privacy" class="font-medium text-primary hover:underline">
              {{ t('securityReport.privacyLink') }}
            </RouterLink>
          </span>
        </label>

        <Alert v-if="error" variant="destructive">{{ error }}</Alert>

        <Button type="submit" :loading="submitting" :disabled="!privacyAccepted">
          <Send class="h-4 w-4" />
          {{ t('securityReport.submit') }}
        </Button>
      </form>
    </Card>

    <p class="text-xs leading-relaxed text-muted-foreground">
      {{ t('securityReport.note') }}
    </p>
  </div>
</template>
