<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { Activity, AlertTriangle, Send } from 'lucide-vue-next';
import Card from '@/components/ui/Card.vue';
import Button from '@/components/ui/Button.vue';
import Alert from '@/components/ui/Alert.vue';
import { useAuthStore } from '@/stores/auth';
import { authApi } from '@/api/auth';
import { APP_NAME } from '@/lib/branding';

const auth = useAuthStore();
const { t } = useI18n();

const name = computed(
  () => auth.user?.displayName || auth.user?.username || auth.user?.email || '',
);
const showVerify = computed(() => auth.isAuthenticated && !auth.isEmailVerified);
const resending = ref(false);
const resent = ref(false);

async function resend(): Promise<void> {
  if (!auth.user) return;
  resending.value = true;
  try {
    await authApi.resendVerification(auth.user.email);
    resent.value = true;
  } finally {
    resending.value = false;
  }
}
</script>

<template>
  <div class="space-y-6">
    <div>
      <h1 class="text-2xl font-semibold">{{ t('dashboard.greeting', { name }) }}</h1>
      <p class="text-muted-foreground">{{ t('app.tagline') }}</p>
    </div>

    <Alert v-if="showVerify" variant="warning" class="flex items-center justify-between gap-4">
      <div class="flex items-center gap-2">
        <AlertTriangle class="h-4 w-4" />
        {{ t('dashboard.emailNotVerified') }}
      </div>
      <Button size="sm" variant="outline" :loading="resending" @click="resend">
        <Send class="h-4 w-4" />
        {{ t('dashboard.resendLink') }}
      </Button>
    </Alert>
    <Alert v-if="resent" variant="info">{{ t('auth.resendDone') }}</Alert>

    <Card class="flex flex-col items-center justify-center gap-3 p-12 text-center">
      <div class="rounded-full bg-primary/10 p-4">
        <Activity class="h-8 w-8 text-primary" />
      </div>
      <h2 class="text-lg font-medium">{{ t('dashboard.title') }}</h2>
      <p class="max-w-md text-sm text-muted-foreground">{{ t('dashboard.placeholder') }}</p>
    </Card>

    <p class="text-xs text-muted-foreground">{{ t('disclaimer.text', { app: APP_NAME }) }}</p>
  </div>
</template>
