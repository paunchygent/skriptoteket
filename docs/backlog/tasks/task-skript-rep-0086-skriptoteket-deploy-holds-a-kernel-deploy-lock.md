---
type: task
id: TASK-SKRIPT-REP-0086
title: Skriptoteket deploy holds a kernel deploy lock
repository: skriptoteket
owners:
  - kind: service
    id: skriptoteket
created: '2026-12-05'
status: proposed
closeout_review:
  record: inline
  status: not_started
task_kind: repository
acceptance_criteria:
  - scripts/hemma_deploy_start.sh's detached deploy holds an exclusive flock on .artifacts/hemma-deploy.lock for its lifetime and writes no hemma-deploy-*.pid file, and the stale .artifacts/hemma-deploy-*.pid files are deleted; this lands with the skill-repository deploy-guard change.
backlog_document_profile: contract-derived
---

## Implementation Contract

Origin: HuleEdu story ST-HULE-09-04 (decision D18). Recorded finding: the launcher writes a pid file at `scripts/hemma_deploy_start.sh:159` and never removes it, so 154 stale `.artifacts/hemma-deploy-*.pid` files have built up, and on 2026-12-05 a reused PID made publish-main refuse. Have `scripts/hemma_deploy_start.sh`'s detached deploy hold an exclusive flock on `.artifacts/hemma-deploy.lock` for its lifetime and write no `hemma-deploy-*.pid` file, delete the stale `.artifacts/hemma-deploy-*.pid` files, landing with the skill-repository deploy-guard change.

## Contract Inputs

## Core Vertical And Performance

## Validation

## Stop Conditions

## Decided Contract Terms

| ID  | Decided contract term |
| --- | --------------------- |
