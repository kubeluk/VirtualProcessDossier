<script setup lang="ts">
import { computed } from 'vue'
import type { Store } from '../../domain/rdf'
import { readLaminate, runLaminate } from '../laminate'
import LaminateDetails from './LaminateDetails.vue'

const props = defineProps<{ graph: Store; run: string }>()
const laminate = computed(() => runLaminate(props.graph, props.run))
const view = computed(() =>
  laminate.value ? readLaminate(props.graph, laminate.value) : undefined,
)
</script>
<template>
  <p v-if="!view" class="notice">No laminate is recorded for this run.</p>
  <template v-else>
    <div class="card-head">
      <h2>
        {{ view.identifier || 'Laminate' }} · {{ view.material }}
        <span class="muted small">CQ4</span>
      </h2>
      <RouterLink :to="{ path: '/laminate', query: { uri: laminate } }" class="button"
        >Open laminate</RouterLink
      >
    </div>
    <LaminateDetails :graph="graph" :laminate="view" />
  </template>
</template>
