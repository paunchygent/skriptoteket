---
type: task
id: TASK-SKRIPT-REP-0078
title: Skriptoteket adopts the shared feedback components
repository: skriptoteket
owners:
  - kind: service
    id: skriptoteket
created: '2026-12-01'
status: done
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

## Closeout

- Adopted the shared feedback components in Skriptoteket, then synced released `huleedu-integrated` 0.1.62. The exam header uses `retryable=false` for refused saves. An unrecognized 422 shows `Ändringarna kunde inte sparas.` without a retry action or another toast; known refusal reasons and automatic retry on store failures are unchanged. The phone notice has a reserved slot, and desktop keeps one 60 px header row with the full detail in the tooltip and accessible name.
- The seven messages that cannot be closed are the editor draft lock, exam edit lease, exam file notice, home dashboard failure, transcript cancellation state, planner guest notice, and missing safety-data sheet notice. These stay visible while their conditions hold.
- The 0.1.62 focused run passed 469 tests in 63 files (two todo). The subsequent refusal and layout repair passed 16 refusal/history tests and six header tests. Typecheck, frontend lint, and design-system validation passed.
- Desktop and phone walk evidence is in retained session `01a23229-d336-72b7-aa93-7aa6a2a12c28`, `evidence/walks/94cafd1e-ed57-43f8-93d7-8b3608966520/walk-record.md`. The repaired exam state and editor messages were walked on `52acdbc4d`. The disabled staging audio lane and the editor fixture without a prior version used the approved mounted transcript and compare checks instead of live proof for those states.
- A store failure immediately after a negative-points refusal leaves the earlier refusal visible until a store succeeds. The existing autosave precedence was left unchanged.
- Olof waived separate task review on 1 Dec 2026: “No review. Land it.” One reviewer covers story ST-HULE-32-02 after all three tasks.
