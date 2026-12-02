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
  - Recovering an expired Word or DigiExam import lease below the cap counts one attempt.
  - A capped expired import ends as failed through its existing failure path without re-running the import.
  - Focused tests cover the attempt boundary for both import lanes.
backlog_document_profile: contract-derived
---

## Implementation Contract

Use the existing serialized `claim_next_expired` query to decide whether an expired Word or DigiExam import may retry. The claim reports whether the import had exhausted its attempts before the reclaim. Below the cap the claim counts one attempt; at the cap it grants a lease only to record the existing terminal failure. Use the actual claimed row's source kind, even when the caller does not specify a lane. The worker's lease recovery log reports the resulting status.

## Contract Inputs

- `src/skriptoteket/infrastructure/repositories/exam_answer_key_enrichment_jobs.py:330-349` (normal claim filters `attempts < max_attempts` and increments `attempts`) and `:357-386` (`claim_next_expired` selects expired `RUNNING` leases with no attempt-cap filter and re-locks without incrementing `attempts`).
- `src/skriptoteket/application/curated_apps/handlers/exam_answer_key_enrichment_jobs.py:114-160` (before this repair, `fail_next_expired` always sent an expired DigiExam import to terminal failure and always ran a Word fallback conversion).
- Parent repair assignment and decisions on terminal failure, import routing, and the worker log, 2 Dec 2026.

## Core Vertical And Performance

Below the cap, Word keeps its existing fallback conversion and DigiExam runs its normal import. At the cap, the import is not re-run; the teacher sees a failed import with the existing lease-expired message. The repository uses its existing locked selection and adds no queries or lease TTL changes.

## Validation

For both import lanes, use real PostgreSQL tests to claim a lease below the cap, verify that it counts exactly one attempt, and confirm a capped lease leaves the attempt count unchanged and cannot authorize a retry. Cover the expired-claim dispatcher so a capped import takes its existing failure path and the last allowed attempt still retries. Run affected tests, lint, type-check, and docs validation.

## Stop Conditions

Leave normal claims, heartbeat, lease TTL, external payloads, and workspace/content-tags fail-close behavior unchanged. Do not add a failure route. Report any required change outside the expired-lease attempt cap and its existing terminal failure paths.

## Decided Contract Terms

| ID  | Decided contract term                                                                                                                                                                                           |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | Only expired Word and DigiExam imports retry, and only when `attempts < max_attempts` before the claim.                                                                                                         |
| D2  | The locked claim increments `attempts` only for an import retry. Word uses its existing fallback conversion; DigiExam uses its normal import.                                                                   |
| D3  | At or above the cap, claim with a failure-only lease and do not increment `attempts`. The existing import failure path records `FAILED` with the existing lease-expired message and does not re-run the import. |
| D4  | Focused PostgreSQL and handler tests cover both sides of the cap and the last allowed attempt.                                                                                                                  |
| D5  | The existing worker warning describes lease recovery and includes the resulting status.                                                                                                                         |
