---
type: task
id: TASK-SKRIPT-REP-0086
title: Skriptoteket deploy holds a kernel deploy lock
repository: skriptoteket
owners:
  - kind: service
    id: skriptoteket
created: '2026-12-05'
status: ready
closeout_review:
  record: inline
  status: approved
  reviewer: ruthless-reviewer
  decided_at: '2026-12-06T02:20:00Z'
  approval_protocol: user-decision:no-rereview
  approval_evidence: 'TASK-SKRIPT-REP-0086#closeout'
task_kind: repository
acceptance_criteria:
  - scripts/hemma_deploy_start.sh's detached deploy takes an exclusive non-blocking flock on .artifacts/hemma-deploy.lock, holds it for its lifetime and refuses a second deploy while it is held; Skriptoteket declares that lock as `hemma.deploy-lock` in `[tool.repository-governance]`; the launcher writes no hemma-deploy-*.pid file, every reader that checked a pid file tests the lock instead, the stale .artifacts/hemma-deploy-*.pid files are deleted; this lands with the skill-repository deploy-guard change.
backlog_document_profile: contract-derived
---

## Implementation Contract

Origin: HuleEdu story ST-HULE-09-04 (decisions D18, D19; term M05 as amended by HuleEdu plan row M08). Recorded finding: the launcher writes a pid file at `scripts/hemma_deploy_start.sh:159` and never removes it, so 154 stale `.artifacts/hemma-deploy-*.pid` files have built up, and on 2026-12-05 a reused PID made publish-main refuse.

Files owned by this task:

- `scripts/hemma_deploy_start.sh`: the remote heredoc's detached deploy takes an exclusive non-blocking `flock` on `.artifacts/hemma-deploy.lock` and holds the descriptor for the worker's lifetime; when the lock is already held the launcher refuses the second deploy with a non-zero exit and writes no run files. `pid_path` (:129), the pid write (:159), the `kill -0` handoff liveness check (:168) and the PID breadcrumbs (:178, :180) go away.
- `scripts/hemma_deploy_monitor.sh`: liveness moves from the pid file to the lock. The `pid_path` derivation (:86), its breadcrumb (:92), the `read_sidecar` supervisor-PID read (:155-165) and the `kill -0` poll (:167) are replaced by a non-blocking flock test on `.artifacts/hemma-deploy.lock`: a lock that cannot be taken without blocking means the deploy is alive. The `.exit` status file remains the sole deploy verdict.
- `pyproject.toml`: `[tool.repository-governance.hemma]` declares `deploy-lock = ".artifacts/hemma-deploy.lock"` so the skill-repository deploy guard finds the lock through `hemma.deploy-lock`.
- `tests/unit/scripts/test_hemma_deploy_start_launcher.py` and `tests/unit/scripts/test_hemma_deploy_monitor.py`: the pid-sidecar fixtures and expectations are replaced by lock assertions.
- Production checkout cleanup: every `.artifacts/hemma-deploy-*.pid` file under `/home/paunchygent/apps/skriptoteket/.artifacts` is deleted.

The change lands in the same window as skill-repository TASK-SKILL-REP-0796 (the guard reads `hemma.deploy-lock` and decides a deploy is running when a non-blocking flock fails) and HuleEdu TASK-HULE-09-04-14.

## Contract Inputs

- HuleEdu retained plan `evidence/planning/TASK-HULE-09-04-14/plan.md`, closed rows M03 (detached producers hold an exclusive flock on the lock their status names; liveness is a lock that cannot be taken without blocking; pid files and `kill -0` checks are removed), M04 (the deploy lock is taken without blocking before a run is reserved; while held the launcher exits non-zero and writes no run files), M07 (Skriptoteket declares `.artifacts/hemma-deploy.lock`, holds the flock, writes no pid file; the skill-repository guard reads `hemma.deploy-lock` from `[tool.repository-governance]`) and M08 (story M05 amended: each repository declares its deploy lock as `hemma.deploy-lock`; Skriptoteket's is `<repo>/.artifacts/hemma-deploy.lock`; the three changes land in one window).
- Story ST-HULE-09-04 terms D18, D19 and M05 (amended by HuleEdu plan row M08).
- Discovery in this repository: the launcher writes `.artifacts/hemma-deploy-<stamp>.pid` (`scripts/hemma_deploy_start.sh:129,159`) and checks it with `kill -0` (:168); the monitor reads that pid file (`scripts/hemma_deploy_monitor.sh:86,92,156`) and polls it with `kill -0` (:167); the unit tests fabricate and assert those pid files (`tests/unit/scripts/test_hemma_deploy_start_launcher.py:304-313`, `tests/unit/scripts/test_hemma_deploy_monitor.py:67-70,102`); 154 stale `.artifacts/hemma-deploy-*.pid` files sit in the production checkout's `.artifacts`.

## Core Vertical And Performance

Core vertical: `pdm run hemma-deploy` takes `.artifacts/hemma-deploy.lock` and runs the deploy; a second `pdm run hemma-deploy` is refused while the lock is held; the monitor reports the deploy alive while the lock is held and reports its recorded `.exit` status after release; the skill-repository publish and land guards refuse during the deploy through `hemma.deploy-lock`. No material performance concern.

## Validation

- `pdm run pytest tests/unit/scripts/test_hemma_deploy_start_launcher.py tests/unit/scripts/test_hemma_deploy_monitor.py`: the updated launcher test asserts no `hemma-deploy-*.pid` is written and a second launch is refused while the lock is held; the updated monitor test asserts a held lock reads as alive and a released lock with a published `.exit` completes with its recorded status.
- `pdm run docs-validate` on this contract.

## Stop Conditions

- A reader of the deploy pid files or `kill -0` liveness outside `scripts/hemma_deploy_start.sh`, `scripts/hemma_deploy_monitor.sh` and their unit tests.
- The skill-repository deploy-guard change (TASK-SKILL-REP-0796) or HuleEdu TASK-HULE-09-04-14 cannot land in the same window.

## Decided Contract Terms

| ID  | Decided contract term                                                                                                                                                                                                                                                                                                    |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| M03 | Liveness of the detached deploy is the exclusive flock it holds on `.artifacts/hemma-deploy.lock` for its lifetime; a reader treats a lock it cannot take without blocking as alive, and no `hemma-deploy-*.pid` file is written or read (HuleEdu plan row M03).                                                         |
| M04 | The launcher takes the deploy lock without blocking before it reserves a run; while the lock is held it refuses a second deploy with a non-zero exit and writes no run files (HuleEdu plan row M04).                                                                                                                     |
| M07 | Skriptoteket declares `deploy-lock = ".artifacts/hemma-deploy.lock"` under `[tool.repository-governance.hemma]` (the `hemma.deploy-lock` fact the skill-repository guard reads), holds the flock, writes no pid file and deletes the stale `.artifacts/hemma-deploy-*.pid` files (HuleEdu plan row M07).                 |
| M08 | Each repository declares its deploy lock as `hemma.deploy-lock` in `[tool.repository-governance]`; Skriptoteket's is `<repo>/.artifacts/hemma-deploy.lock`; the Skriptoteket launcher, HuleEdu deploy-lock and skill-repository deploy-guard changes land in one window (HuleEdu plan row M08, amending story term M05). |

## Closeout

- **Implementation:** `558f98c1d` makes the detached deploy hold an exclusive flock on `.artifacts/hemma-deploy.lock` and writes no `hemma-deploy-*.pid` file; the monitor tests the lock instead of the pid file. `1e439babf` takes the lock before the checkout sync.
- **Review:** one whole-task review, round 1, `ruthless-reviewer` on the registry route (HuleEdu retained evidence `evidence/reviews/TASK-HULE-09-04-14-round1-registry.md`). Findings: S1 (lock and `.artifacts` created before the git-root check), S2 (a probe error read as a live deploy), S3 (breadcrumb claimed the lock was held), and the Skriptoteket parts of H2 (worker inherited fd 9), H3 (run reserved after the sync) and H8 (lock opened with truncation).
- **Repairs:** `1b1798989` repairs all of them: the launcher refuses before side effects, the monitor probes the lock read-only, and fd 9 is bound to the waiting process.
- **Rereview:** none, by the user's decision. No reviewer approved `1b1798989`.
- **Pending for cutover:** the contract (M07, and the acceptance criterion) requires deleting the stale `.artifacts/hemma-deploy-*.pid` files under `/home/paunchygent/apps/skriptoteket/.artifacts`. This task's land and publish delete nothing on the host; the deletion stays pending for the cutover step, in the same window as skill-repository TASK-SKILL-REP-0796 and HuleEdu TASK-HULE-09-04-14.
