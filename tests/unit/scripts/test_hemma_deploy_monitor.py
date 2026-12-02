"""Fake-log proof that hemma_deploy_monitor.sh exits with the deploy's own .exit status.
PATH-injected `ssh` stub runs the worker locally; .pid holds the live pytest PID
so only .exit can end the monitor; the failure log holds a `passed.` line.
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
    stem = tmp_path / "hemma-deploy-fake"
    log_path = stem.with_suffix(".log")
    log_path.write_text(f"{INITIAL_MILESTONE}\n{BLAND_LINE}\n", encoding="utf-8")
    stem.with_suffix(".pid").write_text(f"{os.getpid()}\n", encoding="utf-8")
    transcript = tmp_path / "transcript.txt"
    with transcript.open("w", encoding="utf-8") as output:
        proc = subprocess.Popen(
            ["bash", str(MONITOR), "--host", "unused", str(log_path)],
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
    seen = transcript.read_text(encoding="utf-8", errors="replace")
    assert f"Deploy completed with exit status: {exit_code}" in seen
    assert INITIAL_MILESTONE in seen
    assert FINAL_PASSED in seen
    assert BLAND_LINE not in seen
    assert (FAILURE_ERROR in seen) == (exit_code != 0)  # `passed.` never overrides failure.


def test_monitor_reports_completed_deploy_without_pid(tmp_path: Path) -> None:
    """Already-published .exit wins with no .pid file present."""
    bin_dir = tmp_path / "bin"
    bin_dir.mkdir()
    env = _write_ssh_stub(bin_dir)
    stem = tmp_path / "hemma-deploy-fake"
    log_path = stem.with_suffix(".log")
    log_path.write_text(f"{INITIAL_MILESTONE}\n{FINAL_PASSED}\n{BLAND_LINE}\n", encoding="utf-8")
    pending = stem.with_suffix(".exit.tmp")
    pending.write_text("37\n", encoding="utf-8")
    pending.replace(stem.with_suffix(".exit"))
    result = subprocess.run(
        ["bash", str(MONITOR), "--host", "unused", str(stem.with_suffix(".log"))],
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
