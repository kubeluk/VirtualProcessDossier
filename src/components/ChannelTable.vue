<script setup lang="ts">
import type { Store } from '../domain/rdf'
import { label } from '../domain/rdf'
import { relevantSlices, type Channel } from '../domain/model'
import EntityLink from './EntityLink.vue'
import WindowChip from './WindowChip.vue'

defineProps<{ graph: Store; run: string; channels: Channel[]; compact?: boolean }>()
</script>
<template>
  <div class="table-scroll">
    <table>
      <thead>
        <tr>
          <th>Channel</th>
          <th>Sensor</th>
          <th v-if="!compact">Hosted by</th>
          <th v-if="!compact">Observed property</th>
          <th>Unit</th>
          <th>Of interest during</th>
          <th>File</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="c in channels" :key="c.uri">
          <td>
            <RouterLink :to="{ path: '/dataset', query: { uri: c.uri } }">{{ c.name }}</RouterLink>
          </td>
          <td>
            <EntityLink v-if="c.sensor" :uri="c.sensor" :graph="graph" kind="equipment" />
            <span v-else class="not-recorded">No sensor</span>
          </td>
          <td v-if="!compact">
            <EntityLink v-if="c.host" :uri="c.host" :graph="graph" kind="equipment" /><span
              v-else
              class="muted"
              >–</span
            >
          </td>
          <td v-if="!compact">{{ c.property ? label(graph, c.property) : '–' }}</td>
          <td>{{ c.unit || '–' }}</td>
          <td>
            <WindowChip
              v-for="slice in relevantSlices(graph, run, c)"
              :key="slice.activity"
              :activity="slice.activity"
              :label="slice.label"
              :from="slice.from"
              :to="slice.to"
            /><span v-if="!c.activities.length" class="muted">–</span>
          </td>
          <td>
            <a v-for="url in c.downloads" :key="url" :href="url" rel="noopener" target="_blank">{{
              c.media === 'text/csv' ? 'CSV' : c.media || 'File'
            }}</a
            ><span v-if="!c.downloads.length" class="muted">–</span>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
