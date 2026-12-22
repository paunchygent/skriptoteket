#!/usr/bin/env bash
# Launch one of the two checked-in Hemma deploy workers as a detached remote
# process. The launcher syncs the fixed production checkout to origin/main,
# refuses unless that directory is its own Git root, HEAD equals the fetched
# main and the mode's worker is tracked there, and only then opens that worker
# from the Git root under `agent-secrets run --set skriptoteket-prod`. Neither
# the checkout nor the worker path can be chosen by the caller, so the
# production set reaches no other program. The remote raw log remains
# authoritative; this launcher only hands off cleanly, prints log/lock
# breadcrumbs, and exits.

set -euo pipefail

SSH_HOST="${SKRIPTOTEKET_HEMMA_HOST:-hemma}"
SSH_HOST_GIVEN=0
REMOTE_REPO_DIR="/home/paunchygent/apps/skriptoteket"
MODE="seating-export"

usage() {
  cat <<EOF
Usage: pdm run hemma-deploy [--host <ssh-host>] [--mode seating-export|share-previews]

Starts a checked-in Hemma deploy/readiness worker from the production checkout
${REMOTE_REPO_DIR} as a detached remote process.

Options:
  --host      SSH host alias to use (default: ${SSH_HOST})
  --mode      Deploy mode (default: seating-export):
                seating-export  scripts/hemma_deploy_and_verify_seating_export.sh
                share-previews  scripts/hemma_deploy_and_verify_share_previews.sh
  --help      Show this help text
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --host)
      SSH_HOST="$2"
      SSH_HOST_GIVEN=1
      shift 2
      ;;
    --mode)
      MODE="${2:-}"
      shift $(( $# > 1 ? 2 : 1 ))
      ;;
    --help|-h)
      usage
      exit 0
      ;;
    *)
      echo "Unknown argument: $1" >&2
      usage >&2
      exit 1
      ;;
  esac
done

case "$MODE" in
  seating-export)
    REMOTE_SCRIPT_REL="scripts/hemma_deploy_and_verify_seating_export.sh"
    ;;
  share-previews)
    REMOTE_SCRIPT_REL="scripts/hemma_deploy_and_verify_share_previews.sh"
    ;;
  *)
    echo "Unknown deploy mode: ${MODE} (expected seating-export or share-previews)" >&2
    usage >&2
    exit 1
    ;;
esac

# On Hemma itself (hostname paunchygent-server, no explicit --host),
# ssh back to Hemma is refused, so run the worker heredoc locally.
if [[ "$SSH_HOST_GIVEN" -eq 0 && "$(hostname)" == "paunchygent-server" ]]; then
  RUNNER=(/bin/bash -s -- "$REMOTE_REPO_DIR" "$REMOTE_SCRIPT_REL")
else
  RUNNER=(ssh "$SSH_HOST" /bin/bash -s -- "$REMOTE_REPO_DIR" "$REMOTE_SCRIPT_REL")
fi

"${RUNNER[@]}" <<'EOF'
set -euo pipefail

repo_dir="$1"
script_rel="$2"

if [[ ! -d "$repo_dir" ]]; then
  echo "Remote repo directory not found: $repo_dir" >&2
  exit 1
fi

cd "$repo_dir"

# The read-only Git-root check runs before anything is created in the
# directory: a mis-mounted or nested path is refused without side effects.
repo_root="$(git rev-parse --show-toplevel 2>/dev/null || true)"
if [[ "$repo_root" != "$(pwd -P)" ]]; then
  echo "Refusing to deploy: $repo_dir is not the root of its Git worktree${repo_root:+ ($repo_root)}." >&2
  exit 1
fi

mkdir -p .artifacts

# Take the deploy lock before a run is reserved: while another deploy holds
# it, refuse without creating run files and name the running deploy's log.
# The lock is opened without truncation so a refused launch leaves the lock
# file's contents untouched.
lock_path="$repo_dir/.artifacts/hemma-deploy.lock"
exec 9>>"$lock_path"
if ! flock -n 9; then
  echo "Refusing to launch: another deploy holds the deploy lock $lock_path." >&2
  running_log="$(find "$repo_dir/.artifacts" -maxdepth 1 -type f -name 'hemma-deploy-*.log' -print | sort | tail -n 1)"
  if [[ -n "$running_log" ]]; then
    echo "Running deploy's log: $running_log" >&2
  fi
  exit 1
fi

if ! git diff --quiet || ! git diff --cached --quiet; then
  echo "Refusing to deploy: local git changes in $repo_dir." >&2
  exit 1
fi

# Reserve the run's log and status stem before the checkout sync so a refused
# second launch during a slow sync names this run's log. The new log name is
# reserved with noclobber so a same-second repeat launch cannot silently
# share sidecars with this run; raw worker output is appended below.
run_stamp="$(date +%Y%m%d-%H%M%S)"
log_path="$repo_dir/.artifacts/hemma-deploy-${run_stamp}.log"
exit_path="$repo_dir/.artifacts/hemma-deploy-${run_stamp}.exit"

if ! (set -C; : >"$log_path"); then
  echo "Refusing to launch: could not reserve a new deploy log at $log_path." >&2
  exit 1
fi
echo "==> Deploy run ${run_stamp} started; syncing checkout to origin/main" >>"$log_path"

{
  current_branch="$(git rev-parse --abbrev-ref HEAD)"
  if [[ "$current_branch" != "main" ]]; then
    echo "Switching remote checkout from ${current_branch} to main before deploy."
    git checkout main
  fi
  echo "Syncing remote checkout to origin/main before deploy."
  git fetch origin main
  git pull --ff-only origin main
} >>"$log_path" 2>&1

if [[ "$(git rev-parse HEAD)" != "$(git rev-parse FETCH_HEAD)" ]]; then
  echo "Refusing to deploy: local main in $repo_root differs from the fetched origin/main." >&2
  exit 1
fi

if ! git ls-files --error-unmatch -- "$script_rel" >/dev/null 2>&1; then
  echo "Refusing to deploy: $script_rel is not tracked at the synced revision in $repo_root." >&2
  exit 1
fi

script_path="$repo_root/$script_rel"

# The worker is a fixed child: it reads secrets only from the production set
# this launcher opens it under, and never syncs or re-enters itself. The
# detached wrapper inherits the deploy lock descriptor, so the lock is held
# for the deploy's lifetime; the worker command itself runs with the
# descriptor closed (9>&-) so a helper it leaves in the background cannot
# keep the lock after the run ends. The wrapper records the worker's own exit
# status in the same-stem .exit file (atomically published) and then exits
# with that status.
nohup /bin/bash -c '
  set -euo pipefail
  status=0
  env -i HOME="$HOME" PATH="$PATH" agent-secrets run --set skriptoteket-prod -- /bin/bash "$1" 9>&- || status=$?
  if ! printf "%s\n" "$status" >"$2.tmp"; then
    echo "Failed to write deploy exit status to $2.tmp." >&2
    exit 1
  fi
  if ! mv -T -- "$2.tmp" "$2"; then
    echo "Failed to publish deploy exit status to $2." >&2
    exit 1
  fi
  exit "$status"
' deploy-status "$script_path" "$exit_path" >>"$log_path" 2>&1 </dev/null &

# The launcher closes its own copy of the lock descriptor; the detached
# deploy's inherited copy keeps the lock held for its lifetime.
exec 9>&-

sleep 1

# Handoff only: probe the deploy lock read-only; flock -n -E 75 exits 75 when
# the lock is held, 0 when free, and anything else on a probe error (never a
# successful handoff). Fail when the lock is already free and no status
# record was left; a published .exit proves the detached process ran,
# whatever it holds. The file is checked after the lock test to avoid the
# gone-before-publish race.
lock_probe=0
flock -n -E 75 "$lock_path" true || lock_probe=$?
case "$lock_probe" in
  75)
    ;;
  0)
    if [[ ! -f "$exit_path" ]]; then
      echo "Detached deploy failed to stay alive after launch." >&2
      echo "Remote log: $log_path" >&2
      if [[ -f "$log_path" ]]; then
        tail -n 40 "$log_path" >&2 || true
      fi
      exit 1
    fi
    ;;
  *)
    echo "Detached deploy lock probe failed (flock exit $lock_probe): $lock_path" >&2
    exit 1
    ;;
esac

echo "Detached Hemma deploy handoff succeeded."
echo "Remote log: $log_path"
echo "Deploy lock: $lock_path"
echo "Remote exit file: $exit_path"
echo "Monitor command: pdm run hemma-deploy-monitor -- $log_path"
echo "Deploy completion status: follow the remote log or monitor command above."
EOF
