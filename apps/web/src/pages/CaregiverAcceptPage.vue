<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { ArrowRight, Loader2, ShieldCheck } from 'lucide-vue-next';
import Card from '@/components/ui/Card.vue';
import Alert from '@/components/ui/Alert.vue';
import { sharingApi } from '@/api/sharing';
import { ApiError } from '@/lib/api';
import { translateError } from '@/i18n';

const { t } = useI18n();
const route = useRoute();
const router = useRouter();

const loading = ref(true);
const error = ref<string | null>(null);

onMounted(async () => {
  const token = (route.query.token as string | undefined) ?? '';
  if (!token) {
    error.value = translateError('TOKEN_INVALID');
    loading.value = false;
    return;
  }
  try {
    await sharingApi.accept(token);
    await router.replace({ name: 'caregiver-home' });
  } catch (err) {
    error.value =
      err instanceof ApiError ? translateError(err.code) : translateError('NETWORK_ERROR');
    loading.value = false;
  }
});
</script>

<template>
  <div class="mx-auto max-w-md py-10">
    <Card padding="lg" class="text-center">
      <span
        class="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary"
      >
        <ShieldCheck class="h-6 w-6" />
      </span>
      <h1 class="mt-4 text-2xl font-semibold tracking-tight">{{ t('sharing.acceptTitle') }}</h1>

      <div v-if="loading" class="mt-6 flex flex-col items-center gap-2 text-sm text-muted-foreground">
        <Loader2 class="h-5 w-5 animate-spin" />
        <p>{{ t('sharing.accepting') }}</p>
        <p class="text-xs">{{ t('sharing.acceptSuccessRedirect') }}</p>
      </div>

      <template v-else-if="error">
        <Alert variant="destructive" class="mt-6 text-left">{{ error }}</Alert>
        <p class="mt-4 text-sm text-muted-foreground">{{ t('sharing.inviteInvalidHint') }}</p>
        <div class="mt-5 flex justify-center">
          <RouterLink
            to="/caregiver"
            class="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            {{ t('sharing.backToPeople') }}
            <ArrowRight class="h-4 w-4" />
          </RouterLink>
        </div>
      </template>
    </Card>
  </div>
</template>
