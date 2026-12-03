import { createRouter, createWebHistory } from 'vue-router'
import { extension } from '../extension'

/** Built after main.ts has registered the use case, which may add routes. */
export const createAppRouter = () =>
  createRouter({
    history: createWebHistory(import.meta.env.BASE_URL),
    scrollBehavior(to, from, saved) {
      if (saved) return saved
      if (to.path === from.path) return
      return { top: 0 }
    },
    routes: [
      ...(extension().routes ?? []),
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
      {
        path: '/:pathMatch(.*)*',
        component: () => import('../views/NotFoundView.vue'),
        meta: { title: 'Page not found' },
      },
    ],
  })
