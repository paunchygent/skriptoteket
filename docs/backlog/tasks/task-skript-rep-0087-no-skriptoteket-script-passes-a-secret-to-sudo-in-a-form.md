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
  - 'No script, pyproject command, compose file comment or runbook passes a secret to sudo in a form that sudo logs: each --preserve-env=<names> call starts agent-secrets with env -i HOME="$HOME" PATH="$PATH" and becomes sudo [-n] -E -H env -u DOCKER_HOST -u DOCKER_CONTEXT -u DOCKER_CONFIG <command>, the sudo command inherits only HOME, PATH and the intended variables, and one test fails when a script or a pyproject command uses --preserve-env= again.'
backlog_document_profile: contract-derived
---

## Implementation Contract

Cause: sudo 1.9.15p5 on Hemma writes the value of each variable named in `--preserve-env=<names>` to its log. For this reason the secret set of `skriptoteket-prod` is in `/var/log/auth.log`. The form comes from EPIC-SKILL-18 D8 and D18. Olof approved the work on 22 Dec 2026. HuleEdu makes the same change in TASK-HULE-REP-0366.

Each such call starts `agent-secrets` with `env -i HOME="$HOME" PATH="$PATH"` and becomes `sudo [-n] -E -H env -u DOCKER_HOST -u DOCKER_CONTEXT -u DOCKER_CONFIG <command>`. The sudo command inherits only HOME, PATH and the intended variables: the names in `AGENT_SECRETS_VARIABLES` for compose paths, and `BOOTSTRAP_SUPERUSER_EMAIL` and `BOOTSTRAP_SUPERUSER_PASSWORD` for the docker exec paths. Variables a command needs today stay as explicit assignments.

Files owned by this task:

- `pyproject.toml:528` (`hemma-seed-script-bank`).
- `scripts/hemma_deploy_start.sh` (starts the production worker through `env -i HOME="$HOME" PATH="$PATH"` before `agent-secrets`).
- `scripts/hemma_deploy_sanitized_env.sh` (single owner of `run_sanitized`).
- `scripts/hemma_deploy_and_verify_seating_export.sh:14` and `:87`.
- `scripts/hemma_deploy_and_verify_share_previews.sh:14`.
- `compose.observability.yaml:9` and `compose.secrets.observability.yaml:11` (usage comments).
- `docs/runbooks/run-skript-runbook-observability-overview.md:46`.
- `docs/runbooks/run-skript-runbook-home-server-operations-part-03.md:41`.
- `docs/runbooks/run-skript-runbook-user-and-local-role-management.md` (remove the password-in-argv examples).
- `tests/unit/scripts/test_operator_script_secrets.py` and `tests/unit/scripts/test_hemma_deploy_scripts_secrets.py`.
- `tests/unit/scripts/test_hemma_deploy_start_launcher.py`.

TASK-SKRIPT-REP-0072, 0073 and 0074 state the old form as a rule. This task supersedes that rule. Those task documents do not change.

## Contract Inputs

- The assignment of this task, approved by Olof on 22 Dec 2026. It gives the cause and the decided form.
- A search of the tracked files (`git grep`) on 22 Dec 2026 found the places above. Outside `docs/backlog` and `.codex`, it found no `sudo env NAME=value` call with a secret.

## Core Vertical And Performance

Core vertical: an operator runs a deploy script or `pdm run hemma-seed-script-bank` through `agent-secrets run`. The command receives the secrets, and the sudo log holds no secret value. No material performance concern.

## Validation

- `pdm run test tests/unit/scripts/test_operator_script_secrets.py tests/unit/scripts/test_hemma_deploy_scripts_secrets.py`.
- One test fails when a script or a `pyproject.toml` command uses `--preserve-env=`.
- `pdm run docs-validate`.
- No secret value enters code, tests, documents or output.

## Stop Conditions

- A call cannot use the decided form without a change to a secret value or to the Docker daemon that it reaches.
- A step needs a secret value in code, a test, a document or output.

## Decided Contract Terms

| ID  | Decided contract term                                                                                                                                                                                                                                                                                                                                                                                             |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D01 | Each `--preserve-env=<names>` call starts `agent-secrets` with `env -i HOME="$HOME" PATH="$PATH"` and becomes `sudo [-n] -E -H env -u DOCKER_HOST -u DOCKER_CONTEXT -u DOCKER_CONFIG <command>`. The sudo command inherits only HOME, PATH and the intended variables: `AGENT_SECRETS_VARIABLES` for compose paths, and `BOOTSTRAP_SUPERUSER_EMAIL` and `BOOTSTRAP_SUPERUSER_PASSWORD` for the docker exec paths. |
| D02 | HOME stays `/root` and each command reaches only the production Docker daemon.                                                                                                                                                                                                                                                                                                                                    |
| D03 | One test fails when a script or a pyproject command uses `--preserve-env=` again.                                                                                                                                                                                                                                                                                                                                 |
| D04 | The secrets keep their values.                                                                                                                                                                                                                                                                                                                                                                                    |
