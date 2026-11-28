import { createRouter, createWebHistory } from 'vue-router'
import { BASE } from '../domain/rdf'
export default createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  scrollBehavior(to, from, saved) {
    if (saved) return saved
    if (to.path === from.path) return
    return { top: 0 }
  },
  routes: [
    // Persistent laminate entry (PURL target and printed QR codes). Keep this route unchanged.
    {
      path: '/id/laminate/:id',
      redirect: (to) => ({
        name: 'laminate',
        params: {},
        query: { uri: BASE + 'laminate/' + String(to.params.id) + '#it' },
        hash: '',
      }),
    },
    {
      path: '/',
      name: 'overview',
      component: () => import('../views/OverviewView.vue'),
      meta: { title: 'Overview' },
    },
    {
      path: '/runs',
      name: 'runs',
      component: () => import('../views/RunsView.vue'),
      meta: { title: 'Runs' },
    },
    {
      path: '/run',
      name: 'run',
      component: () => import('../views/RunView.vue'),
      meta: { title: 'Run context' },
    },
    {
      path: '/datasets',
      name: 'datasets',
      component: () => import('../views/DatasetsView.vue'),
      meta: { title: 'Datasets' },
    },
    {
      path: '/dataset',
      name: 'dataset',
      component: () => import('../views/DatasetView.vue'),
      meta: { title: 'Dataset in context' },
    },
    {
      path: '/laminates',
      name: 'laminates',
      component: () => import('../views/LaminatesView.vue'),
      meta: { title: 'Laminates' },
    },
    {
      path: '/laminate',
      name: 'laminate',
      component: () => import('../views/LaminateView.vue'),
      meta: { title: 'Laminate' },
    },
    {
      path: '/equipment',
      name: 'equipment',
      component: () => import('../views/EquipmentView.vue'),
      meta: { title: 'Measurement setup' },
    },
    {
      path: '/process',
      name: 'process',
      component: () => import('../views/ProcessView.vue'),
      meta: { title: 'Workflows' },
    },
    {
      path: '/entity',
      name: 'entity',
      component: () => import('../views/EntityView.vue'),
      meta: { title: 'Record' },
    },
    // Earlier paths that may be shared or bookmarked. The write views will return under these.
    { path: '/catalog', redirect: '/datasets' },
    { path: '/runs/new', redirect: '/runs' },
    { path: '/laminates/new', redirect: '/laminates' },
    {
      path: '/laminate/edit',
      redirect: (to) =>
        to.query.uri ? { name: 'laminate', query: { uri: to.query.uri } } : '/laminates',
    },
    {
      path: '/:pathMatch(.*)*',
      component: () => import('../views/NotFoundView.vue'),
      meta: { title: 'Page not found' },
    },
  ],
})
