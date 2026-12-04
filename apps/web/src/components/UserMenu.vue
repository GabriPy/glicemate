<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { ChevronDown, LogOut, Settings } from 'lucide-vue-next';
import Badge from '@/components/ui/Badge.vue';
import { useAuthStore } from '@/stores/auth';

withDefaults(defineProps<{ compact?: boolean; align?: 'up' | 'down' }>(), {
  compact: false,
  align: 'down',
});

const auth = useAuthStore();
const router = useRouter();
const { t } = useI18n();

const open = ref(false);
const root = ref<HTMLElement | null>(null);

const name = computed(
  () => auth.user?.displayName || auth.user?.username || auth.user?.email || '',
);

const initials = computed(() => {
  const source = auth.user?.displayName || auth.user?.username || auth.user?.email || '?';
  const parts = source.trim().split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0]![0]! + parts[1]![0]!).toUpperCase();
  return source.slice(0, 2).toUpperCase();
});

function onDocumentClick(event: MouseEvent): void {
  if (root.value && !root.value.contains(event.target as Node)) open.value = false;
}

onMounted(() => document.addEventListener('click', onDocumentClick));
onBeforeUnmount(() => document.removeEventListener('click', onDocumentClick));

async function logout(): Promise<void> {
  open.value = false;
  await auth.logout();
  await router.push({ name: 'login' });
}
</script>

<template>
  <div ref="root" class="relative">
    <button
      type="button"
      class="flex w-full items-center gap-2.5 rounded-xl px-2 py-1.5 text-left transition-colors hover:bg-surface-muted"
      :aria-expanded="open"
      aria-haspopup="menu"
      @click.stop="open = !open"
    >
      <span
        class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-gradient text-[0.7rem] font-semibold text-white shadow-sm"
        aria-hidden="true"
      >
        {{ initials }}
      </span>
      <span v-if="!compact" class="min-w-0 flex-1">
        <span class="block truncate text-sm font-medium leading-tight">{{ name }}</span>
        <span class="block truncate text-[0.7rem] text-muted-foreground">
          {{ auth.user?.email }}
        </span>
      </span>
      <ChevronDown
        v-if="!compact"
        class="h-4 w-4 shrink-0 text-muted-foreground transition-transform"
        :class="{ 'rotate-180': open }"
      />
    </button>

    <Transition
      enter-active-class="transition duration-150 ease-out"
      enter-from-class="opacity-0 translate-y-1"
      leave-active-class="transition duration-100 ease-in"
      leave-to-class="opacity-0 translate-y-1"
    >
      <div
        v-if="open"
        class="absolute right-0 z-40 w-56 overflow-hidden rounded-xl border border-border bg-surface p-1.5 shadow-lift"
        :class="align === 'up' ? 'bottom-full mb-2' : 'top-full mt-2'"
        role="menu"
      >
        <div class="border-b border-border/70 px-3 py-2.5">
          <p class="truncate text-sm font-medium">{{ name }}</p>
          <p class="truncate text-xs text-muted-foreground">{{ auth.user?.email }}</p>
          <Badge v-if="auth.isCaregiver" size="sm" variant="primary" class="mt-1.5">
            {{ t('auth.roleCaregiver') }}
          </Badge>
        </div>
        <button
          type="button"
          class="mt-1 flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm transition-colors hover:bg-surface-muted"
          role="menuitem"
          @click="open = false; router.push('/settings')"
        >
          <Settings class="h-4 w-4 text-muted-foreground" />
          {{ t('nav.settings') }}
        </button>
        <button
          type="button"
          class="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-destructive transition-colors hover:bg-destructive/10"
          role="menuitem"
          @click="logout"
        >
          <LogOut class="h-4 w-4" />
          {{ t('nav.logout') }}
        </button>
      </div>
    </Transition>
  </div>
</template>
