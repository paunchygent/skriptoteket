---
type: task
id: TASK-SKRIPT-REP-0076
title: Skriptoteket's frontend takes every style value from a semantic role
repository: skriptoteket
owners:
  - kind: service
    id: skriptoteket
created: '2026-12-01'
status: ready
closeout_review:
  record: inline
  status: not_started
task_kind: repository
lead_role: implementation-specialist
acceptance_criteria:
  - Every rule set in Skriptoteket's inventory uses the role the reference assigns, or is a listed one-off or exempt surface, and the raw-value check passes.
  - A staging walk shows every changed screen at the three canonical sizes; screens that shift go to Olof.
backlog_document_profile: contract-derived
---

## Implementation Contract

Refactor Skriptoteket `frontend/apps/skriptoteket/src` (excluding the shared package copies listed in its `design-system-map.json`) to the role set Olof approved on 1 Dec 2026 for HuleEdu ST-HULE-32-01, recorded in HuleEdu `docs/reference/ref-hule-general-semantic-style-role-set-for-huleedu-and-skriptoteket.md`. Every rule set takes the role of its function as the reference maps it.

Work that uses roles already in the installed package runs first: delete the dead selectors the reference lists after one grep confirms no dynamic class builds them; snap on-scale raw CSS spacing to `--huleedu-space-*` and off-scale spacing to the nearest step; move each wrong-role use to the role the reference names, where that role exists today; set radii, shadows and borders to their roles.

When the huleedu-integrated release from skill-repository TASK-SKILL-REP-0744 is out, adopt it and move the remaining rule sets to the new roles, replacing Tailwind default-scale and bracket utilities with the role-named utilities from the shared bridge: the small uppercase drawer headers to `caps-label`; the script editor, classroom planner and dense tool primitives to the dense roles, with chips and small buttons on `workbench-control` and row titles on `list-item-title-dense`; the selected-row bars to `selected-marker-width`. List Skriptoteket's one-offs and exempt surfaces (the flunk-out frenzy game and the planner phone seat map) in its design-system map, and pass the raw-value check.

## Contract Inputs

- HuleEdu ST-HULE-32-01 terms S1–S13 and the approved role-set reference above with its inventory files.
- skill-repository TASK-SKILL-REP-0744 (package release with the new roles, the bridge utilities and the raw-value check).

## Core Vertical And Performance

Each screen renders from role tokens only; no runtime cost changes.

## Validation

- Every rule set in Skriptoteket's inventory uses the role the reference assigns, or is a listed one-off or exempt surface, and the raw-value check passes.
- A staging walk shows every changed screen at the three canonical sizes; screens that shift go to Olof.
- Focused specs and type checks for the changed components pass.

## Stop Conditions

- A rule set whose function the reference does not cover goes to the parent for a decision.

## Decided Contract Terms

| ID  | Decided contract term                                                                                                                        |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| T1  | Roles and values are the approved ST-HULE-32-01 set; the task adds no role and changes no value.                                             |
| T2  | Work on existing roles starts before the package release; new roles and bridge utilities are adopted only from the released package version. |
| T3  | One-offs and exempt surfaces are listed in Skriptoteket's design-system map.                                                                 |
