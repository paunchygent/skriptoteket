---
type: task
id: TASK-SKRIPT-REP-0082
title: Repair Skriptoteket glyph sizing and dropdown option ownership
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
  approval_evidence: '2 Dec 2026: the parent confirmed that shared F1 was approved on rereview (ruthless-reviewer 987cdfeb) and admitted F5 and F6 on their repair commits without another story rereview. Land locally without a walk or push.'
task_kind: repository
acceptance_criteria:
  - Labelled shell and exam workspace controls use the 16 px workbench token; the existing glyph-only faces use the 20 px navigation token.
  - One named component owns dropdown option editing; the gap popover preserves anchoring, close routing and its public events.
  - Skriptoteket adopts shared design package 0.1.66 and lets it size the theme trigger.
backlog_document_profile: contract-derived
---

## Implementation Contract

Repair only Skriptoteket's admitted findings from the ST-HULE-32-04 story review. F5: size glyphs in `ShellBarButton`, `.xw-cmd` and the four labelled question actions at their existing owners, following the existing responsive word visibility. F6: move the dropdown option workflow and markup out of `ExamWorkspaceGapPopover` without changing interactions, commit timing, focus order or payloads. F1: sync release 0.1.66 once the parent confirms publication and remove any consumer CSS that only sizes the trigger; preserve alignment.

## Contract Inputs

ST-HULE-32-04 S01; independent review `859da85c-1318-446b-89ed-129eb23a68b0`, findings F5, F6 and consumer F1; parent repair assignment, 2 Dec 2026.

## Core Vertical And Performance

Commands switch glyph tokens with the existing word visibility. A teacher can open a dropdown gap, type and edit options, and close it with the same focus and patches as before.

## Validation

Run focused component tests for the assigned findings, plus frontend lint, type-check and build on the combined head. No separate walk. Land locally; do not push.

## Stop Conditions

Do not start F1 adoption before the parent confirms publication. Report any required change outside the admitted findings.

## Decided Contract Terms

| ID  | Decided contract term                                                                                                                                                 |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | F5: use the workbench token with visible words and keep the navigation token on the existing glyph-only faces. Do not add a size tier or per-button caller overrides. |
| D2  | F6: extract a single named option editor and leave anchor positioning and the external event contract with the popover. Preserve focus and commit behavior.           |
| D3  | F1: adopt shared design package 0.1.66 after publication; remove only redundant consumer trigger sizing, not alignment.                                               |
| D4  | Use focused tests and merge gates, with no separate walk; land locally without pushing.                                                                               |

## Closeout

- `e6a814aee` assigns the workbench token to labelled shell and exam workspace controls and keeps the navigation token where labels are hidden. `ExamWorkspaceGapDropdownOptions` owns the option markup and editing; the gap popover still owns anchoring, close routing, and the public events.
- `8fefa5dcc` adopts design package 0.1.66 from skill-repository commit `c94d04bd31a53387b7bca0965af36b2ca1f388af`. Neither Skriptoteket header overrode the shared trigger size, so there was no consumer sizing rule to remove.
- Passed 85 focused component tests (22 glyph-control, 47 gap-popover, 16 header-consumer), the design-system validator, frontend lint, type-check, and build. The responsive token choices were checked by tracing the CSS; no browser walk was run.
