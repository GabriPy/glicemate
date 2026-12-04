<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { CheckCircle2, Loader2, ShieldCheck } from 'lucide-vue-next';
import Card from '@/components/ui/Card.vue';
import Button from '@/components/ui/Button.vue';
import Alert from '@/components/ui/Alert.vue';
import { sharingApi } from '@/api/sharing';
import { ApiError } from '@/lib/api';
import { translateError } from '@/i18n';

const { t } = useI18n();
const route = useRoute();
const router = useRouter();

const loading = ref(true);
const error = ref<string | null>(null);
const ownerUserId = ref<string | null>(null);

onMounted(async () => {
  const token = (route.query.token as string | undefined) ?? '';
  if (!token) {
    error.value = translateError('TOKEN_INVALID');
    loading.value = false;
    return;
  }
  try {
    const res = await sharingApi.accept(token);
    ownerUserId.value = res.ownerUserId;
  } catch (err) {
    error.value =
      err instanceof ApiError ? translateError(err.code) : translateError('NETWORK_ERROR');
  } finally {
    loading.value = false;
  }
});
</script>

<template>
  <div class="mx-auto max-w-md py-6">
    <Card padding="lg" class="text-center">
      <span
        class="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary"
      >
        <ShieldCheck class="h-6 w-6" />
      </span>
      <h1 class="mt-4 text-2xl font-semibold tracking-tight">{{ t('sharing.acceptTitle') }}</h1>
      <p class="mt-1.5 text-sm text-muted-foreground">{{ t('sharing.readOnlyNotice') }}</p>

      <div v-if="loading" class="mt-6 flex items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2 class="h-4 w-4 animate-spin" /> {{ t('common.loading') }}
      </div>

      <Alert v-else-if="error" variant="destructive" class="mt-6 text-left">{{ error }}</Alert>

      <template v-else>
        <Alert variant="success" class="mt-6 text-left">
          <div class="flex items-center gap-2">
            <CheckCircle2 class="h-4 w-4 text-glucose-inRange" />
            {{ t('sharing.acceptSuccess') }}
          </div>
        </Alert>
        <Button v-if="ownerUserId" class="mt-5 w-full" @click="router.push(`/caregiver/${ownerUserId}`)">
          {{ t('sharing.openShared') }}
        </Button>
      </template>
    </Card>
  </div>
</template>
