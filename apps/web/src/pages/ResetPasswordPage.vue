<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { Loader2 } from 'lucide-vue-next';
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
  <Card class="p-6">
    <h1 class="text-xl font-semibold">{{ t('auth.resetTitle') }}</h1>

    <Alert v-if="!token" variant="destructive" class="mt-6">
      {{ t('errors.TOKEN_INVALID') }}
    </Alert>

    <Alert v-else-if="success" variant="info" class="mt-6">
      {{ t('auth.resetSuccess') }}
      <RouterLink to="/login" class="mt-3 block text-primary hover:underline">
        {{ t('nav.login') }}
      </RouterLink>
    </Alert>

    <form v-else class="mt-6 space-y-4" @submit.prevent="onSubmit">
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
      </div>

      <Button type="submit" class="w-full" :loading="submitting" :disabled="!passwordsMatch">
        <Loader2 v-if="submitting" class="h-4 w-4 animate-spin" />
        {{ t('auth.resetButton') }}
      </Button>
    </form>
  </Card>
</template>
