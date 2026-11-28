<script setup lang="ts">
import { computed } from 'vue'
const props = defineProps<{ page: number; total: number; size: number }>()
const emit = defineEmits<{ 'update:page': [page: number] }>()
const pages = computed(() => Math.max(1, Math.ceil(props.total / props.size)))
</script>
<template>
  <nav v-if="pages > 1" class="pagination" aria-label="Pages">
    <button class="button" :disabled="page === 0" @click="emit('update:page', page - 1)">
      ← Previous
    </button>
    <span>Page {{ page + 1 }} of {{ pages }}</span>
    <button class="button" :disabled="page + 1 >= pages" @click="emit('update:page', page + 1)">
      Next →
    </button>
  </nav>
</template>
