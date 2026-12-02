---
type: task
id: TASK-SKRIPT-REP-0084
title: Report deploy completion from the deploy exit status
repository: skriptoteket
owners:
  - kind: service
    id: skriptoteket
created: '2026-12-02'
status: done
lead_role: implementation-specialist
closeout_review:
  record: inline
  status: approved
  reviewer: ruthless-reviewer
  decided_at: '2026-12-02T11:29:05Z'
  approval_protocol: agent-overseer:approved-review-closeout
  approval_evidence: 'TASK-SKRIPT-REP-0084#closeout'
task_kind: repository
acceptance_criteria:
  - The monitor exits 0 when the deploy succeeds and non-zero when it fails, using the deploy's own exit status (pid/exit file).
  - A focused test on a short fake deploy log proves both exit paths.
backlog_document_profile: contract-derived
---

## Implementation Contract

Repair the Hemma deploy monitor lane so it terminates on deploy completion. `scripts/hemma_deploy_monitor.sh` replays milestone lines then blocks forever in `tail -n 0 -F <log> | grep ...` with no exit condition: it never inspects the pid file the launcher writes (`scripts/hemma_deploy_start.sh:127-135`), and the deploy worker (`scripts/hemma_deploy_and_verify_seating_export.sh:97`) ends with `Seating export deploy/readiness gate passed.` without writing any completion marker. Evidence from 2 Dec 2026: `pdm run hemma-deploy-monitor -- .artifacts/hemma-deploy-20261202-091757.log` kept running for over an hour after pid 16559 had exited and the log had ended with the gate-passed line. Change only the monitor lane (and the launcher/worker handshake it needs so the deploy records its own exit status, e.g. a pid/exit file); deploy steps, milestone text, and secrets handling stay as they are.

## Contract Inputs

- `scripts/hemma_deploy_monitor.sh:81-88` (filter pattern plus the never-ending `tail -F | grep`; no pid-file or exit-status check).
- `scripts/hemma_deploy_start.sh:127-135` (launcher writes the pid file, records no exit status).
- `scripts/hemma_deploy_and_verify_seating_export.sh:97` (final `Seating export deploy/readiness gate passed.` line matches the monitor's `passed\.` pattern for display only; nothing signals completion).
- `.artifacts/hemma-deploy-20261202-091757.log` / `.pid` (pid 16559 exited, log ends at the gate-passed line).
- Parent repair assignment, 2 Dec 2026.

## Core Vertical And Performance

An operator runs one monitor command against a deploy log and gets a terminal verdict: exit 0 on deploy success, non-zero on deploy failure, derived from the deploy's own exit status rather than log-pattern heuristics. Polling, if any, is bounded and short-interval; the monitor adds no load to the deploy itself.

## Validation

Focused test with a short fake deploy log: prove the monitor exits 0 for a successful deploy and non-zero for a failed one, using the pid/exit-file handshake. Plus shell lint (`shellcheck` if configured, otherwise `bash -n`) on the touched scripts.

## Stop Conditions

Do not change deploy steps, milestone wording, or the `agent-secrets run --set skriptoteket-prod` launch boundary. Do not add a second log format; the raw remote log stays authoritative. Report any required change outside the monitor completion handshake.

## Decided Contract Terms

| ID  | Decided contract term                                                                                      |
| --- | ---------------------------------------------------------------------------------------------------------- |
| D1  | Completion is derived from the deploy's own exit status via the pid/exit file, not from matching log text. |
| D2  | The monitor exits 0 on deploy success and non-zero on deploy failure.                                      |
| D3  | A focused test on a short fake deploy log proves both exit paths without running a real deploy.            |

## Closeout

- **Initial review:** `ruthless-reviewer` (`6d973ea0-5599-474e-af88-7483c57c49a6`) returned `changes_requested` on `3da94fb34` at 2026-12-02 11:22:52 UTC. The high finding was that SSH omits the empty log argument, so the monitor aborted instead of selecting the newest log and reporting its status. The medium finding was that an early worker failure made the launcher return the deploy result and suppress its handoff details.
- **Repairs:** `a413824cb` makes the monitor's log argument optional on the remote side and tests newest-log selection without a positional log. The launcher reports handoff success if the supervisor is live or has published an exit file, without reading the deploy result. The runbook distinguishes the best-effort log display from the recorded result. The parent admitted the launcher repair and runbook update on this commit.
- **Rereview:** `ruthless-reviewer` (`734d15d5-f3af-41e2-86d0-a2afed80fd95`) returned `approved` for the high repair on `a413824cb` at 2026-12-02 11:29:05 UTC. The reviewer used loopback OpenSSH to verify newest-log selection and exit codes `0` and `37` with the same `passed.` log line. The parent approved local landing.
- **Validation:** 28 focused monitor, launcher and secrets-boundary tests passed. ShellCheck and scoped docs validation passed. No production deploy ran.
