<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { useRoute } from 'vue-router'
import { NS, Store, merge, label, value, objects, compact } from '../domain/rdf'
import { repository } from '../services/repository'
import { useKnowledgeStore } from '../stores/knowledge'
import { useLoad } from '../composables/useLoad'
import AsyncState from '../components/AsyncState.vue'
import AllMetadata from '../components/AllMetadata.vue'

const route = useRoute(),
  knowledge = useKnowledgeStore(),
  context = shallowRef(new Store())
const uri = computed(() => String(route.query.uri ?? ''))
let serial = 0
const { loading, error, reload } = useLoad(async () => {
  const current = ++serial
  await knowledge.loadReferences()
  const graph = uri.value ? await repository.getEntityMetadata(uri.value) : new Store()
  if (current === serial) context.value = graph
}, [() => uri.value, () => knowledge.revision])
const g = computed(() => merge(knowledge.references, context.value))
const known = computed(
  () => !!uri.value && g.value.getQuads(uri.value, null, null, null).length > 0,
)
const types = computed(() =>
  objects(g.value, uri.value, NS.rdf + 'type').map((t) => compact(t.value)),
)
</script>
<template>
  <RouterLink to="/" class="back-link">← Overview</RouterLink>
  <AsyncState :loading="loading" :error="error" :empty="!known" @retry="reload">
    <template #empty>No information is recorded for this resource.</template>
    <div class="page-head">
      <div>
        <p class="eyebrow">{{ types.join(' · ') || 'Record' }}</p>
        <h1>{{ label(g, uri) }}</h1>
        <p v-for="c in objects(g, uri, NS.rdfs + 'comment')" :key="c.value" class="lede">
          {{ c.value }}
        </p>
        <p v-if="value(g, uri, NS.dct + 'source')" class="muted small">
          Source: {{ value(g, uri, NS.dct + 'source') }}
        </p>
      </div>
    </div>
    <AllMetadata :uri="uri" expanded />
  </AsyncState>
</template>
