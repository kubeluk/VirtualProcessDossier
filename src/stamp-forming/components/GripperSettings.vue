<script setup lang="ts">
import { computed } from 'vue'
import { label } from '../../domain/rdf'
import type { Store } from '../../domain/rdf'
import type { Setting } from '../../domain/model'
import EntityLink from '../../components/EntityLink.vue'
import { formatNumber } from '../../utils/formatNumber'
import { detailed } from '../settings'

const props = defineProps<{ graph: Store; settings: Setting[] }>()
const rows = computed(() => detailed(props.graph, props.settings))
const shown = (s: Setting) => (s.numeric ? formatNumber(s.value) : s.value)
</script>
<template>
  <div class="table-scroll">
    <table>
      <thead>
        <tr>
          <th>Gripper</th>
          <th>Parameter</th>
          <th class="num">Value</th>
          <th>Measured from</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="s in rows" :key="s.uri">
          <td><EntityLink :uri="s.gripper" :graph="graph" /></td>
          <td>{{ s.label }}</td>
          <td class="num">
            <strong>{{ shown(s) || '–' }}</strong> {{ s.unit }}
          </td>
          <td>{{ s.referencePoint ? label(graph, s.referencePoint) : '–' }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
