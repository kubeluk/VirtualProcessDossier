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
  <div class="fact">
    <small>Laminate</small
    ><strong
      ><RouterLink v-if="laminate" :to="{ path: '/laminate', query: { uri: laminate } }">{{
        view?.identifier || label(graph, laminate)
      }}</RouterLink
      ><span v-else class="not-recorded">Not recorded</span></strong
    >
    <span v-if="view" class="muted small">{{ view.material }}</span>
  </div>
</template>
