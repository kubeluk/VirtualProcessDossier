<script setup lang="ts">
import { computed } from 'vue'
import { NS, label, objects, value } from '../domain/rdf'
import type { Store } from '../domain/rdf'
import EntityLink from './EntityLink.vue'
import WindowChip from './WindowChip.vue'

/**
 * Sensors grouped by the property they observe, each group collapsed to one line. The step of
 * interest is shown once when all sensors share it, else per group or per sensor.
 */
const props = defineProps<{ sensors: string[]; graph: Store }>()

const relevance = (sensor: string) =>
  objects(props.graph, sensor, NS.for + 'hasRelevanceDuringActivity')
    .map((t) => t.value)
    .sort()
const key = (steps: string[]) => steps.join(' ')
const uniform = (sensors: string[]) => new Set(sensors.map((s) => key(relevance(s)))).size === 1

const groups = computed(() => {
  const byProperty = new Map<string, string[]>()
  for (const s of props.sensors) {
    const property = value(props.graph, s, NS.sosa + 'observes') ?? ''
    byProperty.set(property, [...(byProperty.get(property) ?? []), s])
  }
  return [...byProperty]
    .map(([property, sensors]) => ({
      property,
      name: property ? label(props.graph, property) : 'Observed property not stated',
      sensors,
      steps: uniform(sensors) ? relevance(sensors[0]!) : undefined,
    }))
    .sort((a, b) => (!a.property ? 1 : !b.property ? -1 : a.name.localeCompare(b.name)))
})
const shared = computed(() =>
  props.sensors.length && uniform(props.sensors) ? relevance(props.sensors[0]!) : undefined,
)
</script>
<template>
  <p v-if="!sensors.length" class="muted small">No sensors.</p>
  <template v-else>
    <p v-if="shared" class="small sensor-window">
      <span class="muted">Of interest during</span>
      <WindowChip v-for="a in shared" :key="a" :activity="a" :label="label(graph, a)" />
      <span v-if="!shared.length" class="not-recorded">Not stated</span>
    </p>
    <div class="sensor-groups">
      <details v-for="group in groups" :key="group.property" class="sensor-group small">
        <summary>
          <span class="sensor-group-name">{{ group.name }}</span>
          <span class="muted">
            · {{ group.sensors.length }}
            {{ group.sensors.length === 1 ? 'sensor' : 'sensors' }}</span
          >
          <template v-if="!shared && group.steps">
            <WindowChip v-for="a in group.steps" :key="a" :activity="a" :label="label(graph, a)" />
            <span v-if="!group.steps.length" class="not-recorded">Step not stated</span>
          </template>
        </summary>
        <ul class="link-list">
          <li v-for="s in group.sensors" :key="s">
            <EntityLink :uri="s" :graph="graph" kind="equipment" />
            <span v-if="value(graph, s, NS.dct + 'identifier')" class="chip">{{
              value(graph, s, NS.dct + 'identifier')
            }}</span>
            <template v-if="!shared && !group.steps">
              <WindowChip
                v-for="a in relevance(s)"
                :key="a"
                :activity="a"
                :label="label(graph, a)"
              />
              <span v-if="!relevance(s).length" class="not-recorded">Step not stated</span>
            </template>
          </li>
        </ul>
      </details>
    </div>
  </template>
</template>
