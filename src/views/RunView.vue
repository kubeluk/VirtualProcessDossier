<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  NS,
  Store,
  merge,
  value,
  label,
  isType,
  subjects,
  dateTime,
  clockTime,
  seconds,
  interval,
} from '../domain/rdf'
import {
  runStudy,
  runLaminate,
  runData,
  instanceFor,
  readStep,
  settingsOf,
  gripperPositions,
  datasetsOfStep,
  journalMeasurements,
  loggingStart,
  machineOf,
  timeline,
  workflowTree,
  type Channel,
} from '../domain/model'
import { readLaminate } from '../domain/laminate'
import { repository } from '../services/repository'
import { useKnowledgeStore } from '../stores/knowledge'
import { useLoad } from '../composables/useLoad'
import { stepColor } from '../utils/steps'
import { formatNumber } from '../utils/formatNumber'
import AsyncState from '../components/AsyncState.vue'
import EntityLink from '../components/EntityLink.vue'
import StateBadge from '../components/StateBadge.vue'
import RunTimeline from '../components/RunTimeline.vue'
import SettingsTable from '../components/SettingsTable.vue'
import GripperFramePlot from '../components/GripperFramePlot.vue'
import ChannelTable from '../components/ChannelTable.vue'
import LaminateDetails from '../components/LaminateDetails.vue'
import AllMetadata from '../components/AllMetadata.vue'

const route = useRoute(),
  router = useRouter(),
  knowledge = useKnowledgeStore(),
  context = shallowRef(new Store())
const uri = computed(() => String(route.query.uri ?? ''))
let serial = 0
const { loading, error, reload } = useLoad(async () => {
  const current = ++serial
  await knowledge.loadReferences()
  const graph = uri.value ? await repository.getRunContext(uri.value) : new Store()
  if (current === serial) context.value = graph
}, [() => uri.value, () => knowledge.revision])
const g = computed(() => merge(knowledge.references, context.value))
const exists = computed(
  () => !!uri.value && isType(g.value, uri.value, NS.wild + 'WorkflowInstance'),
)
const model = computed(() => value(g.value, uri.value, NS.wild + 'workflowInstanceOf'))
const study = computed(() => runStudy(g.value, uri.value))
const laminate = computed(() => runLaminate(g.value, uri.value))
const laminateView = computed(() =>
  laminate.value ? readLaminate(g.value, laminate.value) : undefined,
)
const data = computed(() => runData(g.value, uri.value))
const rows = computed(() => {
  try {
    const tree = workflowTree(g.value, model.value)
    return tree ? timeline(g.value, uri.value, tree).rows : []
  } catch {
    return []
  }
})
const atomic = computed(() => rows.value.filter((r) => r.node.type === 'atomic'))

const TABS = [
  { id: 'process', label: 'Process & steps' },
  { id: 'settings', label: 'Settings' },
  { id: 'laminate', label: 'Laminate' },
  { id: 'data', label: 'Data' },
] as const
const tab = computed(() => {
  const requested = String(route.query.tab ?? '')
  return TABS.some((t) => t.id === requested) ? requested : 'process'
})
const tabLink = (id: string) => ({
  query: { ...route.query, tab: id === 'process' ? undefined : id },
})

// The selected step: from the URL, else the first step with times, else the first with settings.
const step = computed(() => {
  const requested = String(route.query.step ?? '')
  if (atomic.value.some((r) => r.node.uri === requested)) return requested
  const withSettings = atomic.value.find(
    (r) => settingsOf(g.value, instanceFor(g.value, uri.value, r.node.uri)).length,
  )
  return (
    atomic.value.find((r) => Number.isFinite(r.from))?.node.uri ??
    withSettings?.node.uri ??
    atomic.value[0]?.node.uri ??
    ''
  )
})
function select(activity: string) {
  void router.replace({ query: { ...route.query, step: activity, tab: undefined } })
}
const stepInstance = computed(() => instanceFor(g.value, uri.value, step.value))
const stepInfo = computed(() =>
  stepInstance.value ? readStep(g.value, stepInstance.value) : undefined,
)
const stepRow = computed(() => rows.value.find((r) => r.node.uri === step.value))
const stepSettings = computed(() => settingsOf(g.value, stepInstance.value))
const stepPositions = computed(() => gripperPositions(stepSettings.value))
const stepChannels = computed(() => datasetsOfStep(g.value, uri.value, step.value))
const measurements = computed(() => journalMeasurements(g.value, uri.value))
const stepMeasurements = computed(() =>
  measurements.value.filter((m) => m.feature === stepInstance.value?.value),
)
const runMeasurements = computed(() => measurements.value.filter((m) => m.feature === uri.value))
const size = (name: string) =>
  Number(laminateView.value?.sizes.find((s) => s.label === name)?.value ?? NaN)

// All settings, by step in workflow order (CQ3).
const settingsByStep = computed(() =>
  atomic.value
    .map((row) => {
      const instance = instanceFor(g.value, uri.value, row.node.uri)
      const settings = settingsOf(g.value, instance)
      return {
        row,
        settings,
        positions: gripperPositions(settings),
        machine: machineOf(g.value, row.node.uri),
      }
    })
    .filter((s) => s.settings.length),
)

// Channels grouped by the machine that hosts their sensor (CQ5); grippers group under their frame.
const machineFor = (c: Channel) => {
  if (!c.host) return ''
  const parent = subjects(g.value, NS.ssn + 'hasSubSystem', c.host)[0]
  return parent && subjects(g.value, NS.ssn + 'hasSubSystem', parent).length ? parent.value : c.host
}
const channelGroups = computed(() => {
  const groups = new Map<string, Channel[]>()
  for (const c of data.value.channels.filter((c) => c.sensor)) {
    const key = machineFor(c)
    groups.set(key, [...(groups.get(key) ?? []), c])
  }
  return [...groups.entries()].map(([machine, channels]) => ({ machine, channels }))
})
const withoutSensor = computed(() => data.value.channels.filter((c) => !c.sensor))
const t0 = computed(() => loggingStart(g.value, uri.value))
</script>
<template>
  <RouterLink to="/runs" class="back-link">← Runs</RouterLink>
  <AsyncState :loading="loading" :error="error" :empty="!exists" @retry="reload">
    <template #empty>Run not found.</template>
    <div class="page-head">
      <div>
        <p class="eyebrow">
          Run<template v-if="value(g, uri, NS.dct + 'identifier')">
            · Trial {{ value(g, uri, NS.dct + 'identifier') }}</template
          >
        </p>
        <h1>{{ label(g, uri) }}</h1>
        <p v-if="value(g, uri, NS.rdfs + 'comment')" class="lede">
          {{ value(g, uri, NS.rdfs + 'comment') }}
        </p>
      </div>
      <StateBadge :state="value(g, uri, NS.wild + 'hasState')" />
    </div>
    <div class="fact-strip">
      <div class="fact">
        <small>Date</small><strong>{{ dateTime(value(g, uri, NS.dct + 'date')) }}</strong>
      </div>
      <div class="fact">
        <small>Study</small
        ><strong
          ><RouterLink v-if="study.study" :to="{ path: '/runs', query: { study: study.study } }">{{
            label(g, study.study)
          }}</RouterLink
          ><span v-else class="not-recorded">Not recorded</span></strong
        >
        <span v-if="study.campaign" class="muted small">{{ label(g, study.campaign) }}</span>
      </div>
      <div class="fact">
        <small>Laminate</small
        ><strong
          ><RouterLink v-if="laminate" :to="{ path: '/laminate', query: { uri: laminate } }">{{
            laminateView?.identifier || label(g, laminate)
          }}</RouterLink
          ><span v-else class="not-recorded">Not recorded</span></strong
        >
        <span v-if="laminateView" class="muted small">{{ laminateView.material }}</span>
      </div>
      <div class="fact">
        <small>Workflow</small
        ><strong
          ><RouterLink v-if="model" :to="{ path: '/process', query: { uri: model } }">{{
            label(g, model)
          }}</RouterLink></strong
        >
      </div>
      <div class="fact">
        <small>Datasets</small
        ><strong
          ><RouterLink :to="tabLink('data')">{{ data.channels.length }}</RouterLink></strong
        >
        <span class="muted small"
          >{{ data.channels.filter((c) => c.sensor).length }} from sensors</span
        >
      </div>
    </div>

    <nav class="tabs" aria-label="Run sections">
      <RouterLink
        v-for="t in TABS"
        :key="t.id"
        :to="tabLink(t.id)"
        :class="{ active: tab === t.id }"
        :aria-current="tab === t.id ? 'page' : undefined"
        >{{ t.label }}</RouterLink
      >
    </nav>

    <template v-if="tab === 'process'">
      <section class="card">
        <div class="card-head">
          <h2>Workflow and step times</h2>
          <span class="muted small">CQ2 · select a step to see its settings and data</span>
        </div>
        <RunTimeline :graph="g" :run="uri" :model="model" :selected="step" @select="select" />
        <dl v-if="runMeasurements.length" class="facts section">
          <template v-for="m in runMeasurements" :key="m.uri">
            <dt>{{ label(g, m.property) }}</dt>
            <dd>
              {{ formatNumber(m.value) }} {{ m.unit }}
              <span class="muted small">measured by the operator</span>
            </dd>
          </template>
        </dl>
      </section>
      <section v-if="step" class="card" aria-live="polite">
        <div class="card-head">
          <h2>
            <span
              class="swatch"
              :style="{ '--swatch': stepColor(step), display: 'inline-block' }"
            />
            {{ label(g, step) }}
          </h2>
          <span v-if="machineOf(g, step)" class="muted"
            >on <EntityLink :uri="machineOf(g, step)" :graph="g" kind="equipment"
          /></span>
        </div>
        <p v-if="value(g, step, NS.rdfs + 'comment')" class="muted small">
          {{ value(g, step, NS.rdfs + 'comment') }}
        </p>
        <dl class="facts section">
          <dt>Window</dt>
          <dd>
            <template v-if="stepRow && Number.isFinite(stepRow.from)"
              ><strong>{{ seconds(stepRow.from) }}–{{ seconds(stepRow.to) }} s</strong> from the
              start of logging · {{ clockTime(stepInfo?.start) }}–{{ clockTime(stepInfo?.end) }} ·
              {{ interval(stepInfo?.start ?? '', stepInfo?.end ?? '') }}</template
            >
            <span v-else-if="stepInstance" class="not-recorded"
              >No times recorded for this step.</span
            >
            <span v-else class="not-recorded">This step has no record in this run.</span>
          </dd>
          <template v-if="stepInfo?.state">
            <dt>State</dt>
            <dd><StateBadge :state="stepInfo.state" /></dd>
          </template>
          <template v-for="m in stepMeasurements" :key="m.uri">
            <dt>{{ label(g, m.property) }}</dt>
            <dd>
              {{ formatNumber(m.value) }} {{ m.unit }}
              <span class="muted small">measured by the operator</span>
            </dd>
          </template>
        </dl>
        <div class="grid" :class="{ split: stepPositions.length }">
          <div>
            <h3>Settings <span class="muted small">CQ3</span></h3>
            <SettingsTable :graph="g" :settings="stepSettings" />
          </div>
          <GripperFramePlot
            v-if="stepPositions.length"
            :positions="stepPositions"
            :needles="laminateView?.needles"
            :length="size('Length')"
            :width="size('Width')"
            title="Gripper positions and needle points"
          />
        </div>
        <h3 class="section" style="margin-top: 18px">
          Data of interest during this step <span class="muted small">CQ8</span>
        </h3>
        <p v-if="!stepChannels.length" class="not-recorded">
          No sensor is relevant during this step, or no channel data is recorded for this run.
        </p>
        <ChannelTable v-else :graph="g" :run="uri" :channels="stepChannels" compact />
      </section>
    </template>

    <template v-else-if="tab === 'settings'">
      <p class="muted">CQ3 · Values set in this run, by step and the machine that used them.</p>
      <p v-if="!settingsByStep.length" class="notice">No settings are recorded for this run.</p>
      <section v-for="s in settingsByStep" :key="s.row.node.uri" class="card">
        <div class="card-head">
          <h2>
            <span
              class="swatch"
              :style="{ '--swatch': stepColor(s.row.node.uri), display: 'inline-block' }"
            />
            {{ s.row.node.label }}
          </h2>
          <span class="muted"
            ><template v-if="s.machine"
              >on <EntityLink :uri="s.machine" :graph="g" kind="equipment"
            /></template>
            <template v-if="Number.isFinite(s.row.from)">
              · {{ seconds(s.row.from) }}–{{ seconds(s.row.to) }} s</template
            ></span
          >
        </div>
        <div class="grid" :class="{ split: s.positions.length }">
          <SettingsTable :graph="g" :settings="s.settings" />
          <GripperFramePlot
            v-if="s.positions.length"
            :positions="s.positions"
            :length="size('Length')"
            :width="size('Width')"
            title="Gripper positions"
          />
        </div>
      </section>
    </template>

    <template v-else-if="tab === 'laminate'">
      <p v-if="!laminateView" class="notice">No laminate is recorded for this run.</p>
      <template v-else>
        <div class="card-head">
          <h2>
            {{ laminateView.identifier || 'Laminate' }} · {{ laminateView.material }}
            <span class="muted small">CQ4</span>
          </h2>
          <RouterLink :to="{ path: '/laminate', query: { uri: laminate } }" class="button"
            >Open laminate</RouterLink
          >
        </div>
        <LaminateDetails :graph="g" :laminate="laminateView" />
      </template>
    </template>

    <template v-else-if="tab === 'data'">
      <p class="muted">
        CQ5 · Every channel recorded in this run, grouped by machine. Each channel shows the step
        during which its sensor observes what it is there for.
      </p>
      <section v-for="group in channelGroups" :key="group.machine" class="card flush">
        <div class="card-head">
          <h3>{{ group.machine ? label(g, group.machine) : 'Other sensors' }}</h3>
          <span class="muted small">{{ group.channels.length }} channels with a sensor</span>
        </div>
        <ChannelTable :graph="g" :run="uri" :channels="group.channels" />
      </section>
      <details v-if="withoutSensor.length" class="card flush without-sensor">
        <summary class="card-head">
          <h3>Channels without a sensor</h3>
          <span class="muted small"
            >{{ withoutSensor.length }} channels: logged, but not yet described as sensor
            readings</span
          >
        </summary>
        <ChannelTable :graph="g" :run="uri" :channels="withoutSensor" compact />
      </details>
      <p v-if="!data.channels.length" class="notice">No channel data is recorded for this run.</p>
      <p class="small muted">
        <RouterLink :to="{ path: '/datasets', query: { run: uri } }"
          >Search these datasets →</RouterLink
        >
      </p>
    </template>

    <p v-if="Number.isFinite(t0)" class="small muted">
      Logging started {{ clockTime(new Date(t0).toISOString()) }} (browser local time). Step windows
      are computed from the recorded step times.
    </p>
    <AllMetadata :uri="uri" />
  </AsyncState>
</template>
