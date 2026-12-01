---
type: task
id: TASK-SKRIPT-REP-0079
title: The staging runner image is labelled to survive cleanup and rebuilt when a test run finds it missing
repository: skriptoteket
owners:
  - kind: service
    id: skriptoteket
created: '2026-12-01'
status: ready
lead_role: implementation-specialist
closeout_review:
  record: inline
  status: not_started
task_kind: repository
acceptance_criteria:
  - The staging runner image carries the on-demand cleanup label and a staging test run builds a missing runner image first
backlog_document_profile: contract-derived
---

## Implementation Contract

Finding (1 Dec 2026, HuleEdu security orchestrator session): Skriptoteket test runs on Hemma staging failed because `skriptoteket-dev-runner:latest` was missing from the rootless staging Docker daemon. HuleEdu's staging image cleanup (`scripts/hemma/staging_image_cleanup_policy.py` in HuleEdu, run daily by `hemma-docker-cleanup.timer`) removes every image that no container references. The runner image is started on demand per test run, so it is never referenced at rest. HuleEdu TASK-HULE-REP-0277 makes the cleanup keep images that carry the label `huleedu.staging-cleanup.keep=on-demand`.

`scripts/hemma_dev.py`: `Lifecycle.build()` builds the web and runner images, but `Lifecycle.start()` and `reset()` never check that the runner image exists.

Outcome:

- **Label.** The staging runner build in `compose.hemma-dev.yaml` (`runner.build`) carries the label `huleedu.staging-cleanup.keep=on-demand`. The production build from `Dockerfile.runner` does not get the label.
- **Rebuild at staging start.** `Lifecycle.start()` (used by `reset()`) builds a missing runner image through the existing lifecycle build path for the runner only; the application never builds images. The on-demand label prevents removal while staging is up.

Non-goals: production images; the HuleEdu cleanup policy (TASK-HULE-REP-0277).

## Contract Inputs

Olof chose "Keep declared runner images" on 1 Dec 2026.

## Core Vertical And Performance

After a staging rebuild, the runner image carries the label, and HuleEdu's read-only cleanup plan keeps it. With the image removed, a staging test run builds it and runs.

## Validation

- Focused tests: the label is present in the staging build, and a missing image triggers the build at the test-run boundary.
- `pdm run check` runs once.

## Stop Conditions

- The label would reach the production image.

## Decided Contract Terms

| ID     | Decided contract term                                                                                                                                                                                 |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0079-1 | The on-demand label is `huleedu.staging-cleanup.keep=on-demand`, applied only to the staging runner build (orchestrator, 1 Dec 2026).                                                                 |
| 0079-2 | A missing runner image is built by the staging lifecycle start (and reset); the application never builds images. The on-demand label prevents removal while staging is up (orchestrator, 1 Dec 2026). |
