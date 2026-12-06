#!/usr/bin/env bash
# Monitor the authoritative Hemma deploy raw log: replay and follow its
# milestone/failure lines for human-readable display, and report deploy
# completion from the deploy's own exit status file. Log text is display
# only and never signals completion.

set -euo pipefail

SSH_HOST="${SKRIPTOTEKET_HEMMA_HOST:-hemma}"
SSH_HOST_GIVEN=0
REMOTE_REPO_DIR="${SKRIPTOTEKET_HEMMA_REPO_DIR:-/home/paunchygent/apps/skriptoteket}"
REMOTE_LOG_PATH=""

usage() {
  cat <<EOF
Usage: pdm run hemma-deploy-monitor [--host <ssh-host>] [--repo-dir <remote-repo-dir>] [<remote-log-path>]

Without an explicit remote log path, monitors the latest Hemma deploy log under:
  ${REMOTE_REPO_DIR}/.artifacts/hemma-deploy-*.log

This is a filtered monitor over the authoritative raw remote log.
It replays existing milestone/failure lines first, then follows new ones.
The deploy's own exit status file (\${log%.log}.exit) is the sole verdict:
the monitor prints the explicit exit status and exits with it.
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --host)
      SSH_HOST="$2"
      SSH_HOST_GIVEN=1
      shift 2
      ;;
    --repo-dir)
      REMOTE_REPO_DIR="$2"
      shift 2
      ;;
    --help|-h)
      usage
      exit 0
      ;;
    *)
      if [[ -n "$REMOTE_LOG_PATH" ]]; then
        echo "Only one remote log path may be provided." >&2
        usage >&2
        exit 1
      fi
      REMOTE_LOG_PATH="$1"
      shift
      ;;
  esac
done

# On Hemma itself (hostname paunchygent-server, no explicit --host),
# ssh back to Hemma is refused, so run the worker heredoc locally.
if [[ "$SSH_HOST_GIVEN" -eq 0 && "$(hostname)" == "paunchygent-server" ]]; then
  RUNNER=(/bin/bash -s -- "$REMOTE_REPO_DIR" "$REMOTE_LOG_PATH")
else
  RUNNER=(ssh "$SSH_HOST" /bin/bash -s -- "$REMOTE_REPO_DIR" "$REMOTE_LOG_PATH")
fi

"${RUNNER[@]}" <<'EOF'
set -euo pipefail

repo_dir="$1"
requested_log_path="${2-}"

if [[ -n "$requested_log_path" ]]; then
  log_path="$requested_log_path"
else
  latest_log="$(find "$repo_dir/.artifacts" -maxdepth 1 -type f -name 'hemma-deploy-*.log' -print | sort | tail -n 1)"
  if [[ -z "$latest_log" ]]; then
    echo "No Hemma deploy logs found under $repo_dir/.artifacts." >&2
    exit 1
  fi
  log_path="$latest_log"
fi

if [[ ! -f "$log_path" ]]; then
  echo "Remote deploy log not found: $log_path" >&2
  exit 1
fi

exit_path="${log_path%.log}.exit"
lock_path="$repo_dir/.artifacts/hemma-deploy.lock"

pattern='(^==>)|(passed\.)|([Ww]arn(ing)?)|([Ee]rror)|([Ff]ailed)|([Ff]atal)|([Ee]xception)|([Tt]raceback)'

echo "Monitoring remote log: $log_path" >&2
echo "Deploy exit status file: $exit_path" >&2
echo "Deploy lock: $lock_path" >&2
echo "Replaying existing milestone/failure lines, then following new ones..." >&2

if ! exec {log_fd}<"$log_path"; then
  echo "Monitor error: deploy log not readable: $log_path" >&2
  exit 1
fi

carry=""
value=""

# Print every currently available complete log line that matches the display
# pattern. A trailing chunk without a newline is incomplete: accumulate it in
# $carry for the next pass instead of printing it. The open fd offset is
# reused across passes, so the log is never re-read and no tail process runs.
drain_available() {
  local line
  line=""
  while IFS= read -r -u "$log_fd" line; do
    if [[ -n "$carry" ]]; then
      line="${carry}${line}"
      carry=""
    fi
    if [[ $line =~ $pattern ]]; then
      printf '%s\n' "$line"
    fi
    line=""
  done
  if [[ -n "$line" ]]; then
    carry+="$line"
  fi
}

# Read exactly one line from a regular-file sidecar into shared $value.
# Returns 1 when the sidecar is absent, unreadable, empty, or holds anything
# other than one line. Regular-file check first so a named pipe is never
# opened for reading here.
read_sidecar() {
  local sidecar_path="$1"
  local trailing=
  value=""
  [[ -f "$sidecar_path" ]] || return 1
  {
    IFS= read -r value || return 1
    if IFS= read -r trailing || [[ -n "$trailing" ]]; then
      return 1
    fi
    return 0
  } <"$sidecar_path" || return 1
}

while true; do
  drain_available

  # The exit status file is the sole verdict, including when the deploy
  # completed before monitoring started.
  if [[ -e "$exit_path" ]]; then
    break
  fi

  # The deploy is alive while its deploy lock cannot be taken without
  # blocking: flock -n -E 75 exits 75 on contention and 0 when the lock is
  # free. A missing lock file is never created by probing; it means the
  # deploy is not running. Any other probe exit is an error, reported as such
  # rather than read as liveness.
  if [[ -e "$lock_path" ]]; then
    lock_probe=0
    flock -n -E 75 "$lock_path" true || lock_probe=$?
    case "$lock_probe" in
      75)
        sleep 0.2
        continue
        ;;
      0)
        ;;
      *)
        echo "Monitor error: cannot probe deploy lock $lock_path (flock exited $lock_probe)." >&2
        exit 1
        ;;
    esac
  fi

  # The deploy is not running: check for a racing exit status once more
  # before reporting that the ended deploy left no recorded status.
  if [[ -e "$exit_path" ]]; then
    break
  fi

  drain_available
  echo "Monitor error: deploy lock $lock_path is no longer held and no exit status was recorded at $exit_path." >&2
  exit 1
done

# Marker observed: flush racing final output, then parse the single verdict.
drain_available
if [[ -n "$carry" ]]; then
  if [[ $carry =~ $pattern ]]; then
    printf '%s\n' "$carry"
  fi
  carry=""
fi
if ! read_sidecar "$exit_path"; then
  echo "Monitor error: invalid exit status file (expected one decimal line 0..255 plus newline): $exit_path" >&2
  exit 1
fi
if [[ ! $value =~ ^(0|[1-9][0-9]{0,2})$ ]] || (( 10#$value > 255 )); then
  echo "Monitor error: invalid exit status file (expected one decimal line 0..255 plus newline): $exit_path" >&2
  exit 1
fi
echo "Deploy completed with exit status: $value" >&2
exit "$value"
EOF
