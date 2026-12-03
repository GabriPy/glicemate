<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { CheckCircle2, XCircle, MailCheck, Loader2 } from 'lucide-vue-next';
import Card from '@/components/ui/Card.vue';
import Input from '@/components/ui/Input.vue';
import Label from '@/components/ui/Label.vue';
import Button from '@/components/ui/Button.vue';
import Alert from '@/components/ui/Alert.vue';
import { authApi } from '@/api/auth';
import { ApiError } from '@/lib/api';
import { translateError } from '@/i18n';

const route = useRoute();
const { t } = useI18n();

type Status = 'idle' | 'checking' | 'success' | 'error';
const status = ref<Status>('idle');
const errorMessage = ref<string | null>(null);
const email = ref((route.query.email as string) ?? '');
const resendDone = ref(false);
const resending = ref(false);

onMounted(async () => {
  const token = route.query.token as string | undefined;
  if (!token) {
    status.value = 'idle';
    return;
  }
  status.value = 'checking';
  try {
    await authApi.verifyEmail(token);
    status.value = 'success';
  } catch (err) {
    status.value = 'error';
    errorMessage.value =
      err instanceof ApiError ? translateError(err.code) : translateError('NETWORK_ERROR');
  }
});

async function resend(): Promise<void> {
  if (!email.value) return;
  resending.value = true;
  resendDone.value = false;
  try {
    await authApi.resendVerification(email.value);
    resendDone.value = true;
  } finally {
    resending.value = false;
  }
}
</script>

<template>
  <div class="mx-auto max-w-md">
    <Card class="p-6">
      <div class="flex items-center gap-3">
        <MailCheck class="h-6 w-6 text-primary" />
        <h1 class="text-xl font-semibold">{{ t('auth.verifyTitle') }}</h1>
      </div>

      <div v-if="status === 'checking'" class="mt-6 flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 class="h-4 w-4 animate-spin" />
        {{ t('auth.verifyChecking') }}
      </div>

      <Alert v-else-if="status === 'success'" variant="info" class="mt-6">
        <div class="flex items-center gap-2">
          <CheckCircle2 class="h-4 w-4 text-glucose-inRange" />
          {{ t('auth.verifySuccess') }}
        </div>
        <RouterLink to="/login" class="mt-3 inline-block text-primary hover:underline">
          {{ t('nav.login') }}
        </RouterLink>
      </Alert>

      <Alert v-else-if="status === 'error'" variant="destructive" class="mt-6">
        <div class="flex items-center gap-2">
          <XCircle class="h-4 w-4" />
          {{ errorMessage || t('auth.verifyFailed') }}
        </div>
      </Alert>

      <div v-else class="mt-6">
        <p class="text-sm text-muted-foreground">{{ t('auth.verifySubtitle') }}</p>
      </div>

      <div class="mt-6 space-y-3 border-t border-border/60 pt-6">
        <Label for="email">{{ t('common.email') }}</Label>
        <Input id="email" v-model="email" type="email" />
        <Alert v-if="resendDone" variant="info">{{ t('auth.resendDone') }}</Alert>
        <Button :loading="resending" class="w-full" @click="resend">
          {{ t('auth.resendVerification') }}
        </Button>
      </div>
    </Card>
  </div>
</template>
