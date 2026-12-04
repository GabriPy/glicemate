<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { ArrowRight, Eye, Loader2, Users } from 'lucide-vue-next';
import Card from '@/components/ui/Card.vue';
import Badge from '@/components/ui/Badge.vue';
import Alert from '@/components/ui/Alert.vue';
import PageHeader from '@/components/ui/PageHeader.vue';
import EmptyState from '@/components/ui/EmptyState.vue';
import { sharingApi, type IncomingShare } from '@/api/sharing';
import { ApiError } from '@/lib/api';
import { translateError } from '@/i18n';
import { formatDay } from '@/lib/format';

const { t, locale } = useI18n();

const loading = ref(true);
const error = ref<string | null>(null);
const shares = ref<IncomingShare[]>([]);

const count = computed(() => shares.value.length);

function ownerName(share: IncomingShare): string {
  return share.owner.displayName || share.owner.username;
}

function initials(share: IncomingShare): string {
  const parts = ownerName(share).trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0]![0]! + parts[1]![0]!).toUpperCase();
  return ownerName(share).slice(0, 2).toUpperCase();
}

onMounted(async () => {
  try {
    const result = await sharingApi.listIncoming();
    shares.value = result.shares;
  } catch (err) {
    error.value =
      err instanceof ApiError ? translateError(err.code) : translateError('NETWORK_ERROR');
  } finally {
    loading.value = false;
  }
});
</script>

<template>
  <div class="mx-auto max-w-4xl space-y-6">
    <PageHeader
      :eyebrow="t('nav.people')"
      :title="t('sharing.homeTitle')"
      :subtitle="t('sharing.homeSubtitle')"
      :icon="Users"
    >
      <template #actions>
        <Badge variant="neutral">{{ count }}</Badge>
      </template>
    </PageHeader>

    <Alert v-if="error" variant="destructive">{{ error }}</Alert>

    <div v-if="loading" class="flex items-center gap-2 py-12 text-sm text-muted-foreground">
      <Loader2 class="h-4 w-4 animate-spin" /> {{ t('common.loading') }}
    </div>

    <Card v-else-if="!shares.length" padding="lg">
      <EmptyState :icon="Users" :title="t('sharing.homeEmptyTitle')" :description="t('sharing.homeEmptyText')" />
    </Card>

    <div v-else class="grid gap-4 sm:grid-cols-2">
      <RouterLink
        v-for="share in shares"
        :key="share.id"
        :to="`/caregiver/${share.ownerUserId}`"
        class="group card-surface card-interactive p-5"
      >
        <div class="flex items-start gap-4">
          <span
            class="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-gradient text-sm font-semibold text-white shadow-sm"
          >
            {{ initials(share) }}
          </span>
          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-2">
              <h2 class="truncate text-base font-semibold">{{ ownerName(share) }}</h2>
              <Badge size="sm" variant="primary">
                <Eye class="h-3 w-3" />
                {{ t('sharing.viewerBadge') }}
              </Badge>
            </div>
            <p class="mt-1 truncate text-xs text-muted-foreground">@{{ share.owner.username }}</p>
            <p v-if="share.acceptedAt" class="mt-2 text-xs text-muted-foreground">
              {{ t('sharing.homeSince', { date: formatDay(share.acceptedAt, locale) }) }}
            </p>
          </div>
          <ArrowRight
            class="mt-1 h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
          />
        </div>
        <div class="mt-4 flex items-center justify-between border-t border-border/70 pt-3 text-xs">
          <span class="text-muted-foreground">{{ t('sharing.homeOpen') }}</span>
          <span class="font-medium text-primary">{{ t('sharing.viewTitle') }}</span>
        </div>
      </RouterLink>
    </div>

    <p class="text-[0.7rem] leading-relaxed text-muted-foreground">
      {{ t('sharing.viewerText') }}
    </p>
  </div>
</template>
