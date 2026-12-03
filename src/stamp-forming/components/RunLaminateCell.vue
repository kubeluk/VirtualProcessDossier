<script setup lang="ts">
import type { RunSummary } from '../../domain/types'
defineProps<{ run: RunSummary }>()
</script>
<template>
  <RouterLink
    v-if="run.extra.laminate"
    :to="{ path: '/laminate', query: { uri: run.extra.laminate } }"
    >{{ run.extra.panel || 'Laminate' }}</RouterLink
  ><span v-else class="not-recorded">Not recorded</span>
  <div class="muted small">{{ run.extra.material }}</div>
</template>
