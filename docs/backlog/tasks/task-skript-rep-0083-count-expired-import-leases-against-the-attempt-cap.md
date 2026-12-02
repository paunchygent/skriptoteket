---
type: task
id: TASK-SKRIPT-REP-0083
title: Count expired import leases against the attempt cap
repository: skriptoteket
owners:
  - kind: service
    id: skriptoteket
created: '2026-12-02'
status: ready
lead_role: implementation-specialist
closeout_review:
  record: inline
  status: not_started
task_kind: repository
acceptance_criteria:
  - An expired import lease counts as an attempt and obeys the same cap as other retries.
  - A focused repository test proves an expired lease at the cap is not re-run.
backlog_document_profile: contract-derived
---

## Implementation Contract

Repair `claim_next_expired` in `src/skriptoteket/infrastructure/repositories/exam_answer_key_enrichment_jobs.py` so an expired Word/DigiExam import lease counts as an attempt and obeys the same `attempts < max_attempts` cap as the normal claim path. Only the expired-lease claim changes; the normal claim, heartbeat, and handler routing stay as they are.

## Contract Inputs

- `src/skriptoteket/infrastructure/repositories/exam_answer_key_enrichment_jobs.py:330-349` (normal claim filters `attempts < max_attempts` and increments `attempts`) and `:357-386` (`claim_next_expired` selects expired `RUNNING` leases with no attempt-cap filter and re-locks without incrementing `attempts`).
- `src/skriptoteket/application/curated_apps/handlers/exam_answer_key_enrichment_jobs.py:114-160` (`fail_next_expired` documents no retry, yet re-runs DigiExam/DOCX imports through `handle`).
- Parent repair assignment, 2 Dec 2026.

## Core Vertical And Performance

A crashed worker's expired import lease is fail-closed as one more attempt: jobs under the cap are retried once with an incremented attempt count, jobs at the cap are not re-run. No extra queries per claim beyond the existing serialized selection; no change to lease TTL handling.

## Validation

Focused repository test: seed an expired-lease job at the attempt cap and prove `claim_next_expired`/`fail_next_expired` does not re-run it; seed one below the cap and prove it is claimed exactly once with the attempt counted. Plus the repository's merge gates for the touched lane (lint, type-check, affected tests).

## Stop Conditions

Do not change the documented no-retry fail-close behavior for content-tags and workspace lanes. Do not alter handler routing or payloads. Report any required change outside the expired-lease attempt cap.

## Decided Contract Terms

| ID  | Decided contract term                                                                                                                               |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | The expired-lease claim applies the same `attempts < max_attempts` filter as the normal claim path.                                                 |
| D2  | Claiming an expired lease increments `attempts`, so the re-run is counted against the cap.                                                          |
| D3  | A focused repository test proves an expired lease at the cap is not re-run; a lease below the cap is claimed exactly once with the attempt counted. |
