<script setup lang="ts">
import { NS, value, objects, subjects } from '../domain/rdf'
import type { Store } from '../domain/rdf'
import type { ActivityNode } from '../domain/types'
import { stepColor } from '../utils/steps'
import EntityLink from './EntityLink.vue'

defineProps<{ node: ActivityNode; graph: Store }>()
const inputs = (g: Store, a: string) =>
  objects(g, a, NS.ssn + 'hasInput')
    .map((t) => t.value)
    .sort()
const sensors = (g: Store, a: string) =>
  subjects(g, NS.for + 'hasRelevanceDuringActivity', a).length
</script>
<template>
  <li>
    <div class="tree-node">
      <span
        v-if="node.type === 'atomic'"
        class="swatch"
        :style="{ '--swatch': stepColor(node.uri) }"
      />
      <strong>{{ node.label }}</strong>
      <span class="tree-kind">{{
        node.type === 'parallel'
          ? 'in parallel'
          : node.type === 'sequential'
            ? 'in sequence'
            : 'step'
      }}</span>
      <span v-if="value(graph, node.uri, NS.ssn + 'implementedBy')" class="small"
        >on
        <EntityLink
          :uri="value(graph, node.uri, NS.ssn + 'implementedBy')"
          :graph="graph"
          kind="equipment"
      /></span>
      <RouterLink
        v-if="sensors(graph, node.uri)"
        class="small"
        :to="{ path: '/datasets', query: { step: node.uri } }"
        >{{ sensors(graph, node.uri) }} relevant sensors</RouterLink
      >
    </div>
    <p
      v-if="value(graph, node.uri, NS.rdfs + 'comment')"
      class="muted small"
      style="margin: 2px 0 4px"
    >
      {{ value(graph, node.uri, NS.rdfs + 'comment') }}
    </p>
    <details v-if="inputs(graph, node.uri).length" class="small">
      <summary>{{ inputs(graph, node.uri).length }} parameters</summary>
      <ul class="related-list">
        <li v-for="i in inputs(graph, node.uri)" :key="i">
          <EntityLink :uri="i" :graph="graph" />
          <span v-if="value(graph, i, NS.dct + 'source')" class="muted">
            · {{ value(graph, i, NS.dct + 'source') }}</span
          >
        </li>
      </ul>
    </details>
    <ul v-if="node.children.length">
      <ProcessTree v-for="child in node.children" :key="child.uri" :node="child" :graph="graph" />
    </ul>
  </li>
</template>
