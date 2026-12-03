<script setup lang="ts">
import { computed, ref } from 'vue'
import { NS, dateTime, label, subjects, objects } from '../domain/rdf'
import { repository } from '../services/repository'
import { useKnowledgeStore } from '../stores/knowledge'
import { useLoad } from '../composables/useLoad'
import { useQueryFilters } from '../composables/useQueryFilters'
import { extension } from '../extension'
import type { RunSummary } from '../domain/types'
import AsyncState from '../components/AsyncState.vue'
import StateBadge from '../components/StateBadge.vue'
import Pagination from '../components/Pagination.vue'

const SIZE = 25
const { runFilters = [], runColumn, runName, texts } = extension()
const knowledge = useKnowledgeStore(),
  runs = ref<RunSummary[]>([]),
  total = ref(0)
const {
  filters,
  page,
  set,
  active,
  onInput: input,
} = useQueryFilters<string>([
  'search',
  'study',
  'campaign',
  'model',
  'from',
  'to',
  ...runFilters.map((f) => f.key),
])
const { loading, error, reload } = useLoad(async () => {
  await knowledge.loadReferences()
  const result = await repository.listRuns({ ...filters.value, page: page.value }, SIZE)
  runs.value = result.items
  total.value = result.total
}, [() => filters.value, () => page.value, () => knowledge.revision])
const g = computed(() => knowledge.references)
const studies = computed(() =>
  subjects(g.value, NS.rdf + 'type', NS.prov + 'Plan')
    .filter(
      (s) =>
        !objects(g.value, s, NS.rdf + 'type').some((t) => t.value === NS.wild + 'WorkflowModel'),
    )
    .map((s) => ({ uri: s.value, label: label(g.value, s) }))
    .sort((a, b) => a.label.localeCompare(b.label)),
)
const campaigns = computed(() => [
  ...new Map(
    studies.value.flatMap((s) =>
      objects(g.value, s.uri, NS.dct + 'isPartOf').map((c) => [
        c.value,
        { uri: c.value, label: label(g.value, c) },
      ]),
    ),
  ).values(),
])
const models = computed(() =>
  subjects(g.value, NS.rdf + 'type', NS.wild + 'WorkflowModel').map((m) => ({
    uri: m.value,
    label: label(g.value, m),
  })),
)
</script>
<template>
  <div class="page-head">
    <div>
      <p class="eyebrow">CQ1 · Run context</p>
      <h1>Runs</h1>
      <p class="lede">
        {{
          texts?.runs ?? 'Each run is one execution of a workflow, part of a study and campaign.'
        }}
      </p>
    </div>
  </div>
  <section class="card">
    <div class="filters" role="search">
      <label class="field"
        >Search<input
          type="search"
          :value="filters.search"
          :placeholder="texts?.runSearch ?? 'Trial, name…'"
          @change="input('search', $event)"
      /></label>
      <label class="field"
        >Campaign<select :value="filters.campaign" @change="input('campaign', $event)">
          <option value="">All campaigns</option>
          <option v-for="c in campaigns" :key="c.uri" :value="c.uri">{{ c.label }}</option>
        </select></label
      >
      <label class="field"
        >Study<select :value="filters.study" @change="input('study', $event)">
          <option value="">All studies</option>
          <option v-for="s in studies" :key="s.uri" :value="s.uri">{{ s.label }}</option>
        </select></label
      >
      <label class="field"
        >Workflow<select :value="filters.model" @change="input('model', $event)">
          <option value="">All workflows</option>
          <option v-for="m in models" :key="m.uri" :value="m.uri">{{ m.label }}</option>
        </select></label
      >
      <label class="field"
        >From<input type="date" :value="filters.from" @change="input('from', $event)"
      /></label>
      <label class="field"
        >To<input type="date" :value="filters.to" @change="input('to', $event)"
      /></label>
    </div>
    <template v-for="f in runFilters" :key="f.key">
      <p v-if="filters[f.key]" class="small">
        {{ f.label }}: {{ label(g, filters[f.key]) }}
        <button class="button ghost" @click="set({ [f.key]: '' })">Clear</button>
      </p>
    </template>
  </section>
  <AsyncState :loading="loading" :error="error" :empty="!runs.length" @retry="reload">
    <template #empty
      >{{ active ? 'No runs match these filters.' : 'No runs are recorded yet.' }}
      <button v-if="active" class="button" @click="$router.replace({ query: {} })">
        Clear filters
      </button></template
    >
    <section class="card flush">
      <div class="card-head">
        <h2>{{ total }} {{ total === 1 ? 'run' : 'runs' }}</h2>
      </div>
      <div class="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Run</th>
              <th>Date</th>
              <th>Study · campaign</th>
              <th v-if="runColumn">{{ runColumn.label }}</th>
              <th>Workflow</th>
              <th class="num">Datasets</th>
              <th>State</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="run in runs" :key="run.uri">
              <td>
                <RouterLink :to="{ path: '/run', query: { uri: run.uri } }"
                  ><strong>{{
                    run.trial ? 'Trial ' + run.trial : runName?.(run) || 'Run'
                  }}</strong></RouterLink
                >
                <div class="muted small">{{ run.label }}</div>
              </td>
              <td>{{ dateTime(run.date) }}</td>
              <td>
                {{ run.studyLabel || '–' }}
                <div class="muted small">{{ run.campaignLabel }}</div>
              </td>
              <td v-if="runColumn"><component :is="runColumn.component" :run="run" /></td>
              <td>
                <RouterLink
                  v-if="run.model"
                  :to="{ path: '/process', query: { uri: run.model } }"
                  >{{ run.modelLabel || label(g, run.model) }}</RouterLink
                >
              </td>
              <td class="num">
                <RouterLink
                  v-if="run.datasetCount"
                  :to="{ path: '/datasets', query: { run: run.uri } }"
                  >{{ run.datasetCount }}</RouterLink
                ><span v-else class="muted">0</span>
              </td>
              <td><StateBadge :state="run.state" /></td>
            </tr>
          </tbody>
        </table>
      </div>
      <Pagination :page="page" :total="total" :size="SIZE" @update:page="set({ page: $event })" />
    </section>
  </AsyncState>
</template>
