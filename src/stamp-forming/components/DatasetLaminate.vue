<script setup lang="ts">
import { computed } from 'vue'
import { label } from '../../domain/rdf'
import type { Store } from '../../domain/rdf'
import { readLaminate, runLaminate } from '../laminate'

const props = defineProps<{ graph: Store; run: string }>()
const laminate = computed(() => runLaminate(props.graph, props.run))
const view = computed(() =>
  laminate.value ? readLaminate(props.graph, laminate.value) : undefined,
)
</script>
<template>
  <dt>Laminate</dt>
  <dd>
    <RouterLink v-if="laminate" :to="{ path: '/laminate', query: { uri: laminate } }">{{
      view?.identifier || label(graph, laminate)
    }}</RouterLink>
    <span v-if="view" class="muted"> · {{ view.material }} · {{ view.layupLabel }}</span>
    <span v-if="!laminate" class="not-recorded">Not recorded</span>
  </dd>
</template>
