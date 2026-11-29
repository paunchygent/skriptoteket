---
type: task
id: TASK-SKRIPT-REP-0075
title: Timing tests stay out of pdm run check
repository: skriptoteket
owners:
  - kind: service
    id: skriptoteket
created: '2026-11-29'
status: done
closeout_review:
  record: inline
  status: approved
  reviewer: ruthless-reviewer
  decided_at: '2026-11-29'
  approval_protocol: agent-overseer:approved-review-closeout
  approval_evidence: Review 10ccea76 approved ce7adc3c4..920b64838 with no material findings (D0-D2 pass, rendered settings byte-identical, no further elapsed-time assertions); retained under skriptoteket .orchestration/context/sessions/01a2254c-04f1-72aa-85fe-c805df41b6f6/evidence/reviews/task-skript-rep-0075-ruthless-code-review.md.
task_kind: repository
acceptance_criteria:
  - The backend test producer that `pdm run check` runs deselects tests marked `timing`; `test_one_step_store_with_one_hundred_retained_picture_steps_is_fast` carries the marker; `pdm run test-timing` runs it.
backlog_document_profile: contract-derived
---

## Implementation Contract

User decision (Olof, 29 Nov 2026): `pdm run check` runs no timing test in any repository. A test that asserts an
upper wall-clock bound fails on a loaded host, so it never belongs in an automatic check. skill-repository applies
the same decision in TASK-SKILL-REP-0723.

`test_one_step_store_with_one_hundred_retained_picture_steps_is_fast`
(`tests/unit/application/curated_apps/handlers/test_exam_workspace_one_save_model.py:291`) asserts `elapsed < 0.3`
seconds and runs in the `backend-test` producer that `pdm run check` uses.

Outcome (D1): a `timing` marker is registered in `[tool.repository-governance.tooling]` markers (and the generated
pytest settings). The `backend-test` producer's `-m` expression becomes
`not (financial or slow or docker or simulation or timing)`. A script `test-timing` runs
`python -m scripts.run_pytest_with_native_libs -m timing`; pdm appends the caller's targets.

Outcome (D2): every backend test that asserts an upper wall-clock bound carries `@pytest.mark.timing`; today that
is the test named above. A test that waits for an outcome under a deadline stays unmarked.

## Contract Inputs

- `pyproject.toml`: `[tool.repository-governance.tooling]` markers, the `backend-test` producer, `[tool.pdm.scripts]`.
- `tests/unit/application/curated_apps/handlers/test_exam_workspace_one_save_model.py`.

## Core Vertical And Performance

`pdm run check` on a change to that test file deselects the marked test; `pdm run test-timing <file>` runs it.

## Validation

- `pdm run pytest <file>` with the producer's `-m` expression deselects the marked test; `pdm run test-timing <file>`
  runs it.

## Stop Conditions

- None beyond the decided terms.

## Decided Contract Terms

| ID  | Decided contract term                                                                                     |
| --- | --------------------------------------------------------------------------------------------------------- |
| D0  | User decision (Olof, 29 Nov 2026): `pdm run check` runs no timing test in any repository.                 |
| D1  | `timing` marker registered; `backend-test` excludes `timing`; `test-timing` runs timing tests on request. |
| D2  | Every backend test that asserts an upper wall-clock bound carries `@pytest.mark.timing`.                  |

## Closeout

61399b0dc registers `timing`, adds it to the `backend-test` exclusion, adds `test-timing` and marks the test;
920b64838 updates the execution-policy test. `test-timing` carries no `-n 0`: tests/conftest.py refuses a serial run
without `--serial-reason`. `pdm run check` passed at 920b64838.
