# What is generic and what is stamp forming

The VPD model was built for stamp forming, but most of its structure fits any process with several steps, machines,
sensors, settings and datasets. This note sorts the model into three groups:

- **Generic:** works for any multi-step process as it is.
- **Almost generic:** the idea works anywhere, but a name, text or rule is tied to stamp forming.
- **Specific:** only describes stamp forming, or our machines and data files.

Of the 28 terms we defined ourselves, 3 are generic, 11 almost generic and 14 specific. The 3 generic ones have the prefix
`vpd:`, the others have `for:`. We keep `vpd:` and VPD-AP minimal: only what a process-aware data catalog needs. The terms reused from other vocabularies are generic.

This describes the model as it is in `data/`. Section 5 lists gaps and suggested changes.

## Naming

We call our work an **application profile**. An application profile takes terms that already exist, combines them, and
sets rules for using them for one purpose. It may also add terms. That is what we did.

There are two profiles: a general one for any process, and one for stamp forming that builds on it
(`data/profiles.ttl`).

If readers may not know this name, "semantic data model" is also correct, but less exact.

### Names of the parts

| Name | What it is | Where to find it |
| --- | --- | --- |
| **VPD application profile** | How the terms are combined, and the rules for using them | Sections 1 and 2; rules in `vpd-ap-shapes.ttl` |
| **VPD vocabulary** | The 3 general terms we had to add | `vpd:` in `vpd-ap/vocabulary.ttl` |
| **FOR vocabulary** | The 25 terms we had to add for stamp forming | `for:` in `stamp-forming/vocabulary-stamp-forming.ttl` |
| **Stamp-forming profile** | What our process and machines add, e.g. the laminate, steps, sensors and parameters | Section 3, without the runs; rules in the `*-shapes.ttl` files below `stamp-forming/` |
| **VPD knowledge graph** | The runs and their datasets, described with all of the above | `demo-runs/` and the deployed data |

The stamp-forming profile uses the FOR vocabulary, including its 12 laminate terms.

### Why not another name?

| Name | Problem |
| --- | --- |
| Ontology | Not wrong in the broad sense. But many readers expect mostly new terms and formal logic (OWL). We mostly combine existing terms, and our rules are in SHACL |
| Vocabulary | A vocabulary defines terms. This only fits the FOR vocabulary |
| Knowledge graph | This is the data that follows the model, not the model |

### Text for a paper

> The Virtual Process Dossier is based on a semantic data model, specified as an application profile. It combines terms
> from WiLD, PROV-O, SOSA/SSN, DCAT, QUDT, Dublin Core and GeoSPARQL with a small vocabulary of our own. SHACL shapes
> define how the terms are used. A second profile for stamp forming builds on the general one.
> The competency questions define which questions the resulting knowledge graph must
> answer.

Source for the name: Heery & Patel (2000), "Application profiles: mixing and matching metadata schemas". To be checked
before citing. A well-known example is DCAT-AP, the European profile of DCAT.

## 1. Generic

### The core in one sentence

A **run** follows a **workflow**; each **step** of the run has a time window and used **settings** and **material**;
each **sensor** says during which step its data matters; each **dataset** comes from a sensor in a run.

From a dataset you can therefore find its run, step, time window and settings, whatever the process is.

### The parts

| Part | What it says | Terms |
| --- | --- | --- |
| Workflow | The plan: steps in sequence or in parallel, nested to any depth | `wild:WorkflowModel`, `wild:AtomicActivity`, `wild:SequentialActivity`, `wild:ParallelActivity`, `wild:hasBehaviour`, `wild:hasChildActivities`, `wild:hasChildActivity` |
| Run | One execution of the plan, with its number, date and state | `wild:WorkflowInstance`, `wild:workflowInstanceOf`, `wild:hasState` (`wild:done`, `wild:uninitialized`), `dcterms:identifier`, `dcterms:date` |
| Step of a run | One step as it happened, with start and end | `wild:ActivityInstance`, `wild:activityInstanceOf`, `wild:inWorkflowInstance`, `prov:startedAtTime`, `prov:endedAtTime` |
| Study and campaign | Why the run was done | `prov:Plan`, `dcterms:isPartOf` |
| Machines | Machines and their parts; which machine carries out a step | `ssn:System`, `ssn:hasSubSystem`, `ssn:implementedBy` |
| Parameters | What can be set in a step | `ssn:Input`, `ssn:hasInput`, `qudt:hasQuantityKind` |
| Settings | The value a parameter had in one run | `vpd:Setting`, `vpd:parameter`, `prov:used`, `qudt:value`, `qudt:hasUnit`, `rdf:value` |
| Sensors | Where a sensor sits, what it observes, during which step its data matters | `sosa:Sensor`, `sosa:Platform`, `sosa:isHostedBy`, `sosa:observes`, `sosa:ObservableProperty`, `vpd:hasRelevanceDuringActivity` |
| Observations | Which sensor recorded what, about which thing, in which run | `sosa:Observation`, `sosa:madeBySensor`, `sosa:observedProperty`, `sosa:hasFeatureOfInterest`, `sosa:FeatureOfInterest`, `sosa:hasResult`, `sosa:Result` |
| Datasets | The files, their format, sampling interval and download link | `dcat:Catalog`, `dcat:Dataset`, `dcat:DatasetSeries`, `dcat:Distribution`, `dcat:dataset`, `dcat:distribution`, `dcat:inSeries`, `dcat:downloadURL`, `dcat:mediaType`, `dcat:temporalResolution` |
| Sources | Where a value or file came from | `prov:Entity`, `prov:wasDerivedFrom`, `prov:hadPrimarySource`, `prov:wasGeneratedBy`, `dcterms:source` |
| Made of parts | Which parts something was made from, with details per part (we use it for plies) | `prov:qualifiedDerivation`, `prov:Derivation`, `prov:entity` |
| Sizes | Length, width, thickness of a thing | `geo:hasSize`, `qudt:Quantity` |

### The modelling rules

These decisions are also independent of stamp forming:

- The workflow describes the process. The sensors are described separately. Queries bring the two together
  (`observation-context.md`).
- A recording covers the whole run. The interesting slice is computed from the step times and never stored.
- A measurement is a workflow step only if it is real work in the process, such as an inspection.
- Units belong to the values, not to the parameters or properties.
- Missing times, states or sensors stay missing; nothing is filled in.
- Each parameter has one rule (SHACL shape) that checks its values. The idea is generic; the rules themselves are
  specific.

## 2. Almost generic

| Part | What ties it to stamp forming | Generic meaning |
| --- | --- | --- |
| Link from a step to the material: `prov:used` a `for:Laminate`, at the load step | Queries, shapes and the stamp forming part of the UI look for the class `for:Laminate`; CQ7 also looks for `activity:load` | A step used a material, workpiece or sample |
| `for:profile` | Our only profiles are press profiles | A setting made of several points, in order |
| `for:Point`, `for:x`, `for:y` | Only used for needle points | Points with coordinates |
| `for:gripper` | Named after one machine part | The machine part a setting applies to |
| `for:ProfilePoint`, `for:position`, `for:speed` | A point can only hold a position (mm) and a speed (mm/s). The FoFa press profile also has a force per point; it only survives as text in `rdf:value` | A point that pairs any two or more quantities, e.g. time and temperature |
| `for:xDirection`, `for:yDirection`, `for:positiveDirection` | Directions are defined by the sides of a gripper frame | Axes of any coordinate system |
| Operator measurements (`#journal-…`) | Named after our forming journal | A value someone read off and wrote down: a `sosa:Observation` without a sensor |
| `vpd:hasRelevanceDuringActivity`, `ssn:implementedBy`, `ssn:hasInput` | The terms are generic, but they connect a step to one concrete plant. That is why ICT and FoFa have separate steps (`activity:heating`, `activity:heatingFofa`) | A general step (heating) and how one plant carries it out |

## 3. Specific

### Terms

12 describe the laminate, i.e. the material of our process. The other 2 are the reference points of the gripper frame and
the laminate:

- **Classes:** `for:Laminate`, `for:Layup`, `for:Tape`, `for:NeedlePoint`, `for:FiberMassFraction`,
  `for:FiberOrientation`, `for:ReferencePoint`.
- **Properties:** `for:tapeStack`, `for:polymer`, `for:fiberType`,
  `for:hasFiberMassFraction`, `for:fiberOrientation`, `for:hasNeedlePoint`, `for:referencePoint`.

Except for the needle points and reference points, they would also suit other processes that use fibre tape laminates.

### Content

These files use the generic terms, but what they describe belongs to our process or plants:

| File in `data/` | Specific content | Scope |
| --- | --- | --- |
| `stamp-forming/ict/workflow-ict.ttl`, `stamp-forming/fofa/workflow.ttl` | Load, grip, move, heat, press, inspect, unload | Stamp forming; one file per plant |
| `stamp-forming/ict/systems.ttl`, `stamp-forming/fofa/systems-inframe.ttl` | Oven, press, gripper frame, linear axis, camera and their sensors | One file per plant |
| `stamp-forming/inputs.ttl`, `stamp-forming/ict/inputs-ict.ttl`, `stamp-forming/fofa/inputs-inframe.ttl` | Press force, holding time, gripper tension, camera pose, … | Stamp forming and plant |
| `stamp-forming/properties.ttl` | Cavity pressure, gripper force, laminate surface temperature, … | Stamp forming |
| `stamp-forming/reference-points.ttl` | The four sides of a gripper frame | Gripper frames |
| `stamp-forming/stamp-forming-shapes.ttl`, `stamp-forming/ict/ict-shapes.ttl`, `stamp-forming/fofa/fofa-shapes.ttl` | Rules for the use case; value rules per kind of value; laminate rules; gripper URIs of the ICT frame | Stamp forming and plant |
| `demo-runs/` | Runs, setting values, laminates, datasets | Single runs |

Also specific: values in `dcterms:source` (journal cells such as `aktuell!AD87`, PLC file paths) and channel names in
`dcterms:identifier` (`Kraft 1 [N]`). The properties themselves are generic.

### Competency questions

| Questions | Generic? |
| --- | --- |
| CQ2 steps, CQ5 datasets of a run, CQ6 what a dataset observes, CQ8 data of a step, CQ10 sources | Yes |
| CQ1 runs, CQ7 context of a dataset, CQ9 find by context | Yes, once "laminate" becomes "material" (CQ7: also "gripper" becomes "machine part") |
| CQ3 settings | Yes, once "gripper" becomes "machine part" |
| CQ4 laminate | No. Generic version: "Which material went into the run, and what is it made of?" |

The queries name our run, steps and parameters as examples; those values are always replaced.

### User interface

The UI is split like the profiles. There is one app with two parts:

| Part | Where | What it shows |
| --- | --- | --- |
| **General** | `src/`, without the folder below | Runs, steps, settings, datasets, sensors, workflows |
| **Stamp forming** | `src/stamp-forming/` | Laminate pages and QR codes, gripper plot and table, press profiles, film ply filter, examples, step colours |

- `src/extension.ts` lists what a use case can add. `src/main.ts` is the only place that connects the two parts.
- A test makes sure that the general part does not mention stamp forming (`tests/unit/boundary.spec.ts`).
- Other tests show a made-up injection moulding run that only follows VPD-AP
  (`tests/fixtures/injection-moulding.ttl`). This works without the stamp forming part.

**Limit:** stamp forming is the only real use case so far. The tests show that the general part works without it, not that
it fits every process. The general part also shows things that VPD-AP has no rules for, such as units, studies and
dataset series. It works without them.

## 4. Using the model for another process

| Keep | Write new |
| --- | --- |
| The terms and rules of section 1 | Workflow: the steps |
| Connection rules (`vpd-ap-shapes.ttl`) | Machines and sensors, each sensor with its relevant step |
| Queries CQ2, CQ5, CQ6, CQ8, CQ10 (with new example values) | Parameters, observed properties and value rules |
| The general part of the UI | What the UI should add, as in `src/stamp-forming/` |
| | Material description, in place of the laminate |

Example, injection moulding:

| Role | Stamp forming | Injection moulding |
| --- | --- | --- |
| Steps | Heating, pressing | Melting, injecting, cooling, ejecting |
| Machine | Press | Injection moulding machine |
| Parameter | Press force | Injection pressure |
| Profile | Closing speed over position | Holding pressure over time |
| Sensor and relevant step | Cavity pressure sensor, pressing | Cavity pressure sensor, injecting |
| Material | Laminate made of tapes | Granulate batch |
| Machine part | Gripper 3 | Heating zone 3 |

## 5. Gaps and suggestions

**Gaps in the generic part:**

- **No product.** Nothing says what a step or run produced. In our data the laminate stands for the part before and
  after forming.
- **No general material class.** Only `for:Laminate` exists.
- **No class for a campaign.** It only has a label.
- **No choices or loops.** The workflows only use sequence and parallel.
- **Controller outputs and setpoints** have no pattern of their own yet: outputs are described as sensors, and setpoint
  channels have no sensor (`observation-context.md`, section 8).

**Suggested changes, most useful first:**

1. Add a general material class, make `for:Laminate` a subclass, and let queries and rules use the general class.
2. Replace `for:gripper` with a property for any machine part.
3. Let profile points hold any quantities, so that force and time also fit.
4. Add a product, e.g. `prov:wasGeneratedBy` from the formed part to the step that made it.
5. Separate general steps from how a plant carries them out, so that two plants can share one workflow.

Changes 1, 2 and 3 also affect existing data, queries and the UI.
