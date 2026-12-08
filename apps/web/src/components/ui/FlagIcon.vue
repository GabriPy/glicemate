<script setup lang="ts">
defineProps<{ code: 'it' | 'en' }>();
</script>

<template>
  <svg
    v-if="code === 'it'"
    viewBox="0 0 24 16"
    class="h-3.5 w-5 shrink-0 overflow-hidden rounded-[2px] ring-1 ring-black/10"
    aria-hidden="true"
  >
    <rect width="8" height="16" fill="#009246" />
    <rect x="8" width="8" height="16" fill="#fff" />
    <rect x="16" width="8" height="16" fill="#ce2b37" />
  </svg>
  <svg
    v-else
    viewBox="0 0 24 16"
    class="h-3.5 w-5 shrink-0 overflow-hidden rounded-[2px] ring-1 ring-black/10"
    aria-hidden="true"
  >
    <rect width="24" height="16" fill="#012169" />
    <path d="M0 0l24 16M24 0L0 16" stroke="#fff" stroke-width="3" />
    <path d="M0 0l24 16M24 0L0 16" stroke="#c8102e" stroke-width="1.3" />
    <path d="M12 0v16M0 8h24" stroke="#fff" stroke-width="5" />
    <path d="M12 0v16M0 8h24" stroke="#c8102e" stroke-width="3" />
  </svg>
</template>
