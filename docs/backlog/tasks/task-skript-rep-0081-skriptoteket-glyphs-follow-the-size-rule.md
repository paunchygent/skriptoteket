---
type: task
id: TASK-SKRIPT-REP-0081
title: Skriptoteket glyphs follow the size rule
repository: skriptoteket
owners:
  - kind: service
    id: skriptoteket
created: '2026-12-02'
status: ready
lead_role: implementation-specialist
closeout_review:
  record: inline
  status: not_required
  approval_protocol: agent-planning:user-closure-gate
  approval_evidence: 'Olof, 1-2 Dec 2026: "No review. Land it."; one reviewer per story; no separate walk step.'
task_kind: repository
acceptance_criteria:
  - Every interactive glyph in frontend/apps/skriptoteket/src renders 16 px or 20 px per HuleEdu story ST-HULE-32-04 term S01, through the shared tokens.
  - size props and local CSS that set other glyph sizes are removed or point at the two tokens.
  - Skriptoteket adopts the package release from TASK-SKILL-REP-0769.
backlog_document_profile: contract-derived
---

## Implementation Contract

Part of HuleEdu story ST-HULE-32-04 (Glyph size follows the control in HuleEdu and Skriptoteket). Olof's rule of 2 Dec 2026: glyph size follows the control that holds it: 16 px (--huleedu-workbench-icon-size) in compact 28 px controls, on buttons with text and for status glyphs in rows; 20 px (--huleedu-navigation-icon-size) in 44 px icon actions, headers, navigation, messages and toasts; drop zones and empty states may show a larger illustration glyph; no other size, and no glyph size in the product's own CSS.
The inventory of 2 Dec 2026 counted 291 UiGlyph tags: 10 px (2), 12 px (14), 13 px (3), 14 px (63), 15 px (4), 16 px (145), 18 px (4), 20 px (47), 24 px (3), 32 px (1), 36 px (1), parent-filling (3), dynamic 14/16 (1), mostly set by the size prop, plus CSS rules in examWorkspace.css (.xw-tool 16, .xw-cmd 20, .xw-pop\_\_ok 18), klassrumskartan-responsive-workspace.css:39-42 (14) and Tailwind h-3/h-4/h-5/h-6 classes; the Icon\*.vue components (IconLink2 14, IconLock 13) also size glyphs. Each glyph takes the size of its control's role. The 32 px upload drop-zone glyph (ExamWorkspaceOpenDrawer.vue:229) and the 36 px tutorial play glyph (TutorialClipDialog.vue:252) count as illustrations and stay; the catalogue bookmark glyphs that fill their parent follow their control. UiDenseSpinner sizes are out of scope.

## Contract Inputs

ST-HULE-32-04 terms S01-S03; package release from TASK-SKILL-REP-0769.

## Core Vertical And Performance

Dense workspace toolbars and rows show 16 px glyphs; 44 px icon actions, headers and navigation show 20 px.

## Validation

Focused component tests of the changed components; no separate walk (Olof, 2 Dec 2026).

## Stop Conditions

A glyph whose control role is unclear: stop and report it to the parent with file:line.

## Decided Contract Terms

| ID | Decided contract term |
| D1 | Every interactive Skriptoteket glyph is 16 px or 20 px per ST-HULE-32-04 S01, through the shared tokens. |
| D2 | size props, Tailwind sizes and local CSS that set other glyph sizes are removed or point at the two tokens. |
| D3 | The 32 px drop-zone and 36 px play illustrations keep their size. |
| D4 | Skriptoteket adopts the TASK-SKILL-REP-0769 package release. |
