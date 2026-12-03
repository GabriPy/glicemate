<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { Loader2 } from 'lucide-vue-next';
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
  <div class="mx-auto max-w-md space-y-6 py-10">
    <Card class="space-y-4 p-6 text-center">
      <h1 class="text-xl font-semibold">{{ t('sharing.acceptTitle') }}</h1>

      <div v-if="loading" class="flex items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2 class="h-4 w-4 animate-spin" /> {{ t('common.loading') }}
      </div>

      <Alert v-else-if="error" variant="destructive">{{ error }}</Alert>

      <template v-else>
        <Alert variant="success">{{ t('sharing.acceptSuccess') }}</Alert>
        <Button v-if="ownerUserId" @click="router.push(`/caregiver/${ownerUserId}`)">
          {{ t('sharing.openShared') }}
        </Button>
      </template>
    </Card>
  </div>
</template>
