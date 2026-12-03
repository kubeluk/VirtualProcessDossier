<script setup lang="ts">
import { computed, ref } from 'vue'
import { NS, label, subjects, objects, isType, unit, human } from '../domain/rdf'
import { repository } from '../services/repository'
import { setupOf } from '../domain/model'
import { useKnowledgeStore } from '../stores/knowledge'
import { useLoad } from '../composables/useLoad'
import { useQueryFilters } from '../composables/useQueryFilters'
import { extension } from '../extension'
import type { DatasetSummary } from '../domain/types'
import AsyncState from '../components/AsyncState.vue'
import Pagination from '../components/Pagination.vue'
import WindowChip from '../components/WindowChip.vue'

const SIZE = 25
const { datasetFilters = [], datasetChecks = [], datasetExample, texts } = extension()
const KEYS: string[] = [
  'search',
  'run',
  'study',
  'host',
  'sensor',
  'property',
  'quantityKind',
  'step',
  'media',
  'parameter',
  'operator',
  'value',
  ...[...datasetFilters, ...datasetChecks].map((f) => f.key),
]
const knowledge = useKnowledgeStore(),
  items = ref<DatasetSummary[]>([]),
  total = ref(0),
  facets = ref<{ quantityKinds: string[]; media: string[] }>({ quantityKinds: [], media: [] })
const { filters, page, set, active, onInput } = useQueryFilters(KEYS)
let facetsLoaded = false
const { loading, error, reload } = useLoad(async () => {
  await knowledge.loadReferences()
  const [result, values] = await Promise.all([
    repository.listDatasets({ ...filters.value, kind: 'channel', page: page.value }, SIZE),
    facetsLoaded ? Promise.resolve(facets.value) : repository.datasetFacets(),
  ])
  items.value = result.items
  total.value = result.total
  facets.value = values
  facetsLoaded = true
}, [() => filters.value, () => page.value, () => knowledge.revision])

const g = computed(() => knowledge.references)
const options = (type: string) =>
  subjects(g.value, NS.rdf + 'type', type)
    .map((t) => ({ uri: t.value, label: label(g.value, t) }))
    .sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }))
const studies = computed(() =>
  options(NS.prov + 'Plan').filter((s) => !isType(g.value, s.uri, NS.wild + 'WorkflowModel')),
)
// Machines: systems that host sensors themselves or through their subsystems.
const machines = computed(() =>
  options(NS.ssn + 'System').filter(
    (s) =>
      subjects(g.value, NS.sosa + 'isHostedBy', s.uri).length ||
      objects(g.value, s.uri, NS.ssn + 'hasSubSystem').some(
        (sub) => subjects(g.value, NS.sosa + 'isHostedBy', sub).length,
      ),
  ),
)
const sensors = computed(() => options(NS.sosa + 'Sensor'))
// Machines and sensors of different setups can share a name; their setup tells them apart.
const bySetup = (items: { uri: string; label: string }[]) => {
  const groups = new Map<string, { uri: string; label: string; items: typeof items }>()
  for (const item of items) {
    const setup = setupOf(g.value, item.uri)
    const group =
      groups.get(setup) ??
      groups.set(setup, { uri: setup, label: label(g.value, setup), items: [] }).get(setup)!
    group.items.push(item)
  }
  return [...groups.values()].sort((a, b) => a.label.localeCompare(b.label))
}
const machineGroups = computed(() => bySetup(machines.value))
const sensorGroups = computed(() => bySetup(sensors.value))
const properties = computed(() =>
  options(NS.sosa + 'ObservableProperty').filter(
    (p) => subjects(g.value, NS.sosa + 'observes', p.uri).length,
  ),
)
const steps = computed(() => [
  ...new Map(
    g.value
      .getQuads(null, null, null, null)
      .filter((q) => q.predicate.value === NS.vpd + 'hasRelevanceDuringActivity')
      .map((q) => [q.object.value, { uri: q.object.value, label: label(g.value, q.object) }]),
  ).values(),
])
const parameters = computed(() => options(NS.ssn + 'Input'))
const contextActive = computed(
  () => !!filters.value.parameter || datasetChecks.some((c) => filters.value[c.key]),
)
</script>
<template>
  <div class="page-head">
    <div>
      <p class="eyebrow">CQ5 · CQ9 · Data in context</p>
      <h1>Datasets</h1>
      <p class="lede">
        {{
          texts?.datasets ??
          'Find data by what it observes and by the context it was recorded in: the step and its settings.'
        }}
      </p>
    </div>
  </div>
  <section class="card">
    <div class="card-head">
      <h2>Find by context</h2>
      <button
        v-if="datasetExample"
        class="button"
        @click="set({ operator: '', ...datasetExample.query })"
      >
        {{ datasetExample.label }}
      </button>
    </div>
    <p class="muted small">
      Keeps datasets whose sensor is relevant during a step that used this setting, in the same run.
    </p>
    <div class="context-builder">
      <label class="field"
        >Setting of the relevant step<select
          :value="filters.parameter"
          @change="onInput('parameter', $event)"
        >
          <option value="">Any setting</option>
          <option v-for="p in parameters" :key="p.uri" :value="p.uri">{{ p.label }}</option>
        </select></label
      >
      <label class="field"
        >Compare<select
          :value="filters.operator"
          :disabled="!filters.parameter"
          @change="onInput('operator', $event)"
        >
          <option value="">=</option>
          <option value=">=">≥</option>
          <option value="<=">≤</option>
        </select></label
      >
      <label class="field"
        >Value<input
          :value="filters.value"
          :disabled="!filters.parameter"
          placeholder="e.g. 280"
          @change="onInput('value', $event)"
      /></label>
    </div>
    <div v-if="datasetChecks.length" class="filters" style="margin-top: 12px">
      <label v-for="c in datasetChecks" :key="c.key" class="field check"
        ><input
          type="checkbox"
          :checked="filters[c.key] === '1'"
          @change="set({ [c.key]: ($event.target as HTMLInputElement).checked ? '1' : '' })"
        />{{ c.label }}</label
      >
    </div>
  </section>
  <section class="card">
    <div class="filters" role="search">
      <label class="field"
        >Search<input
          type="search"
          :value="filters.search"
          placeholder="Title or sensor…"
          @change="onInput('search', $event)"
      /></label>
      <label class="field"
        >Study<select :value="filters.study" @change="onInput('study', $event)">
          <option value="">All studies</option>
          <option v-for="s in studies" :key="s.uri" :value="s.uri">{{ s.label }}</option>
        </select></label
      >
      <label class="field"
        >Machine<select :value="filters.host" @change="onInput('host', $event)">
          <option value="">All machines</option>
          <optgroup v-for="s in machineGroups" :key="s.uri" :label="s.label">
            <option v-for="m in s.items" :key="m.uri" :value="m.uri">{{ m.label }}</option>
          </optgroup>
        </select></label
      >
      <label class="field"
        >Sensor<select :value="filters.sensor" @change="onInput('sensor', $event)">
          <option value="">All sensors</option>
          <optgroup v-for="group in sensorGroups" :key="group.uri" :label="group.label">
            <option v-for="s in group.items" :key="s.uri" :value="s.uri">{{ s.label }}</option>
          </optgroup>
        </select></label
      >
      <label class="field"
        >Observed property<select :value="filters.property" @change="onInput('property', $event)">
          <option value="">All properties</option>
          <option v-for="p in properties" :key="p.uri" :value="p.uri">{{ p.label }}</option>
        </select></label
      >
      <label class="field"
        >Quantity<select :value="filters.quantityKind" @change="onInput('quantityKind', $event)">
          <option value="">All quantities</option>
          <option v-for="q in facets.quantityKinds" :key="q" :value="q">{{ human(q) }}</option>
        </select></label
      >
      <label class="field"
        >Of interest during<select :value="filters.step" @change="onInput('step', $event)">
          <option value="">Any step</option>
          <option v-for="s in steps" :key="s.uri" :value="s.uri">{{ s.label }}</option>
        </select></label
      >
      <label v-if="facets.media.length > 1 || filters.media" class="field"
        >Format<select :value="filters.media" @change="onInput('media', $event)">
          <option value="">All formats</option>
          <option v-for="m in facets.media" :key="m" :value="m">{{ m }}</option>
        </select></label
      >
    </div>
    <p
      v-if="filters.run || datasetFilters.some((f) => filters[f.key])"
      class="small"
      style="margin-top: 12px"
    >
      <template v-if="filters.run"
        >Run:
        <RouterLink :to="{ path: '/run', query: { uri: filters.run } }">{{
          label(g, filters.run)
        }}</RouterLink>
        <button class="button ghost" @click="set({ run: '' })">Clear</button></template
      >
      <template v-for="f in datasetFilters" :key="f.key"
        ><template v-if="filters[f.key]"
          >{{ f.label }}: {{ label(g, filters[f.key]) }}
          <button class="button ghost" @click="set({ [f.key]: '' })">Clear</button></template
        ></template
      >
    </p>
  </section>
  <AsyncState :loading="loading" :error="error" :empty="!items.length" @retry="reload">
    <template #empty
      >{{ active ? 'No datasets match this context.' : 'No datasets are recorded yet.' }}
      <button v-if="active" class="button" @click="$router.replace({ query: {} })">
        Clear filters
      </button></template
    >
    <section class="card flush">
      <div class="card-head">
        <h2>{{ total }} {{ total === 1 ? 'dataset' : 'datasets' }}</h2>
        <span v-if="contextActive" class="badge accent">filtered by recording context</span>
      </div>
      <div class="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Dataset</th>
              <th>Run</th>
              <th>Sensor · machine</th>
              <th>Property</th>
              <th>Unit</th>
              <th>Of interest during</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="d in items" :key="d.uri">
              <td>
                <RouterLink :to="{ path: '/dataset', query: { uri: d.uri } }">{{
                  d.label
                }}</RouterLink>
              </td>
              <td>
                <RouterLink v-if="d.run" :to="{ path: '/run', query: { uri: d.run } }">{{
                  d.trial ? 'Trial ' + d.trial : label(g, d.run)
                }}</RouterLink
                ><span v-else class="muted">–</span>
              </td>
              <td>
                <template v-if="d.sensor"
                  >{{ d.sensorLabel || label(g, d.sensor) }}
                  <div class="muted small">{{ d.hostLabel }}</div></template
                ><span v-else class="muted">–</span>
              </td>
              <td>{{ d.propertyLabel || (d.quantityKind ? human(d.quantityKind) : '–') }}</td>
              <td>{{ d.unit ? unit(d.unit) : '–' }}</td>
              <td>
                <WindowChip v-for="s in d.steps" :key="s" :activity="s" :label="label(g, s)" /><span
                  v-if="!d.steps.length"
                  class="muted"
                  >–</span
                >
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <Pagination :page="page" :total="total" :size="SIZE" @update:page="set({ page: $event })" />
    </section>
  </AsyncState>
</template>
