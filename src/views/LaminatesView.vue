<script setup lang="ts">
import { ref } from 'vue'
import { repository } from '../services/repository'
import { useKnowledgeStore } from '../stores/knowledge'
import { useLoad } from '../composables/useLoad'
import { useQueryFilters } from '../composables/useQueryFilters'
import type { LaminateSummary } from '../domain/types'
import AsyncState from '../components/AsyncState.vue'
import Pagination from '../components/Pagination.vue'

const SIZE = 50
const knowledge = useKnowledgeStore(),
  items = ref<LaminateSummary[]>([]),
  total = ref(0)
const { filters, page, set, active, onInput } = useQueryFilters(['search', 'film'] as const)
const { loading, error, reload } = useLoad(async () => {
  await knowledge.loadReferences()
  const result = await repository.listLaminates({ ...filters.value, page: page.value }, SIZE)
  items.value = result.items
  total.value = result.total
}, [() => filters.value, () => page.value, () => knowledge.revision])
</script>
<template>
  <div class="page-head">
    <div>
      <p class="eyebrow">CQ4 · Material</p>
      <h1>Laminates</h1>
      <p class="lede">The blanks formed in the runs: material, size, layup and needle points.</p>
    </div>
  </div>
  <section class="card">
    <div class="filters" role="search">
      <label class="field"
        >Search<input
          type="search"
          :value="filters.search"
          placeholder="Panel, material, layup…"
          @change="onInput('search', $event)"
      /></label>
      <label class="field check"
        ><input
          type="checkbox"
          :checked="filters.film === '1'"
          @change="set({ film: ($event.target as HTMLInputElement).checked ? '1' : '' })"
        />With a film ply</label
      >
    </div>
  </section>
  <AsyncState :loading="loading" :error="error" :empty="!items.length" @retry="reload">
    <template #empty>{{
      active ? 'No laminates match these filters.' : 'No laminates are recorded yet.'
    }}</template>
    <section class="card flush">
      <div class="card-head">
        <h2>{{ total }} {{ total === 1 ? 'laminate' : 'laminates' }}</h2>
      </div>
      <div class="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Panel</th>
              <th>Material</th>
              <th>Layup</th>
              <th class="num">Plies</th>
              <th>Used in</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="l in items" :key="l.uri">
              <td>
                <RouterLink :to="{ path: '/laminate', query: { uri: l.uri } }"
                  ><strong>{{ l.identifier || 'Laminate' }}</strong></RouterLink
                >
              </td>
              <td>{{ l.material || '–' }}</td>
              <td class="mono">{{ l.layup || '–' }}</td>
              <td class="num">
                {{ l.plies || '–' }} <span v-if="l.film" class="badge warn">film</span>
              </td>
              <td>
                <RouterLink
                  v-for="(r, index) in l.runs"
                  :key="r"
                  :to="{ path: '/run', query: { uri: r } }"
                  >{{ l.trials[index] ? 'Trial ' + l.trials[index] : 'Run' }}</RouterLink
                ><span v-if="!l.runs.length" class="muted">Not used yet</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <Pagination :page="page" :total="total" :size="SIZE" @update:page="set({ page: $event })" />
    </section>
  </AsyncState>
</template>
