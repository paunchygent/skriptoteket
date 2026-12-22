"""Unit tests for the Hemma production deploy scripts' secrets wrapping.

Purpose:
    Prove that the workers started by scripts/hemma_deploy_start.sh
    (scripts/hemma_deploy_and_verify_*.sh) are fixed children: they take no
    re-entry switch, never sync the checkout or call agent-secrets, run their
    compose `up` and `build` paths with `sudo -E -H env -u DOCKER_*` and the
    compose.secrets.prod.yaml overlay, keep `exec` on the base file, take
    secrets from the set rather than `.env`, and read their configuration
    through the dotenv helper.

Relationships:
    - Exercises the real scripts in a sandboxed checkout with stubbed
      `agent-secrets`, `sudo`, `docker`, `git` and `pdm` executables that
      record argv and emulate `agent-secrets run` injection and
      `sudo env_reset`.
    - The launcher itself is covered in test_hemma_deploy_start_launcher.py.
"""

from __future__ import annotations

import os
import shlex
import subprocess
import sys
import tomllib
from pathlib import Path

import pytest

REPOSITORY_ROOT = Path(__file__).resolve().parents[3]
SCRIPTS = (
    "hemma_deploy_and_verify_seating_export.sh",
    "hemma_deploy_and_verify_share_previews.sh",
)
SUDO_SECRET_PREFIX = [
    "-E",
    "-H",
    "env",
    "-u",
    "DOCKER_HOST",
    "-u",
    "DOCKER_CONTEXT",
    "-u",
    "DOCKER_CONFIG",
]


def _write_stub(directory: Path, name: str, body: str) -> None:
    root = directory.parent
    log_variables = (
        f"CALLS={shlex.quote(str(root / 'calls.bin'))}\n"
        f"ENVLOG={shlex.quote(str(root / 'env.log'))}\n"
        f"SUDOENVLOG={shlex.quote(str(root / 'sudo-env.log'))}\n"
    )
    body = body.replace("#!/usr/bin/env bash\n", f"#!/usr/bin/env bash\n{log_variables}", 1)
    stub = directory / name
    stub.write_text(body, encoding="utf-8")
    stub.chmod(0o755)


def _prepare_sandbox(tmp_path: Path, script_name: str) -> tuple[Path, Path, Path]:
    """Copy the deploy script into a fake checkout with stub executables."""
    scripts_dir = tmp_path / "scripts"
    scripts_dir.mkdir()
    script = scripts_dir / script_name
    script.write_text((REPOSITORY_ROOT / "scripts" / script_name).read_text(encoding="utf-8"))
    for helper in ("hemma_deploy_config.py", "hemma_deploy_sanitized_env.sh"):
        (scripts_dir / helper).write_text(
            (REPOSITORY_ROOT / "scripts" / helper).read_text(encoding="utf-8"),
            encoding="utf-8",
        )

    keys_dir = tmp_path / "keys"
    keys_dir.mkdir()
    (keys_dir / "gateway-internal-identity-public-key.pem").write_text(
        "test-key\n", encoding="utf-8"
    )

    # .env keeps configuration, here with a quoted value and an inline
    # comment; decoy secret values prove the set wins.
    (tmp_path / ".env").write_text(
        "\n".join(
            [
                "BOOTSTRAP_SUPERUSER_EMAIL=admin@example.com",
                "SIR_CONVERT_A_LOT_V2_BASE_URL=https://convert.checkout.test",
                f'HULEEDU_INTERNAL_IDENTITY_PUBLIC_KEY_HOST_DIR="{keys_dir}" # shared config',
                "SECRET_KEY=dotenv-secret-key",
                "BOOTSTRAP_SUPERUSER_PASSWORD=dotenv-password",
                "SKRIPTOTEKET_DB_PASSWORD=dotenv-db-password",
                "",
            ]
        ),
        encoding="utf-8",
    )

    bin_dir = tmp_path / "bin"
    bin_dir.mkdir()
    calls = tmp_path / "calls.bin"
    env_log = tmp_path / "env.log"

    _write_stub(
        bin_dir,
        "agent-secrets",
        """#!/usr/bin/env bash
printf 'agent-secrets\\0' >>"$CALLS"
printf '%s\\0' "$@" >>"$CALLS"
printf '\\0' >>"$CALLS"
[[ "$1" == run ]] || exit 90
shift
set_name=""
while [[ $# -gt 0 && "$1" != "--" ]]; do
  if [[ "$1" == "--set" ]]; then set_name="$2"; shift 2; else shift; fi
done
[[ "$1" == "--" ]] && shift
[[ "$set_name" == "skriptoteket-prod" ]] || { echo "unexpected set: $set_name" >&2; exit 91; }
export BOOTSTRAP_SUPERUSER_PASSWORD=set-bootstrap-password
export EMAIL_SMTP_PASSWORD=set-smtp-password
export GRAFANA_ADMIN_PASSWORD=set-grafana-password
export HULEEDU_INTERNAL_API_KEY=set-huleedu-key
export SECRET_KEY=set-secret-key
export SIR_CONVERT_A_LOT_V2_API_KEY=set-sir-key
export SKRIPTOTEKET_DB_PASSWORD=set-db-password
export AGENT_SECRETS_VARIABLES="BOOTSTRAP_SUPERUSER_PASSWORD,EMAIL_SMTP_PASSWORD"
AGENT_SECRETS_VARIABLES+=",GRAFANA_ADMIN_PASSWORD,HULEEDU_INTERNAL_API_KEY"
AGENT_SECRETS_VARIABLES+=",SECRET_KEY,SIR_CONVERT_A_LOT_V2_API_KEY,SKRIPTOTEKET_DB_PASSWORD"
exec "$@"
""",
    )
    _write_stub(
        bin_dir,
        "sudo",
        """#!/usr/bin/env bash
printf 'sudo\\0' >>"$CALLS"
printf '%s\\0' "$@" >>"$CALLS"
printf '\\0' >>"$CALLS"
{
  printf 'NAMES=%s\\n' "$(compgen -e | sort | tr '\\n' ',')"
  printf 'COMPOSE_PROJECT_NAME=%s\\n' "${COMPOSE_PROJECT_NAME-<unset>}"
  printf 'DOCKER_TLS_VERIFY=%s\\n' "${DOCKER_TLS_VERIFY-<unset>}"
  printf 'DOCKER_CERT_PATH=%s\\n' "${DOCKER_CERT_PATH-<unset>}"
  printf 'SECRET_KEY=%s\\n' "${SECRET_KEY-<unset>}"
  printf 'SKRIPTOTEKET_DB_PASSWORD=%s\\n' "${SKRIPTOTEKET_DB_PASSWORD-<unset>}"
  printf 'BOOTSTRAP_SUPERUSER_PASSWORD=%s\\n' "${BOOTSTRAP_SUPERUSER_PASSWORD-<unset>}"
  printf -- '---\\n'
} >>"$SUDOENVLOG"
args=()
preserve_all=0
while [[ $# -gt 0 ]]; do
  case "$1" in
    -E) preserve_all=1; shift ;;
    -H) export HOME=/root; shift ;;
    -n) shift ;;
    --preserve-env=*)
      echo "sudo stub rejects --preserve-env: $1" >&2
      exit 92
      ;;
    *) args+=("$@"); break ;;
  esac
done
if [[ "$preserve_all" -eq 0 && -n "${AGENT_SECRETS_VARIABLES:-}" ]]; then
  for name in ${AGENT_SECRETS_VARIABLES//,/ }; do
    unset "$name"
  done
fi
unset AGENT_SECRETS_VARIABLES
exec "${args[@]}"
""",
    )
    _write_stub(
        bin_dir,
        "docker",
        """#!/usr/bin/env bash
printf 'docker\\0' >>"$CALLS"
printf '%s\\0' "$@" >>"$CALLS"
printf '\\0' >>"$CALLS"
printf 'SECRET_KEY=%s SKRIPTOTEKET_DB_PASSWORD=%s'\
' BOOTSTRAP_SUPERUSER_PASSWORD=%s BOOTSTRAP_SUPERUSER_EMAIL=%s\\n' \
  "${SECRET_KEY-<unset>}" "${SKRIPTOTEKET_DB_PASSWORD-<unset>}" \
  "${BOOTSTRAP_SUPERUSER_PASSWORD-<unset>}" "${BOOTSTRAP_SUPERUSER_EMAIL-<unset>}" >>"$ENVLOG"
exit 0
""",
    )
    _write_stub(
        bin_dir,
        "git",
        """#!/usr/bin/env bash
printf 'git\\0' >>"$CALLS"
printf '%s\\0' "$@" >>"$CALLS"
printf '\\0' >>"$CALLS"
exit 0
""",
    )
    _write_stub(
        bin_dir,
        "pdm",
        f"""#!/usr/bin/env bash
[[ "$1" == run && "$2" == python ]] || exit 93
shift 2
exec {sys.executable} "$@"
""",
    )
    return script, calls, env_log


def _calls(log: Path) -> list[list[str]]:
    entries: list[list[str]] = []
    current: list[str] = []
    for chunk in log.read_bytes().split(b"\0"):
        if chunk:
            current.append(chunk.decode("utf-8"))
        elif current:
            entries.append(current)
            current = []
    return entries


def _run_script(
    script: Path,
    tmp_path: Path,
    calls: Path,
    env_log: Path,
    extra_env: dict[str, str] | None = None,
    argv: list[str] | None = None,
    clean_entry: bool = False,
) -> subprocess.CompletedProcess[str]:
    """Run the worker as the launcher does, under the stub production set."""
    env = {key: value for key, value in os.environ.items() if key != "AGENT_SECRETS_VARIABLES"}
    env["PATH"] = f"{tmp_path / 'bin'}:{env['PATH']}"
    env["CALLS"] = str(calls)
    env["ENVLOG"] = str(env_log)
    env["SUDOENVLOG"] = str(tmp_path / "sudo-env.log")
    if extra_env:
        env.update(extra_env)
    command = argv or [
        "agent-secrets",
        "run",
        "--set",
        "skriptoteket-prod",
        "--",
        "bash",
        str(script),
    ]
    if clean_entry and argv is None:
        home = tmp_path / "home"
        home.mkdir(exist_ok=True)
        command = [
            "env",
            "-i",
            f"HOME={home}",
            f"PATH={env['PATH']}",
            *command,
        ]
    return subprocess.run(
        command,
        check=False,
        cwd=tmp_path,
        env=env,
        capture_output=True,
        text=True,
    )


def _compose_files(call: list[str]) -> list[str]:
    return [call[index + 1] for index, part in enumerate(call[:-1]) if part == "-f"]


@pytest.mark.parametrize("script_name", SCRIPTS)
def test_deploy_runs_through_agent_secrets_and_passes_overlay_only_to_creating_paths(
    tmp_path: Path, script_name: str
) -> None:
    script, calls_log, env_log = _prepare_sandbox(tmp_path, script_name)

    result = _run_script(script, tmp_path, calls_log, env_log)

    assert result.returncode == 0, result.stderr
    calls = _calls(calls_log)

    # Only the launcher-equivalent call; the worker never re-enters or syncs.
    assert [call for call in calls if call[0] == "agent-secrets"] == [
        ["agent-secrets", "run", "--set", "skriptoteket-prod", "--", "bash", str(script)]
    ]
    assert not [call for call in calls if call[0] == "git"]

    docker_calls = [call[1:] for call in calls if call[0] == "docker"]
    sudo_calls = [call[1:] for call in calls if call[0] == "sudo"]

    creating = [call for call in docker_calls if any(verb in call for verb in ("up", "build"))]
    assert creating, "expected at least one compose up/build call"
    for call in creating:
        assert _compose_files(call) == ["compose.prod.yaml", "compose.secrets.prod.yaml"]

    exec_compose = [
        call for call in docker_calls if call[:2] == ["compose", "-f"] and "exec" in call
    ]
    assert exec_compose, "expected at least one compose exec call"
    for call in exec_compose:
        assert _compose_files(call) == ["compose.prod.yaml"]

    # sudo ran the overlay paths with -E -H env -u DOCKER_* carrying the whole
    # set and explicit non-secret compose assignments, and env_reset dropped the
    # set for base-file paths.
    secret_sudo_calls = [
        call
        for call in sudo_calls
        if call[: len(SUDO_SECRET_PREFIX)] == SUDO_SECRET_PREFIX
        and "docker" in call[len(SUDO_SECRET_PREFIX) :]
        and "compose" in call[len(SUDO_SECRET_PREFIX) :]
    ]
    assert secret_sudo_calls
    for call in secret_sudo_calls:
        assert "DOCKER_BUILDKIT=1" in call
        assert "COMPOSE_DOCKER_CLI_BUILD=1" in call
    env_lines = env_log.read_text(encoding="utf-8").splitlines()
    assert len(env_lines) == len(docker_calls)
    for call, env_line in zip(docker_calls, env_lines, strict=True):
        # The scratch .env holds dotenv-* decoys for both names; the value the
        # stub agent-secrets injects overwrites them, so the decoys never reach
        # docker and the set value wins on the overlay paths.
        assert "dotenv" not in env_line
        if "compose.secrets.prod.yaml" in call:
            assert "SECRET_KEY=set-secret-key" in env_line
            assert "SKRIPTOTEKET_DB_PASSWORD=set-db-password" in env_line
        elif "compose" in call:
            assert "SECRET_KEY=<unset>" in env_line


@pytest.mark.parametrize("script_name", SCRIPTS)
def test_worker_refuses_reentry_switch_under_inherited_marker(
    tmp_path: Path, script_name: str
) -> None:
    """A worker takes no re-entry switch.

    Opened directly with the old `--deploy-phase` switch and an inherited
    AGENT_SECRETS_VARIABLES, it stops before any sudo or docker call.
    """
    script, calls_log, env_log = _prepare_sandbox(tmp_path, script_name)

    result = _run_script(
        script,
        tmp_path,
        calls_log,
        env_log,
        extra_env={"AGENT_SECRETS_VARIABLES": "SOME_OTHER_SET_VARIABLE"},
        argv=["bash", str(script), "--deploy-phase"],
    )

    assert result.returncode == 2
    assert not calls_log.exists()


@pytest.mark.parametrize("script_name", SCRIPTS)
def test_worker_never_syncs_or_acquires_secrets_itself(script_name: str) -> None:
    text = (REPOSITORY_ROOT / "scripts" / script_name).read_text(encoding="utf-8")
    for forbidden in ("--deploy-phase", "git pull", "git fetch", "agent-secrets"):
        assert forbidden not in text


def _sudo_env_entries(path: Path) -> list[dict[str, str]]:
    entries: list[dict[str, str]] = []
    for block in path.read_text(encoding="utf-8").split("---\n"):
        fields = {
            key: value
            for line in block.strip().splitlines()
            if "=" in line
            for key, value in [line.split("=", 1)]
        }
        if fields:
            entries.append(fields)
    return entries


@pytest.mark.parametrize("script_name", SCRIPTS)
def test_caller_compose_and_docker_tls_variables_do_not_reach_sudo_and_secrets_do(
    tmp_path: Path, script_name: str
) -> None:
    script, calls_log, env_log = _prepare_sandbox(tmp_path, script_name)

    result = _run_script(
        script,
        tmp_path,
        calls_log,
        env_log,
        extra_env={
            "COMPOSE_PROJECT_NAME": "caller-project",
            "DOCKER_TLS_VERIFY": "1",
            "DOCKER_CERT_PATH": "/caller/certs",
        },
    )

    assert result.returncode == 0, result.stderr
    entries = _sudo_env_entries(tmp_path / "sudo-env.log")
    assert entries
    for entry in entries:
        assert entry["COMPOSE_PROJECT_NAME"] == "<unset>"
        assert entry["DOCKER_TLS_VERIFY"] == "<unset>"
        assert entry["DOCKER_CERT_PATH"] == "<unset>"
        names = set(entry["NAMES"].strip(",").split(","))
        assert "COMPOSE_PROJECT_NAME" not in names
        assert "DOCKER_TLS_VERIFY" not in names
        assert "DOCKER_CERT_PATH" not in names

    secret_entries = [
        entry for entry in entries if entry["SKRIPTOTEKET_DB_PASSWORD"] == "set-db-password"
    ]
    assert secret_entries
    assert all(entry["SECRET_KEY"] == "set-secret-key" for entry in secret_entries)

    smoke_entries = [
        entry
        for entry in entries
        if entry["BOOTSTRAP_SUPERUSER_PASSWORD"] == "set-bootstrap-password"
        and entry["SECRET_KEY"] == "<unset>"
    ]
    if script_name == "hemma_deploy_and_verify_seating_export.sh":
        assert len(smoke_entries) == 1
        smoke_names = set(smoke_entries[0]["NAMES"].strip(",").split(","))
        assert smoke_names <= {
            "HOME",
            "PATH",
            "BOOTSTRAP_SUPERUSER_EMAIL",
            "BOOTSTRAP_SUPERUSER_PASSWORD",
            "PWD",
            "SHLVL",
        }
    else:
        assert smoke_entries == []


def test_seating_export_smoke_passes_bootstrap_password_by_name(tmp_path: Path) -> None:
    script, calls_log, env_log = _prepare_sandbox(
        tmp_path, "hemma_deploy_and_verify_seating_export.sh"
    )

    result = _run_script(script, tmp_path, calls_log, env_log)

    assert result.returncode == 0, result.stderr
    calls = _calls(calls_log)

    docker_calls = [call[1:] for call in calls if call[0] == "docker"]
    docker_exec = [call for call in docker_calls if call[:1] == ["exec"]]
    assert len(docker_exec) == 1
    exec_call = docker_exec[0]
    # The variable is handed to docker by name only; no argv element carries
    # the value.
    assert "-e" in exec_call
    assert "BOOTSTRAP_SUPERUSER_PASSWORD" in exec_call
    assert "BOOTSTRAP_SUPERUSER_EMAIL" in exec_call
    assert not any(part.startswith("BOOTSTRAP_SUPERUSER_PASSWORD=") for part in exec_call)
    assert "set-bootstrap-password" not in exec_call

    # sudo -E carried the variables through env_reset, so `docker exec -e NAME`
    # resolves them from the caller's environment.
    sudo_exec = [
        call
        for call in calls
        if call[0] == "sudo"
        and any(
            call[index] == "docker" and call[index + 1] == "exec" for index in range(len(call) - 1)
        )
    ]
    assert len(sudo_exec) == 1
    assert sudo_exec[0][1 : 1 + len(SUDO_SECRET_PREFIX)] == SUDO_SECRET_PREFIX
    assert sudo_exec[0][1 + len(SUDO_SECRET_PREFIX)] == "docker"

    env_lines = env_log.read_text(encoding="utf-8").splitlines()
    exec_index = next(i for i, call in enumerate(docker_calls) if call[:1] == ["exec"])
    assert "BOOTSTRAP_SUPERUSER_PASSWORD=set-bootstrap-password" in env_lines[exec_index]
    assert "BOOTSTRAP_SUPERUSER_EMAIL=admin@example.com" in env_lines[exec_index]
    assert not any("dotenv" in part for call in calls for part in call)


@pytest.mark.parametrize("script_name", SCRIPTS)
def test_deploy_start_clean_entry_uses_checkout_converter_url_and_key_dir(
    tmp_path: Path, script_name: str
) -> None:
    script, calls_log, env_log = _prepare_sandbox(tmp_path, script_name)

    result = _run_script(
        script,
        tmp_path,
        calls_log,
        env_log,
        extra_env={
            "SIR_CONVERT_A_LOT_V2_BASE_URL": "https://caller.example",
            "HULEEDU_INTERNAL_IDENTITY_PUBLIC_KEY_HOST_DIR": "/caller/keys",
        },
        clean_entry=True,
    )

    assert result.returncode == 0, result.stderr
    calls = _calls(calls_log)
    compose_secret_calls = [
        call[1:] for call in calls if call[0] == "sudo" and "compose.secrets.prod.yaml" in call
    ]
    assert compose_secret_calls
    checkout_keys_dir = tmp_path / "keys"
    for call in compose_secret_calls:
        if script_name == "hemma_deploy_and_verify_seating_export.sh":
            assert "SIR_CONVERT_A_LOT_V2_BASE_URL=https://convert.checkout.test" in call
        assert f"HULEEDU_INTERNAL_IDENTITY_PUBLIC_KEY_HOST_DIR={checkout_keys_dir}" in call
        assert not any("caller.example" in part for part in call)
        assert not any("/caller/keys" in part for part in call)


def test_no_script_or_pyproject_command_uses_preserve_env() -> None:
    offenders: list[str] = []
    for path in sorted((REPOSITORY_ROOT / "scripts").rglob("*")):
        if not path.is_file() or "__pycache__" in path.parts:
            continue
        try:
            text = path.read_text(encoding="utf-8")
        except UnicodeDecodeError:
            continue
        if "--preserve-env=" in text:
            offenders.append(str(path.relative_to(REPOSITORY_ROOT)))

    scripts = tomllib.loads((REPOSITORY_ROOT / "pyproject.toml").read_text(encoding="utf-8"))[
        "tool"
    ]["pdm"]["scripts"]
    if "--preserve-env=" in repr(scripts):
        offenders.append("pyproject.toml:tool.pdm.scripts")

    assert offenders == []
