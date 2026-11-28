<script setup lang="ts">
import { computed } from 'vue'
import type { Store } from '../domain/rdf'
import { label } from '../domain/rdf'
import type { Setting } from '../domain/model'
import { formatNumber } from '../utils/formatNumber'
import EntityLink from './EntityLink.vue'
import SourceCells from './SourceCells.vue'

const props = defineProps<{ graph: Store; settings: Setting[]; hideGrippers?: boolean }>()
const common = computed(() => props.settings.filter((s) => !s.gripper))
const perGripper = computed(() =>
  props.hideGrippers ? [] : props.settings.filter((s) => s.gripper),
)
const shown = (s: Setting) => (s.numeric ? formatNumber(s.value) : s.value)
</script>
<template>
  <p v-if="!settings.length" class="not-recorded">No settings recorded for this step.</p>
  <div v-if="common.length" class="table-scroll">
    <table>
      <thead>
        <tr>
          <th>Parameter</th>
          <th class="num">Value</th>
          <th>Source</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="s in common" :key="s.uri">
          <td><EntityLink :uri="s.parameter || s.uri" :text="s.label" :graph="graph" /></td>
          <td class="num">
            <strong>{{ shown(s) || '–' }}</strong> {{ s.unit }}
            <details v-if="s.profile.length" class="small">
              <summary>{{ s.profile.length }} profile points</summary>
              <table>
                <thead>
                  <tr>
                    <th class="num">From position</th>
                    <th class="num">Speed</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(p, index) in s.profile" :key="index">
                    <td class="num">{{ formatNumber(p.position) }} {{ p.positionUnit }}</td>
                    <td class="num">{{ formatNumber(p.speed) }} {{ p.speedUnit }}</td>
                  </tr>
                </tbody>
              </table>
            </details>
          </td>
          <td><SourceCells :cells="s.sources" /></td>
        </tr>
      </tbody>
    </table>
  </div>
  <div v-if="perGripper.length" class="table-scroll">
    <table>
      <thead>
        <tr>
          <th>Gripper</th>
          <th>Parameter</th>
          <th class="num">Value</th>
          <th>Measured from</th>
          <th>Source</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="s in perGripper" :key="s.uri">
          <td><EntityLink :uri="s.gripper" :graph="graph" /></td>
          <td>{{ s.label }}</td>
          <td class="num">
            <strong>{{ shown(s) || '–' }}</strong> {{ s.unit }}
          </td>
          <td>{{ s.referencePoint ? label(graph, s.referencePoint) : '–' }}</td>
          <td><SourceCells :cells="s.sources" /></td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
