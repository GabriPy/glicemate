<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { ArrowRight, Eye, Loader2, UserPlus, Users } from 'lucide-vue-next';
import Card from '@/components/ui/Card.vue';
import Input from '@/components/ui/Input.vue';
import Label from '@/components/ui/Label.vue';
import Button from '@/components/ui/Button.vue';
import Checkbox from '@/components/ui/Checkbox.vue';
import Alert from '@/components/ui/Alert.vue';
import Badge from '@/components/ui/Badge.vue';
import { authApi } from '@/api/auth';
import { sharingApi, type InvitePreview } from '@/api/sharing';
import { ApiError } from '@/lib/api';
import { translateError } from '@/i18n';
import { useAuthStore } from '@/stores/auth';

const route = useRoute();
const router = useRouter();
const { t } = useI18n();
const auth = useAuthStore();

const token = computed(() => (route.query.token as string | undefined) ?? '');
const loading = ref(true);
const invite = ref<InvitePreview | null>(null);
const loadError = ref<string | null>(null);

const password = ref('');
const consent = ref(false);
const busy = ref(false);
const error = ref<string | null>(null);

const ownerName = computed(
  () => invite.value?.owner.displayName || invite.value?.owner.username || '',
);
const isExistingUser = computed(() => invite.value?.existingUser === true);
const canSubmit = computed(() => password.value.length > 0 && (isExistingUser.value || consent.value));

onMounted(async () => {
  if (!token.value) {
    loadError.value = t('sharing.inviteInvalid');
    loading.value = false;
    return;
  }
  try {
    const result = await sharingApi.invitePreview(token.value);
    invite.value = result.invite;
  } catch (err) {
    loadError.value =
      err instanceof ApiError ? translateError(err.code) : translateError('NETWORK_ERROR');
  } finally {
    loading.value = false;
  }
});

async function submit(): Promise<void> {
  if (!invite.value || !canSubmit.value) return;
  error.value = null;
  busy.value = true;
  try {
    if (isExistingUser.value) {
      await auth.login({ email: invite.value.email, password: password.value });
      await sharingApi.accept(token.value);
    } else {
      // La registrazione caregiver accetta già l'invito lato server.
      await auth.registerCaregiver({
        token: token.value,
        email: invite.value.email,
        password: password.value,
        ageConfirmed: true,
        acceptedTerms: true,
        acceptedPrivacy: true,
      });
    }
    await router.replace({ name: 'caregiver-home' });
  } catch (err) {
    error.value =
      err instanceof ApiError ? translateError(err.code) : translateError('NETWORK_ERROR');
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <Card padding="lg">
    <div v-if="loading" class="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
      <Loader2 class="h-4 w-4 animate-spin" />
      {{ t('common.loading') }}
    </div>

    <template v-else-if="loadError">
      <div class="text-center">
        <span
          class="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-destructive/10 text-destructive"
        >
          <Users class="h-6 w-6" />
        </span>
        <h1 class="mt-4 text-2xl font-semibold tracking-tight">{{ t('sharing.inviteInvalid') }}</h1>
        <p class="mt-2 text-sm leading-relaxed text-muted-foreground">
          {{ t('sharing.inviteInvalidHint') }}
        </p>
      </div>
      <Alert variant="destructive" class="mt-5">{{ loadError }}</Alert>
      <div class="mt-5 flex justify-center">
        <RouterLink
          to="/login"
          class="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
        >
          {{ t('nav.login') }}
          <ArrowRight class="h-4 w-4" />
        </RouterLink>
      </div>
    </template>

    <template v-else-if="invite">
      <div class="mb-6">
        <div class="flex items-center gap-2">
          <span
            class="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary"
          >
            <UserPlus class="h-5 w-5" />
          </span>
          <Badge variant="neutral">
            <Eye class="h-3.5 w-3.5" />
            {{ t('sharing.viewerBadge') }}
          </Badge>
        </div>
        <h1 class="mt-4 text-2xl font-semibold tracking-tight">{{ t('sharing.registerTitle') }}</h1>
        <p class="mt-1.5 text-sm leading-relaxed text-muted-foreground">
          {{ t('sharing.registerSubtitle', { name: ownerName }) }}
        </p>
      </div>

      <div class="rounded-xl border border-border/70 bg-surface-muted/50 p-4 text-sm leading-relaxed text-muted-foreground">
        {{ t('sharing.registerText') }}
      </div>

      <Alert v-if="error" variant="destructive" class="mt-5">{{ error }}</Alert>
      <Alert v-if="isExistingUser" variant="info" class="mt-5">
        <p class="font-medium">{{ t('sharing.existingTitle') }}</p>
        <p class="mt-1 text-sm">{{ t('sharing.existingText') }}</p>
      </Alert>

      <form class="mt-5 space-y-4" @submit.prevent="submit">
        <div class="space-y-2">
          <Label for="inviteEmail">{{ t('sharing.invitedEmail') }}</Label>
          <Input id="inviteEmail" :model-value="invite.email" type="email" readonly class="bg-surface-muted/60" />
        </div>

        <div class="space-y-2">
          <Label for="caregiverPassword">
            {{ isExistingUser ? t('common.password') : t('sharing.choosePassword') }}
          </Label>
          <Input
            id="caregiverPassword"
            v-model="password"
            type="password"
            :autocomplete="isExistingUser ? 'current-password' : 'new-password'"
            required
          />
          <p v-if="!isExistingUser" class="text-xs text-muted-foreground">
            {{ t('auth.passwordHint') }}
          </p>
          <RouterLink
            v-if="isExistingUser"
            to="/forgot-password"
            class="inline-block text-xs font-medium text-primary hover:underline"
          >
            {{ t('auth.forgotPassword') }}
          </RouterLink>
          <RouterLink
            v-if="isExistingUser"
            :to="{ path: '/login', query: { redirect: `/caregiver/accept?token=${token}` } }"
            class="inline-block text-xs text-muted-foreground hover:text-foreground hover:underline"
          >
            {{ t('sharing.useFullLogin') }}
          </RouterLink>
        </div>

        <label v-if="!isExistingUser" class="flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed text-muted-foreground">
          <Checkbox v-model="consent" class="mt-0.5" />
          <span>
            {{ t('sharing.consentLine') }}
            <RouterLink to="/terms" class="text-primary hover:underline" target="_blank">
              ({{ t('nav.terms') }})
            </RouterLink>
            <RouterLink to="/privacy" class="text-primary hover:underline" target="_blank">
              ({{ t('nav.privacy') }})
            </RouterLink>
          </span>
        </label>

        <Button type="submit" size="lg" class="w-full" :loading="busy" :disabled="!canSubmit">
          {{ isExistingUser ? t('sharing.loginAndAccept') : t('sharing.registerButton') }}
          <ArrowRight class="h-4 w-4" />
        </Button>
      </form>

      <p class="mt-5 text-center text-xs text-muted-foreground">
        {{ t('sharing.viewerText') }}
      </p>
    </template>
  </Card>
</template>
