<script setup lang="ts">
import { computed, ref } from 'vue'
import { NS, BASE, dateTime, label } from '../domain/rdf'
import { repository } from '../services/repository'
import { useKnowledgeStore } from '../stores/knowledge'
import { useLoad } from '../composables/useLoad'
import type { RunSummary } from '../domain/types'
import AsyncState from '../components/AsyncState.vue'

const knowledge = useKnowledgeStore(),
  stats = ref<Record<string, number>>({}),
  runs = ref<RunSummary[]>([]),
  exampleChannel = ref('')
const { loading, error, reload } = useLoad(async () => {
  await knowledge.loadReferences()
  const [counts, list] = await Promise.all([repository.stats(), repository.listRuns({}, 200)])
  stats.value = counts
  runs.value = list.items
  exampleChannel.value = ''
  if (example.value) {
    const channels = await repository.listDatasets(
      { run: example.value.uri, kind: 'channel', step: NS.activity + 'heating' },
      1,
    )
    exampleChannel.value = channels.items[0]?.uri ?? ''
  }
}, [() => knowledge.revision])

/** The documented example run (aplus-37) when present, otherwise the run with the most data. */
const example = computed(
  () =>
    runs.value.find((r) => r.uri === BASE + 'workflow/instance/aplus-37#it') ??
    [...runs.value].sort((a, b) => b.datasetCount - a.datasetCount)[0],
)
const campaigns = computed(() => {
  const groups = new Map<
    string,
    {
      uri: string
      label: string
      studies: Map<string, { uri: string; label: string; runs: RunSummary[] }>
    }
  >()
  for (const run of runs.value) {
    const key = run.campaign || 'none'
    const group =
      groups.get(key) ??
      groups
        .set(key, {
          uri: run.campaign,
          label:
            run.campaignLabel ||
            (run.campaign ? label(knowledge.references, run.campaign) : 'No campaign'),
          studies: new Map(),
        })
        .get(key)!
    const studyKey = run.study || 'none'
    const study =
      group.studies.get(studyKey) ??
      group.studies
        .set(studyKey, { uri: run.study, label: run.studyLabel || 'No study', runs: [] })
        .get(studyKey)!
    study.runs.push(run)
  }
  return [...groups.values()].map((g) => ({ ...g, studies: [...g.studies.values()] }))
})
const runLink = (query: Record<string, string> = {}) =>
  example.value ? { path: '/run', query: { uri: example.value.uri, ...query } } : '/runs'
const tiles = computed(() => [
  { to: '/runs', count: stats.value.runs ?? 0, text: 'Runs' },
  { to: '/runs', count: stats.value.studies ?? 0, text: 'Studies' },
  { to: '/laminates', count: stats.value.laminates ?? 0, text: 'Laminates' },
  { to: '/datasets', count: stats.value.datasets ?? 0, text: 'Datasets' },
  { to: '/equipment', count: stats.value.sensors ?? 0, text: 'Sensors' },
])
</script>
<template>
  <div class="page-head">
    <div>
      <p class="eyebrow">Virtual Process Dossier</p>
      <h1>Manufacturing context, captured once</h1>
      <p class="lede">
        Every run records its workflow, step times, settings and laminate. Each dataset the run
        produces is linked to that context, and every value leads back to its source.
      </p>
    </div>
  </div>
  <AsyncState :loading="loading" :error="error" @retry="reload">
    <div class="tiles">
      <RouterLink v-for="tile in tiles" :key="tile.text" :to="tile.to" class="tile"
        ><strong>{{ tile.count }}</strong
        ><span>{{ tile.text }}</span></RouterLink
      >
    </div>
    <section class="section">
      <div class="card-head">
        <h2>Ask the dossier</h2>
        <span v-if="example" class="muted small"
          >Examples use run {{ example.trial || example.panel || example.label }}</span
        >
      </div>
      <div class="grid three">
        <RouterLink :to="runLink()" class="question">
          <span class="cq">CQ1–CQ4 · Run context</span>
          <strong>What happened in a run?</strong>
          <span>Workflow, step times, settings and the laminate, on one timeline.</span>
        </RouterLink>
        <RouterLink :to="runLink({ step: NS.activity + 'pressing' })" class="question">
          <span class="cq">CQ8 · Data of a step</span>
          <strong>Which data describe the pressing step?</strong>
          <span
            >The channels that matter during pressing, cut to its window, with its settings.</span
          >
        </RouterLink>
        <RouterLink
          :to="exampleChannel ? { path: '/dataset', query: { uri: exampleChannel } } : '/datasets'"
          class="question"
        >
          <span class="cq">CQ6–CQ7 · Data in context</span>
          <strong>What does a channel contain, and when does it matter?</strong>
          <span>Sensor, machine, property and the time slice in which it is of interest.</span>
        </RouterLink>
        <RouterLink
          :to="{
            path: '/datasets',
            query: {
              parameter: NS.param + 'targetLaminateTemperatureTop',
              value: '280',
              film: '1',
              quantityKind: 'http://qudt.org/vocab/quantitykind/Temperature',
            },
          }"
          class="question"
        >
          <span class="cq">CQ9 · Find by context</span>
          <strong>Find data by the context it was recorded in</strong>
          <span>Temperature data from heating at 280 °C, on laminates with a film ply.</span>
        </RouterLink>
        <RouterLink :to="runLink({ tab: 'data' })" class="question">
          <span class="cq">CQ5 · Datasets of a run</span>
          <strong>Which datasets belong to a run?</strong>
          <span>Journal, source export and every channel, with or without a sensor.</span>
        </RouterLink>
        <RouterLink :to="runLink({ tab: 'provenance' })" class="question">
          <span class="cq">CQ10 · Provenance</span>
          <strong>Where does each value come from?</strong>
          <span>Journal cells and source files behind settings, laminates and data.</span>
        </RouterLink>
      </div>
    </section>
    <section class="card">
      <div class="card-head">
        <h2>Campaigns and studies</h2>
        <RouterLink to="/runs">All runs →</RouterLink>
      </div>
      <p v-if="!campaigns.length" class="not-recorded">No runs are recorded yet.</p>
      <div v-for="campaign in campaigns" :key="campaign.uri || 'none'" class="section">
        <h3>{{ campaign.label }}</h3>
        <ul class="link-list">
          <li v-for="study in campaign.studies" :key="study.uri || 'none'" class="row-link">
            <RouterLink v-if="study.uri" :to="{ path: '/runs', query: { study: study.uri } }">{{
              study.label
            }}</RouterLink
            ><span v-else>{{ study.label }}</span>
            <span class="badge"
              >{{ study.runs.length }} {{ study.runs.length === 1 ? 'run' : 'runs' }}</span
            >
            <span class="muted small">latest {{ dateTime(study.runs[0]?.date) }}</span>
          </li>
        </ul>
      </div>
    </section>
  </AsyncState>
</template>
