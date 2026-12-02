---
type: task
id: TASK-SKRIPT-REP-0077
title: Adopt the shared progress bar and disabled icon button
repository: skriptoteket
owners:
  - kind: service
    id: skriptoteket
created: '2026-12-01'
status: done
closeout_review:
  record: inline
  status: approved
  reviewer: 'user'
  decided_at: '2026-12-01'
  approval_protocol: agent-planning:user-closure-gate
  approval_evidence: 'Olof waived independent review; the orchestrator accepted the real Exam staging walk plus the mounted transcript progress proof without enabling or paying for the audio lane.'
task_kind: repository
acceptance_criteria:
  - Adopt the released shared progress bar and disabled icon button with design-system sync, replacing the local conversion progress bar implementations without changing their status semantics.
backlog_document_profile: contract-derived
---

## Implementation Contract

Adopt the released shared progress bar and disabled icon button from the shared design package into Skriptoteket through `design-system sync`, replacing the local conversion progress bar implementations without changing their status semantics.

## Contract Inputs

- HuleEdu TASK-HULE-31-06-09 U07: the progress bar uses the green action colour and is built once in the shared design package, with a disabled state for the shared icon button; HuleEdu and Skriptoteket adopt both.
- EPIC-HULE-32 E1 (system components built once in the shared package and reused), E6 (each shared component adopted by HuleEdu and Skriptoteket in the same piece of work), and E8 (loading and processing indicator tiers).
- skill-repository `docs/reference/ref-skill-general-frontend-design-system-resource-package-contract.md`: Consumer Adoption through `design-system sync`, byte-identical adopted files, and the shared validator.
- Skriptoteket TASK-SKRIPT-REP-0076 as the structural example for a repository design-system adoption task.

## Core Vertical And Performance

The Exam workspace and transcript conversion render their existing determinate progress through the shared bar. Existing consumers of the shared icon button receive its disabled presentation from the same package release. Conversion status, labels, range and controls keep their current behavior.

## Validation

- `design-system sync` adopts the released package version and `pdm run design-system-validate` passes.
- Conversion surfaces show the same statuses as before through the shared components.
- `pdm run docs-validate` passes.

## Stop Conditions

- A conversion status the released shared components cannot express goes to the parent for a decision; stop and report.

## Decided Contract Terms

| ID  | Decided contract term                                                                                                             |
| --- | --------------------------------------------------------------------------------------------------------------------------------- |
| T1  | Green fill uses the existing pine/teal progress token; the task adds no colour.                                                   |
| T2  | Adoption runs only through `design-system sync` from the released package version; no hand copies and no status-semantics change. |
| T3  | The Exam workspace keeps its received/total range; transcript upload keeps its percent. The shared bar changes neither status.    |

## Closeout

- Synced `huleedu-integrated` 0.1.59; the shared control sources match the package byte for byte. `pdm run design-system-validate` and frontend typecheck passed.
- Staging `fcdc63e34` showed the Exam bar at 0, 4, 15, 21, 24 and 27 of 28 received AI responses in the existing pine/teal fill, then saved all 28 questions. Walk readings: HuleEdu retained session `01a230b3-f455-7904-9b11-fcb02288d5cc`, `evidence/walks/a8dad5c1-4427-46f8-bec5-87048cfc4b34/readings.md`.
- On staging the home audio card was unavailable. The direct audio route opened, but no staging-safe submission lane was established. The mounted transcript panel showed 42.4 out of 100 with adjacent `42 %` copy and no determinate bar during the server job. The orchestrator accepted that split proof on 1 Dec 2026; no audio was submitted. The two focused progress suites and the related transcript shell suite passed (21 tests).
