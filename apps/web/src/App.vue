<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import AppLayout from '@/layouts/AppLayout.vue';
import AuthLayout from '@/layouts/AuthLayout.vue';

const route = useRoute();
const isGuestLayout = computed(() => Boolean(route.meta.guestOnly));
</script>

<template>
  <AuthLayout v-if="isGuestLayout">
    <RouterView />
  </AuthLayout>
  <AppLayout v-else>
    <RouterView />
  </AppLayout>
</template>
