---
type: task
id: TASK-SKRIPT-REP-0075
title: Timing tests stay out of pdm run check
repository: skriptoteket
owners:
  - kind: service
    id: skriptoteket
created: '2026-11-29'
status: proposed
closeout_review:
  record: inline
  status: not_started
task_kind: repository
acceptance_criteria:
  - The backend test producer that `pdm run check` runs deselects tests marked `timing`; `test_one_step_store_with_one_hundred_retained_picture_steps_is_fast` carries the marker; `pdm run test-timing` runs it.
backlog_document_profile: contract-derived
---

## Implementation Contract

## Contract Inputs

## Core Vertical And Performance

## Validation

## Stop Conditions

## Decided Contract Terms

| ID  | Decided contract term |
| --- | --------------------- |
