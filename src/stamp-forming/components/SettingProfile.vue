<script setup lang="ts">
import { computed } from 'vue'
import type { Store } from '../../domain/rdf'
import type { Setting } from '../../domain/model'
import { formatNumber } from '../../utils/formatNumber'
import { withDetails } from '../settings'

const props = defineProps<{ graph: Store; setting: Setting }>()
const profile = computed(() => withDetails(props.graph, props.setting).profile)
</script>
<template>
  <details v-if="profile.length" class="small">
    <summary>{{ profile.length }} profile points</summary>
    <table>
      <thead>
        <tr>
          <th class="num">From position</th>
          <th class="num">Speed</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(p, index) in profile" :key="index">
          <td class="num">{{ formatNumber(p.position) }} {{ p.positionUnit }}</td>
          <td class="num">{{ formatNumber(p.speed) }} {{ p.speedUnit }}</td>
        </tr>
      </tbody>
    </table>
  </details>
</template>
