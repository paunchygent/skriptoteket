---
type: task
id: TASK-SKRIPT-REP-0078
title: Skriptoteket adopts the shared feedback components
repository: skriptoteket
owners:
  - kind: service
    id: skriptoteket
created: '2026-12-01'
status: in_progress
lead_role: implementation-specialist
closeout_review:
  record: inline
  status: not_required
  approval_protocol: agent-planning:user-closure-gate
  approval_evidence: 'Olof waived separate review on 1 Dec 2026: "No review. Land it." One reviewer covers story ST-HULE-32-02 after all three tasks.'
task_kind: repository
acceptance_criteria:
  - Every feedback job on the task's surfaces uses the shared component in its decided states.
backlog_document_profile: contract-derived
---

## Implementation Contract

Adopt the shared feedback components released by TASK-SKILL-REP-0762 on every Skriptoteket surface that shows
feedback: load failures, toasts, inline messages, save/draft status, loading indicators and the progress panel.
Skriptoteket's red message boxes become the load-failure line or SystemMessage; no local copy of a shared
feedback component remains.

## Contract Inputs

- HuleEdu ST-HULE-32-02 decided terms S01–S07 and its Contract Inputs (EPIC-HULE-32 E1, E5, E6, E7, E8, E10;
  Olof's Set 1 decisions of 1 Dec 2026).
- The shared package release from TASK-SKILL-REP-0762, including the TASK-SKILL-REP-0761 progress bar.

## Core Vertical And Performance

Every feedback job on Skriptoteket's surfaces renders through the shared component in its decided states.

## Validation

Focused tests of the adoption (each job renders the shared component in its decided states), plus a staging walk
of Skriptoteket showing each job's component in its states at desktop and phone.

## Stop Conditions

A decided term needs a backend change; stop and report.

## Decided Contract Terms

| ID  | Decided contract term                                                                                                                                                                                                                                                                                                                                                  |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| S01 | Set 1 per job: load failure = TeacherLoadFailed (a quiet line with a retry button, CJ button); toasts = the shared ToastHost with CJ placement; inline messages = the shared SystemMessage; save/draft status = CJSaveStatus; loading = the plain loading line adapted to the CJ style; progress = TranscriptProgressPanel adapted to the CJ style (Olof, 1 Dec 2026). |
| S02 | Toasts: success and info close after 5 s, warnings after 8 s, hover or focus pauses the timer, errors stay until closed, at most one action (E7).                                                                                                                                                                                                                      |
| S03 | SystemMessage: failure colour is the CJ/toast burgundy, it uses the toast's status glyph and the close glyph, is dismissible, carries at most one action, and does not close by itself (Olof, 1 Dec 2026).                                                                                                                                                             |
| S04 | Save status shows "Sparar…" and "Sparat" at every width, desktop included; conflict and failed save show through SystemMessage with one action (Olof, 1 Dec 2026).                                                                                                                                                                                                     |
| S05 | Loading: the shared busy button for quick actions; three moving dots after 300 ms with a short text naming what loads (e.g. "Laddar uppsatser") for longer loads; progress with named steps for processing (E8).                                                                                                                                                       |
| S06 | The progress panel uses 8 px corners, round step markers in the CJ style and the shared progress bar in --huleedu-action; repeated text lines go.                                                                                                                                                                                                                      |
| S07 | Skriptoteket's red message boxes become the load-failure line or SystemMessage; no product keeps a local copy of a shared feedback component.                                                                                                                                                                                                                          |
