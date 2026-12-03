# Repository Guidelines

This file is the single source of truth for repository instructions.

## Project Structure & Module Organization

Virtual Process Dossier is a Vue 3/TypeScript UI backed by an RDF store (Apache Jena Fuseki).

- `src/domain/`: RDF terms, workflow and run context, and validation. The seed image contains only this part of `src/`, so `rdf.ts` and `validation.ts` must not import from outside it.
- `src/services/repository.ts`: SPARQL queries and guarded writes.
- `src/components/`, `src/views/`: reusable UI and routed pages; `src/stores/` holds Pinia state.
- `src/stamp-forming/`: everything in the UI that is only for stamp forming (laminates, grippers, press profiles, examples), with its queries and styles.
- `src/extension.ts`: what a use case can add to the general UI. Only `src/main.ts` connects the two: code outside `src/stamp-forming/` must not import from it, and must not mention laminates, grippers or `for:` terms (`tests/unit/boundary.spec.ts`).
- `src/assets/`: styles.
- `data/`: authoritative Turtle models and SHACL shapes; `profiles.ttl` lists which files belong to which application profile, `catalog.ttl` names the profile of the catalog. `vpd-ap/` holds what fits any process, `stamp-forming/` what both plants share, with one folder per plant (`ict/`, `fofa/`); one folder per run in `demo-runs/`.
- `docs/`: competency questions, modelling decisions, redesign plan, manual UI checks.
- `queries/`: SPARQL for the competency questions (`queries/run.sh`, results in `queries/results.txt`).
- `scripts/seed.ts`: validated startup seeding; `scripts/export-bundle.ts`: export for a manual dataset load; `tests/`: unit, component, and integration suites.

## Build, Test, and Development Commands

Use Node 22 and npm.

- `npm ci`: install locked dependencies.
- `docker compose up -d jena seed`: start and seed the local backend.
- `npm run dev`: launch Vite with Fuseki proxying.
- `npm run dev:base`: the same on port 5175, without the stamp forming part.
- `docker compose up --build`: run the complete stack (UI `:8080`, Fuseki `:3030`).
- `npm run build`: type-check with vue-tsc and build into `dist/`.
- `npm run lint`: run read-only ESLint checks.
- `npm test`: run unit and component tests.

See README for seeding, proxy configuration, development data reset, and integration-test setup.

## Coding Style & Naming Conventions

Use Vue 3 Composition API with `<script setup lang="ts">` and strict TypeScript, Pinia, Vue Router, N3, and the existing SHACL engine. Follow `.prettierrc.json`: two-space indentation, single quotes, no semicolons, trailing commas, and 100-column lines. Use PascalCase Vue filenames (`MachineParameters.vue`), camelCase functions, and `use*` composables. Keep RDF logic in `src/domain/` and SPARQL in `src/services/repository.ts` (stamp forming: `src/stamp-forming/`, SPARQL in `queries.ts`), outside view components.

## Testing Guidelines

Use Vitest; component tests use Vue Test Utils and jsdom. Name tests `*.spec.ts` under `tests/unit/`, `tests/components/`, or `tests/integration/`. No numeric coverage threshold is configured; cover changed behavior and RDF contracts.

For integration tests, start the isolated backend with `docker compose -p vpd-tests -f docker-compose.test.yml up -d`, then run `npm run test:integration`. It uses Fuseki on `:3330` and temporary datasets. Browser checks are user-performed; follow `docs/ui-verification.md` and do not add or run automated browser suites.

## Commit & Pull Request Guidelines

History favors short imperative subjects, such as `Add laminate CRUD UI with defaults and template copies`, without mandatory prefixes. Keep commits focused. PRs should explain behavior changes, list validation results, link relevant issues, and include screenshots for UI changes.

## Deployment Contract

Keep the server deployment plug-and-play (see `docs/redesign-plan.md`): `npm run build` writes `dist/`; the browser calls only relative `/sparql` and `/update`; history routing from `/`; no `VITE_` backend URLs or credentials. Do not change `Dockerfile`, `nginx.conf`, `docker/ui-entrypoint.sh`, `docker-compose.deploy.yml` or `.env.deploy.example`. Keep `package-lock.json` in sync. `vue-tsc --build` also type-checks `scripts/` and `tests/`, so the Docker build fails on any type error there. Keep the `/id/laminate/:id` entry route and its redirect to `/laminate?uri=…`: PURL redirects and printed QR codes depend on it.

## Domain & Configuration Safeguards

The RDF model in `data/` is authoritative. Read its Turtle, shapes, `docs/observation-context.md` and `docs/competency-questions.md` before changing domain behaviour. Earlier models (`for:workflowInitialization`, parameter plans, planned versus used settings, observation activities in the workflow, `wild:inWorkflowInstance` on observations) are obsolete.

Never automatically clear, migrate, or reseed nonempty application data. Use `.env.example`; keep Fuseki credentials server-side, outside `VITE_` variables.

## Domain Contract

- A run is a `wild:WorkflowInstance` (`wild:workflowInstanceOf` a workflow model) with `dcterms:identifier` (trial), `dcterms:date`, `dcterms:isPartOf` a study (`prov:Plan`, part of a campaign), and `prov:wasDerivedFrom` its journal or PLC upload.
- Activity instances (`wild:inWorkflowInstance`, `wild:activityInstanceOf`) carry the given `prov:startedAtTime`/`prov:endedAtTime`. Never fabricate or fill missing times or states.
- Our own terms: `vpd:` = `http://purl.org/vpd/terms#` holds only the minimal terms of a process-aware data catalog (keep VPD-AP minimal too), `for:` = `http://purl.org/for/terms#` is only for stamp forming. `dossier:` = `http://purl.org/for/vpd#` names the catalog, datasets and sources.
- Settings are `vpd:Setting` with `vpd:parameter` (`param:` = `http://purl.org/for/param#`), `prov:used` by the activity instance they apply to; per-gripper settings name `for:gripper` and `for:referencePoint`; profiles are ordered `for:profile` lists. Preserve exact namespaces, units and list order.
- The laminate is `prov:used` by the `activity:load` instance. Laminates use `for:` terms; needle points have `for:x`/`for:y`.
- Channel datasets are `sosa:hasResult` of observations that are `dcterms:isPartOf` the run and `sosa:madeBySensor` a sensor. A sensor's `vpd:hasRelevanceDuringActivity` names the workflow activity whose window is of interest; compute the slice from that activity's instance in the same run, never store it. Channels without a sensor stay visible as such.
- Provenance follows `prov:wasDerivedFrom`/`prov:hadPrimarySource` and `dcterms:source` (journal cells).
- The UI is read-only for now. Keep the write path (`update`, `guardedInsert`, `validateGraph`) for upcoming writers: validate a new graph against the shapes in `data/` (`*shapes*.ttl`, in any folder) before any write; new identities are fresh and repeated submissions are guarded.
- Seed every Turtle file below `data/` only into an empty dataset. Each seeded run has a single state; a laminate is used by at most one run.

## User Flows

The landing page is a context overview with entry points for the competency questions. The primary areas are runs, datasets, laminates, the measurement setup and workflows.

A run page shows the workflow timeline (step times in seconds from the start of logging), the selected step with its machine, settings and the data of interest cut to its window, and tabs for all settings, the laminate and all channel datasets. A dataset page shows what it observes (CQ6) and its run, step window, laminate and step settings (CQ7). The dataset list filters by recording context (CQ9). Filters and selections live in the URL.

The users are mostly process engineers. Keep provenance (journal cells, the journal and source exports, derivation chains) in the knowledge graph and in `queries/` (CQ10), but out of the UI; only the raw *All metadata* panel shows it.

Use progressive disclosure and readable labels. Preserve missing context explicitly. Expose full metadata through entity links and nested disclosures rather than a SPARQL editor.
