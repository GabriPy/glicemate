<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { ArrowRight, ShieldCheck } from 'lucide-vue-next';
import Card from '@/components/ui/Card.vue';
import Input from '@/components/ui/Input.vue';
import Label from '@/components/ui/Label.vue';
import Button from '@/components/ui/Button.vue';
import Alert from '@/components/ui/Alert.vue';
import Checkbox from '@/components/ui/Checkbox.vue';
import { authApi } from '@/api/auth';
import { ApiError } from '@/lib/api';
import { translateError, currentLocale } from '@/i18n';
import { APP_MIN_AGE } from '@/lib/branding';

const router = useRouter();
const { t } = useI18n();

const displayName = ref('');
const username = ref('');
const email = ref('');
const password = ref('');
const confirmPassword = ref('');
const ageConfirmed = ref(false);
const acceptedTerms = ref(false);
const acceptedPrivacy = ref(false);
const acceptedHealth = ref(false);

const error = ref<string | null>(null);
const passwordReasons = ref<string[]>([]);
const submitting = ref(false);

const passwordsMatch = computed(
  () => password.value.length > 0 && password.value === confirmPassword.value,
);

const canSubmit = computed(
  () =>
    passwordsMatch.value &&
    ageConfirmed.value &&
    acceptedTerms.value &&
    acceptedPrivacy.value &&
    acceptedHealth.value &&
    username.value.length >= 3 &&
    email.value.includes('@'),
);

async function onSubmit(): Promise<void> {
  if (!canSubmit.value) return;
  error.value = null;
  passwordReasons.value = [];
  submitting.value = true;
  try {
    await authApi.register({
      email: email.value,
      username: username.value,
      password: password.value,
      displayName: displayName.value || undefined,
      ageConfirmed: ageConfirmed.value,
      acceptedTerms: acceptedTerms.value,
      acceptedPrivacy: acceptedPrivacy.value,
      acceptedHealth: acceptedHealth.value,
      locale: currentLocale(),
    });
    await router.push({ name: 'verify-email', query: { email: email.value } });
  } catch (err) {
    if (err instanceof ApiError) {
      error.value = translateError(err.code);
      if (err.code === 'USER_PASSWORD_TOO_WEAK' && Array.isArray(err.details)) {
        passwordReasons.value = (err.details as Array<{ message?: string }>)
          .map((d) => d.message ?? '')
          .filter(Boolean);
      } else if (
        err.code === 'USER_PASSWORD_TOO_WEAK' &&
        typeof err.details === 'object' &&
        err.details !== null &&
        'reasons' in err.details
      ) {
        passwordReasons.value = (err.details as { reasons: string[] }).reasons;
      }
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
      <p class="eyebrow">{{ t('nav.register') }}</p>
      <h1 class="mt-2 text-2xl font-semibold tracking-tight">{{ t('auth.registerTitle') }}</h1>
      <p class="mt-1.5 text-sm text-muted-foreground">{{ t('auth.registerSubtitle') }}</p>
    </div>

    <form class="space-y-4" @submit.prevent="onSubmit">
      <Alert v-if="error" variant="destructive">
        <p>{{ error }}</p>
        <ul v-if="passwordReasons.length" class="mt-2 list-disc pl-4">
          <li v-for="reason in passwordReasons" :key="reason">
            {{ t(`passwordReasons.${reason}`) }}
          </li>
        </ul>
      </Alert>

      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div class="space-y-2">
          <Label for="displayName">{{ t('common.displayName') }}</Label>
          <Input id="displayName" v-model="displayName" autocomplete="name" />
        </div>
        <div class="space-y-2">
          <Label for="username">{{ t('common.username') }}</Label>
          <Input id="username" v-model="username" autocomplete="username" required />
        </div>
      </div>

      <div class="space-y-2">
        <Label for="email">{{ t('common.email') }}</Label>
        <Input id="email" v-model="email" type="email" autocomplete="email" required />
      </div>

      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div class="space-y-2">
          <Label for="password">{{ t('common.password') }}</Label>
          <Input
            id="password"
            v-model="password"
            type="password"
            autocomplete="new-password"
            required
          />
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
      </div>
      <p v-if="confirmPassword && !passwordsMatch" class="text-xs text-destructive">
        {{ t('auth.passwordsMismatch') }}
      </p>
      <p v-else class="text-xs text-muted-foreground">{{ t('auth.passwordHint') }}</p>

      <div class="space-y-3 rounded-xl border border-border/70 bg-surface-muted/50 p-4">
        <div class="flex items-center gap-2 text-xs font-medium text-muted-foreground">
          <ShieldCheck class="h-4 w-4 text-primary" />
          {{ t('consent.title') }}
        </div>
        <label class="flex cursor-pointer items-start gap-2.5 text-sm">
          <Checkbox v-model="ageConfirmed" class="mt-0.5" />
          <span>{{ t('auth.ageConfirm', { age: APP_MIN_AGE }) }}</span>
        </label>
        <label class="flex cursor-pointer items-start gap-2.5 text-sm">
          <Checkbox v-model="acceptedTerms" class="mt-0.5" />
          <span>
            {{ t('auth.acceptTerms') }}
            <RouterLink to="/terms" class="text-primary hover:underline" target="_blank">
              ({{ t('nav.terms') }})
            </RouterLink>
          </span>
        </label>
        <label class="flex cursor-pointer items-start gap-2.5 text-sm">
          <Checkbox v-model="acceptedPrivacy" class="mt-0.5" />
          <span>
            {{ t('auth.acceptPrivacy') }}
            <RouterLink to="/privacy" class="text-primary hover:underline" target="_blank">
              ({{ t('nav.privacy') }})
            </RouterLink>
          </span>
        </label>
        <label class="flex cursor-pointer items-start gap-2.5 text-sm">
          <Checkbox v-model="acceptedHealth" class="mt-0.5" />
          <span>
            {{ t('auth.acceptHealth') }}
            <span class="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
              {{ t('auth.acceptHealthHint') }}
            </span>
          </span>
        </label>
      </div>

      <Button type="submit" size="lg" class="w-full" :loading="submitting" :disabled="!canSubmit">
        {{ t('auth.registerButton') }}
        <ArrowRight class="h-4 w-4" />
      </Button>
    </form>

    <p class="mt-6 text-center text-sm text-muted-foreground">
      {{ t('auth.hasAccount') }}
      <RouterLink to="/login" class="font-medium text-primary hover:underline">
        {{ t('nav.login') }}
      </RouterLink>
    </p>
  </Card>
</template>
