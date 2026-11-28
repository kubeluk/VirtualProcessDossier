<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { NS, label, value, objects, subjects, isType } from '../domain/rdf'
import { repository } from '../services/repository'
import { useKnowledgeStore } from '../stores/knowledge'
import { useLoad } from '../composables/useLoad'
import type { DatasetSummary } from '../domain/types'
import AsyncState from '../components/AsyncState.vue'
import EntityLink from '../components/EntityLink.vue'
import WindowChip from '../components/WindowChip.vue'
import AllMetadata from '../components/AllMetadata.vue'

const route = useRoute(),
  knowledge = useKnowledgeStore(),
  datasets = ref<DatasetSummary[]>([]),
  datasetTotal = ref(0)
const uri = computed(() => String(route.query.uri ?? ''))
const g = computed(() => knowledge.references)
const isSensor = computed(() => !!uri.value && isType(g.value, uri.value, NS.sosa + 'Sensor'))
const isSystem = computed(
  () =>
    !!uri.value &&
    (isType(g.value, uri.value, NS.ssn + 'System') ||
      isType(g.value, uri.value, NS.sosa + 'Platform')),
)
const { loading, error, reload } = useLoad(async () => {
  await knowledge.loadReferences()
  datasets.value = []
  datasetTotal.value = 0
  if (!uri.value) return
  const result = isSensor.value
    ? await repository.listDatasets({ sensor: uri.value }, 100)
    : isSystem.value
      ? await repository.listDatasets({ host: uri.value }, 1)
      : undefined
  datasets.value = isSensor.value ? (result?.items ?? []) : []
  datasetTotal.value = result?.total ?? 0
}, [() => uri.value, () => knowledge.revision])

interface SystemNode {
  uri: string
  children: SystemNode[]
  sensors: string[]
}
const sub = (s: string) => objects(g.value, s, NS.ssn + 'hasSubSystem').map((t) => t.value)
const hosted = (s: string) =>
  subjects(g.value, NS.sosa + 'isHostedBy', s)
    .map((t) => t.value)
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
function build(system: string, seen = new Set<string>()): SystemNode {
  const next = new Set(seen).add(system)
  return {
    uri: system,
    children: sub(system)
      .filter((c) => !next.has(c))
      .map((c) => build(c, next)),
    sensors: hosted(system),
  }
}
const roots = computed(() => {
  const systems = [
    ...subjects(g.value, NS.rdf + 'type', NS.ssn + 'System'),
    ...subjects(g.value, NS.rdf + 'type', NS.sosa + 'Platform'),
  ].map((t) => t.value)
  const children = new Set(systems.flatMap(sub))
  return [...new Set(systems)]
    .filter((s) => !children.has(s))
    .sort()
    .map((s) => build(s))
})
const relevance = (sensor: string) =>
  objects(g.value, sensor, NS.for + 'hasRelevanceDuringActivity').map((t) => t.value)
const implemented = computed(() =>
  uri.value ? subjects(g.value, NS.ssn + 'implementedBy', uri.value).map((t) => t.value) : [],
)
const detail = computed(() => (isSystem.value ? build(uri.value) : undefined))
const parents = computed(() =>
  uri.value ? subjects(g.value, NS.ssn + 'hasSubSystem', uri.value).map((t) => t.value) : [],
)
const allSensors = (node: SystemNode): string[] => [
  ...node.sensors,
  ...node.children.flatMap(allSensors),
]
</script>
<template>
  <template v-if="!uri">
    <div class="page-head">
      <div>
        <p class="eyebrow">Measurement setup</p>
        <h1>Machines and sensors</h1>
        <p class="lede">
          Where each sensor sits, what it observes, and during which step of the workflow its
          readings are the ones of interest.
        </p>
      </div>
    </div>
    <AsyncState :loading="loading" :error="error" :empty="!roots.length" @retry="reload">
      <template #empty>No measurement setup is recorded.</template>
      <section v-for="root in roots" :key="root.uri" class="card">
        <div class="card-head">
          <h2><EntityLink :uri="root.uri" :graph="g" kind="equipment" /></h2>
          <span class="muted small">{{ allSensors(root).length }} sensors</span>
        </div>
        <div class="grid three">
          <div v-for="machine in root.children.length ? root.children : [root]" :key="machine.uri">
            <h3><EntityLink :uri="machine.uri" :graph="g" kind="equipment" /></h3>
            <ul class="link-list small">
              <li v-for="s in allSensors(machine)" :key="s">
                <EntityLink :uri="s" :graph="g" kind="equipment" />
                <WindowChip v-for="a in relevance(s)" :key="a" :activity="a" :label="label(g, a)" />
              </li>
            </ul>
            <p v-if="!allSensors(machine).length" class="muted small">No sensors.</p>
          </div>
        </div>
      </section>
    </AsyncState>
  </template>
  <template v-else>
    <RouterLink to="/equipment" class="back-link">← Measurement setup</RouterLink>
    <AsyncState :loading="loading" :error="error" :empty="!isSensor && !isSystem" @retry="reload">
      <template #empty>Equipment not found.</template>
      <div class="page-head">
        <div>
          <p class="eyebrow">
            {{ isSensor ? 'Sensor' : 'Machine'
            }}<template v-if="value(g, uri, NS.dct + 'identifier')">
              · {{ value(g, uri, NS.dct + 'identifier') }}</template
            >
          </p>
          <h1>{{ label(g, uri) }}</h1>
          <p v-if="value(g, uri, NS.rdfs + 'comment')" class="lede">
            {{ value(g, uri, NS.rdfs + 'comment') }}
          </p>
        </div>
      </div>
      <div class="grid two">
        <section class="card">
          <dl class="facts">
            <template v-if="isSensor">
              <dt>Hosted by</dt>
              <dd>
                <EntityLink
                  :uri="value(g, uri, NS.sosa + 'isHostedBy')"
                  :graph="g"
                  kind="equipment"
                />
              </dd>
              <dt>Observes</dt>
              <dd><EntityLink :uri="value(g, uri, NS.sosa + 'observes')" :graph="g" /></dd>
              <dt>Of interest during</dt>
              <dd>
                <RouterLink
                  v-for="a in relevance(uri)"
                  :key="a"
                  :to="{ path: '/datasets', query: { step: a, sensor: uri } }"
                  ><WindowChip :activity="a" :label="label(g, a)"
                /></RouterLink>
                <span v-if="!relevance(uri).length" class="not-recorded">Not stated</span>
              </dd>
              <dt>Channel header</dt>
              <dd>
                <span class="chip">{{ value(g, uri, NS.dct + 'identifier') || '–' }}</span>
              </dd>
            </template>
            <template v-else>
              <template v-if="parents.length">
                <dt>Part of</dt>
                <dd>
                  <EntityLink v-for="p in parents" :key="p" :uri="p" :graph="g" kind="equipment" />
                </dd>
              </template>
              <template v-if="implemented.length">
                <dt>Carries out</dt>
                <dd>
                  <WindowChip
                    v-for="a in implemented"
                    :key="a"
                    :activity="a"
                    :label="label(g, a)"
                  />
                </dd>
              </template>
              <template v-if="detail?.children.length">
                <dt>Subsystems</dt>
                <dd>
                  <span v-for="c in detail.children" :key="c.uri"
                    ><EntityLink :uri="c.uri" :graph="g" kind="equipment" />&ensp;</span
                  >
                </dd>
              </template>
              <dt>Datasets</dt>
              <dd>
                <RouterLink :to="{ path: '/datasets', query: { host: uri } }"
                  >{{ datasetTotal }} channel datasets from its sensors</RouterLink
                >
              </dd>
            </template>
          </dl>
        </section>
        <section v-if="detail && allSensors(detail).length" class="card">
          <h2>Sensors</h2>
          <ul class="link-list small">
            <li v-for="s in allSensors(detail)" :key="s">
              <EntityLink :uri="s" :graph="g" kind="equipment" />
              <WindowChip v-for="a in relevance(s)" :key="a" :activity="a" :label="label(g, a)" />
            </li>
          </ul>
        </section>
      </div>
      <section v-if="isSensor" class="card flush">
        <div class="card-head">
          <h2>Datasets from this sensor</h2>
          <span class="muted small">{{ datasetTotal }} across runs</span>
        </div>
        <p v-if="!datasets.length" class="not-recorded" style="padding: 0 20px 16px">
          None recorded yet.
        </p>
        <div v-else class="table-scroll">
          <table>
            <tbody>
              <tr v-for="d in datasets" :key="d.uri">
                <td>
                  <RouterLink :to="{ path: '/dataset', query: { uri: d.uri } }">{{
                    d.label
                  }}</RouterLink>
                </td>
                <td>
                  <RouterLink v-if="d.run" :to="{ path: '/run', query: { uri: d.run } }">{{
                    d.trial ? 'Trial ' + d.trial : 'Run'
                  }}</RouterLink>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
      <AllMetadata :uri="uri" />
    </AsyncState>
  </template>
</template>
