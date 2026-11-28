<script setup lang="ts">
import type { Ply } from '../domain/laminate'
import { formatNumber } from '../utils/formatNumber'
defineProps<{ plies: Ply[] }>()
const angle = (p: Ply) => (p.orientation !== '' ? 90 - Number(p.orientation) + 'deg' : '0deg')
</script>
<template>
  <div class="plies" role="list" aria-label="Ply stack, top to bottom">
    <div v-for="(p, index) in plies" :key="p.tape" class="ply" role="listitem">
      <span class="muted">{{ index + 1 }}</span>
      <span class="ply-bar" :class="{ film: p.film }" :style="{ '--angle': angle(p) }">
        <template v-if="p.film">Film · {{ p.polymer || 'polymer not recorded' }}</template>
        <template v-else
          >{{
            p.orientation !== '' ? formatNumber(p.orientation) + '°' : 'orientation not recorded'
          }}
          · {{ p.polymer }}-{{ p.fiberType }} · {{ formatNumber(p.fraction) }} % fibre</template
        >
      </span>
    </div>
  </div>
  <div class="table-scroll">
    <table>
      <thead>
        <tr>
          <th class="num">Ply</th>
          <th>Polymer</th>
          <th>Fibre</th>
          <th class="num">Fibre mass fraction</th>
          <th class="num">Orientation</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(p, index) in plies" :key="p.tape">
          <td class="num">{{ index + 1 }}</td>
          <td>{{ p.polymer || '–' }}</td>
          <td>{{ p.film ? 'Film (no fibre)' : p.fiberType || '–' }}</td>
          <td class="num">{{ p.fraction !== '' ? formatNumber(p.fraction) + ' %' : '–' }}</td>
          <td class="num">{{ p.orientation !== '' ? formatNumber(p.orientation) + '°' : '–' }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
