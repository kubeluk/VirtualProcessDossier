# KI-FOR campaign 2026-01 conversion notes

The three Turtle files describe 169 stamp-forming trials from rows 8–176 of `aktuell` in the private experiment journal, `KI-FOR_Kampagne 2026 01_Protokoll Umformung.xlsx`. The export contains 161,336 triples. Read the files together with the repository’s current workflow, equipment, parameter, and laminate definitions. The campaign export is independent of startup seeding.

## Finding a trial

The row number is part of each resource IRI. For example, row 8 is `<workflow/instance/ki-for-2026-01-row-008#it>` under the base `http://purl.org/for/`. Follow `for:workflowInitialization/for:laminate` to the input and `for:workflowInitialization/for:parameterization/prov:hadMember` to the three planned settings. Each row has its own laminate and plans, including rows with repeated panel identifiers.

- Column B is blank for rows 13–14 and 143–176. Their labels identify the journal row. Rows 37 and 47 both say trial 37 and carry distinct labels and IRIs.
- Purpose (K) and comments (AK) are preserved in the run comment, in that order. Complete D/E pairs give 150 actual starts in Europe/Berlin, all at UTC+02:00. Rows 13–14 have neither date nor time, rows 111–125 have only a date, and rows 143–144 have only a time. The row table preserves these partial entries.
- Each run has one instance of every activity in the stamp-forming model, including its five composite and 38 atomic activities. The campaign’s completion rule uses the start time in column E. The 152 runs with a time and all their activities have state `wild:done`, including rows 143–144, whose dates are missing. The 17 runs with a blank E cell (rows 13–14 and 111–125) and all their activities have state `wild:initialized`. Activity-level timestamps, equipment associations, and used plans remain unrecorded.
- The five subset sheets agree with their corresponding source columns. Their different starting rows do not identify additional trials. Rows 177–180 are empty. B181, “plus minus 5 Volt sind 180 Grad max”, is a calibration note without a run or sensor assignment.

## Sensor activities

Each run has 29 sensor activities typed as `wild:ActivityInstance`, `sosa:Observation`, and `prov:Activity`. Their `sosa:madeBySensor`, `sosa:observedProperty`, and `sosa:hasFeatureOfInterest` links follow the demonstrator configuration in the [completed-run example](../run-view-after-demo.ttl). The journal supplies the run identity and its laminate. For the 17 initialized runs, these links describe the configured observations awaiting execution.

| Activities per run | Sensor and observed property | Feature of interest |
| ---: | --- | --- |
| 24 | Angle, force, and extension sensors for each of grippers 1–8 | The corresponding numbered gripper |
| 1 | Pyrometer 1 measures surface temperature | The run’s laminate |
| 4 | Camera 1 observes surface geometry at each inspection step | The run’s laminate |

## Laminate and geometry

Material (I) supplies the laminate label, polymer, glass fiber type, and, for single-grade tapes, fiber mass percentage. Panel denotation (G) is an identifier, so punctuation such as the comma in G124 is retained. Thickness (F) and length × width (M) are in millimetres. The layup label preserves J as written. Each known tape ply has its own identity and orientation in degrees. For example, `[0/90]2s` expands to `0, 90, 0, 90, 90, 0, 90, 0`.

| Cells | Source value | Conversion decision |
| --- | --- | --- |
| F13:F14, G13:G14 | Blank | Omitted thickness and panel identifier. |
| F65 | Blank | Omitted thickness. |
| F117 | `1,84???` | Omitted the explicitly uncertain thickness. Other unambiguous decimal commas in F were parsed. |
| I67:I72, I75:I77 | `A+ PA6-GF70 & GF60` | Preserved the stack, PA6, GF, and orientations. The journal gives no per-ply assignment of 70% or 60%. |
| I78:I86 | `A+ PA6-GF70 & GF65` | Same omission for the 70% and 65% grades. |
| I87:J95 | `A+ PA6-GF70 & Folie`, `[0/45/F/-45/90]s` | F denotes film. The tape-stack shape requires a tape at every position. Preserved the complete layup label and the eight identifiable GF70 tape derivations at their original ply indices. Omitted the ordered stack and the two film entities. |
| I125, M125, Q125 | `A+ PA6-GF71`, blank dimensions, `111 mm` | Preserved the recorded 71% grade. Omitted length, width, and both geometry templates because the panel size is unknown. |

For the 168 panels recorded as 400 × 400 mm, the campaign owner approved using the legacy templates across all recorded Q codes. Q identifies a configuration or offset and supplies no complete set of XY coordinates. The table below gives the applied convention in millimetres. Its two coordinate systems follow the references in the current VPD examples. The original Q entries appear in the row table.

| Point / gripper | Needle XY relative to laminate centre | Gripper XY relative to frame reference point |
| --- | --- | --- |
| 1 | (190, 100) | (210, 100) |
| 2 | (190, −100) | (210, −100) |
| 3 | (−190, 100) | (−210, 100) |
| 4 | (−190, −100) | (−210, −100) |
| 5 | (100, 190) | (100, 210) |
| 6 | (−100, 190) | (−100, 210) |
| 7 | (100, −190) | (100, −210) |
| 8 | (−100, −190) | (−100, −210) |

## Machine settings and excluded columns

| Cells on `aktuell` | Treatment |
| --- | --- |
| N8:P176 | Applied N (tension heating) during heating and O (tension forming) during pressing to each of the eight grippers. Kept the integer valve settings as entered. P is rework force, always 0. Rework has no matching setting in the current workflow. The gripping-stage setpoint is unknown. |
| Y8:AC176 | The owner confirmed that Y and Z are field targets. Applied Y to the four top fields and Z to the four bottom fields, all 280 °C. AC is the stable holding time in seconds. The journal gives no separate heating threshold. AA/AB are three zone power percentages per side, which the current temperature fields cannot represent. |
| R8:T176, AD8:AF176 | Converted remaining travel (mm), upper and lower mold goals (°C), press force (kN), closing profile, and cooling time (s). In AE each pair is remaining distance (mm) followed by speed (mm/s). The RDF list preserves every step, including zero-speed steps. |
| H8:H176 | The tool configuration is `Drapiernapf`. The current pressing plan has no tool-configuration field. |
| U8:X176 | Inlet and measured mold temperatures have different meanings from mold goals. The press plan contains the goal temperatures from S/T. |
| AG8:AI176 | These are measured heating and transfer intervals. Assigning them to a planned duration or a timestamped observation would require additional evidence. AG33 (`70848`), AG115 (`70846`), and AG44 (`69,,992`) are recorded below as written. |
| C8:C176, AJ8:AJ176 | Planned date and total cycle time are blank throughout. |

## Validation and UI behavior

Each laminate was checked against the current material shapes with SHACL-SPARQL enabled. Each plan was explicitly validated against the corresponding equipment shape. The following counts refer to root resources. Nested findings about the same missing value are included with that resource.

| Resource | Conforming | Partial | Source of the validation gaps |
| --- | ---: | ---: | --- |
| Laminate | 137 | 32 | Missing dimensions or identifier on rows 13, 14, 65, 117, and 125. Missing per-ply fractions on 18 mixed-grade rows. Missing tape stack on nine film rows. |
| Gripping plan | 0 | 169 | All rows lack eight gripping-stage setpoints. Row 125 also lacks eight frame positions. |
| Heating plan | 0 | 169 | All rows lack the heating threshold. |
| Pressing plan | 169 | 0 | All required settings are present. |

The current UI’s run-to-laminate and plan-membership readers resolve all 169 runs. Its laminate reader follows the tape stack, so the film rows’ tape derivations remain available through entity metadata. The parameter details show the saved settings for each machine and mark missing values as “Not recorded”. A copied draft requires the missing values before a new run can be initialized. The global heating query also requires a threshold and returns no result even though holding time is present. The initialized-workflow query requires a creation timestamp, which the journal does not supply.

## Row lookup for dates, geometry codes, and excluded measurements

All row numbers refer to `aktuell`. A dash marks an empty cell. D/E are local date and time. Within each cell group, values follow the source column order. AA/AB are top/bottom zone power triples (middle, edge, corner) in percent. U–X are inlet top, inlet bottom, measured top, and measured bottom in °C. AG–AI are measured heating, transfer, and transfer-plus-pressing times in seconds.

| Row | Q | D / E | AA / AB (%) | U / V / W / X (°C) | AG / AH / AI (s) |
| ---: | --- | --- | --- | --- | --- |
| 8 | 1 | 2026-03-30 / 10:19 | 80,20,20 / 100,20,20 | — / — / — / — | — / — / — |
| 9 | 1 | 2026-03-30 / 10:28 | 80,20,20 / 100,20,20 | — / — / — / — | 64.48 / 7.448 / 11.8 |
| 10 | 1 | 2026-03-30 / 10:52 | 80,20,20 / 100,20,20 | — / — / — / — | 67.456 / 7.44 / 11.576 |
| 11 | 1 | 2026-03-30 / 11:07 | 80,20,20 / 100,20,20 | — / — / — / — | 79.856 / 7.432 / 11.568 |
| 12 | 1 | 2026-03-30 / 13:10 | 80,20,20 / 100,20,20 | — / — / — / — | 67.128 / 7.427 / 11.544 |
| 13 | 1 | — / — | 100,20,20 / 100,20,20 | — / — / — / — | — / — / — |
| 14 | 1 | — / — | 100,20,20 / 100,20,20 | — / — / — / — | — / — / — |
| 15 | 1 | 2026-03-30 / 13:17 | 80,20,20 / 100,20,20 | — / — / — / — | 72.288 / 7.424 / 11.176 |
| 16 | 1 | 2026-03-30 / 13:26 | 80,20,20 / 100,20,20 | — / — / — / — | 66.648 / 7.432 / 11.456 |
| 17 | 1 | 2026-03-30 / 13:32 | 80,20,20 / 100,20,20 | — / — / — / — | 69.488 / 7.424 / 11.032 |
| 18 | 1 | 2026-03-30 / 13:40 | 80,20,20 / 100,20,20 | — / — / — / — | 70.792 / 7.416 / 11.416 |
| 19 | 1 | 2026-03-30 / 13:50 | 80,20,20 / 100,20,20 | — / — / — / — | 69.728 / 7.432 / 14.248 |
| 20 | 1 | 2026-03-30 / 13:56 | 80,20,20 / 100,20,20 | — / — / — / — | 71.024 / 7.416 / 11.539 |
| 21 | 1 | 2026-03-30 / 14:05 | 80,20,20 / 100,20,20 | — / — / — / — | 68.256 / 7.424 / 12.096 |
| 22 | 1 | 2026-03-30 / 14:11 | 80,20,20 / 100,20,20 | — / — / — / — | 71.648 / 7.424 / 11.848 |
| 23 | 1 | 2026-03-30 / 14:18 | 80,20,20 / 100,20,20 | — / — / — / — | 70.144 / 7.424 / 11.624 |
| 24 | 1 | 2026-03-30 / 14:24 | 80,20,20 / 100,20,20 | — / — / — / — | 72.522 / 7.432 / 11.792 |
| 25 | 1 | 2026-03-30 / 14:34 | 80,20,20 / 100,20,20 | — / — / 109 / 105 | 68.136 / 7.432 / 11.672 |
| 26 | 1 | 2026-03-30 / 14:41 | 80,20,20 / 100,20,20 | — / — / — / 107 | 68.321 / 7.432 / 11.608 |
| 27 | 1 | 2026-03-30 / 14:48 | 80,20,20 / 100,20,20 | — / — / — / — | 71.624 / 7.432 / 11.496 |
| 28 | 1 | 2026-03-31 / 08:44 | 80,20,20 / 100,20,20 | — / — / — / — | 77.032 / 7.56 / 11.84 |
| 29 | 110 mm | 2026-03-31 / 08:59 | 80,20,20 / 100,20,20 | — / — / 118 / 107 | 80.304 / 7.456 / 11.856 |
| 30 | 110 mm | 2026-03-31 / 09:04 | 80,20,20 / 100,20,20 | — / — / — / — | 76.688 / 7.432 / 11.576 |
| 31 | 110 mm | 2026-03-31 / 09:11 | 80,20,20 / 100,20,20 | — / — / 110 / 110 | 74.752 / 7.424 / 11.504 |
| 32 | 110 mm | 2026-03-31 / 09:18 | 80,20,20 / 100,20,20 | — / — / — / — | 75.464 / 7.432 / 11.432 |
| 33 | 110 mm | 2026-03-31 / 09:30 | 80,20,20 / 100,20,20 | — / — / — / — | 70848 / 7.44 / 11.664 |
| 34 | 110 mm | 2026-03-31 / 09:36 | 80,20,20 / 100,20,20 | — / — / — / — | 73.288 / 7.432 / 11.448 |
| 35 | 110 mm | 2026-03-31 / 09:43 | 80,20,20 / 100,20,20 | — / — / — / — | 72.336 / 7.416 / 11.688 |
| 36 | 110 mm | 2026-03-31 / 09:50 | 80,20,20 / 100,20,20 | — / — / — / — | 73.776 / 7.424 / 11.544 |
| 37 | 110 mm | 2026-03-31 / 09:57 | 80,20,20 / 100,20,20 | — / — / — / — | 68.48 / 7.416 / 11.408 |
| 38 | LogEI | 2026-03-30 / 15:38 | 80,20,20 / 100,20,20 | — / — / — / — | 78.256 / 7.512 / 12.008 |
| 39 | LogEI | 2026-03-30 / 15:42 | 80,20,20 / 100,20,20 | — / — / — / — | 69.376 / 7.432 / 11.696 |
| 40 | LogEI | 2026-03-30 / 15:50 | 80,20,20 / 100,20,20 | — / — / — / — | 72.416 / 7.416 / 11.6 |
| 41 | LogEI | 2026-03-30 / 15:56 | 80,20,20 / 100,20,20 | — / — / — / — | 72.088 / 7.424 / 11.424 |
| 42 | LogEI | 2026-03-30 / 16:02 | 80,20,20 / 100,20,20 | — / — / — / — | 68.2 / 7.416 / 11.416 |
| 43 | LogEI | 2026-03-30 / 16:08 | 80,20,20 / 100,20,20 | — / — / — / — | 70.632 / 7.424 / 11.472 |
| 44 | LogEI | 2026-03-30 / 16:17 | 80,20,20 / 100,20,20 | — / — / — / — | 69,,992 / 7.438 / 11.44 |
| 45 | LogEI | 2026-03-30 / 16:23 | 80,20,20 / 100,20,20 | — / — / — / — | 69.512 / 7.424 / 11.488 |
| 46 | LogEI | 2026-03-30 / 16:30 | 80,20,20 / 100,20,20 | — / — / — / — | 68.872 / 7.432 / 11.736 |
| 47 | 110 mm | 2026-03-31 / 10:44 | 80,20,20 / 100,20,20 | — / — / — / — | 77.816 / 7.448 / 11.752 |
| 48 | 110 mm | 2026-03-31 / 10:50 | 80,20,20 / 100,20,20 | — / — / — / — | 74.916 / 7.4 / 11.528 |
| 49 | 110 mm | 2026-03-31 / 10:54 | 80,20,20 / 100,20,20 | — / — / — / — | 69.088 / 7.424 / 11.344 |
| 50 | 110 mm | 2026-03-31 / 11:00 | 80,20,20 / 100,20,20 | — / — / — / — | 73.576 / 7.408 / 11.424 |
| 51 | 110 mm | 2026-03-31 / 11:05 | 80,20,20 / 100,20,20 | — / — / — / — | 71.704 / 7.424 / 11.648 |
| 52 | 110 mm | 2026-03-31 / 11:12 | 80,20,20 / 100,20,20 | — / — / — / — | 73.504 / 7.4 / 11.328 |
| 53 | 110 mm | 2026-03-31 / 11:18 | 80,20,20 / 100,20,20 | — / — / — / — | 72.44 / 7.432 / 11.432 |
| 54 | 110 mm | 2026-03-31 / 11:24 | 80,20,20 / 100,20,20 | — / — / — / — | 72.396 / 7.432 / 11.4 |
| 55 | 110 mm | 2026-03-31 / 11:30 | 80,20,20 / 100,20,20 | — / — / — / — | 71.312 / 7.416 / 11.416 |
| 56 | 110 mm | 2026-03-31 / 11:36 | 80,20,20 / 100,20,20 | — / — / — / — | 66.6 / 7.432 / 11.344 |
| 57 | 110 mm | 2026-03-31 / 11:40 | 80,20,20 / 100,20,20 | — / — / — / — | 68.856 / 7.432 / 11.352 |
| 58 | 110 mm | 2026-03-31 / 11:45 | 80,20,20 / 100,20,20 | — / — / — / — | 71.048 / 7.424 / 11.248 |
| 59 | 110 mm | 2026-03-31 / 11:50 | 80,20,20 / 100,20,20 | — / — / — / — | 69.92 / 7.424 / 11.296 |
| 60 | 110 mm | 2026-03-31 / 11:56 | 80,20,20 / 100,20,20 | — / — / — / — | 69.928 / 7.424 / 11.368 |
| 61 | 110 mm | 2026-03-31 / 12:01 | 80,20,20 / 100,20,20 | — / — / — / — | 70.432 / 7.424 / 11.52 |
| 62 | 110 mm | 2026-03-31 / 12:07 | 80,20,20 / 100,20,20 | — / — / — / — | 71.472 / 7.424 / 11.376 |
| 63 | 110 mm | 2026-04-01 / 13:30 | 80,20,20 / 100,20,20 | — / — / — / — | 69.048 / 7.408 / 11.24 |
| 64 | 110 mm | 2026-04-01 / 13:36 | 80,20,20 / 100,20,20 | — / — / — / — | 66.992 / 7.416 / 11.32 |
| 65 | 110 mm | 2026-04-01 / 11:27 | 80,20,20 / 100,20,20 | 118 / 118 / — / — | 71.856 / 7.432 / 11.624 |
| 66 | 110 mm | 2026-04-01 / 11:31 | 80,20,20 / 100,20,20 | — / — / — / — | 63.464 / 7.432 / 11.624 |
| 67 | 110 mm | 2026-04-01 / 11:36 | 80,20,20 / 100,20,20 | — / — / — / — | 70.92 / 7.416 / 11.328 |
| 68 | 110 mm | 2026-04-01 / 11:41 | 80,20,20 / 100,20,20 | — / — / — / — | 67.616 / 7.432 / 12.024 |
| 69 | 110 mm | 2026-04-01 / 11:45 | 80,20,20 / 100,20,20 | — / — / — / — | 68.408 / 7.424 / 11.544 |
| 70 | 110 mm | 2026-04-01 / 11:50 | 80,20,20 / 100,20,20 | — / — / — / — | 67.912 / 7.416 / 11.304 |
| 71 | 110 mm | 2026-04-01 / 11:55 | 80,20,20 / 100,20,20 | — / — / — / — | 68.688 / 7.416 / 11.24 |
| 72 | 110 mm | 2026-04-01 / 12:01 | 80,20,20 / 100,20,20 | — / — / — / — | 69.328 / 7.408 / 11.296 |
| 73 | 110 mm | 2026-04-01 / 13:04 | 80,20,20 / 100,20,20 | 118 / 118 / — / — | 69.92 / 7.424 / 11.568 |
| 74 | 110 mm | 2026-04-01 / 13:09 | 80,20,20 / 100,20,20 | — / — / — / — | 66.504 / 7.424 / 11.216 |
| 75 | 110 mm | 2026-04-01 / 13:13 | 80,20,20 / 100,20,20 | — / — / — / — | 69.72 / 7.424 / 11.28 |
| 76 | 110 mm | 2026-04-01 / 13:19 | 80,20,20 / 100,20,20 | — / — / — / — | 68.168 / 7.424 / 11.288 |
| 77 | 110 mm | 2026-04-01 / 13:24 | 80,20,20 / 100,20,20 | — / — / — / — | 71.16 / 7.424 / 11.288 |
| 78 | 110 mm | 2026-04-01 / 13:43 | 80,20,20 / 100,20,20 | — / — / — / — | 64.04 / 7.44 / 11.48 |
| 79 | 110 mm | 2026-04-01 / 13:48 | 80,20,20 / 100,20,20 | — / — / — / — | 62.28 / 7.416 / 11.208 |
| 80 | 110 mm | 2026-04-01 / 13:52 | 80,20,20 / 100,20,20 | — / — / — / — | 63.152 / 7.424 / 11.232 |
| 81 | 110 mm | 2026-04-01 / 13:57 | 80,20,20 / 100,20,20 | — / — / — / — | 61.224 / 7.448 / 11.224 |
| 82 | 110 mm | 2026-04-01 / 14:02 | 80,20,20 / 100,20,20 | — / — / — / — | 67.184 / 7.616 / 11.248 |
| 83 | 110 mm | 2026-04-01 / 14:06 | 80,20,20 / 100,20,20 | — / — / — / — | 67.16 / 7.432 / 11.128 |
| 84 | 110 mm | 2026-04-01 / 14:11 | 80,20,20 / 100,20,20 | — / — / — / — | 67.144 / 7.416 / 11.192 |
| 85 | 110 mm | 2026-04-01 / 14:15 | 80,20,20 / 100,20,20 | — / — / — / — | 66.224 / 7.432 / 11.32 |
| 86 | 110 mm | 2026-04-01 / 14:20 | 80,20,20 / 100,20,20 | — / — / — / — | 66.768 / 7.424 / 11.128 |
| 87 | 110 mm | 2026-04-01 / 14:25 | 80,20,20 / 100,20,20 | — / — / — / — | 68.944 / 7.416 / 11.224 |
| 88 | 110 mm | 2026-04-01 / 14:30 | 80,20,20 / 100,20,20 | — / — / — / — | 65.8 / 7.432 / 11.288 |
| 89 | 110 mm | 2026-04-01 / 14:34 | 80,20,20 / 100,20,20 | — / — / — / — | 65.632 / 7.448 / 11.192 |
| 90 | 110 mm | 2026-04-01 / 14:38 | 80,20,20 / 100,20,20 | — / — / — / — | 69.64 / 7.424 / 11.192 |
| 91 | 110 mm | 2026-04-01 / 14:43 | 80,20,20 / 100,20,20 | — / — / — / — | 69.784 / 7.416 / 11.264 |
| 92 | 110 mm | 2026-04-01 / 14:47 | 80,20,20 / 100,20,20 | — / — / — / — | 65.416 / 7.424 / 11.208 |
| 93 | 110 mm | 2026-04-01 / 14:52 | 80,20,20 / 100,20,20 | — / — / — / — | 69.368 / 7.432 / 11.184 |
| 94 | 110 mm | 2026-04-01 / 14:56 | 80,20,20 / 100,20,20 | — / — / — / — | 67.96 / 7.44 / 11.2 |
| 95 | 110 mm | 2026-04-01 / 15:00 | 80,20,20 / 100,20,20 | — / — / — / — | 68.472 / 7.424 / 11.24 |
| 96 | 110 mm | 2026-04-01 / 15:06 | 80,20,20 / 100,20,20 | — / — / — / — | 62.816 / 7.416 / 11.208 |
| 97 | 110 mm | 2026-04-01 / 15:10 | 80,20,20 / 100,20,20 | — / — / — / — | 60.656 / 7.416 / 11.304 |
| 98 | 110 mm | 2026-04-01 / 15:14 | 80,20,20 / 100,20,20 | — / — / — / — | 64.936 / 7.424 / 11.672 |
| 99 | 110 mm | 2026-04-01 / 15:19 | 80,20,20 / 100,20,20 | — / — / — / — | 65.672 / 7.4 / 11.16 |
| 100 | 110 mm | 2026-04-01 / 15:23 | 80,20,20 / 100,20,20 | — / — / — / — | 62.672 / 7.416 / 11.272 |
| 101 | 110 mm | 2026-04-01 / 15:27 | 80,20,20 / 100,20,20 | — / — / — / — | 63.752 / 7.416 / 11.288 |
| 102 | 110 mm | 2026-04-01 / 15:32 | 80,20,20 / 100,20,20 | — / — / — / — | 66.04 / 7.416 / 11.272 |
| 103 | 110 mm | 2026-04-01 / 15:36 | 80,20,20 / 100,20,20 | — / — / — / — | 64.976 / 7.416 / 11.224 |
| 104 | 110 mm | 2026-04-01 / 15:40 | 80,20,20 / 100,20,20 | — / — / — / — | 65.544 / 7.424 / 11.304 |
| 105 | 110 mm | 2026-03-31 / 14:23 | 80,20,20 / 100,20,20 | — / — / — / — | 75.52 / 7.496 / 11.808 |
| 106 | 110 mm | 2026-03-31 / 14:25 | 80,20,20 / 100,20,20 | — / — / — / — | 77.032 / 7.56 / 11.84 |
| 107 | 110 mm | 2026-03-31 / 14:43 | 80,20,20 / 100,20,20 | — / — / 70.8 / 70.6 | 74.56 / 7.44 / 11.608 |
| 108 | 110 mm | 2026-03-31 / 14:57 | 80,20,20 / 100,20,20 | — / — / — / — | 73.112 / 7.44 / 11.592 |
| 109 | 110 mm | 2026-03-31 / 15:30 | 80,20,20 / 100,20,20 | — / — / — / — | 76.128 / 7.44 / 11.6 |
| 110 | 110 mm | 2026-03-31 / 15:51 | 80,20,20 / 100,20,20 | — / — / 109.7 / — | 73 / 7.448 / 11.632 |
| 111 | 110 mm | 2026-03-31 / — | 80,20,20 / 100,20,20 | — / — / — / — | 74.824 / 7.44 / 11.536 |
| 112 | 110 mm | 2026-03-31 / — | 80,20,20 / 100,20,20 | — / — / — / — | 67.872 / 7.44 / 11.408 |
| 113 | 110 mm | 2026-03-31 / — | 80,20,20 / 100,20,20 | — / — / — / — | 71.272 / 7.432 / 11.416 |
| 114 | 110 mm | 2026-03-31 / — | 80,20,20 / 100,20,20 | — / — / — / — | 70.016 / 7.416 / 11.6 |
| 115 | 110 mm | 2026-03-31 / — | 80,20,20 / 100,20,20 | — / — / — / — | 70846 / 7.424 / 11.552 |
| 116 | 110 mm | 2026-03-31 / — | 80,20,20 / 100,20,20 | — / — / — / — | 67.952 / 7.448 / 11.328 |
| 117 | 110 mm | 2026-03-31 / — | 80,20,20 / 100,20,20 | — / — / — / — | 68.68 / 7.432 / 11.288 |
| 118 | 110 mm | 2026-03-31 / — | 80,20,20 / 100,20,20 | — / — / 90.0 / — | 72.336 / 7.424 / 11.592 |
| 119 | 110 mm | 2026-03-31 / — | 80,20,20 / 100,20,20 | — / — / — / — | 69.232 / 7.44 / 11.656 |
| 120 | 110 mm | 2026-03-31 / — | 80,20,20 / 100,20,20 | — / — / — / — | 69.672 / 7.432 / 11.4 |
| 121 | 110 mm | 2026-03-31 / — | 80,20,20 / 100,20,20 | — / — / — / — | 68.96 / 7.424 / 11.84 |
| 122 | 110 mm | 2026-03-31 / — | 80,20,20 / 100,20,20 | — / — / — / — | 69.424 / 7.432 / 11.325 |
| 123 | 110 mm | 2026-03-31 / — | 80,20,20 / 100,20,20 | — / — / — / — | 66.4 / 7.416 / 11.632 |
| 124 | 110 mm | 2026-03-31 / — | 80,20,20 / 100,20,20 | — / — / — / — | 68.616 / 7.424 / 11.32 |
| 125 | 111 mm | 2026-03-31 / — | 80,20,20 / 100,20,20 | — / — / — / — | 67.848 / 7.432 / 11.344 |
| 126 | 110 mm | 2026-04-01 / 08:25 | 80,20,20 / 100,20,20 | 118 / 118 / 110.5 / 109.8 | 70.432 / 7.432 / 11.992 |
| 127 | 110 mm | 2026-04-01 / 08:30 | 80,20,20 / 100,20,20 | — / — / — / — | 65.72 / 7.408 / 11.552 |
| 128 | 110 mm | 2026-04-01 / 09:00 | 80,20,20 / 100,20,20 | — / — / — / — | 74.552 / 7.504 / 11.904 |
| 129 | 110 mm | 2026-04-01 / 09:05 | 80,20,20 / 100,20,20 | — / — / — / — | 69.336 / 7.416 / 11.28 |
| 130 | 110 mm | 2026-04-01 / 09:09 | 80,20,20 / 100,20,20 | — / — / — / — | 68.624 / 7.408 / 11.464 |
| 131 | 110 mm | 2026-04-01 / 09:17 | 80,20,20 / 100,20,20 | — / — / — / — | 74.408 / 7.432 / 11.656 |
| 132 | 110 mm | 2026-04-01 / 09:28 | 80,20,20 / 100,20,20 | — / — / — / — | 74.323 / 7.424 / 11.56 |
| 133 | 110 mm | 2026-04-01 / 09:36 | 80,20,20 / 100,20,20 | — / — / — / — | 71.344 / 7.416 / 11.432 |
| 134 | 110 mm | 2026-04-01 / 09:42 | 80,20,20 / 100,20,20 | — / — / — / — | 70.68 / 7.416 / 11.36 |
| 135 | 110 mm | 2026-04-01 / 09:48 | 80,20,20 / 100,20,20 | — / — / — / — | 72.944 / 7.408 / 11.328 |
| 136 | 110 mm | 2026-04-01 / 09:53 | 80,20,20 / 100,20,20 | — / — / — / — | 69.216 / 7.432 / 11.408 |
| 137 | 110 mm | 2026-04-01 / 09:57 | 80,20,20 / 100,20,20 | — / — / — / — | 68.08 / 7.432 / 11.392 |
| 138 | 110 mm | 2026-04-01 / 10:28 | 80,20,20 / 100,20,20 | 160 / 160 / — / — | 67.488 / 7.432 / 11.656 |
| 139 | 110 mm | 2026-04-01 / 10:33 | 80,20,20 / 100,20,20 | — / — / — / — | 61.256 / 7.432 / 11.456 |
| 140 | 110 mm | 2026-04-01 / 10:40 | 80,20,20 / 100,20,20 | — / — / — / — | 68.144 / 7.408 / 11.304 |
| 141 | 110 mm | 2026-04-01 / 10:49 | 80,20,20 / 100,20,20 | — / — / — / — | 71.872 / 7.424 / 11.568 |
| 142 | 110 mm | 2026-04-01 / 11:07 | 80,20,20 / 100,20,20 | — / — / — / — | 75.248 / 7.416 / 11.632 |
| 143 | 110 mm | — / 08:10 | 80,20,20 / 100,20,20 | — / — / — / — | 72.84 / 7.464 / 11.416 |
| 144 | 110 mm | — / 08:14 | 80,20,20 / 100,20,20 | — / — / — / — | 69.96 / 7.432 / 11.36 |
| 145 | 110 mm | 2026-04-02 / 08:20 | 80,20,20 / 100,20,20 | — / — / 110 / 110 | 68.128 / 7.424 / 11.4 |
| 146 | 110 mm | 2026-04-02 / 08:24 | 80,20,20 / 100,20,20 | — / — / — / — | 71.216 / 7.424 / 11.272 |
| 147 | 110 mm | 2026-04-02 / 08:28 | 80,20,20 / 100,20,20 | — / — / — / — | 69.008 / 7.432 / 11.312 |
| 148 | 110 mm | 2026-04-02 / 08:32 | 80,20,20 / 100,20,20 | — / — / — / — | 68.992 / 7.424 / 11.344 |
| 149 | 110 mm | 2026-04-02 / 08:36 | 80,20,20 / 100,20,20 | — / — / — / — | 71.344 / 7.432 / 11.256 |
| 150 | 110 mm | 2026-04-02 / 08:41 | 80,20,20 / 100,20,20 | — / — / — / — | 69.344 / 7.408 / 11.272 |
| 151 | 110 mm | 2026-04-02 / 08:45 | 80,20,20 / 100,20,20 | — / — / — / — | 67.512 / 7.408 / 11.2 |
| 152 | 110 mm | 2026-04-02 / 08:49 | 80,20,20 / 100,20,20 | — / — / — / — | 68.672 / 7.424 / 11.4 |
| 153 | 110 mm | 2026-04-02 / 08:53 | 80,20,20 / 100,20,20 | — / — / — / — | 61.68 / 7.424 / 11.312 |
| 154 | 110 mm | 2026-04-02 / 08:57 | 80,20,20 / 100,20,20 | — / — / — / — | 65.624 / 7.408 / 11.288 |
| 155 | 110 mm | 2026-04-02 / 09:01 | 80,20,20 / 100,20,20 | — / — / — / — | 66.744 / 7.424 / 11.232 |
| 156 | 110 mm | 2026-04-02 / 09:05 | 80,20,20 / 100,20,20 | — / — / — / — | 66.344 / 7.416 / 11.136 |
| 157 | 110 mm | 2026-04-02 / 09:10 | 80,20,20 / 100,20,20 | — / — / — / — | 67.168 / 7.416 / 11.168 |
| 158 | 110 mm | 2026-04-02 / 08:14 | 80,20,20 / 100,20,20 | — / — / — / — | 63.8 / 7.408 / 11.288 |
| 159 | 110 mm | 2026-04-02 / 08:18 | 80,20,20 / 100,20,20 | — / — / — / — | 64.712 / 7.408 / 11.224 |
| 160 | 110 mm | 2026-04-02 / 08:22 | 80,20,20 / 100,20,20 | — / — / — / — | 63.048 / 7.416 / 11.168 |
| 161 | 110 mm | 2026-04-02 / 10:01 | 80,20,20 / 100,20,20 | — / — / — / — | 65.528 / 7.408 / 11.224 |
| 162 | 110 mm | 2026-04-02 / 10:04 | 80,20,20 / 100,20,20 | — / — / — / — | 63.368 / 7.416 / 11.2 |
| 163 | 110 mm | 2026-04-02 / 10:09 | 80,20,20 / 100,20,20 | — / — / — / — | 64.504 / 7.408 / 11.136 |
| 164 | 110 mm | 2026-04-02 / 10:13 | 80,20,20 / 100,20,20 | — / — / — / — | 63.768 / 7.408 / 11.208 |
| 165 | 110 mm | 2026-04-02 / 10:17 | 80,20,20 / 100,20,20 | — / — / — / — | 61.504 / 7.424 / 11.232 |
| 166 | 110 mm | 2026-04-02 / 10:21 | 80,20,20 / 100,20,20 | — / — / — / — | 66.752 / 7.416 / 11.192 |
| 167 | 110 mm | 2026-04-02 / 10:26 | 80,20,20 / 100,20,20 | — / — / — / — | 66.292 / 7.432 / 11.144 |
| 168 | 110 mm | 2026-04-02 / 10:30 | 80,20,20 / 100,20,20 | — / — / — / — | 63.744 / 7.408 / 11.104 |
| 169 | 110 mm | 2026-04-02 / 09:27 | 80,20,20 / 100,20,20 | — / — / — / — | 60.976 / 7.408 / 11.248 |
| 170 | 110 mm | 2026-04-02 / 09:31 | 80,20,20 / 100,20,20 | — / — / — / — | 64.968 / 7.408 / 11.192 |
| 171 | 110 mm | 2026-04-02 / 09:35 | 80,20,20 / 100,20,20 | — / — / — / — | 67.44 / 7.408 / 11.216 |
| 172 | 110 mm | 2026-04-02 / 09:39 | 80,20,20 / 100,20,20 | — / — / — / — | 67.096 / 7.416 / 11.2 |
| 173 | 110 mm | 2026-04-02 / 09:44 | 80,20,20 / 100,20,20 | — / — / — / — | 64.984 / 7.416 / 11.16 |
| 174 | 110 mm | 2026-04-02 / 09:48 | 80,20,20 / 100,20,20 | — / — / — / — | 61.624 / 7.408 / 11.136 |
| 175 | 110 mm | 2026-04-02 / 09:52 | 80,20,20 / 100,20,20 | — / — / — / — | 65.656 / 7.416 / 11.104 |
| 176 | 110 mm | 2026-04-02 / 09:56 | 80,20,20 / 100,20,20 | — / — / — / — | — / — / — |
