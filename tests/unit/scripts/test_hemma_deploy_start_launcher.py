"""Unit tests for the Hemma deploy launcher scripts/hemma_deploy_start.sh.

Purpose:
    Prove that the launcher accepts only its two named modes and no checkout
    selector, always targets the fixed production checkout, syncs it to
    origin/main, and opens the mode's worker under
    `agent-secrets run --set skriptoteket-prod` only when the checkout is its
    own Git root, HEAD equals the fetched main and the worker is tracked.
    Every refusal happens before agent-secrets is called.

Relationships:
    - Runs the real launcher with stubbed `ssh` and `agent-secrets`
      executables that record argv. The ssh stub maps the fixed production
      path to a synthetic checkout cloned from a local origin, and a `git`
      stub records argv and runs the real git there.
    - The workers' own secrets handling is covered in
      test_hemma_deploy_scripts_secrets.py.
"""

from __future__ import annotations

import os
import shutil
import signal
import subprocess
import time
from collections.abc import Callable
from pathlib import Path

import pytest

REPOSITORY_ROOT = Path(__file__).resolve().parents[3]
PRODUCTION_CHECKOUT = "/home/paunchygent/apps/skriptoteket"
SCRIPTS = (
    "hemma_deploy_and_verify_seating_export.sh",
    "hemma_deploy_and_verify_share_previews.sh",
)
GIT_IDENTITY = {
    "GIT_AUTHOR_NAME": "test",
    "GIT_AUTHOR_EMAIL": "test@example.invalid",
    "GIT_COMMITTER_NAME": "test",
    "GIT_COMMITTER_EMAIL": "test@example.invalid",
    "GIT_CONFIG_GLOBAL": os.devnull,
    "GIT_CONFIG_NOSYSTEM": "1",
}


def _write_stub(directory: Path, name: str, body: str) -> None:
    stub = directory / name
    stub.write_text(body, encoding="utf-8")
    stub.chmod(0o755)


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


def _git(cwd: Path, *args: str) -> None:
    subprocess.run(
        ["git", *args],
        cwd=cwd,
        env={**os.environ, **GIT_IDENTITY},
        check=True,
        capture_output=True,
    )


def _make_checkout(tmp_path: Path, *, tracked: tuple[str, ...], branch: str) -> Path:
    """Create an origin with the tracked workers and a clone of it, with every
    worker file present in the clone (untracked ones only on disk). Tracked
    workers exit promptly with $HEMMA_DEPLOY_FAKE_EXIT only when that variable
    is set; otherwise they sleep so the existing handoff coverage is unchanged."""
    origin = tmp_path / "origin"
    origin.mkdir()
    _git(origin, "init", "-q", "-b", "main")
    (origin / "scripts").mkdir()
    for script_name in SCRIPTS:
        if script_name in tracked:
            (origin / "scripts" / script_name).write_text(
                "#!/usr/bin/env bash\n"
                f'printf "worker\\0{script_name}\\0\\0" >>"$CALLS"\n'
                'if [[ -n "${HEMMA_DEPLOY_FAKE_EXIT:-}" ]]; then\n'
                '  exit "$HEMMA_DEPLOY_FAKE_EXIT"\n'
                "fi\n"
                "sleep 2\n",
                encoding="utf-8",
            )
    (origin / "README").write_text("origin\n", encoding="utf-8")
    _git(origin, "add", ".")
    _git(origin, "commit", "-q", "-m", "workers")
    checkout = tmp_path / "remote"
    _git(tmp_path, "clone", "-q", str(origin), str(checkout))
    for script_name in SCRIPTS:
        if script_name not in tracked:
            (checkout / "scripts" / script_name).write_text(
                f'#!/usr/bin/env bash\nprintf "worker\\0{script_name}\\0\\0" >>"$CALLS"\n',
                encoding="utf-8",
            )
    if branch != "main":
        _git(checkout, "checkout", "-q", "-b", branch)
    return checkout


def _run_launcher(
    tmp_path: Path,
    *args: str,
    remote_branch: str = "main",
    tracked: tuple[str, ...] = SCRIPTS,
    ssh_target: Callable[[Path], Path] | None = None,
    ahead_of_origin: bool = False,
    extra_env: dict[str, str] | None = None,
    checkout: Path | None = None,
) -> tuple[subprocess.CompletedProcess[str], list[list[str]], Path]:
    """Run hemma_deploy_start.sh with ssh mapping the fixed production path to
    a synthetic checkout (or to `ssh_target` inside it). A caller-built
    `checkout` is used as-is so the test can arrange its .artifacts first."""
    if checkout is None:
        checkout = _make_checkout(tmp_path, tracked=tracked, branch=remote_branch)
    if ahead_of_origin:
        (checkout / "local.txt").write_text("local\n", encoding="utf-8")
        _git(checkout, "add", "local.txt")
        _git(checkout, "commit", "-q", "-m", "local commit")
    target = checkout if ssh_target is None else ssh_target(checkout)
    bin_dir = tmp_path / "bin"
    bin_dir.mkdir()
    calls_log = tmp_path / "calls.bin"
    calls_log.touch()
    real_git = shutil.which("git")
    assert real_git is not None
    record = (
        "#!/usr/bin/env bash\nprintf '{name}\\0' >>\"$CALLS\"\n"
        'printf \'%s\\0\' "$@" >>"$CALLS"\nprintf \'\\0\' >>"$CALLS"\n'
    )
    _write_stub(
        bin_dir,
        "ssh",
        record.format(name="ssh")
        + 'shift\n[[ "$1" == "/bin/bash" && "$2" == "-s" && "$3" == "--" ]] || exit 92\n'
        f'shift 3\n[[ "$1" == "{PRODUCTION_CHECKOUT}" ]] || exit 93\n'
        'shift\nexec bash -s -- "$SSH_TARGET" "$@"\n',
    )
    _write_stub(bin_dir, "git", record.format(name="git") + f'exec "{real_git}" "$@"\n')
    _write_stub(
        bin_dir, "agent-secrets", record.format(name="agent-secrets") + 'shift 4\nexec "$@"\n'
    )

    env = {key: value for key, value in os.environ.items() if key != "AGENT_SECRETS_VARIABLES"}
    env.update(GIT_IDENTITY)
    env["PATH"] = f"{bin_dir}:{env['PATH']}"
    env["CALLS"] = str(calls_log)
    env["SSH_TARGET"] = str(target)
    # The removed override must be ignored: the ssh stub exits 93 on any other path.
    env["SKRIPTOTEKET_HEMMA_REPO_DIR"] = str(tmp_path / "elsewhere")
    if extra_env:
        env.update(extra_env)
    result = subprocess.run(
        [
            "bash",
            str(REPOSITORY_ROOT / "scripts" / "hemma_deploy_start.sh"),
            "--host",
            "unused",
            *args,
        ],
        check=False,
        cwd=tmp_path,
        env=env,
        capture_output=True,
        text=True,
    )
    return result, _calls(calls_log), checkout


@pytest.mark.parametrize("remote_branch", ["main", "task-branch"])
@pytest.mark.parametrize(
    ("mode_args", "script_name"),
    [
        ((), "hemma_deploy_and_verify_seating_export.sh"),
        (("--mode", "seating-export"), "hemma_deploy_and_verify_seating_export.sh"),
        (("--mode", "share-previews"), "hemma_deploy_and_verify_share_previews.sh"),
    ],
)
def test_start_script_syncs_then_opens_tracked_worker_at_git_root_under_production_set(
    tmp_path: Path, remote_branch: str, mode_args: tuple[str, ...], script_name: str
) -> None:
    """The launcher fast-forwards origin/main in the fixed checkout and then
    starts the mode's tracked worker from the Git root under the production
    set."""
    result, calls, checkout = _run_launcher(tmp_path, *mode_args, remote_branch=remote_branch)

    assert result.returncode == 0, result.stderr + result.stdout
    ssh_call = next(call for call in calls if call[0] == "ssh")
    assert ssh_call[5] == PRODUCTION_CHECKOUT
    fetch_index = next(i for i, call in enumerate(calls) if call[:2] == ["git", "fetch"])
    pull_index = next(i for i, call in enumerate(calls) if call[:3] == ["git", "pull", "--ff-only"])
    agent_index = next(i for i, call in enumerate(calls) if call[0] == "agent-secrets")
    worker_index = next(i for i, call in enumerate(calls) if call[0] == "worker")
    assert fetch_index < pull_index < agent_index < worker_index
    assert calls[agent_index][1:] == [
        "run",
        "--set",
        "skriptoteket-prod",
        "--",
        "/bin/bash",
        str(checkout.resolve() / "scripts" / script_name),
    ]
    assert calls[worker_index] == ["worker", script_name]
    if remote_branch != "main":
        checkout_index = next(
            i for i, call in enumerate(calls) if call[:3] == ["git", "checkout", "main"]
        )
        assert checkout_index < fetch_index


@pytest.mark.parametrize(
    "args",
    [
        ("--mode", "rollback"),
        ("--mode", "scripts/hemma_deploy_and_verify_share_previews.sh"),
        ("--mode", "/tmp/old_worker.sh"),
        ("--mode",),
        ("--script", "scripts/hemma_deploy_and_verify_share_previews.sh"),
        ("--repo-dir", f"{PRODUCTION_CHECKOUT}/saved-tree"),
    ],
)
def test_start_script_refuses_anything_but_named_modes_before_ssh(
    tmp_path: Path, args: tuple[str, ...]
) -> None:
    """Only the two named modes select a worker: an unknown mode, a path, the
    removed --script option and the removed --repo-dir option exit 1 before
    ssh or any store lookup."""
    result, calls, _ = _run_launcher(tmp_path, *args)

    assert result.returncode == 1
    assert "Unknown" in result.stderr
    assert calls == []


def test_start_script_refuses_main_ahead_of_fetched_origin(tmp_path: Path) -> None:
    """A local main with commits origin lacks does not deploy."""
    result, calls, _ = _run_launcher(tmp_path, ahead_of_origin=True)

    assert result.returncode == 1
    assert "differs from the fetched origin/main" in result.stderr
    assert not any(call[0] in {"agent-secrets", "worker"} for call in calls)


def test_start_script_refuses_untracked_worker(tmp_path: Path) -> None:
    """A worker file present on disk but not tracked at the synced revision
    does not receive the production set."""
    result, calls, _ = _run_launcher(tmp_path, "--mode", "share-previews", tracked=(SCRIPTS[0],))

    assert result.returncode == 1
    assert "is not tracked" in result.stderr
    assert not any(call[0] in {"agent-secrets", "worker"} for call in calls)


def test_start_script_refuses_checkout_that_is_not_its_git_root(tmp_path: Path) -> None:
    """If the fixed path resolves to a directory inside another repository,
    the launcher refuses instead of syncing and using the enclosing one."""
    result, calls, _ = _run_launcher(tmp_path, ssh_target=lambda checkout: checkout / "scripts")

    assert result.returncode == 1
    assert "is not the root of its Git worktree" in result.stderr
    assert not any(call[:2] in (["git", "fetch"], ["git", "pull"]) for call in calls)
    assert not any(call[0] in {"agent-secrets", "worker"} for call in calls)


@pytest.mark.parametrize(("fake_exit", "recorded_exit"), [("0", "0\n"), ("37", "37\n")])
def test_start_script_publishes_worker_exit_status_before_supervisor_exit(
    tmp_path: Path, fake_exit: str, recorded_exit: str
) -> None:
    """The detached wrapper records the fake worker's own exit status as the
    canonical decimal in the same-stem .exit file, available when the launcher
    itself exits, alongside the raw .log sidecar and no .pid file. The
    launcher reports handoff only: it exits 0 with the log/lock/monitor
    breadcrumbs whether the fast worker recorded success or failure; the
    recorded .exit stays the deploy verdict the monitor reads."""
    result, calls, checkout = _run_launcher(
        tmp_path, extra_env={"HEMMA_DEPLOY_FAKE_EXIT": fake_exit}
    )

    assert result.returncode == 0, result.stderr + result.stdout
    assert "Detached Hemma deploy handoff succeeded." in result.stdout
    assert "Remote log:" in result.stdout
    assert "Deploy lock held:" in result.stdout
    assert "Monitor command:" in result.stdout
    agent_index = next(i for i, call in enumerate(calls) if call[0] == "agent-secrets")
    worker_index = next(i for i, call in enumerate(calls) if call[0] == "worker")
    assert agent_index < worker_index
    assert calls[agent_index][1:] == [
        "run",
        "--set",
        "skriptoteket-prod",
        "--",
        "/bin/bash",
        str(checkout.resolve() / "scripts" / "hemma_deploy_and_verify_seating_export.sh"),
    ]
    assert calls[worker_index] == ["worker", "hemma_deploy_and_verify_seating_export.sh"]

    artifacts = checkout / ".artifacts"
    logs = sorted(artifacts.glob("hemma-deploy-*.log"))
    assert len(logs) == 1
    stem = logs[0].name[: -len(".log")]
    exit_path = artifacts / f"{stem}.exit"
    assert exit_path.is_file()
    assert not list(artifacts.glob(f"{stem}.exit.tmp"))
    assert exit_path.read_text(encoding="utf-8") == recorded_exit
    assert not list(artifacts.glob("hemma-deploy-*.pid"))


def test_start_script_detached_deploy_holds_lock_for_its_lifetime(
    tmp_path: Path,
) -> None:
    """Right after handoff the deploy lock is still held by the detached
    deploy: a non-blocking flock on it fails while the worker runs and
    succeeds once the deploy ends."""
    result, _, checkout = _run_launcher(tmp_path)

    assert result.returncode == 0, result.stderr + result.stdout
    lock_path = checkout / ".artifacts" / "hemma-deploy.lock"
    held = subprocess.run(["flock", "-n", str(lock_path), "true"], check=False)
    assert held.returncode != 0

    deadline = time.monotonic() + 15.0
    while subprocess.run(["flock", "-n", str(lock_path), "true"], check=False).returncode != 0:
        assert time.monotonic() < deadline, "deploy lock was never released"
        time.sleep(0.1)


def test_start_script_refuses_second_deploy_while_lock_is_held(tmp_path: Path) -> None:
    """While another deploy holds .artifacts/hemma-deploy.lock the launcher
    exits non-zero, names the running deploy's log, writes no run files and
    never reaches agent-secrets. The lock is taken before the first git
    command, so the refused launch runs no checkout sync at all."""
    checkout = _make_checkout(tmp_path, tracked=SCRIPTS, branch="main")
    artifacts = checkout / ".artifacts"
    artifacts.mkdir()
    running_log = artifacts / "hemma-deploy-20261201-000000.log"
    running_log.write_text("==> earlier deploy still running\n", encoding="utf-8")
    holder = subprocess.Popen(
        ["flock", str(artifacts / "hemma-deploy.lock"), "sleep", "30"],
        start_new_session=True,
    )
    try:
        result, calls, _ = _run_launcher(tmp_path, checkout=checkout)
    finally:
        if holder.poll() is None:
            os.killpg(holder.pid, signal.SIGKILL)
        holder.wait(timeout=10)

    assert result.returncode == 1
    assert "another deploy holds the deploy lock" in result.stderr
    assert str(running_log) in result.stderr
    assert not any(call[0] in {"agent-secrets", "worker", "git"} for call in calls)
    assert [p.name for p in artifacts.glob("hemma-deploy-*")] == [running_log.name]
