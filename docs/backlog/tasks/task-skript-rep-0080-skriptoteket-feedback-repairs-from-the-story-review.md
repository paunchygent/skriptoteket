---
type: task
id: TASK-SKRIPT-REP-0080
title: Skriptoteket feedback repairs from the story review
repository: skriptoteket
owners:
  - kind: service
    id: skriptoteket
created: '2026-12-02'
status: done
lead_role: implementation-specialist
closeout_review:
  record: inline
  status: not_required
  approval_protocol: agent-planning:user-closure-gate
  approval_evidence: 'Olof, 1 Dec 2026: one reviewer per story; the story review of ST-HULE-32-02 found these findings; repaired medium findings are admitted without rereview.'
task_kind: repository
acceptance_criteria:
  - Retrying a failed profile course change resends the value the teacher tried to save, not the rolled-back one.
  - The exam workspace desktop toolbar uses the shared compact notice mode and no longer restyles the inside of shared feedback components.
  - Unreadable-exam drawer rows offer Download and Remove, without Försök igen.
  - Skriptoteket adopts package 0.1.63.
backlog_document_profile: contract-derived
---

## Implementation Contract

The story review of ST-HULE-32-02 (HuleEdu .orchestration/context/sessions/01a230b3-f455-7904-9b11-fcb02288d5cc/evidence/reviews/29681fe3-d123-47e6-8276-6684208a5bb8/review.md, findings F5-F7) found three adoption gaps.
F5: ProfileExamCourses.vue lines 131-146 and 195-200: after a failed save the component restores the last saved list, and Retry calls save() on that restored list, so it reports Sparat although the change was never saved (S04). Keep the rollback, keep the attempted value as the retry target, resend it and apply it on success. A new edit replaces the retry target. A refusal that a retry cannot fix offers no retry.
F6: ExamWorkspaceHeader.vue lines 390-404 restyle the inside of UiSaveStatus and SystemMessage to fit the 60 px desktop toolbar (S07). Olof decided on 2 Dec 2026 that the notice stays on one line in the toolbar, truncated with the full text in the tooltip. Use the compact mode of package 0.1.63 (TASK-SKILL-REP-0768) and remove the local restyling; placement styles stay on the app wrapper. The phone layout with its permanent status row and the accepted non-retryable refusal stay unchanged.
F7: ExamWorkspaceFileNotice.vue lines 79-90 and ExamWorkspaceUnreadableFiles.vue lines 48-52 and 76-81: Försök igen on a drawer row only refetches the list (S03). Drawer rows keep Download and Remove and drop Retry; the deep-link retry that reopens the requested exam stays.

## Contract Inputs

Story ST-HULE-32-02 terms S03, S04, S07; the review record above; Olof's decision of 2 Dec 2026; package 0.1.63.

## Core Vertical And Performance

Profile course removal -> failed save -> rollback -> Retry -> the removal is sent -> Sparat and the list shows the removal.

## Validation

Run focused component tests for each change, including an assertion on the profile retry payload, and the governed merge check. Olof waived the separate staging walk on 2 Dec 2026: “No separate walk step: just push to prod.”

## Stop Conditions

The unit needs anything outside this contract, including a third-party API, option, flag or default the work order does not state; stop and report the gap to the parent.

## Decided Contract Terms

| ID  | Decided contract term                                                                                                                                                     |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | Retry of a failed profile course change resends the attempted value and applies it on success; a new edit replaces it; a non-retryable refusal offers no retry (S04).     |
| D2  | The desktop exam toolbar uses the shared compact notice mode, one line with full text in the tooltip, and restyles no shared component internals (Olof, 2 Dec 2026; S07). |
| D3  | Unreadable-exam drawer rows offer Download and Remove without Retry; the deep-link retry stays (S03).                                                                     |
| D4  | Skriptoteket adopts package 0.1.63.                                                                                                                                       |

## Closeout

- Profile Retry resends the attempted value, updates the list after success and is absent for a non-retryable refusal. The unreadable-exam drawer offers Download and Remove; deep links still retry opening the exam.
- The exam toolbar uses the shared compact notice from package 0.1.63 on desktop, with the full reason in the tooltip. The phone notice stays in its reserved row. The package was synced from skill-repository commit `0ef5a576b`.
- Passed 61 focused tests across eight files, including the exact retry payload, desktop and phone component behavior, and the deep-link retry. The design-system validator passed. No staging walk was run, per the decision above.
