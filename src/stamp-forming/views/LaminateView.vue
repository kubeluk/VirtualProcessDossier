<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import { useRoute } from 'vue-router'
import { Store, merge, isType, label, dateTime } from '../../domain/rdf'
import { readLaminate } from '../laminate'
import { NS } from '../namespaces'
import { laminates } from '../queries'
import { repository } from '../../services/repository'
import { useKnowledgeStore } from '../../stores/knowledge'
import { useLoad } from '../../composables/useLoad'
import type { RunSummary } from '../../domain/types'
import AsyncState from '../../components/AsyncState.vue'
import LaminateDetails from '../components/LaminateDetails.vue'
import LaminateQrCode from '../components/LaminateQrCode.vue'
import StateBadge from '../../components/StateBadge.vue'
import AllMetadata from '../../components/AllMetadata.vue'

const route = useRoute(),
  knowledge = useKnowledgeStore(),
  context = shallowRef(new Store()),
  runs = ref<RunSummary[]>([])
// The persistent entry /id/laminate/:id redirects here with the full RDF identity in ?uri=.
const uri = computed(() => String(route.query.uri ?? ''))
let serial = 0
const { loading, error, reload } = useLoad(async () => {
  const current = ++serial
  await knowledge.loadReferences()
  if (!uri.value) {
    context.value = new Store()
    runs.value = []
    return
  }
  const [graph, list] = await Promise.all([
    laminates.getLaminate(uri.value),
    repository.listRuns({ laminate: uri.value }, 50),
  ])
  if (current !== serial) return
  context.value = graph
  runs.value = list.items
}, [() => uri.value, () => knowledge.revision])
const g = computed(() => merge(knowledge.references, context.value))
const exists = computed(() => !!uri.value && isType(g.value, uri.value, NS.for + 'Laminate'))
const view = computed(() => readLaminate(g.value, uri.value))
</script>
<template>
  <RouterLink to="/laminates" class="back-link">← Laminates</RouterLink>
  <AsyncState :loading="loading" :error="error" :empty="!exists" @retry="reload">
    <template #empty>Laminate not found.</template>
    <div class="page-head">
      <div>
        <p class="eyebrow">Laminate · {{ view.identifier || 'Identifier not recorded' }}</p>
        <h1>{{ view.material || label(g, uri) }}</h1>
        <p class="lede">
          {{ view.layupLabel ? 'Layup ' + view.layupLabel + '. ' : '' }}Material, geometry and the
          runs that formed it.
        </p>
      </div>
    </div>
    <LaminateQrCode
      :key="uri"
      :uri="uri"
      :name="view.material || label(g, uri)"
      :identifier="view.identifier"
    />
    <LaminateDetails :graph="g" :laminate="view" />
    <section class="card" style="margin-top: 18px">
      <div class="card-head">
        <h2>Runs</h2>
        <span class="muted small">the load step used this laminate</span>
      </div>
      <p v-if="!runs.length" class="not-recorded">No run has used this laminate yet.</p>
      <div v-for="r in runs" :key="r.uri" class="row-link">
        <RouterLink :to="{ path: '/run', query: { uri: r.uri } }">{{
          r.trial ? 'Trial ' + r.trial : r.label
        }}</RouterLink>
        <span class="muted small">{{ dateTime(r.date) }} · {{ r.studyLabel }}</span>
        <StateBadge :state="r.state" />
      </div>
    </section>
    <AllMetadata :uri="uri" />
  </AsyncState>
</template>
