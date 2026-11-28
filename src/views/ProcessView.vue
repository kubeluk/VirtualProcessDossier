<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { NS, label, value, subjects, isType } from '../domain/rdf'
import { workflowTree } from '../domain/model'
import { repository } from '../services/repository'
import { useKnowledgeStore } from '../stores/knowledge'
import { useLoad } from '../composables/useLoad'
import AsyncState from '../components/AsyncState.vue'
import ProcessTree from '../components/ProcessTree.vue'
import AllMetadata from '../components/AllMetadata.vue'

const route = useRoute(),
  knowledge = useKnowledgeStore(),
  runCount = ref(0)
const uri = computed(() => String(route.query.uri ?? ''))
const { loading, error, reload } = useLoad(async () => {
  await knowledge.loadReferences()
  runCount.value = uri.value ? (await repository.listRuns({ model: uri.value }, 1)).total : 0
}, [() => uri.value, () => knowledge.revision])
const g = computed(() => knowledge.references)
const models = computed(() =>
  subjects(g.value, NS.rdf + 'type', NS.wild + 'WorkflowModel')
    .map((t) => t.value)
    .sort(),
)
const tree = computed(() => {
  try {
    return { node: uri.value ? workflowTree(g.value, uri.value) : undefined, error: '' }
  } catch (e) {
    return { node: undefined, error: e instanceof Error ? e.message : String(e) }
  }
})
</script>
<template>
  <template v-if="!uri">
    <div class="page-head">
      <div>
        <p class="eyebrow">Process</p>
        <h1>Workflow models</h1>
        <p class="lede">
          The processes the runs follow: steps in sequence or in parallel, the machine that carries
          out each step, and the parameters each step takes.
        </p>
      </div>
    </div>
    <AsyncState :loading="loading" :error="error" :empty="!models.length" @retry="reload">
      <div class="grid two">
        <RouterLink
          v-for="m in models"
          :key="m"
          :to="{ path: '/process', query: { uri: m } }"
          class="question"
        >
          <strong>{{ label(g, m) }}</strong>
          <span>{{ value(g, m, NS.rdfs + 'comment') }}</span>
        </RouterLink>
      </div>
    </AsyncState>
  </template>
  <template v-else>
    <RouterLink to="/process" class="back-link">← Workflows</RouterLink>
    <AsyncState
      :loading="loading"
      :error="error || tree.error"
      :empty="!isType(g, uri, NS.wild + 'WorkflowModel')"
      @retry="reload"
    >
      <template #empty>Workflow model not found.</template>
      <div class="page-head">
        <div>
          <p class="eyebrow">Workflow model</p>
          <h1>{{ label(g, uri) }}</h1>
          <p class="lede">{{ value(g, uri, NS.rdfs + 'comment') }}</p>
        </div>
        <RouterLink :to="{ path: '/runs', query: { model: uri } }" class="button"
          >{{ runCount }} {{ runCount === 1 ? 'run' : 'runs' }} follow this workflow</RouterLink
        >
      </div>
      <section class="card">
        <ul v-if="tree.node" class="tree">
          <ProcessTree :node="tree.node" :graph="g" />
        </ul>
        <p v-else class="not-recorded">This model has no behaviour recorded.</p>
      </section>
      <AllMetadata :uri="uri" />
    </AsyncState>
  </template>
</template>
