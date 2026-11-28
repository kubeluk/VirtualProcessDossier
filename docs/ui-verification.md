# UI verification

## Automated coverage

Run `npm test` and, with the isolated test Fuseki, `npm run test:integration` (see the README).

| Competency questions | UI path | Automated evidence |
| --- | --- | --- |
| CQ1 runs, study, campaign, laminate | Runs → run header | `tests/unit/context.spec.ts`, `tests/integration/fuseki.spec.ts` (`listRuns` with study and laminate filters) |
| CQ2 workflow and step times | Run → Process & steps (timeline) | Composition order, step windows 7.52–168.26 s etc., untimed steps stay untimed; `RunView.spec.ts` |
| CQ3 settings per step and machine | Run → selected step; Run → Settings | All heating, pressing and gripping values, profile order, gripper positions per side |
| CQ4 laminate | Run → Laminate; Laminate page | Size, ten plies with two film plies, needle points; `LaminateView.spec.ts` |
| CQ5 datasets of a run | Run → Data | Journal, source export, 58 channels, 13 without sensor |
| CQ6 what a dataset observes | Dataset page → What it contains | Sensor, host, property, feature and unit of T O and Kraft 3; `DatasetView.spec.ts` |
| CQ7 context of a dataset | Dataset page → Context | Run, gripping window, laminate, settings limited to the sensor's gripper |
| CQ8 data of a step | Run → selected step → Data of interest | Eleven press channels cut to 94.44–165.16 s |
| CQ9 find by context | Datasets → Find by context | Exactly T O and T U of trial 115 for 280 °C on laminates with a film ply (integration) |
| CQ10 provenance | Run → Provenance; dataset → Where it comes from | Journal cells and source files for setting, laminate and channel |

The repository test checks that every read goes to `/sparql` and that the kept write path posts only to `/update`.

## Manual browser checks

The user performs browser testing; no automated end-to-end suite is included.

1. Start a fresh development stack (`docker compose down -v && docker compose up --build`) and confirm the overview shows 11 runs, 11 laminates, 45 sensors, the campaigns *KI-FOR Kampagne 2026 01* and *KI-FOR Demo*, and their studies.
2. Open **What happened in a run?** (trial 115). Check the header (date, study, laminate 70F_1.1, workflow, journal row `aktuell!87`). On the timeline, the bars must match CQ2; Load, Unload and Photograph laminate show *No times recorded*.
3. Click each timed step. Heating shows the IR oven, 280/280 °C, holding time 10 s and zone powers; pressing shows 1000 kN, the closing profile (expand its five points) and the eleven press channels; gripping shows tension, rework force, the gripper-frame plot with grippers 1–8 at ±110 mm and the eight needle points. The URL keeps the step; reload and navigate back.
4. Open the *Settings*, *Laminate*, *Data* and *Provenance* tabs. Data groups channels by IR oven, press and gripper frame and lists the 13 channels without a sensor separately. Provenance lists a journal cell for every setting.
5. From a channel, open the dataset page (e.g. Kraft 3). Check the sensor, *Gripper 3* on the gripper frame, the highlighted gripping window on the timeline, and that only gripper 3's position appears among the settings. Open T O: heating window, laminate as feature of interest, derived from the source export.
6. On Datasets, use **Example: 280 °C heating, laminates with film**. Exactly T O and T U of trial 115 must remain. Change the value to 270 (no results), clear the filters, filter by machine, sensor, step and format, and page through the results.
7. Open the source export and the journal datasets: the export lists its 58 channels; the journal lists the runs derived from it.
8. Open the measurement setup and the workflows. Each sensor shows the step it is relevant during; the ICT workflow shows its composition, machines and parameters per step with their journal columns.
9. Open demo runs without channel data: they must show their settings and laminate and state that no channel data is recorded, without errors.
10. Explore *All metadata* on run, dataset and laminate pages: nested quantities, ordered lists and referring records.
11. Repeat the main navigation on a narrow screen and with the keyboard only (timeline rows are buttons).
12. Check dev tools: no 404s and no `/update` requests.

## Laminate QR labels and persistent entry

Follow the README's [direct UI route test](../README.md#test-the-ui-route-without-configuring-purl), which needs no PURL change, then the [complete PURL redirect test](../README.md#test-the-complete-purl-redirect).

1. Open `/id/laminate/aplus-37` and `/id/laminate/aplus-37#it` directly, refresh, and confirm both open panel 70F_1.1. On the deployed UI this is `https://vpd.wiwi.kit.edu/id/laminate/aplus-37`.
2. Open `/id/laminate/unknown-test-id`: it must show “Laminate not found.” and offer no QR code.
3. Generate a QR code on a laminate page; download SVG and PNG and scan them. The code must encode the full RDF identity including `#it`.
4. Printed labels of earlier laminates resolve only if those laminate records are part of the loaded dataset.

## Startup behaviour

- Empty dataset: validate all of `data/` against `data/shapes.ttl`, then load it in one Graph Store request before the UI starts.
- Nonempty dataset: preserve all triples and skip loading.
- Invalid data or a failed upload: the seed exits unsuccessfully, and Compose does not start the UI through its seed dependency.
