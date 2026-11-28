<script setup lang="ts">
import { computed } from 'vue'
import type { Store } from '../domain/rdf'
import { label } from '../domain/rdf'
import type { LaminateView } from '../domain/laminate'
import { formatNumber } from '../utils/formatNumber'
import PlyStack from './PlyStack.vue'
import GripperFramePlot from './GripperFramePlot.vue'
import SourceCells from './SourceCells.vue'

const props = defineProps<{ graph: Store; laminate: LaminateView }>()
const size = (name: string) =>
  Number(props.laminate.sizes.find((s) => s.label === name)?.value ?? NaN)
const films = computed(() => props.laminate.plies.filter((p) => p.film).length)
</script>
<template>
  <div class="fact-strip">
    <div v-for="s in laminate.sizes" :key="s.kind" class="fact">
      <small>{{ s.label }}</small
      ><strong>{{ formatNumber(s.value) }} {{ s.unit }}</strong>
      <SourceCells :cells="s.sources" />
    </div>
    <div class="fact">
      <small>Plies</small
      ><strong
        >{{ laminate.plies.length
        }}<span v-if="films" class="muted small"> · {{ films }} film</span></strong
      >
    </div>
  </div>
  <div class="grid split">
    <section class="card">
      <div class="card-head">
        <h3>Layup {{ laminate.layupLabel }}</h3>
        <span class="muted small">top to bottom, in stack order</span>
      </div>
      <p v-if="laminate.pliesError" class="error">{{ laminate.pliesError }}</p>
      <p v-else-if="!laminate.plies.length" class="not-recorded">The tape stack is not recorded.</p>
      <PlyStack v-else :plies="laminate.plies" />
    </section>
    <section class="card">
      <div class="card-head">
        <h3>Needle points</h3>
        <span class="muted small">{{ laminate.needles.length }} recorded</span>
      </div>
      <GripperFramePlot
        :needles="laminate.needles"
        :length="size('Length')"
        :width="size('Width')"
        title="Needle points on the laminate"
      />
      <details v-if="laminate.needles.length" class="disclosure">
        <summary>Coordinates</summary>
        <table>
          <thead>
            <tr>
              <th>Point</th>
              <th class="num">x</th>
              <th class="num">y</th>
              <th>Reference</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="n in laminate.needles" :key="n.uri">
              <td>{{ n.label || n.uri.split('#').pop() }}</td>
              <td class="num">{{ formatNumber(n.x) }} {{ n.unit }}</td>
              <td class="num">{{ formatNumber(n.y) }} {{ n.unit }}</td>
              <td>{{ n.reference ? label(graph, n.reference) : '–' }}</td>
            </tr>
          </tbody>
        </table>
      </details>
    </section>
  </div>
</template>
