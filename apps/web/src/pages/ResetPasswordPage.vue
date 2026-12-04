<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { CheckCircle2, KeyRound } from 'lucide-vue-next';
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

const token = (route.query.token as string) ?? '';
const password = ref('');
const confirmPassword = ref('');
const error = ref<string | null>(null);
const success = ref(false);
const submitting = ref(false);

const passwordReasons = ref<string[]>([]);
const passwordsMatch = computed(
  () => password.value.length > 0 && password.value === confirmPassword.value,
);

async function onSubmit(): Promise<void> {
  if (!passwordsMatch.value || !token) return;
  error.value = null;
  passwordReasons.value = [];
  submitting.value = true;
  try {
    await authApi.resetPassword(token, password.value);
    success.value = true;
  } catch (err) {
    if (err instanceof ApiError) {
      error.value = translateError(err.code);
      const details = err.details as { reasons?: string[] } | undefined;
      if (details?.reasons) passwordReasons.value = details.reasons;
    } else {
      error.value = translateError('NETWORK_ERROR');
    }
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
        <KeyRound class="h-5 w-5" />
      </span>
      <h1 class="mt-4 text-2xl font-semibold tracking-tight">{{ t('auth.resetTitle') }}</h1>
    </div>

    <Alert v-if="!token" variant="destructive">{{ t('errors.TOKEN_INVALID') }}</Alert>

    <Alert v-else-if="success" variant="success">
      <div class="flex items-center gap-2">
        <CheckCircle2 class="h-4 w-4 text-glucose-inRange" />
        {{ t('auth.resetSuccess') }}
      </div>
      <RouterLink to="/login" class="mt-3 inline-block font-medium text-primary hover:underline">
        {{ t('nav.login') }}
      </RouterLink>
    </Alert>

    <form v-else class="space-y-4" @submit.prevent="onSubmit">
      <Alert v-if="error" variant="destructive">
        <p>{{ error }}</p>
        <ul v-if="passwordReasons.length" class="mt-2 list-disc pl-4">
          <li v-for="reason in passwordReasons" :key="reason">
            {{ t(`passwordReasons.${reason}`) }}
          </li>
        </ul>
      </Alert>

      <div class="space-y-2">
        <Label for="password">{{ t('common.password') }}</Label>
        <Input
          id="password"
          v-model="password"
          type="password"
          autocomplete="new-password"
          required
        />
        <p class="text-xs text-muted-foreground">{{ t('auth.passwordHint') }}</p>
      </div>

      <div class="space-y-2">
        <Label for="confirmPassword">{{ t('common.confirmPassword') }}</Label>
        <Input
          id="confirmPassword"
          v-model="confirmPassword"
          type="password"
          autocomplete="new-password"
          required
        />
        <p v-if="confirmPassword && !passwordsMatch" class="text-xs text-destructive">
          {{ t('auth.passwordsMismatch') }}
        </p>
      </div>

      <Button type="submit" size="lg" class="w-full" :loading="submitting" :disabled="!passwordsMatch">
        {{ t('auth.resetButton') }}
      </Button>
    </form>
  </Card>
</template>
