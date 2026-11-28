<script setup lang="ts">
import { seconds } from '../domain/rdf'
import { stepColor } from '../utils/steps'
/** A workflow step, with its window in seconds from the start of logging when given. */
defineProps<{ activity: string; label: string; from?: number; to?: number }>()
</script>
<template>
  <span
    class="window"
    :title="label + (from === undefined ? '' : ' window, seconds from the start of logging')"
    ><span class="swatch" :style="{ '--swatch': stepColor(activity) }" />{{ label }}
    <template v-if="from !== undefined && to !== undefined">
      <template v-if="Number.isFinite(from) && Number.isFinite(to)"
        >{{ seconds(from) }}–{{ seconds(to) }} s</template
      ><span v-else class="not-recorded">no times recorded</span></template
    ></span
  >
</template>
