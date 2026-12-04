<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import AppLayout from '@/layouts/AppLayout.vue';
import AuthLayout from '@/layouts/AuthLayout.vue';
import PublicLayout from '@/layouts/PublicLayout.vue';

const route = useRoute();

const layout = computed(() => {
  if (route.meta.publicLayout) return 'public';
  if (route.meta.authLayout || route.meta.guestOnly) return 'auth';
  return 'app';
});
</script>

<template>
  <PublicLayout v-if="layout === 'public'">
    <RouterView />
  </PublicLayout>
  <AuthLayout v-else-if="layout === 'auth'">
    <RouterView />
  </AuthLayout>
  <AppLayout v-else>
    <RouterView />
  </AppLayout>
</template>
