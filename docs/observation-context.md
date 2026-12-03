# Observation context: process workflow and measurement setup

This note records a modelling decision. It replaces the earlier approach, where every logged channel had its own
observation activity in the workflow. Examples refer to run aplus-37
(`#70F1.1_Aplus_Laminataufbau_37_20260401_142533`).

## 1. The problem with observation activities in the workflow

Data is only understandable and reusable beyond its project with its context: what happened around the step in which
it was generated. The first model expressed this by putting one `wild:AtomicActivity` per channel into the workflow,
next to the process step it belongs to (`pressAndObserve` = `pressing` ‖ `observeP_Kav` ‖ …). That works
technically, but it says more than we mean and costs more than it gives:

- **It mixes up when data was recorded with when it matters.** The logger records every channel for the whole run
  (0–181.82 s for aplus-37). Putting T O into `heatAndObserveIct` doesn't describe when T O was recorded. It's a
  judgment that the reading is meaningful during heating; outside heating the pyrometer sees the empty oven.
- **Control flow claims something false.** A parallel composite means "fork, run both, join". Pressing doesn't wait for
  the cavity-pressure observation, and the observation neither uses nor produces anything the process needs.
- **Two models are merged into one.** The workflow describes the *process* (what happens to the material, with its
  parameters). The channels describe the *measurement setup* (what is watched, where). Because they are merged, adding
  sensors changed the workflow: `workflow-ict.ttl` needed `Ict` copies of composites (`manufactureAndObserveIct`,
  `heatAndObserveIct`) only because its channels differed, not its forming process.
- **It scales with channels, not with the process.** There is one activity per channel, wrapper composites exist only to
  hold observations, and each new sensor means a new workflow version.

## 2. The idea: three separate parts, joined at query time

After a run there is one time series per channel, each covering the whole workflow instance. The job is to connect
these series to the process context: workflow instance, activity instances and parameter values. This needs three
parts, and none of them requires observation activities in the workflow:

| Part | Question it answers | Where it lives | Changes when |
| --- | --- | --- | --- |
| **Process** | What happened, in which order, with which parameters? | Workflow model (prospective) and its instances with `prov:used` settings (retrospective) | The process changes |
| **Time** | When did each step of this run start and end? | `prov:startedAtTime` / `prov:endedAtTime` on the activity instances (given) | Every run |
| **Place** | Where is the sensor, what does it observe, and during which steps does that mean something? | Sensor and channel description (measurement setup), separate from the workflow | Sensors are moved, added or removed |

Joined together:

1. **The time slice** comes from the activity instance: the readings of a channel between its start and end.
   Interval relations (during, overlaps, contains) between an observation and the activity instances are
   **computed** from times, not asserted, so they are right for each run, even when a run deviates from the plan.
2. **The physical relevance** comes from the sensor: being active at the same time doesn't mean being at the place of
   interest. The top pyrometer records during pressing too, but it then observes the empty oven, not the laminate.
3. **The process context** comes from the activity instance: the parameter values it used, the machine that ran it,
   the laminate it worked on.

Together these give the full view: for any step of any run, retrieve the right sensor readings and the right time slice,
and see the settings that applied.

## 3. Sketch

Measurement setup, stated once per channel (type level, valid for every run with this setup):

```turtle
channel:topPyrometer a sosa:Sensor ;
    sosa:isHostedBy  machine:oven ;                    # where it physically is
    sosa:observes    property:laminateTopSurfaceTemperature ;
    vpd:hasRelevanceDuringActivity activity:heating .              # where that place is the place of interest

channel:pKav a sosa:Sensor ;
    sosa:isHostedBy  machine:press ;
    sosa:observes    property:cavityPressure ;
    vpd:hasRelevanceDuringActivity activity:pressing .
```

Run level (retrospective):

```turtle
<…/instance/aplus-37#heating> wild:activityInstanceOf activity:heating ;
    prov:startedAtTime "2026-04-01T14:22:48.34+02:00"^^xsd:dateTime ;
    prov:endedAtTime   "2026-04-01T14:23:58.66+02:00"^^xsd:dateTime ;
    prov:used <…/instance/aplus-37#setting-targetLaminateTemperatureTop> .

observation:aplus-37-23-T_O-obs a sosa:Observation ;
    sosa:madeBySensor channel:topPyrometer ;
    sosa:hasFeatureOfInterest <…/laminate/aplus-37#it> ;
    sosa:hasResult dossier:aplus-37-23-T_O-ds ;
    prov:startedAtTime "2026-04-01T14:22:31.18+02:00"^^xsd:dateTime ;   # whole recording
    prov:endedAtTime   "2026-04-01T14:25:33+02:00"^^xsd:dateTime .
```

The meaningful slice of T O in aplus-37 is then a query: the instance of the activity the sensor is
`vpd:hasRelevanceDuringActivity` in this run, cut to its times. If needed, slices can be materialised as datasets with
`prov:wasDerivedFrom` the channel and a link to the activity instance (a "step slice"), but they are
derived, not modelled by hand.

## 4. Meaning of `vpd:hasRelevanceDuringActivity`

`channel:X vpd:hasRelevanceDuringActivity activity:A` says: when there is data from sensor X, the interesting time
slice is the time between `prov:startedAtTime` and `prov:endedAtTime` of an instance of activity A, in the same
workflow instance.

- **Subject:** a sensor (channel). **Object:** a `wild:Activity` of the workflow model, not an activity instance. The
  name says *Activity* to make that explicit.
- **Stated once** per sensor, not per run. Every run whose data comes from the sensor inherits it.
- **Several values** are allowed, and the object can be a long step (gripper forces: `activity:gripping`, 7.52–168.26 s
  in aplus-37).
- **Relevant to what?** To what the sensor is there to observe (`sosa:observes`, the feature of interest of its
  observations). A sensor has one such purpose; readings outside the slice exist (the top pyrometer sees the empty
  oven during pressing) but are not what the sensor is for. A qualified node (sensor + activity + feature of interest)
  is not needed.
- **Attached to the sensor**, not to a deployment. Sensors are not moved to observe something else: between campaigns
  sensors are removed or new ones are added, and a new sensor gets a new URI. Which runs a sensor took part in follows
  from its observations (`sosa:madeBySensor`).

## 5. Location vs. relevance

`vpd:hasRelevanceDuringActivity` is a shortcut. The underlying facts are:

- where the sensor is (`sosa:isHostedBy` oven, press, gripper frame), and
- where the laminate is during each step (in the oven during heating, in the press during pressing, held by the grippers
  from gripping until release).

Relevance follows from both: a sensor observes the laminate while the laminate is at the sensor's place. As long as
material location per step is not modelled, `vpd:hasRelevanceDuringActivity` states the result directly. It can point to a
composite or to several steps where a sensor travels with the material: the gripper forces are meaningful for the whole
gripping span (7.52–168.26 s), across move, heating, move and pressing.

## 6. When an observation *is* an activity

An observation belongs in the workflow when it is a real process step: it takes time or resources, someone does it,
or its result decides what happens next. `inspection` (scan of the formed part) is one; a manual thickness
measurement or a temperature check that releases the transfer would be others. A passive logger running alongside the
process is not.

## 7. Consequences for this folder

- Both workflow models are process-only; the 45 channel observation activities and the observe wrappers are gone.
  Two models remain because there are two setups whose *processes* differ: in `data/stamp-forming/ict/workflow-ict.ttl` (the KI-FOR
  campaign runs) the laminate is removed from the grippers and then photographed once; in `data/stamp-forming/fofa/workflow.ttl` (the FoFa
  in-frame demonstrator) it stays in the frame and a camera scans it from four angles. That difference,
  not the sensors, is what the `Ict` suffix marks now.
- The channel observations in `vpd.ttl` drop `wild:activityInstanceOf` / `wild:inWorkflowInstance` and get
  `sosa:madeBySensor` (and `sosa:hasFeatureOfInterest` where known) instead.
- One measurement-setup file per setup describes its sensors (host machine, observed property,
  `vpd:hasRelevanceDuringActivity`): `data/stamp-forming/ict/systems.ttl` for ICT, `data/stamp-forming/fofa/systems-inframe.ttl` for the FoFa demonstrator.
- Step times are given: every activity instance has `prov:startedAtTime` and `prov:endedAtTime`. Slicing a channel
  needs nothing else.
- CQs served (`docs/competency-questions.md`): CQ2 (step times), CQ6 (sensor, machine, property and feature of a
  dataset), CQ7 (time slice, settings and laminate of a dataset), CQ8 (datasets and settings of a step), CQ9 (finding
  datasets by context).

## 8. Open

- `vpd:` and `for:` are provisional; their terms are declared in `data/vpd-ap/vocabulary.ttl` and `data/stamp-forming/vocabulary-stamp-forming.ttl`. `vpd:hasRelevanceDuringActivity` could later be
  derived from sensor host and material location.
- Whether a channel is a `sosa:Sensor` or a channel of a sensor (`ssn:System` with subsystems) is undecided.
- Controller outputs (Zone, Leistung) and setpoints (`T O/U soll`) are not sensor readings and need their own pattern
  (`sosa:Actuation` or plan values).
