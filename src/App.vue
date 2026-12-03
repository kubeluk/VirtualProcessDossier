<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { extension, type NavigationItem } from './extension'
import { useKnowledgeStore } from './stores/knowledge'
import SiteFooter from './components/SiteFooter.vue'
const route = useRoute(),
  knowledge = useKnowledgeStore(),
  connectionError = ref(''),
  refreshing = ref(false)
async function connect(force = false) {
  connectionError.value = ''
  try {
    if (force) await knowledge.refresh()
    else await knowledge.loadReferences()
  } catch (error) {
    connectionError.value = error instanceof Error ? error.message : 'Connection unavailable.'
  }
}
async function refresh() {
  refreshing.value = true
  await connect(true)
  refreshing.value = false
}
onMounted(() => connect())
const core: NavigationItem[] = [
  { to: '/', label: 'Overview', icon: '◫', match: [] },
  { to: '/runs', label: 'Runs', icon: '▶', match: ['/run'] },
  { to: '/datasets', label: 'Datasets', icon: '▤', match: ['/dataset'] },
  { to: '/equipment', label: 'Measurement setup', icon: '⊞', match: [] },
  { to: '/process', label: 'Workflows', icon: '⇉', match: [] },
]
const navigation = core.flatMap((item) => [
  item,
  ...(extension().navigation ?? []).filter((added) => added.after === item.to),
])
const active = (item: NavigationItem) =>
  item.to === '/'
    ? route.path === '/'
    : route.path === item.to ||
      route.path.startsWith(item.to + '/') ||
      item.match.includes(route.path)
const status = computed(() =>
  connectionError.value
    ? { text: 'Knowledge graph unavailable', css: 'offline' }
    : knowledge.loaded
      ? { text: 'Knowledge graph connected', css: '' }
      : { text: 'Connecting…', css: 'pending' },
)
</script>
<template>
  <a class="skip-link" href="#main">Skip to content</a>
  <div class="shell">
    <aside class="sidebar">
      <RouterLink to="/" class="brand">
        <span class="brand-mark" aria-hidden="true">VPD</span>
        <span class="brand-name">Virtual Process Dossier<small>Manufacturing context</small></span>
      </RouterLink>
      <nav class="nav" aria-label="Main navigation">
        <p class="nav-caption">EXPLORE</p>
        <RouterLink
          v-for="item in navigation"
          :key="item.to"
          :to="item.to"
          :class="{ active: active(item) }"
          :aria-current="active(item) ? 'page' : undefined"
          ><span class="nav-icon" aria-hidden="true">{{ item.icon }}</span
          >{{ item.label }}</RouterLink
        >
      </nav>
      <div class="sidebar-foot">
        <p class="status" role="status">
          <span class="status-dot" :class="status.css" aria-hidden="true" />{{ status.text }}
        </p>
        <p>Every dataset with the run that produced it.</p>
      </div>
    </aside>
    <div class="workspace">
      <header class="topbar">
        <span
          >VPD / <strong>{{ route.meta.title ?? 'Context' }}</strong></span
        >
        <button class="button ghost" :disabled="refreshing" @click="refresh">
          {{ refreshing ? 'Refreshing…' : '↻ Refresh' }}
        </button>
      </header>
      <main id="main" class="main" tabindex="-1">
        <div v-if="connectionError" class="notice error" role="alert">
          <p>{{ connectionError }}</p>
          <button class="button" @click="connect(true)">Try again</button>
        </div>
        <RouterView />
      </main>
      <SiteFooter />
    </div>
  </div>
</template>
