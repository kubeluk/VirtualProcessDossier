<script setup lang="ts">
import { computed } from 'vue'
import type { Store } from '../../domain/rdf'
import type { Setting } from '../../domain/model'
import { LENGTH, WIDTH, readLaminate, runLaminate, sizeValue } from '../laminate'
import { detailed as withGrippers, gripperPositions } from '../settings'
import GripperFramePlot from './GripperFramePlot.vue'

/** `detailed` also shows the needle points of the laminate. */
const props = defineProps<{ graph: Store; run: string; settings: Setting[]; detailed?: boolean }>()
const laminate = computed(() => {
  const uri = runLaminate(props.graph, props.run)
  return uri ? readLaminate(props.graph, uri) : undefined
})
const positions = computed(() => gripperPositions(withGrippers(props.graph, props.settings)))
</script>
<template>
  <GripperFramePlot
    :positions="positions"
    :needles="props.detailed ? laminate?.needles : undefined"
    :length="sizeValue(laminate, LENGTH)"
    :width="sizeValue(laminate, WIDTH)"
    :title="props.detailed ? 'Gripper positions and needle points' : 'Gripper positions'"
  />
</template>
