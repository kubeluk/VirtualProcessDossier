# UI Redesign Plan: What to Keep

Goal: redesign the UI from scratch while keeping the server deployment plug-and-play.
The server only needs a Vite app that builds to `dist/` and talks to `/sparql` and `/update`.

## Deployment contract (must not change)

- Vue 3 + Vite SPA; `npm run build` writes static files to `dist/` (copied by `Dockerfile`).
- Node 22 and npm; keep `package-lock.json` committed and in sync (`npm ci` runs in Docker).
- The browser calls only the relative `/sparql` and `/update` endpoints
  (`src/services/repository.ts`). No `VITE_` backend URLs, no credentials in the bundle.
  Any new backend path would require an nginx change.
- Served from `/` with history-mode routing (`createWebHistory(import.meta.env.BASE_URL)`),
  matching the nginx SPA fallback.
- Keep the `/id/laminate/:id` entry route and its redirect to `/laminate?uri=…`.
  Printed QR codes and the PURL redirect depend on it.
- Leave these files untouched: `Dockerfile`, `nginx.conf`, `docker/ui-entrypoint.sh`,
  `docker-compose.deploy.yml`, `.env.deploy.example`, and the server's `.env.deploy.local`.

## Code to reuse unchanged

- `src/domain/`: RDF terms, workflow and run context, laminate logic, validation.
- `src/services/repository.ts`: SPARQL queries and guarded writes.
- `src/stores/`: reuse where possible; adapt only the shape the views need.
- `data/`, `scripts/seed.ts`, and the unit/integration tests for the domain contract
  (see AGENTS.md, Domain Contract).

The UI is read-only for now; the upcoming writers will write to the production dataset, so a new look must not mean new SPARQL writes.

## Code free to redesign

- `src/views/`, `src/components/`, `src/assets/`, `src/App.vue`.
- Route paths other than `/id/laminate/:id` and `/laminate?uri=…` may change, but keep
  existing ones working or redirecting where links may already be shared.
- Update component tests in `tests/components/` to match the new UI.

## Safety net

1. Work on a separate branch; `main` and the deployed revision stay untouched.
2. On the server, before deploying, record `git rev-parse HEAD` and run
   `docker tag vpd-ui:latest vpd-ui:known-good`.
3. Rollback:
   ```sh
   docker tag vpd-ui:known-good vpd-ui:latest
   docker compose -p vpd-deploy --env-file .env.deploy.local -f docker-compose.deploy.yml up -d --force-recreate
   ```

## Pre-deploy checks (local)

1. `npm run build && npm run lint && npm test`.
2. `docker compose up --build`, then on `http://localhost:8080`:
   - Hard-refresh a deep page (for example a laminate detail page).
   - Open `/id/laminate/aplus-37` and confirm it lands on that laminate.
   - Overview, runs, datasets, laminates, measurement setup and workflows load; no 404s in dev tools.
3. Optionally preview against real data with `npm run dev:remote` (it reads the deployed dataset).

## Timing

- Deploy one to two days before the presentation, then follow `docs/ui-verification.md`.
- If the redesign isn't ready, keep the current version running.
- Backup: have the local Docker stack or `dev:remote` ready on the laptop.
