<script setup lang="ts">
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { ArrowLeft, MailCheck, Send } from 'lucide-vue-next';
import Card from '@/components/ui/Card.vue';
import Input from '@/components/ui/Input.vue';
import Label from '@/components/ui/Label.vue';
import Button from '@/components/ui/Button.vue';
import Alert from '@/components/ui/Alert.vue';
import { authApi } from '@/api/auth';
import { ApiError } from '@/lib/api';
import { translateError } from '@/i18n';

const { t } = useI18n();
const email = ref('');
const sent = ref(false);
const error = ref<string | null>(null);
const submitting = ref(false);

async function onSubmit(): Promise<void> {
  error.value = null;
  submitting.value = true;
  try {
    await authApi.forgotPassword(email.value);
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
  <Card padding="lg">
    <div class="mb-6">
      <span
        class="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary"
      >
        <MailCheck class="h-5 w-5" />
      </span>
      <h1 class="mt-4 text-2xl font-semibold tracking-tight">{{ t('auth.forgotTitle') }}</h1>
      <p class="mt-1.5 text-sm text-muted-foreground">{{ t('auth.forgotSubtitle') }}</p>
    </div>

    <Alert v-if="sent" variant="success">{{ t('auth.forgotDone') }}</Alert>

    <form v-else class="space-y-4" @submit.prevent="onSubmit">
      <Alert v-if="error" variant="destructive">{{ error }}</Alert>
      <div class="space-y-2">
        <Label for="email">{{ t('common.email') }}</Label>
        <Input id="email" v-model="email" type="email" autocomplete="email" required />
      </div>
      <Button type="submit" size="lg" class="w-full" :loading="submitting">
        {{ t('auth.forgotButton') }}
        <Send class="h-4 w-4" />
      </Button>
    </form>

    <RouterLink
      to="/login"
      class="mt-6 inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
    >
      <ArrowLeft class="h-4 w-4" />
      {{ t('nav.login') }}
    </RouterLink>
  </Card>
</template>
