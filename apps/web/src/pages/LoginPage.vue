<script setup lang="ts">
import { ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { ArrowRight } from 'lucide-vue-next';
import Card from '@/components/ui/Card.vue';
import Input from '@/components/ui/Input.vue';
import Label from '@/components/ui/Label.vue';
import Button from '@/components/ui/Button.vue';
import Alert from '@/components/ui/Alert.vue';
import { useAuthStore } from '@/stores/auth';
import { ApiError } from '@/lib/api';
import { translateError } from '@/i18n';

const auth = useAuthStore();
const router = useRouter();
const route = useRoute();
const { t } = useI18n();

const email = ref('');
const password = ref('');
const totpCode = ref('');
const showTotp = ref(false);
const error = ref<string | null>(null);
const submitting = ref(false);

async function onSubmit(): Promise<void> {
  error.value = null;
  submitting.value = true;
  try {
    await auth.login({
      email: email.value,
      password: password.value,
      totpCode: showTotp.value ? totpCode.value : undefined,
    });
    const redirect = (route.query.redirect as string) || '/';
    await router.push(redirect);
  } catch (err) {
    if (err instanceof ApiError && err.code === 'AUTH_2FA_REQUIRED') {
      showTotp.value = true;
      error.value = translateError('AUTH_2FA_REQUIRED');
    } else if (err instanceof ApiError && err.code === 'AUTH_EMAIL_NOT_VERIFIED') {
      error.value = translateError('AUTH_EMAIL_NOT_VERIFIED');
    } else if (err instanceof ApiError) {
      error.value = translateError(err.code);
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
      <p class="eyebrow">{{ t('nav.login') }}</p>
      <h1 class="mt-2 text-2xl font-semibold tracking-tight">{{ t('auth.loginTitle') }}</h1>
      <p class="mt-1.5 text-sm text-muted-foreground">{{ t('auth.loginSubtitle') }}</p>
    </div>

    <form class="space-y-4" @submit.prevent="onSubmit">
      <Alert v-if="error" variant="destructive">{{ error }}</Alert>

      <div class="space-y-2">
        <Label for="email">{{ t('common.email') }}</Label>
        <Input
          id="email"
          v-model="email"
          type="email"
          autocomplete="email"
          required
          placeholder="nome@esempio.it"
        />
      </div>

      <div class="space-y-2">
        <div class="flex items-center justify-between">
          <Label for="password">{{ t('common.password') }}</Label>
          <RouterLink to="/forgot-password" class="text-xs font-medium text-primary hover:underline">
            {{ t('auth.forgotPassword') }}
          </RouterLink>
        </div>
        <Input
          id="password"
          v-model="password"
          type="password"
          autocomplete="current-password"
          required
        />
      </div>

      <div v-if="showTotp" class="space-y-2">
        <Label for="totp">{{ t('auth.totpLabel') }}</Label>
        <Input
          id="totp"
          v-model="totpCode"
          inputmode="numeric"
          autocomplete="one-time-code"
          placeholder="123456"
        />
        <p class="text-xs text-muted-foreground">{{ t('auth.totpHint') }}</p>
      </div>

      <Button type="submit" size="lg" class="w-full" :loading="submitting">
        {{ t('auth.loginButton') }}
        <ArrowRight class="h-4 w-4" />
      </Button>
    </form>

    <p class="mt-6 text-center text-sm text-muted-foreground">
      {{ t('auth.noAccount') }}
      <RouterLink to="/register" class="font-medium text-primary hover:underline">
        {{ t('nav.register') }}
      </RouterLink>
    </p>
  </Card>
</template>
