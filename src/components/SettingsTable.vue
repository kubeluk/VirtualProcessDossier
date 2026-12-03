<script setup lang="ts">
import { computed } from 'vue'
import type { Store } from '../domain/rdf'
import type { Setting } from '../domain/model'
import { extension } from '../extension'
import { formatNumber } from '../utils/formatNumber'
import EntityLink from './EntityLink.vue'

const props = defineProps<{ graph: Store; settings: Setting[] }>()
const { isApart = () => false, apartSettings, settingDetail } = extension()
const common = computed(() => props.settings.filter((s) => !isApart(props.graph, s)))
const apart = computed(() => props.settings.filter((s) => isApart(props.graph, s)))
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
        </tr>
      </thead>
      <tbody>
        <tr v-for="s in common" :key="s.uri">
          <td><EntityLink :uri="s.parameter || s.uri" :text="s.label" :graph="graph" /></td>
          <td class="num">
            <strong>{{ shown(s) || '–' }}</strong> {{ s.unit }}
            <component :is="settingDetail" v-if="settingDetail" :graph="graph" :setting="s" />
          </td>
        </tr>
      </tbody>
    </table>
  </div>
  <component
    :is="apartSettings"
    v-if="apartSettings && apart.length"
    :graph="graph"
    :settings="apart"
  />
</template>
