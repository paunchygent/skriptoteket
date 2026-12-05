---
type: task
id: TASK-SKRIPT-REP-0085
title: Skriptoteket uses the shared Hemma observability stack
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
  - Skriptoteket's compose.observability.yaml and scripts/obs_stack.py are removed, no Skriptoteket container reuses a shared observability container name on hule-network, and the shared Prometheus in HuleEdu scrapes Skriptoteket through a Skriptoteket scrape job.
backlog_document_profile: contract-derived
---

## Implementation Contract

Origin: HuleEdu story ST-HULE-09-04 (decision D08). Recorded finding OBS-RB-005: Skriptoteket's `compose.observability.yaml` (`name: skriptoteket-observability`) reuses shared observability container names (prometheus/jaeger/loki/promtail/grafana) on `hule-network`. Retire Skriptoteket's own observability stack by removing `compose.observability.yaml` and `scripts/obs_stack.py`, ensure no Skriptoteket container reuses a shared observability container name on `hule-network`, and have the shared Prometheus in HuleEdu scrape Skriptoteket through a Skriptoteket scrape job.

## Contract Inputs

## Core Vertical And Performance

## Validation

## Stop Conditions

## Decided Contract Terms

| ID  | Decided contract term |
| --- | --------------------- |
