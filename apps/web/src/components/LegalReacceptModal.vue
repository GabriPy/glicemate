<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { ShieldCheck } from 'lucide-vue-next';
import Button from '@/components/ui/Button.vue';
import Checkbox from '@/components/ui/Checkbox.vue';
import Alert from '@/components/ui/Alert.vue';
import { consentApi, type LegalConsentStatus } from '@/api/consent';
import { useAuthStore } from '@/stores/auth';
import { ApiError } from '@/lib/api';
import { translateError } from '@/i18n';

const { t } = useI18n();
const router = useRouter();
const auth = useAuthStore();
const legal = ref<LegalConsentStatus | null>(null);
const accepted = ref(false);
const submitting = ref(false);
const error = ref<string | null>(null);

const open = computed(() => legal.value?.requiresAcceptance === true);

function lockScroll(value: boolean): void {
  if (typeof document === 'undefined') return;
  document.body.style.overflow = value ? 'hidden' : '';
}

watch(open, (value) => lockScroll(value), { immediate: true });

onMounted(async () => {
  try {
    const status = await consentApi.get();
    legal.value = status.legal;
  } catch {
    // Un errore di rete non deve bloccare l'app: il controllo verrà ripetuto
    // al prossimo avvio.
    legal.value = null;
  }
});

onUnmounted(() => lockScroll(false));

async function accept(): Promise<void> {
  if (!accepted.value) return;
  submitting.value = true;
  error.value = null;
  try {
    const res = await consentApi.acceptLegal();
    legal.value = res.legal;
    accepted.value = false;
  } catch (err) {
    error.value =
      err instanceof ApiError ? translateError(err.code) : translateError('NETWORK_ERROR');
  } finally {
    submitting.value = false;
  }
}

async function signOut(): Promise<void> {
  await auth.logout();
  await router.push('/login');
}
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open && legal"
      class="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-foreground/45 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-reaccept-title"
    >
      <div class="w-full max-w-lg rounded-2xl border border-border bg-surface p-5 shadow-2xl sm:p-6">
        <div class="flex items-start gap-3">
          <span
            class="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"
          >
            <ShieldCheck class="h-5 w-5" />
          </span>
          <div>
            <h2 id="legal-reaccept-title" class="text-lg font-semibold">
              {{ t('legalReaccept.title') }}
            </h2>
            <p class="mt-1 text-sm leading-relaxed text-muted-foreground">
              {{ t('legalReaccept.text') }}
            </p>
          </div>
        </div>

        <div class="mt-4 rounded-xl border border-border/70 bg-surface-muted/50 p-3 text-xs text-muted-foreground">
          <p>
            {{ t('legalReaccept.termsVersion', { version: legal.terms.currentVersion }) }}
          </p>
          <p class="mt-1">
            {{ t('legalReaccept.privacyVersion', { version: legal.privacy.currentVersion }) }}
          </p>
        </div>

        <div class="mt-4 flex flex-wrap gap-3 text-sm">
          <RouterLink to="/terms" class="font-medium text-primary hover:underline">
            {{ t('legalReaccept.termsLink') }}
          </RouterLink>
          <RouterLink to="/privacy" class="font-medium text-primary hover:underline">
            {{ t('legalReaccept.privacyLink') }}
          </RouterLink>
        </div>

        <label class="mt-4 flex cursor-pointer items-start gap-2.5 text-sm leading-relaxed">
          <Checkbox v-model="accepted" class="mt-0.5" />
          <span>{{ t('legalReaccept.checkbox') }}</span>
        </label>

        <Alert v-if="error" variant="destructive" class="mt-3">{{ error }}</Alert>

        <Button
          type="button"
          class="mt-4 w-full"
          :disabled="!accepted"
          :loading="submitting"
          @click="accept"
        >
          {{ t('legalReaccept.accept') }}
        </Button>
        <Button
          type="button"
          variant="ghost"
          class="mt-2 w-full text-xs"
          @click="signOut"
        >
          {{ t('legalReaccept.signOut') }}
        </Button>
      </div>
    </div>
  </Teleport>
</template>
