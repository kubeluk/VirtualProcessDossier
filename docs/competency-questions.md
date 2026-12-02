# Competency Questions

The VPD's contribution is the **context of a manufacturing run**, captured once and linked to every dataset the run
produces. The core questions test three abilities:

1. **Run context**: what happened in a run (workflow, step times, settings, laminate, study).
2. **Data in context**: from a run or step to its datasets, and from a dataset back to its sensor, step, time slice,
   settings and laminate, up to finding datasets by context across runs.
3. **Provenance**: where every piece of context and data comes from. The knowledge graph and the queries answer this;
   the UI does not show it, because its users (process engineers) need the process context, not the source files.

Each question has an example answer for run aplus-37 (`#70F1.1_Aplus_Laminataufbau_37_20260401_142533`, journal row
`aktuell!87`) and a SPARQL query in `queries/` (`queries/run.sh`, results in `queries/results.txt`). Times in seconds
are relative to the start of logging (14:22:31.18+02:00).

## Run context

| ID | Question | Example answer (aplus-37) | Query |
| --- | --- | --- | --- |
| CQ1 | Which runs exist, to which study and campaign do they belong, and which laminate did they process? | Trial 115, 2026-04-01 14:25, study "Forming study: laminate layup", campaign KI-FOR campaign 2026-01, panel 70F_1.1 (A+ PA6-GF70 & Folie). | `CQ01-runs` |
| CQ2 | Which workflow did run R follow, how are its steps composed, and when did each step start and end? | ICT setup `workflow:stampFormingIct`: load → (gripping ‖ move to oven → heating → move to press → pressing) → unload → photograph laminate. Gripping 7.52–168.26 s, move to oven 7.52–17.16 s, heating 17.16–87.48 s, move to press 87.48–94.44 s, pressing 94.44–165.16 s; load, unload and the photo have no times yet. | `CQ02-steps-of-run` |
| CQ3 | Which parameter values were set in run R, which step and machine used each, and where was each gripper? | Heating (IR oven): target laminate temperature 280/280 °C, holding time 10 s, zone power 80/20/20 % top, 100/20/20 % bottom. Pressing (press): press force 1000 kN, cooling time 60 s, closing profile `60-80, 25-60, 10-35, 5-15, 0-10`, mold temperature 110/110 °C, tool Drapiernapf. Gripping (gripper frame): tension 100/300, rework force 0, grippers 1–8 at ±110 mm from the middle of their frame side. | `CQ03-settings-of-run` |
| CQ4 | Which laminate went into run R, and what is it made of? | Panel 70F_1.1, 400 × 400 × 2 mm, A+ PA6-GF70 & Folie, layup `[0/45/F/-45/90]s`: 10 plies, 8 PA6-GF tapes (70 % fibre mass) at 0/45/-45/90/90/-45/45/0°, plies 3 and 8 PA6 film. | `CQ04a-laminate-of-run`, `CQ04b-plies-of-laminate` |

## Data in context

| ID | Question | Example answer (aplus-37) | Query |
| --- | --- | --- | --- |
| CQ5 | Which datasets belong to run R, which were observed by a sensor, and where can they be downloaded in which format? | The journal (xlsx), the source export (tab-separated dataset series) and 58 channel CSVs split from it; 45 channels have a sensor, 13 not (Pos Ext 1–4, WVP, T 1–6, T O/U soll). Download URLs point to the LSDF share. The UI lists the 58 channels only. | `CQ05-datasets-of-run` |
| CQ6 | What does dataset X contain: which sensor on which machine observed which property of which feature, in which unit? | T O: T O sensor on the IR oven, laminate top surface temperature of panel 70F_1.1, °C (Temperature). Kraft 3: force sensor on gripper 3, gripper force of gripper 3, N (Force). | `CQ06-what-dataset-observes` |
| CQ7 | In which run, step and time slice is dataset X of interest, on which laminate, and with which settings? | Gripper 3 force: trial 115, study "Forming study: laminate layup", panel 70F_1.1, gripping 7.52–168.26 s; settings tension 100/300, rework force 0, gripper 3 at +110 mm (the positions of the other grippers are left out). | `CQ07-context-of-dataset` |
| CQ8 | Which datasets describe step S of run R, cut to which window, and with which settings was S carried out? | Pressing: P Kav, SEZ, WSEZ, WSP, SP 1–4, F Netto/PLL/AZ, each cut to 94.44–165.16 s; settings press force 1000 kN, cooling time 60 s, closing profile, mold temperatures 110 °C, remaining press path 0 mm, tool Drapiernapf. | `CQ08-data-of-step` |
| CQ9 | Which datasets, across all runs, were recorded during a step with a given setting, on a given kind of laminate? | Temperature datasets of steps with a target laminate temperature of 280 °C, on laminates with a film ply: T O and T U of trial 115 (panel 70F_1.1). | `CQ09-find-by-context` |

## Provenance

| ID | Question | Example answer (aplus-37) | Query |
| --- | --- | --- | --- |
| CQ10 | Where does a piece of run context or data come from? | Press force setting ← journal cell `aktuell!AD87`; heating time measurement ← `aktuell!AG87`; laminate ← `aktuell!G87`, `aktuell!I87`; T O dataset ← the source export `#70F1.1_…_142533.txt`; each with its download URL. | `CQ10-provenance` |

CQ10 is answered in the knowledge graph and by its query only; the UI shows no journal cells or source files.

The check `X1-observation-without-sensor` (no rows expected) belongs to the queries, not to the questions.
