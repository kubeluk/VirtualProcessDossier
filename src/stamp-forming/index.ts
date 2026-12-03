import type { Extension } from '../extension'
import { isType } from '../domain/rdf'
import { BASE, NS, STAMP_FORMING } from './namespaces'
import { queries } from './queries'
import { stepColor } from './steps'
import {
  detailed,
  gripperNote,
  gripperPositions,
  isGripperSetting,
  settingAppliesTo,
} from './settings'
import DatasetLaminate from './components/DatasetLaminate.vue'
import GripperPanel from './components/GripperPanel.vue'
import GripperSettings from './components/GripperSettings.vue'
import RunLaminate from './components/RunLaminate.vue'
import RunLaminateCell from './components/RunLaminateCell.vue'
import RunLaminateTab from './components/RunLaminateTab.vue'
import SettingProfile from './components/SettingProfile.vue'
import './stamp-forming.css'

/** CQ9: temperature data from heating at 280 °C, on laminates with a film ply. */
const example = {
  parameter: NS.param + 'targetLaminateTemperatureTop',
  value: '280',
  film: '1',
  quantityKind: NS.kind + 'Temperature',
}

/** What stamp forming adds to the general UI. */
export const stampForming: Extension = {
  namespaces: STAMP_FORMING,
  base: BASE,
  queries,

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
      path: '/laminates',
      name: 'laminates',
      component: () => import('./views/LaminatesView.vue'),
      meta: { title: 'Laminates' },
    },
    {
      path: '/laminate',
      name: 'laminate',
      component: () => import('./views/LaminateView.vue'),
      meta: { title: 'Laminate' },
    },
    // Earlier paths that may be shared or bookmarked.
    { path: '/laminates/new', redirect: '/laminates' },
    {
      path: '/laminate/edit',
      redirect: (to) =>
        to.query.uri ? { name: 'laminate', query: { uri: to.query.uri } } : '/laminates',
    },
  ],
  navigation: [
    { after: '/datasets', to: '/laminates', label: 'Laminates', icon: '▱', match: ['/laminate'] },
  ],
  entityRoute: (uri, graph, kind) =>
    kind === 'laminate' || isType(graph, uri, NS.for + 'Laminate')
      ? { path: '/laminate', query: { uri } }
      : undefined,
  stepColor,

  runFact: RunLaminate,
  runTabs: [{ id: 'laminate', label: 'Laminate', component: RunLaminateTab }],
  datasetFact: DatasetLaminate,
  runColumn: { label: 'Laminate', component: RunLaminateCell },
  runName: (run) => run.extra.panel ?? '',

  settingDetail: SettingProfile,
  isApart: isGripperSetting,
  apartSettings: GripperSettings,
  stepPanel: GripperPanel,
  hasStepPanel: (g, settings) => gripperPositions(detailed(g, settings)).length > 0,
  settingAppliesTo,
  channelSettingsNote: (g, settings, host) =>
    isType(g, host, NS.ssn + 'System') && settings.some((s) => isGripperSetting(g, s))
      ? gripperNote(g, host)
      : '',

  runFilters: [{ key: 'laminate', label: 'Laminate' }],
  datasetFilters: [{ key: 'laminate', label: 'Laminate' }],
  datasetChecks: [{ key: 'film', label: 'Laminate has a film ply' }],
  datasetExample: { label: 'Example: 280 °C heating, laminates with film', query: example },
  texts: {
    overview:
      'Every run records its workflow, step times, settings and laminate, and each dataset the run produces is linked to that context.',
    runs: 'Each run is one execution of a workflow on one laminate, part of a study and campaign.',
    runSearch: 'Trial, panel, material…',
    datasets:
      'Find data by what it observes and by the context it was recorded in: the step, its settings and the laminate.',
  },
  overview: {
    // The documented example run (aplus-37).
    exampleRun: BASE + 'workflow/instance/aplus-37#it',
    exampleStep: NS.activity + 'heating',
    tiles: [{ to: '/laminates', stat: 'laminates', text: 'Laminates' }],
    runText: 'Workflow, step times, settings and the laminate, on one timeline.',
    step: {
      uri: NS.activity + 'pressing',
      title: 'Which data describe the pressing step?',
      text: 'The channels that matter during pressing, cut to its window, with its settings.',
    },
    find: {
      query: example,
      text: 'Temperature data from heating at 280 °C, on laminates with a film ply.',
    },
  },
}
