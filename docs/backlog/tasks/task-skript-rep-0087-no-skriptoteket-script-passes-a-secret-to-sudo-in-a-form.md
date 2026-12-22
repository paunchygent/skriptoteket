---
type: task
id: TASK-SKRIPT-REP-0087
title: No Skriptoteket script passes a secret to sudo in a form that sudo logs
repository: skriptoteket
owners:
  - kind: service
    id: skriptoteket
created: '2026-12-22'
status: proposed
closeout_review:
  record: inline
  status: not_started
task_kind: repository
acceptance_criteria:
  - 'No script, pyproject command, compose file comment or runbook passes a secret to sudo in a form that sudo logs: each --preserve-env=<names> call becomes sudo [-n] -E -H env -u DOCKER_HOST -u DOCKER_CONTEXT -u DOCKER_CONFIG <command>, and one test fails when a script or a pyproject command uses --preserve-env= again.'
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
