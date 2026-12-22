#!/usr/bin/env bash
# Shared environment filter for the Hemma deploy workers. The launcher starts
# agent-secrets with `env -i HOME="$HOME" PATH="$PATH"`, and the workers keep
# only HOME, PATH and the named exported variables when they run sudo so no
# unrelated setting or the AGENT_SECRETS_VARIABLES marker reaches a production
# sudo command. Secret values stay in the environment and are never passed as
# arguments.

run_sanitized() {
  local allowed="$1"
  shift
  (
    local name
    for name in $(compgen -e); do
      case "$name" in
        HOME|PATH) ;;
        *)
          if [[ ",${allowed}," != *",${name},"* ]]; then
            unset "$name"
          fi
          ;;
      esac
    done
    exec "$@"
  )
}
