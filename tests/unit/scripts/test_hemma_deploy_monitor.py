"""Fake-log proof that hemma_deploy_monitor.sh exits with the deploy's own .exit status.
PATH-injected `ssh` stub runs the worker locally; a `flock` child holds
--repo-dir/.artifacts/hemma-deploy.lock as the live deploy, so only .exit or
the lock release can end the monitor; the failure log holds a `passed.` line.
"""

from __future__ import annotations

import os
import signal
import subprocess
import time
from pathlib import Path

import pytest

REPOSITORY_ROOT = Path(__file__).resolve().parents[3]
MONITOR = REPOSITORY_ROOT / "scripts" / "hemma_deploy_monitor.sh"

OBSERVE_TIMEOUT_S = 15.0
EXIT_TIMEOUT_S = 20.0

INITIAL_MILESTONE = "==> fake deploy starting"
FINAL_PASSED = "Seating export deploy/readiness gate passed."
FAILURE_ERROR = "Error: fake deploy step failed"
BLAND_LINE = "ok: heartbeat tick 12345"


def _write_ssh_stub(bin_dir: Path) -> dict[str, str]:
    stub = bin_dir / "ssh"
    stub.write_text(
        "#!/usr/bin/env bash\n"
        "shift\n"
        'if [[ $# -gt 0 && -z "${@: -1}" ]]; then\n'
        '  set -- "${@:1:$#-1}"\n'
        "fi\n"
        'exec "$@"\n',
        encoding="utf-8",
    )
    stub.chmod(0o755)
    env = dict(os.environ)
    env["PATH"] = f"{bin_dir}{os.pathsep}{env.get('PATH', '')}"
    return env


def _hold_deploy_lock(repo_dir: Path) -> subprocess.Popen[bytes]:
    """Hold the deploy lock a running deploy would hold, on the same path the
    monitor tests: <repo_dir>/.artifacts/hemma-deploy.lock. Runs in its own
    process group because `flock path cmd` forks the command: the sleep child
    keeps the lock fd, so only killing the group releases it."""
    artifacts = repo_dir / ".artifacts"
    artifacts.mkdir(parents=True, exist_ok=True)
    return subprocess.Popen(
        ["flock", str(artifacts / "hemma-deploy.lock"), "sleep", "30"],
        start_new_session=True,
    )


def _release_deploy_lock(holder: subprocess.Popen[bytes]) -> None:
    if holder.poll() is None:
        os.killpg(holder.pid, signal.SIGKILL)
    holder.wait(timeout=10)


def _wait_for_milestone(proc: subprocess.Popen[bytes], transcript: Path, marker: str) -> None:
    deadline = time.monotonic() + OBSERVE_TIMEOUT_S
    while True:
        seen = transcript.read_text(encoding="utf-8", errors="replace")
        if marker in seen:
            return
        if proc.poll() is not None:
            raise AssertionError(f"monitor exited with {proc.poll()} before {marker!r}: {seen!r}")
        if time.monotonic() >= deadline:
            raise AssertionError(f"timed out waiting for {marker!r}: {seen!r}")
        time.sleep(0.05)


@pytest.mark.parametrize(
    ("exit_code", "final_lines"), [(0, [FINAL_PASSED]), (37, [FINAL_PASSED, FAILURE_ERROR])]
)
def test_monitor_reports_deploy_exit_status(
    tmp_path: Path, exit_code: int, final_lines: list[str]
) -> None:
    bin_dir = tmp_path / "bin"
    bin_dir.mkdir()
    env = _write_ssh_stub(bin_dir)
    repo_dir = tmp_path / "remote"
    holder = _hold_deploy_lock(repo_dir)
    stem = tmp_path / "hemma-deploy-fake"
    log_path = stem.with_suffix(".log")
    log_path.write_text(f"{INITIAL_MILESTONE}\n{BLAND_LINE}\n", encoding="utf-8")
    transcript = tmp_path / "transcript.txt"
    try:
        with transcript.open("w", encoding="utf-8") as output:
            proc = subprocess.Popen(
                [
                    "bash",
                    str(MONITOR),
                    "--host",
                    "unused",
                    "--repo-dir",
                    str(repo_dir),
                    str(log_path),
                ],
                stdout=output,
                stderr=subprocess.STDOUT,
                env=env,
                cwd=REPOSITORY_ROOT,
                start_new_session=True,
            )
        try:
            _wait_for_milestone(proc, transcript, INITIAL_MILESTONE)
            with open(log_path, "a", encoding="utf-8") as handle:
                handle.write("".join(f"{line}\n" for line in final_lines))
            pending = stem.with_suffix(".exit.tmp")
            pending.write_text(f"{exit_code}\n", encoding="utf-8")
            pending.replace(stem.with_suffix(".exit"))
            assert proc.wait(timeout=EXIT_TIMEOUT_S) == exit_code
        finally:
            if proc.poll() is None:
                os.killpg(proc.pid, signal.SIGKILL)
                proc.wait(timeout=EXIT_TIMEOUT_S)
    finally:
        _release_deploy_lock(holder)
    seen = transcript.read_text(encoding="utf-8", errors="replace")
    assert f"Deploy completed with exit status: {exit_code}" in seen
    assert INITIAL_MILESTONE in seen
    assert FINAL_PASSED in seen
    assert BLAND_LINE not in seen
    assert (FAILURE_ERROR in seen) == (exit_code != 0)  # `passed.` never overrides failure.


def test_monitor_reports_missing_exit_status_after_lock_release(tmp_path: Path) -> None:
    """While the deploy lock is held the monitor keeps following; when the
    lock frees with no .exit published it fails naming the lock."""
    bin_dir = tmp_path / "bin"
    bin_dir.mkdir()
    env = _write_ssh_stub(bin_dir)
    repo_dir = tmp_path / "remote"
    holder = _hold_deploy_lock(repo_dir)
    stem = repo_dir / ".artifacts" / "hemma-deploy-fake"
    log_path = stem.with_suffix(".log")
    log_path.write_text(f"{INITIAL_MILESTONE}\n{BLAND_LINE}\n", encoding="utf-8")
    transcript = tmp_path / "transcript.txt"
    try:
        with transcript.open("w", encoding="utf-8") as output:
            proc = subprocess.Popen(
                [
                    "bash",
                    str(MONITOR),
                    "--host",
                    "unused",
                    "--repo-dir",
                    str(repo_dir),
                    str(log_path),
                ],
                stdout=output,
                stderr=subprocess.STDOUT,
                env=env,
                cwd=REPOSITORY_ROOT,
                start_new_session=True,
            )
        try:
            _wait_for_milestone(proc, transcript, INITIAL_MILESTONE)
            _release_deploy_lock(holder)
            assert proc.wait(timeout=EXIT_TIMEOUT_S) == 1
        finally:
            if proc.poll() is None:
                os.killpg(proc.pid, signal.SIGKILL)
                proc.wait(timeout=EXIT_TIMEOUT_S)
    finally:
        _release_deploy_lock(holder)
    seen = transcript.read_text(encoding="utf-8", errors="replace")
    assert INITIAL_MILESTONE in seen
    assert "hemma-deploy.lock" in seen
    assert "no exit status was recorded" in seen


def test_monitor_reports_completed_deploy_without_held_lock(tmp_path: Path) -> None:
    """Already-published .exit wins with no held deploy lock."""
    bin_dir = tmp_path / "bin"
    bin_dir.mkdir()
    env = _write_ssh_stub(bin_dir)
    repo_dir = tmp_path / "remote"
    stem = tmp_path / "hemma-deploy-fake"
    log_path = stem.with_suffix(".log")
    log_path.write_text(f"{INITIAL_MILESTONE}\n{FINAL_PASSED}\n{BLAND_LINE}\n", encoding="utf-8")
    pending = stem.with_suffix(".exit.tmp")
    pending.write_text("37\n", encoding="utf-8")
    pending.replace(stem.with_suffix(".exit"))
    result = subprocess.run(
        [
            "bash",
            str(MONITOR),
            "--host",
            "unused",
            "--repo-dir",
            str(repo_dir),
            str(stem.with_suffix(".log")),
        ],
        capture_output=True,
        text=True,
        env=env,
        cwd=REPOSITORY_ROOT,
        timeout=EXIT_TIMEOUT_S,
        check=False,
    )
    assert result.returncode == 37
    assert INITIAL_MILESTONE in result.stdout
    assert FINAL_PASSED in result.stdout
    assert BLAND_LINE not in result.stdout


def test_monitor_missing_lock_file_reports_ended_without_creating_it(tmp_path: Path) -> None:
    """A missing deploy lock file means the deploy is not running: with no
    .exit published the monitor reports the run ended and never creates the
    lock file."""
    bin_dir = tmp_path / "bin"
    bin_dir.mkdir()
    env = _write_ssh_stub(bin_dir)
    repo_dir = tmp_path / "remote"
    artifacts_dir = repo_dir / ".artifacts"
    artifacts_dir.mkdir(parents=True)
    stem = artifacts_dir / "hemma-deploy-fake"
    log_path = stem.with_suffix(".log")
    log_path.write_text(f"{INITIAL_MILESTONE}\n{BLAND_LINE}\n", encoding="utf-8")
    result = subprocess.run(
        [
            "bash",
            str(MONITOR),
            "--host",
            "unused",
            "--repo-dir",
            str(repo_dir),
            str(log_path),
        ],
        capture_output=True,
        text=True,
        env=env,
        cwd=REPOSITORY_ROOT,
        timeout=EXIT_TIMEOUT_S,
        check=False,
    )
    assert result.returncode == 1
    assert "no exit status was recorded" in result.stderr
    assert INITIAL_MILESTONE in result.stdout
    assert not (artifacts_dir / "hemma-deploy.lock").exists()


def test_monitor_reports_lock_probe_error_instead_of_looping(tmp_path: Path) -> None:
    """A lock that cannot be probed (flock fails for a reason other than
    contention) is a probe error, not liveness: the monitor reports it and
    exits non-zero instead of waiting."""
    bin_dir = tmp_path / "bin"
    bin_dir.mkdir()
    env = _write_ssh_stub(bin_dir)
    repo_dir = tmp_path / "remote"
    artifacts_dir = repo_dir / ".artifacts"
    artifacts_dir.mkdir(parents=True)
    lock_path = artifacts_dir / "hemma-deploy.lock"
    lock_path.write_text("x\n", encoding="utf-8")
    lock_path.chmod(0o000)
    stem = artifacts_dir / "hemma-deploy-fake"
    log_path = stem.with_suffix(".log")
    log_path.write_text(f"{INITIAL_MILESTONE}\n{BLAND_LINE}\n", encoding="utf-8")
    try:
        result = subprocess.run(
            [
                "bash",
                str(MONITOR),
                "--host",
                "unused",
                "--repo-dir",
                str(repo_dir),
                str(log_path),
            ],
            capture_output=True,
            text=True,
            env=env,
            cwd=REPOSITORY_ROOT,
            timeout=EXIT_TIMEOUT_S,
            check=False,
        )
    finally:
        lock_path.chmod(0o600)
    assert result.returncode == 1
    assert "cannot probe deploy lock" in result.stderr


def test_monitor_uses_latest_log_when_no_positional_log_argument(tmp_path: Path) -> None:
    """Omitted positional log reaches the newest-log path over modeled ssh empty-arg removal."""
    bin_dir = tmp_path / "bin"
    bin_dir.mkdir()
    env = _write_ssh_stub(bin_dir)
    repo_dir = tmp_path / "remote"
    artifacts_dir = repo_dir / ".artifacts"
    artifacts_dir.mkdir(parents=True)
    log_path = artifacts_dir / "hemma-deploy-20261202-000000.log"
    log_path.write_text(f"{INITIAL_MILESTONE}\n{FINAL_PASSED}\n{BLAND_LINE}\n", encoding="utf-8")
    stem = log_path.with_suffix("")
    pending = stem.with_suffix(".exit.tmp")
    pending.write_text("0\n", encoding="utf-8")
    pending.replace(stem.with_suffix(".exit"))
    result = subprocess.run(
        ["bash", str(MONITOR), "--host", "unused", "--repo-dir", str(repo_dir)],
        capture_output=True,
        text=True,
        env=env,
        cwd=REPOSITORY_ROOT,
        timeout=EXIT_TIMEOUT_S,
        check=False,
    )
    assert result.returncode == 0
    assert INITIAL_MILESTONE in result.stdout
    assert FINAL_PASSED in result.stdout
    assert BLAND_LINE not in result.stdout
    assert "Deploy completed with exit status: 0" in result.stderr
