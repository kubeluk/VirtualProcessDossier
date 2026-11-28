<script setup lang="ts">
defineProps<{ cells: string[]; kind?: string }>()
</script>
<template>
  <span
    v-for="cell in cells"
    :key="cell"
    class="chip"
    :title="(kind ?? 'Journal cell') + ' ' + cell"
    >{{ cell }}</span
  >
</template>
