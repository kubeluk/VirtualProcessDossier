<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import { useRoute } from 'vue-router'
import {
  NS,
  Store,
  merge,
  value,
  label,
  isType,
  human,
  clockTime,
  seconds,
  parseDateTime,
  subjects,
} from '../domain/rdf'
import {
  readDataset,
  datasetRun,
  loggingStart,
  settingsForChannel,
  runStudy,
  runLaminate,
  provenance,
  downloads,
  mediaType,
  sourceCells,
} from '../domain/model'
import { readLaminate } from '../domain/laminate'
import { repository } from '../services/repository'
import { useKnowledgeStore } from '../stores/knowledge'
import { useLoad } from '../composables/useLoad'
import type { DatasetSummary, RunSummary } from '../domain/types'
import AsyncState from '../components/AsyncState.vue'
import EntityLink from '../components/EntityLink.vue'
import RunTimeline from '../components/RunTimeline.vue'
import SettingsTable from '../components/SettingsTable.vue'
import WindowChip from '../components/WindowChip.vue'
import SourceCells from '../components/SourceCells.vue'
import AllMetadata from '../components/AllMetadata.vue'

const route = useRoute(),
  knowledge = useKnowledgeStore(),
  context = shallowRef(new Store()),
  members = ref<DatasetSummary[]>([]),
  derivedRuns = ref<RunSummary[]>([])
const uri = computed(() => String(route.query.uri ?? ''))
let serial = 0
const { loading, error, reload } = useLoad(async () => {
  const current = ++serial
  await knowledge.loadReferences()
  if (!uri.value) {
    context.value = new Store()
    return
  }
  const graph = await repository.getDatasetContext(uri.value)
  const isSeries = isType(graph, uri.value, NS.dcat + 'DatasetSeries')
  const run = datasetRun(graph, uri.value)
  const [channels, runs] = await Promise.all([
    isSeries && run ? repository.listDatasets({ run, kind: 'channel' }, 200) : undefined,
    !run ? repository.listRuns({ source: uri.value }, 100) : undefined,
  ])
  if (current !== serial) return
  context.value = graph
  members.value = channels?.items ?? []
  derivedRuns.value = runs?.items ?? []
}, [() => uri.value, () => knowledge.revision])
const g = computed(() => merge(knowledge.references, context.value))
const exists = computed(
  () =>
    !!uri.value &&
    (isType(g.value, uri.value, NS.dcat + 'Dataset') ||
      isType(g.value, uri.value, NS.dcat + 'DatasetSeries')),
)
const channel = computed(() => readDataset(g.value, uri.value))
const run = computed(() => datasetRun(g.value, uri.value))
const model = computed(() => value(g.value, run.value, NS.wild + 'workflowInstanceOf'))
const study = computed(() => runStudy(g.value, run.value))
const laminate = computed(() => (run.value ? runLaminate(g.value, run.value) : ''))
const laminateView = computed(() =>
  laminate.value ? readLaminate(g.value, laminate.value) : undefined,
)
const kind = computed(() =>
  isType(g.value, uri.value, NS.dcat + 'DatasetSeries')
    ? 'Source export'
    : channel.value.series
      ? 'Channel'
      : 'Record',
)
const t0 = computed(() => (run.value ? loggingStart(g.value, run.value) : NaN))
const recording = computed(() => {
  const o = channel.value.observation
  const start = value(g.value, o || undefined, NS.prov + 'startedAtTime')
  const end = value(g.value, o || undefined, NS.prov + 'endedAtTime')
  return {
    start,
    end,
    from: (parseDateTime(start) - t0.value) / 1000,
    to: (parseDateTime(end) - t0.value) / 1000,
  }
})
const contexts = computed(() =>
  run.value ? settingsForChannel(g.value, run.value, channel.value) : [],
)
const highlight = computed(() =>
  contexts.value.map((c) => ({ from: c.slice.from, to: c.slice.to })),
)
const feature = computed(() => channel.value.feature)
const featureText = computed(() =>
  feature.value
    ? value(g.value, feature.value, NS.dct + 'identifier') || label(g.value, feature.value)
    : '',
)
const hostParent = computed(() =>
  channel.value.host
    ? (subjects(g.value, NS.ssn + 'hasSubSystem', channel.value.host)[0]?.value ?? '')
    : '',
)
const chain = computed(() => provenance(g.value, uri.value))
const resolution = computed(
  () =>
    value(g.value, uri.value, NS.dcat + 'temporalResolution') ||
    value(g.value, channel.value.series || undefined, NS.dcat + 'temporalResolution'),
)
</script>
<template>
  <RouterLink to="/datasets" class="back-link">← Datasets</RouterLink>
  <AsyncState :loading="loading" :error="error" :empty="!exists" @retry="reload">
    <template #empty>Dataset not found.</template>
    <div class="page-head">
      <div>
        <p class="eyebrow">
          {{ kind
          }}<template v-if="value(g, run, NS.dct + 'identifier')">
            · Trial {{ value(g, run, NS.dct + 'identifier') }}</template
          >
        </p>
        <h1>{{ channel.name }}</h1>
        <p class="lede">{{ value(g, uri, NS.dct + 'description') || channel.title }}</p>
      </div>
      <div class="actions">
        <a
          v-for="url in channel.downloads"
          :key="url"
          :href="url"
          class="button primary"
          rel="noopener"
          target="_blank"
          >Download {{ channel.media === 'text/csv' ? 'CSV' : channel.media || 'file' }}</a
        >
      </div>
    </div>

    <div class="grid two">
      <section class="card">
        <div class="card-head">
          <h2>What it contains</h2>
          <span class="cq">CQ6</span>
        </div>
        <dl class="facts">
          <template v-if="channel.sensor">
            <dt>Sensor</dt>
            <dd>
              <EntityLink :uri="channel.sensor" :graph="g" kind="equipment" />
              <span
                v-if="value(g, channel.sensor, NS.dct + 'identifier')"
                class="chip"
                title="Channel header"
                >{{ value(g, channel.sensor, NS.dct + 'identifier') }}</span
              >
            </dd>
            <dt>Hosted by</dt>
            <dd>
              <EntityLink :uri="channel.host" :graph="g" kind="equipment" /><template
                v-if="hostParent"
              >
                on <EntityLink :uri="hostParent" :graph="g" kind="equipment"
              /></template>
            </dd>
          </template>
          <template v-else-if="kind === 'Channel'">
            <dt>Sensor</dt>
            <dd class="not-recorded">No sensor is described for this channel yet.</dd>
          </template>
          <template v-if="channel.property">
            <dt>Observed property</dt>
            <dd><EntityLink :uri="channel.property" :graph="g" /></dd>
          </template>
          <template v-if="feature">
            <dt>Feature of interest</dt>
            <dd><EntityLink :uri="feature" :text="featureText" :graph="g" /></dd>
          </template>
          <template v-if="channel.unit || channel.quantityKind">
            <dt>Unit</dt>
            <dd>
              {{ channel.unit || '–'
              }}<span v-if="channel.quantityKind" class="muted">
                · {{ human(channel.quantityKind) }}</span
              >
            </dd>
          </template>
          <template v-if="resolution">
            <dt>Sampling</dt>
            <dd>every {{ resolution.replace(/^PT/, '').toLowerCase() }}</dd>
          </template>
          <dt>Format</dt>
          <dd>{{ mediaType(g, uri) || 'Not recorded' }}</dd>
          <template v-if="recording.start">
            <dt>Recorded</dt>
            <dd>
              {{ seconds(recording.from) }}–{{ seconds(recording.to) }} s ·
              {{ clockTime(recording.start) }}–{{ clockTime(recording.end) }}
            </dd>
          </template>
        </dl>
      </section>
      <section class="card">
        <div class="card-head">
          <h2>Where it comes from</h2>
          <span class="cq">CQ10</span>
        </div>
        <ol class="link-list">
          <li class="row-link">
            <strong>{{ channel.name }}</strong>
            <a
              v-for="url in channel.downloads"
              :key="url"
              :href="url"
              rel="noopener"
              target="_blank"
              >{{ url.split('/').pop() }}</a
            >
          </li>
          <li v-for="o in chain" :key="o.uri" class="row-link">
            <span class="muted">derived from</span>
            <RouterLink :to="{ path: '/dataset', query: { uri: o.uri } }">{{
              label(g, o.uri)
            }}</RouterLink>
            <span class="badge">{{ mediaType(g, o.uri) || 'file' }}</span>
            <a
              v-for="url in downloads(g, o.uri)"
              :key="url"
              :href="url"
              rel="noopener"
              target="_blank"
              >download</a
            >
          </li>
        </ol>
        <p v-if="!chain.length" class="muted small">No further origin is recorded.</p>
        <p v-if="sourceCells(g, uri).length"><SourceCells :cells="sourceCells(g, uri)" /></p>
      </section>
    </div>

    <section v-if="run" class="card">
      <div class="card-head">
        <h2>Context</h2>
        <span class="cq">CQ7</span>
      </div>
      <dl class="facts section">
        <dt>Run</dt>
        <dd>
          <RouterLink :to="{ path: '/run', query: { uri: run } }">{{ label(g, run) }}</RouterLink>
        </dd>
        <template v-if="study.study">
          <dt>Study</dt>
          <dd>
            {{ label(g, study.study)
            }}<span v-if="study.campaign" class="muted"> · {{ label(g, study.campaign) }}</span>
          </dd>
        </template>
        <dt>Laminate</dt>
        <dd>
          <RouterLink v-if="laminate" :to="{ path: '/laminate', query: { uri: laminate } }">{{
            laminateView?.identifier || label(g, laminate)
          }}</RouterLink>
          <span v-if="laminateView" class="muted">
            · {{ laminateView.material }} · {{ laminateView.layupLabel }}</span
          >
          <span v-if="!laminate" class="not-recorded">Not recorded</span>
        </dd>
        <dt>Of interest during</dt>
        <dd>
          <WindowChip
            v-for="c in contexts"
            :key="c.slice.activity"
            :activity="c.slice.activity"
            :label="c.slice.label"
            :from="c.slice.from"
            :to="c.slice.to"
          />
          <span v-if="!contexts.length" class="not-recorded"
            >No step is recorded as relevant for this sensor; the whole recording applies.</span
          >
        </dd>
      </dl>
      <RunTimeline
        v-if="model"
        :graph="g"
        :run="run"
        :model="model"
        :highlight="highlight"
        :interactive="false"
      />
      <div v-for="c in contexts" :key="c.slice.activity" class="section" style="margin-top: 16px">
        <h3>
          Settings of {{ c.slice.label }}
          <span v-if="c.slice.start" class="muted small"
            >{{ clockTime(c.slice.start) }}–{{ clockTime(c.slice.end) }}</span
          >
        </h3>
        <p
          v-if="
            channel.host &&
            isType(g, channel.host, NS.ssn + 'System') &&
            c.settings.some((s) => s.gripper)
          "
          class="muted small"
        >
          Gripper settings are shown for {{ label(g, channel.host) }} only, the gripper this sensor
          sits on.
        </p>
        <SettingsTable :graph="g" :settings="c.settings" />
      </div>
    </section>

    <section v-if="members.length" class="card flush">
      <div class="card-head">
        <h2>Channels split from this export</h2>
        <span class="muted small">{{ members.length }}</span>
      </div>
      <div class="table-scroll">
        <table>
          <tbody>
            <tr v-for="m in members" :key="m.uri">
              <td>
                <RouterLink :to="{ path: '/dataset', query: { uri: m.uri } }">{{
                  m.label.slice(m.label.lastIndexOf(' – ') + 3)
                }}</RouterLink>
              </td>
              <td>{{ m.sensorLabel || '–' }}</td>
              <td class="muted">{{ m.hostLabel }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
    <section v-if="!run && derivedRuns.length" class="card">
      <h2>Runs derived from this record</h2>
      <ul class="link-list">
        <li v-for="r in derivedRuns" :key="r.uri" class="row-link">
          <RouterLink :to="{ path: '/run', query: { uri: r.uri } }">{{
            r.trial ? 'Trial ' + r.trial : r.label
          }}</RouterLink>
          <span class="muted small">{{ r.label }}</span>
        </li>
      </ul>
    </section>
    <AllMetadata :uri="uri" />
  </AsyncState>
</template>
