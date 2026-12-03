# Virtual Process Dossier

The VPD shows the context of a manufacturing run, captured once and linked to every dataset the run produces. You can explore it without writing SPARQL:

- **Run context**: the workflow and its step times on one timeline, the settings each step used on which machine, the laminate, the study and the campaign.
- **Data in context**: from a run or a step to its datasets, from a dataset back to its sensor, step, time slice, settings and laminate, and finding datasets by context across runs.
- **Provenance**: the journal cell or source file behind every value, kept in the knowledge graph and answered by the CQ10 query. The UI does not show it.

The views follow the competency questions in [docs/competency-questions.md](docs/competency-questions.md). The modelling decisions behind them are in [docs/observation-context.md](docs/observation-context.md). The UI only reads for now. The write path (`/update`, guarded inserts, SHACL validation) stays in place for upcoming features: new laminates, run planning and new datasets.

## Start with example data

```sh
docker compose up --build
```

- UI: http://localhost:8080
- Fuseki: http://localhost:3030 (development credentials: admin / admin)

On an empty store, the seed service validates every Turtle file below `data/` against the SHACL shapes in `data/` (`*shapes*.ttl`, in any folder) and loads them in one request, keeping their identities, values and URLs. That covers the shared models plus every run folder in `data/demo-runs/`. Seeding generates no extra records.

A nonempty store is never changed: the seed does not migrate or replace existing records. To explicitly reset this project's development data:

```sh
docker compose down -v
docker compose up --build
```

The reset deletes this Compose project's data volume. To use other ports, set `UI_PORT` and `FUSEKI_PORT` before startup. `ADMIN_PASSWORD` configures the development Fuseki administrator.

## Develop locally

Use Node 22 and npm.

```sh
npm ci
docker compose up -d jena seed
npm run dev
```

`npm run dev` and `npm run dev:local` start at http://127.0.0.1:5173 and proxy to the local `vpd` dataset on localhost:3030. Copy `.env.example` to `.env` to configure `ADMIN_PASSWORD` consistently for Vite and the local Docker stack. For local-only URL, dataset, or credential overrides, use `.env.development.local`; keep these out of shared `.env` files so they do not affect remote mode.

To develop against the deployed store, copy `.env.remote.example` to `.env.remote.local`, replace its URL and dataset, then run:

```sh
npm run dev:remote
```

Remote development starts at http://127.0.0.1:5174. It requires an explicit `FUSEKI_PROXY_TARGET` and `FUSEKI_DATASET`; it has no localhost fallback and does not use `ADMIN_PASSWORD`. The example disables authentication. To use Basic authentication, set both `FUSEKI_USERNAME` and `FUSEKI_PASSWORD`; leave both empty for no authentication. Explicit credentials replace incoming browser credentials on both query and update requests. Without configured credentials, the proxy strips incoming Authorization headers. Local mode defaults to `admin` and `ADMIN_PASSWORD` (or `admin`).

To see the UI without the stamp forming part (base mode), run:

```sh
npm run dev:base
```

It starts at http://127.0.0.1:5175 and shows your local `vpd` dataset. To see the made-up injection moulding run instead, load it into a temporary dataset of the test database:

```sh
docker compose -p vpd-tests -f docker-compose.test.yml up -d
curl -u admin:admin -d 'dbName=base&dbType=mem' 'http://localhost:3330/$/datasets'
curl -u admin:admin -H 'Content-Type: text/turtle' \
  --data-binary @tests/fixtures/injection-moulding.ttl 'http://localhost:3330/base/data?default'
FUSEKI_PROXY_TARGET=http://localhost:3330 FUSEKI_DATASET=base \
  FUSEKI_USERNAME=admin FUSEKI_PASSWORD=admin npm run dev:base
```

Base mode is only for development. The built UI always contains the stamp forming part.

Vite loads mode-specific environment files using the selected mode, and shell variables take priority. Restart Vite after changing settings. Startup reports the backend URL without credentials. Both development servers use strict ports; stop the process occupying the selected port instead of accepting a different origin.
Remote development reads the deployed dataset; future write features will write to it as well. Joining the VPN may be necessary to reach the backend.

The browser always calls `/sparql` and `/update` on the UI origin. Backend selection and credentials stay in Vite or nginx, outside the SPA bundle. The former `VITE_SPARQL_ENDPOINT` and `VITE_SPARQL_UPDATE_ENDPOINT` overrides are no longer used. `FUSEKI_PROXY_TARGET` is an HTTP(S) base URL, optionally including a proxy prefix, without a dataset suffix, embedded credentials, query string, or fragment. For example, a target of `https://store.example.org/fuseki` and dataset `vpd` produces upstream paths `/fuseki/vpd/sparql` and `/fuseki/vpd/update`. Dataset names may contain letters, digits, underscores, and hyphens. HTTPS certificates are verified; Vite uses Node's trusted CAs (`NODE_EXTRA_CA_CERTS` can supply an institutional CA).

```sh
npm run build
npm run lint
npm test
```

Lint is read-only. The unit tests run the competency questions on the `data/` files: the example answers for run aplus-37 in `docs/competency-questions.md`. They also cover the FoFa PLC run, seed validation, the repository's request contract (reads only to `/sparql`, writes only to `/update`), date parsing and QR labels. Component tests render the run, dataset, laminate and measurement-setup pages from the same data.

## Deploy the UI against an existing Fuseki

The standalone deployment runs only nginx and the built UI. It does not start Fuseki, create a dataset, seed, migrate or clear data. It assumes an unauthenticated Fuseki dataset and HTTP UI access over a private network or VPN. The dataset's default graph must already contain the current model: workflows, inputs, properties, measurement setup, reference points, shapes and the runs (see [Load the model into the deployed dataset](#load-the-model-into-the-deployed-dataset)). nginx also proxies `/update` for the upcoming write features; restrict access to both the UI and Fuseki through the private network and firewall.

On the server, check out the desired revision, install Docker with Compose, and copy `.env.deploy.example` to `.env.deploy.local`. Set the existing Fuseki base URL, dataset name, and the server's private/VPN interface IP. The UI container must be able to resolve and reach that URL; `localhost` inside a container refers to that container. Open only the selected UI port to the intended private network or VPN clients. Do not bind this deployment to `0.0.0.0` or a public interface.

```sh
docker compose -p vpd-deploy --env-file .env.deploy.local -f docker-compose.deploy.yml config --quiet
docker compose -p vpd-deploy --env-file .env.deploy.local -f docker-compose.deploy.yml up -d --build
docker compose -p vpd-deploy --env-file .env.deploy.local -f docker-compose.deploy.yml logs --tail 50 ui
```

The Compose file requires all three connection/binding settings and passes no backend credentials. Missing or invalid backend settings fail startup. Open `http://<private-server-ip>:8080` (or the configured `UI_PORT`). To update, check out the new revision and repeat the `up -d --build` command. To change only the backend settings, edit `.env.deploy.local` and run the same command without `--build`; the existing image is reused. The frontend never needs a backend URL at build time.

For a read-only connectivity check, substitute the private UI origin below:

```sh
curl --fail-with-body -H 'Accept: application/sparql-results+json' \
  --data-urlencode 'query=ASK { ?s ?p ?o }' http://10.0.0.10:8080/sparql
```

A `true` result confirms a nonempty default graph. Then follow the [manual verification guide](docs/ui-verification.md). Do not run the integration suite against production data. Download URLs are shown as stored; deployment does not rewrite them.

### Load the model into the deployed dataset

The UI never loads, migrates or clears production data. Whoever runs the dataset loads the model by hand, before deploying a UI version that needs it:

```sh
npm ci
npm run bundle            # validates data/ and writes vpd-bundle.nt (no network access)
```

Upload `vpd-bundle.nt` to the dataset's default graph, through the Fuseki UI (*add data*) or a Graph Store request you run yourself. Replacing the default graph with `PUT …/<dataset>/data?default` removes everything else in it. That includes laminates whose IRIs are printed on QR labels, so keep or re-add those records. Keep a backup of the previous contents.

For troubleshooting, inspect the UI container logs and test DNS/routing from its Docker network. A 502 generally points to upstream connectivity, a wrong URL, or TLS trust; 401/403 points to backend access rules; an empty overview can indicate the wrong dataset/default graph or missing reference data. HTTPS upstreams use SNI and verify certificates against `/etc/ssl/certs/ca-certificates.crt`. For an institutional CA, mount a complete trusted CA bundle including that CA at this path. Do not disable certificate verification. The UI itself uses HTTP on its private interface; an existing HTTPS reverse proxy can be added separately if required.

## Laminate QR labels

Open a laminate and choose **Generate QR code**, then **Download SVG** (scalable for printing) or **Download PNG** (at least 1024 pixels). Both encode the exact RDF identity, including `#it`, for example `http://purl.org/for/laminate/aplus-37#it`. Generation is local to the browser and does not change the record.

Before attaching labels, configure and verify a single partial redirect in [PURL administration](https://purl.archive.org/). Under the `for` domain, use:

| Setting | Value |
| --- | --- |
| Name / source prefix | `/for/laminate/` |
| Type | `partial` |
| Target | `<deployed UI base URL>/id/laminate/` |

Replace the target placeholder with the actual deployed UI address, including its port if necessary, and preserve the trailing slash. For example, a UI at `http://10.0.0.10:8080` needs target `http://10.0.0.10:8080/id/laminate/`. Do not include an individual ID, `#it`, or a query string in this prefix rule. [PURL help](https://purl.archive.org/help) describes partial prefix matching. Check for existing exact or longer-prefix rules that could override this mapping. Every laminate identity then works without an individual PURL registration. This configuration is performed separately by the namespace owner; the application does not create or update PURL rules.

For example, `http://purl.org/for/laminate/aplus-37#it` redirects to `https://ui.example.org/id/laminate/aplus-37#it`, which opens `/laminate?uri=http%3A%2F%2Fpurl.org%2Ffor%2Flaminate%2Faplus-37%23it`. The fragment is not sent in HTTP requests; the UI entry route reconstructs the complete identity. The existing nginx SPA fallback supports direct entry and refresh.

Verify an example laminate from the scanning device before printing labels. If the UI moves, update this one PURL target; keep the printed RDF identities unchanged. The destination UI must be available and accessible to scanners, including VPN access where required. QR generation does not check whether the PURL redirect is configured. It also works in local development, but scanning still uses the configured PURL destination, not localhost.

This version resolves to the UI only. A future server endpoint behind the same PURL redirect can negotiate on `Accept`, directing browsers to the UI and serving `text/turtle` to RDF clients without changing labels. No RDF publishing endpoint or content negotiation is added here.

### Test the UI route without configuring PURL

1. Start the UI with a backend containing the laminate you want to test. For the supplied example, the RDF URI is `http://purl.org/for/laminate/aplus-37#it`.
2. Open `http://127.0.0.1:5173/id/laminate/aplus-37` in a browser for local development. Use port `5174` for remote development, `http://localhost:8080/id/laminate/aplus-37` for the default Docker stack, or the deployed UI's address.
3. Confirm the address changes to `/laminate?uri=http%3A%2F%2Fpurl.org%2Ffor%2Flaminate%2Faplus-37%23it` on that same UI host, and the expected laminate properties and production runs appear. The browser may display some query characters unescaped; the decoded `uri` must be exactly `http://purl.org/for/laminate/aplus-37#it`.
4. Repeat with `/id/laminate/aplus-37#it`, then refresh the resulting page. Both entry URLs must open the same laminate.
5. For another laminate, replace `aplus-37` with the ID in its URI path (`laminate/<id>#it`), not its panel identifier or material name. Compare the destination with the detail page reached from the Laminates list.
6. Open `/id/laminate/unknown-test-id`. It must route to that identity and show “Laminate not found.” It must not substitute another laminate.

This is a client-side Vue Router redirect after the SPA loads, not an HTTP redirect from nginx. A `curl` request to the UI entry route returns the SPA HTML and does not exercise this navigation. These checks require no PURL changes and do not write application data.

### Test the complete PURL redirect

After configuring the prefix rule, open `http://purl.org/for/laminate/aplus-37#it` in a browser that can reach the deployed UI. Confirm it reaches the same record as the direct UI route above. Then scan both downloaded QR formats. The PURL target must point to a UI using the dataset containing those identities. If direct UI entry works but the PURL URL does not, inspect the PURL rule and its target address; if the UI opens but shows a missing record, check the ID and selected backend dataset.

## Verify the triple-store contract

The integration suite creates a uniquely named dataset on an isolated Fuseki instance and removes that dataset afterwards. It does not use the application's `vpd` dataset.

```sh
docker compose -p vpd-tests -f docker-compose.test.yml up -d
npm run test:integration
docker compose -p vpd-tests -f docker-compose.test.yml down
```

The test Fuseki listens on localhost:3330. Set `FUSEKI_URL` to use another test instance and `ADMIN_PASSWORD` if needed.

The integration tests seed a temporary dataset from `data/` and check that seeding again preserves it. They then answer the competency questions through the repository: runs with study and laminate, the run context, dataset filters including the CQ9 context filter, and a dataset with its run context in one response.

Browser testing is left to the user. See [the manual checks](docs/ui-verification.md).

## Model and implementation

The authoritative model is in [data](data):

| Path in `data/` | Content |
| --- | --- |
| `profiles.ttl`, `catalog.ttl` | The application profiles and their files; the profile our catalog follows |
| `vpd-ap/` | Minimal and for any process: `vpd-ap-shapes.ttl` (rules), `vocabulary.ttl` |
| `stamp-forming/` | Shared by both plants: `inputs.ttl` (shared parameters), `stamp-forming-shapes.ttl` (rules for runs, shared parameters and the laminate), `vocabulary-stamp-forming.ttl`, `properties.ttl`, `reference-points.ttl` |
| `stamp-forming/ict/` | ICT line: `workflow-ict.ttl` (process model), `systems.ttl` (machines and sensors with `vpd:hasRelevanceDuringActivity`), `inputs-ict.ttl` and `ict-shapes.ttl` (its parameters and their rules) |
| `stamp-forming/fofa/` | FoFa in-frame demonstrator: `workflow.ttl`, `systems-inframe.ttl`, `inputs-inframe.ttl`, `fofa-shapes.ttl`; its runs come from PLC uploads instead of the journal |
| `demo-runs/` | One folder per run, plus the demo journal |

The SPARQL queries for the competency questions are in [queries](queries) (`queries/run.sh`).

- Our own terms have two prefixes: `vpd:` (`http://purl.org/vpd/terms#`) for the few terms a process-aware data catalog needs, and `for:` (`http://purl.org/for/terms#`) for stamp forming. `dossier:` (`http://purl.org/for/vpd#`) names the catalog, datasets and sources.
- A run is a `wild:WorkflowInstance` with trial (`dcterms:identifier`), date, study (`dcterms:isPartOf` a `prov:Plan`, part of a campaign) and the journal or PLC upload it was derived from.
- The laminate is what the `activity:load` instance `prov:used`. Laminates use `for:` terms; needle points have `for:x`/`for:y` relative to `laminate:origin`.
- Settings are `vpd:Setting` resources used by the activity instance they apply to (`prov:used`), with `vpd:parameter` (`param:` = `http://purl.org/for/param#`), a value and unit, or an ordered `for:profile`. Per-gripper settings name `for:gripper` and `for:referencePoint`.
- Step times are `prov:startedAtTime`/`prov:endedAtTime` on activity instances. The UI shows them in seconds from the start of logging and never fills missing times.
- A channel dataset is `sosa:hasResult` of an observation `dcterms:isPartOf` the run, `sosa:madeBySensor` a sensor. The sensor's `vpd:hasRelevanceDuringActivity` gives the step whose window is of interest; the slice is computed from that step's times in the same run, never stored.
- Provenance follows `prov:wasDerivedFrom`/`prov:hadPrimarySource` to datasets with `dcat:distribution/dcat:downloadURL`, and `dcterms:source` names journal cells.

Source layout:

| Directory                     | Responsibility                                                              |
| ----------------------------- | --------------------------------------------------------------------------- |
| `src/domain`                  | RDF terms, workflow and run context, SHACL validation                       |
| `src/services/repository.ts`  | SPARQL reads, filters and pagination; guarded write path for later features |
| `src/stores`                  | Cached reference graph and explicit refresh                                 |
| `src/components`              | Timeline, settings, channel tables, metadata explorer                       |
| `src/stamp-forming`           | All that is only for stamp forming: laminates, gripper plot, examples       |
| `src/extension.ts`            | What a use case can add to the general UI                                   |
| `src/views`                   | Overview, runs, run, datasets, dataset, laminates, setup, workflows         |
| `scripts/seed.ts`             | Validated, non-destructive startup seeding of `data/`                       |
| `scripts/export-bundle.ts`    | Validated N-Triples export of `data/` for a manual dataset load             |
| `tests`                       | Unit, component and real-Fuseki integration tests                           |
