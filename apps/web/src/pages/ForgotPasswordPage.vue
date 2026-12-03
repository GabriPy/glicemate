<script setup lang="ts">
import { ref } from 'vue';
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
  <Card class="p-6">
    <h1 class="text-xl font-semibold">{{ t('auth.forgotTitle') }}</h1>
    <p class="mt-1 text-sm text-muted-foreground">{{ t('auth.forgotSubtitle') }}</p>

    <Alert v-if="sent" variant="info" class="mt-6">
      {{ t('auth.forgotDone') }}
    </Alert>

    <form v-else class="mt-6 space-y-4" @submit.prevent="onSubmit">
      <Alert v-if="error" variant="destructive">{{ error }}</Alert>
      <div class="space-y-2">
        <Label for="email">{{ t('common.email') }}</Label>
        <Input id="email" v-model="email" type="email" autocomplete="email" required />
      </div>
      <Button type="submit" class="w-full" :loading="submitting">
        <Loader2 v-if="submitting" class="h-4 w-4 animate-spin" />
        {{ t('auth.forgotButton') }}
      </Button>
    </form>

    <p class="mt-6 text-center text-sm text-muted-foreground">
      <RouterLink to="/login" class="text-primary hover:underline">
        {{ t('nav.login') }}
      </RouterLink>
    </p>
  </Card>
</template>
