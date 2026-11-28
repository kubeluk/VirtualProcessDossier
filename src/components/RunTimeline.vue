<script setup lang="ts">
import { computed } from 'vue'
import { clockTime, seconds } from '../domain/rdf'
import type { Store } from '../domain/rdf'
import { timeline, workflowTree } from '../domain/model'
import { stepColor } from '../utils/steps'

const props = withDefaults(
  defineProps<{
    graph: Store
    run: string
    model: string
    selected?: string
    highlight?: { from: number; to: number }[]
    interactive?: boolean
  }>(),
  { selected: '', highlight: () => [], interactive: true },
)
const emit = defineEmits<{ select: [activity: string] }>()
const result = computed(() => {
  try {
    const tree = workflowTree(props.graph, props.model)
    return tree ? { data: timeline(props.graph, props.run, tree), error: '' } : undefined
  } catch (e) {
    return { data: undefined, error: e instanceof Error ? e.message : String(e) }
  }
})
const span = computed(() => Math.max(result.value?.data?.span ?? 0, 1))
const step = computed(() => {
  for (const candidate of [1, 2, 5, 10, 20, 30, 60, 120, 300, 600, 1800, 3600])
    if (span.value / candidate <= 10) return candidate
  return Math.ceil(span.value / 10)
})
const ticks = computed(() => {
  const list: number[] = []
  for (let t = 0; t <= span.value; t += step.value) list.push(t)
  return list
})
const pct = (v: number) => (v / span.value) * 100
const timed = (from: number, to: number) => Number.isFinite(from) && Number.isFinite(to)
const highlights = computed(() =>
  props.highlight
    .filter((h) => timed(h.from, h.to))
    .map((h) => ({
      left: pct(h.from) + '%',
      width: Math.max(pct(h.to - h.from), 0.3) + '%',
    })),
)
const anyTimed = computed(() => (result.value?.data?.rows ?? []).some((r) => timed(r.from, r.to)))
const symbol = (type: string) => (type === 'parallel' ? '⇉' : type === 'sequential' ? '↓' : '')
</script>
<template>
  <p v-if="!result" class="not-recorded">The workflow model of this run is not available.</p>
  <p v-else-if="result.error" class="error">{{ result.error }}</p>
  <div v-else-if="result.data" class="timeline" :style="{ '--tick': pct(step) + '%' }">
    <p v-if="!anyTimed" class="notice info small">
      No step times are recorded for this run yet. The steps are listed in workflow order.
    </p>
    <div v-if="anyTimed" class="timeline-axis" aria-hidden="true">
      <span class="timeline-label">Step</span>
      <div class="timeline-track">
        <span v-for="t in ticks" :key="t" class="timeline-tick" :style="{ left: pct(t) + '%' }"
          >{{ t }} s</span
        >
      </div>
    </div>
    <template v-for="row in result.data.rows" :key="row.node.uri">
      <component
        :is="row.node.type === 'atomic' && interactive ? 'button' : 'div'"
        class="timeline-row"
        :class="{ composite: row.node.type !== 'atomic', selected: row.node.uri === selected }"
        :type="row.node.type === 'atomic' && interactive ? 'button' : undefined"
        :aria-pressed="
          row.node.type === 'atomic' && interactive ? row.node.uri === selected : undefined
        "
        @click="row.node.type === 'atomic' && interactive && emit('select', row.node.uri)"
      >
        <span class="timeline-label" :style="{ '--depth': row.depth }">
          <span
            v-if="row.node.type === 'atomic'"
            class="swatch"
            :style="{ '--swatch': stepColor(row.node.uri) }"
          /><span v-else class="timeline-symbol" aria-hidden="true">{{
            symbol(row.node.type)
          }}</span>
          <span>{{ row.node.label }}</span>
        </span>
        <span class="timeline-track">
          <span
            v-for="(h, index) in highlights"
            :key="index"
            class="timeline-highlight"
            :style="h"
          />
          <span
            v-if="timed(row.from, row.to)"
            class="timeline-bar"
            :style="{
              left: pct(row.from) + '%',
              width: pct(row.to - row.from) + '%',
              '--swatch': stepColor(row.node.uri),
            }"
            :title="`${row.node.label}: ${seconds(row.from)}–${seconds(row.to)} s (${clockTime(row.start)}–${clockTime(row.end)})`"
            >{{
              row.node.type === 'atomic' && pct(row.to - row.from) > 9
                ? `${seconds(row.from)}–${seconds(row.to)} s`
                : ''
            }}</span
          >
          <span v-else-if="row.node.type === 'atomic'" class="timeline-untimed">{{
            row.instance ? 'No times recorded' : 'Not executed in this run'
          }}</span>
        </span>
      </component>
    </template>
    <p class="timeline-legend">
      <span
        >Seconds from the start of logging<template v-if="Number.isFinite(result.data.start)">
          ({{ clockTime(new Date(result.data.start).toISOString()) }} local time)</template
        >.</span
      >
      <span v-if="highlights.length"
        ><span class="swatch" style="--swatch: rgb(31 92 138 / 35%)" /> Window of interest</span
      >
    </p>
  </div>
</template>
