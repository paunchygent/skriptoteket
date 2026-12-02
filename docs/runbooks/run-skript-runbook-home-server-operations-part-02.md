---
type: runbook
id: RUN-SKRIPT-runbook-home-server-operations-PART-02
title: 'Runbook: Home Server Operations — part 02'
repository: skriptoteket
owners:
  - kind: service
    id: skriptoteket
created: '2026-07-31'
root: RUN-SKRIPT-runbook-home-server-operations
part: 2
---

```bash
### Boot timeline
ssh hemma "journalctl --list-boots | tail -n 10"

### Current and previous boot logs
ssh hemma "journalctl -b 0 --no-pager"
ssh hemma "journalctl -b -1 --no-pager"
```

SMART monitoring:

- Service: `smartmontools.service`
- Config: `/etc/smartd.conf`

Cleanup (30-day retention):

- Script: `/usr/local/bin/cleanup-smart-logs.sh`
- Timer: `cleanup-smart-logs.timer`

### Repo + Compose Layout (Production)

- App repo: `~/apps/skriptoteket/`
- Production compose: `compose.prod.yaml` (uses `shared-postgres` on `hule-network`)
- Runtime services (production compose):
  - `web` (`skriptoteket-web`): FastAPI app
  - `worker` (`skriptoteket-worker`): Postgres execution queue worker loop (ADR-0062)
- Observability stack: `compose.observability.yaml`
- Development compose: `compose.yaml` (local postgres only)

**Critical**: Production uses `compose.prod.yaml`, NOT `compose.yaml`.

Recommended CLI tools + install steps: see [ref-home-server-cli-tools.md](../reference/ref-home-server-cli-tools.md).

### Command Patterns (Use These)

```bash
### 1) Compose diagnostics on the running stack (base file reads no secret;
###    deploy/recreate goes through the checked-in wrappers, see "Deploy" below)
ssh hemma "cd ~/apps/skriptoteket && sudo docker compose -f compose.prod.yaml ps|logs|stop"

### 2) Run CLI inside web container (compose)
ssh hemma "cd ~/apps/skriptoteket && sudo docker compose -f compose.prod.yaml exec -T -e PYTHONPATH=/app/src web pdm run python -m skriptoteket.cli <command>"

### 3) Manual direct-container CLI (not used by systemd timers)
ssh hemma "/snap/bin/docker exec -e PYTHONPATH=/app/src skriptoteket-web pdm run python -m skriptoteket.cli <command>"
```

Architecture overview diagram: see [ref-home-server-architecture.md](../reference/ref-skript-general-reference-home-server-architecture-overview.md).

### nginx-proxy (service routing + hardening)

Details for adding new services and edge hardening live in
[ref-home-server-nginx-proxy.md](../reference/ref-skript-general-reference-home-server-nginx-proxy.md).

### Daily Ops

### Quick Status Check

```bash
### All containers
ssh hemma "sudo docker ps"

### Skriptoteket + core services
ssh hemma "sudo docker ps | grep -E 'skriptoteket|nginx|postgres'"

### Skriptoteket (compose services)
ssh hemma "cd ~/apps/skriptoteket && sudo docker compose -f compose.prod.yaml ps"
```

### View Logs

```bash
### Web application logs
ssh hemma "sudo docker logs -f skriptoteket-web"

### Worker logs (execution queue)
ssh hemma "sudo docker logs -f skriptoteket-worker"

### Nginx access logs
ssh hemma "sudo docker logs -f nginx-proxy"

### Database logs (check for query errors)
ssh hemma "sudo docker logs -f shared-postgres"
```

Structured logs + correlation IDs: see [runbook-observability-logging.md](run-skript-runbook-observability-logging.md).

### Worker Healthcheck

The execution worker has a dependency healthcheck (DB + Docker socket + artifacts volume).

```bash
ssh hemma "sudo docker exec -e PYTHONPATH=/app/src skriptoteket-worker pdm run python -m skriptoteket.cli healthcheck-execution-worker"
```

### Restart Services

```bash
### Restart Skriptoteket (preserves network connections)
ssh hemma "cd ~/apps/skriptoteket && sudo docker compose -f compose.prod.yaml restart"

### Restart only the worker (execution queue)
ssh hemma "cd ~/apps/skriptoteket && sudo docker compose -f compose.prod.yaml restart worker"

### Restart observability stack
ssh hemma "cd ~/apps/skriptoteket && sudo docker compose -f compose.observability.yaml restart"

### nginx-proxy auto-reloads when containers change (no manual reload needed)
```

Note: `docker compose restart` does **not** re-read `.env` or the injected
secret environment. For env var changes, redeploy through the canonical
launcher from a local checkout — recreation is never a hand-run
`docker compose up` and never a deploy worker started directly:

```bash
pdm run hemma-deploy
```

Important: updating the env file is not enough on its own. `compose.prod.yaml` must also pass the variable through to
the target service. Conversion Hub, for example, requires `SIR_CONVERT_A_LOT_V2_BASE_URL` and
`SIR_CONVERT_A_LOT_V2_API_KEY` to be wired into both the `web` and `worker` service environments.

### Disk Space / Session Cleanup

Session files are stored in `ARTIFACTS_ROOT/sessions/` (prod: `/app/.artifacts/sessions/`). An hourly systemd timer
runs TTL cleanup through the tracked idle-safe wrapper. The current source and
installer contract are in
[Reference: Home Server Cleanup Timers](../reference/ref-skript-general-reference-home-server-cleanup-timers.md).

From the repository root, install or update the tracked wrapper and current
unit sources without changing either timer's enabled or active state:

```bash
ssh hemma "cd ~/apps/skriptoteket && sudo bash scripts/install_hemma_cleanup_units.sh"

### Check timer status
ssh hemma "sudo systemctl list-timers | grep skriptoteket"

### View cleanup logs
ssh hemma "sudo journalctl -u skriptoteket-session-files-cleanup.service -n 50 --no-pager"

### Manual trigger (if needed)
ssh hemma "sudo systemctl start skriptoteket-session-files-cleanup.service"
```

When `skriptoteket-web` is running, a successful service run means TTL cleanup
completed. When it is intentionally absent or stopped, the service succeeds and
the journal records `Cleanup skipped: state=absent` or
`Cleanup skipped: state=stopped`. Docker or cleanup-command failures remain
non-zero and retain their diagnostic in the journal.

For an explicit destructive operation outside the scheduled cleanup path:

```bash
### DANGER: Delete ALL session files (requires --yes)
ssh hemma "/snap/bin/docker exec -e PYTHONPATH=/app/src skriptoteket-web pdm run python -m skriptoteket.cli clear-all-session-files --yes"
```

### Platform-only LLM debug captures (Option A)

When enabled, Skriptoteket persists **sensitive** debug captures for edit-ops generation and preview failures under the
artifacts volume.

- Config: `LLM_CAPTURE_ON_ERROR_ENABLED=true` (default: `false`)
- Capture id: the request correlation id (`X-Correlation-ID` / `correlation_id`)
- Location (prod): `/app/.artifacts/llm-captures/<kind>/<capture_id>/capture.json`
- Security: captures may include tool code and raw model output; access is platform-only (filesystem/SSH).

List recent captures:

```bash
ssh hemma "sudo docker exec skriptoteket-web ls -1 /app/.artifacts/llm-captures 2>/dev/null || true"
```

Open a specific capture (replace `<CID>`):

```bash
ssh hemma \"sudo docker exec -T skriptoteket-web sh -lc 'cat /app/.artifacts/llm-captures/chat_ops_response/<CID>/capture.json | jq .'\"
```

### Sandbox Snapshot Cleanup (DB)

Sandbox preview snapshots are stored in PostgreSQL with a TTL (24h). Cleanup is scheduled server-side via systemd.

The tracked current units and installer are in
[Reference: Home Server Cleanup Timers](../reference/ref-skript-general-reference-home-server-cleanup-timers.md).
Inspect deployed bytes with
`sudo systemctl cat skriptoteket-sandbox-snapshots-cleanup.service`.

Install or update from the repository root without changing timer state, then
inspect its status and journal:

```bash
ssh hemma "cd ~/apps/skriptoteket && sudo bash scripts/install_hemma_cleanup_units.sh"
ssh hemma "sudo systemctl list-timers | grep skriptoteket-sandbox-snapshots"
ssh hemma "sudo journalctl -u skriptoteket-sandbox-snapshots-cleanup.service -n 50 --no-pager"
```

Manual trigger:

```bash
ssh hemma "sudo systemctl start skriptoteket-sandbox-snapshots-cleanup.service"
```

When `skriptoteket-web` is running, a successful service run means snapshot
cleanup completed. When it is intentionally absent or stopped, the service
succeeds and records `Cleanup skipped: state=absent` or
`Cleanup skipped: state=stopped`. Docker or cleanup-command failures remain
non-zero and retain their diagnostic in the journal.

### SSL Certificate

Check expiry:

```bash
ssh hemma "sudo docker exec nginx-proxy cat /etc/nginx/certs/live/skriptoteket.hule.education/fullchain.pem | openssl x509 -noout -dates"
```

Renew:

```bash
ssh hemma "cd ~/infrastructure && sudo docker compose run --rm certbot renew"
ssh hemma "sudo docker exec nginx-proxy nginx -s reload"
```

### Deploy

### Production Env Checklist

Before deploying, confirm the `skriptoteket-prod` agent-secrets set carries the
secrets (injected through the deploy launcher, never read from `.env`) and the
production checkout's `.env` carries the non-secret keys `compose.prod.yaml`
forwards into the containers.

Secrets (`skriptoteket-prod` set):

- `SKRIPTOTEKET_DB_PASSWORD`
- `SECRET_KEY`
- `BOOTSTRAP_SUPERUSER_PASSWORD` (Bitwarden secret `skriptoteket-superuser-password`)
- `EMAIL_SMTP_PASSWORD` (when the SMTP provider is enabled)
- `HULEEDU_INTERNAL_API_KEY` (LLM provider door)
- `SIR_CONVERT_A_LOT_V2_API_KEY`

Configuration (`.env`):

- `BOOTSTRAP_SUPERUSER_EMAIL` (required; the deploy checks and the script-bank
  seed read it from `.env`, and it is not a secret)
- `SIR_CONVERT_A_LOT_V2_BASE_URL`
- `SIR_CONVERT_A_LOT_V2_CALLBACK_BASE_URL`
- `ALLOWED_HOSTS`
- `TRUSTED_PROXY_CIDRS` (exact nginx-proxy CIDR; feeds `FORWARDED_ALLOW_IPS` in `compose.prod.yaml`)
- `HEALTHZ_DETAILED_RESPONSE`
- `METRICS_IDENTITY_GAUGES_ENABLED`

Hemma reference values for Conversion Hub:

- `SIR_CONVERT_A_LOT_V2_BASE_URL=http://sir_convert_a_lot_prod:8085`
- `SIR_CONVERT_A_LOT_V2_API_KEY=<same secret used by Sir Convert-a-Lot v2>`
- `SIR_CONVERT_A_LOT_V2_CALLBACK_BASE_URL=https://skriptoteket.hule.education`

Why the private service: production `web` and `worker` are configured on `hule-network` to reach Sir Convert-a-Lot at
`http://sir_convert_a_lot_prod:8085`, the existing `compose.prod.yaml` default. The public `convert.hule.education`
host was retired by the user's 2026-10-15 decision (source retirement: Sir `fix/retire-convert-public-edge` commit
`904d0e3f`, accepted `ADR-SIRCON-0014`); it must not return as a default or fallback. Production requires an approved
running Sir Convert service on `hule-network`. Sir production remains offline by user decision; no live reachability
was verified for this change. Namecheap CNAME deletion stays with the user.

Local-dev policy:

- Default Docker development to the canonical Mac tunnel through
  `http://host.docker.internal:28085`. Deliberate host-run clients use
  `http://127.0.0.1:28085`.
- Do not use the retired `https://convert.hule.education` hostname as a
  development or production default, and do not run a host-local Sir Convert
  `uvicorn` process as the normal path.
- Docker development requires an approved service and a separately managed
  tunnel on the Mac. No service or tunnel was started for this change.

When host operations are authorized, inspect only the URL settings and private
service DNS; API keys must remain secret:

```bash
ssh hemma "sudo docker exec skriptoteket-web printenv SIR_CONVERT_A_LOT_V2_BASE_URL SIR_CONVERT_A_LOT_V2_CALLBACK_BASE_URL"
ssh hemma "sudo docker exec skriptoteket-worker printenv SIR_CONVERT_A_LOT_V2_BASE_URL SIR_CONVERT_A_LOT_V2_CALLBACK_BASE_URL"
ssh hemma "sudo docker exec skriptoteket-web getent hosts sir_convert_a_lot_prod"
ssh hemma "sudo docker exec skriptoteket-web env | grep -E '^(ALLOWED_HOSTS|FORWARDED_ALLOW_IPS|HEALTHZ_DETAILED_RESPONSE|METRICS_IDENTITY_GAUGES_ENABLED)='"
ssh hemma "sudo docker inspect -f '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}' nginx-proxy"
```

Security-specific notes:

- `FORWARDED_ALLOW_IPS` (from `TRUSTED_PROXY_CIDRS` in the deploy env) must be the exact current `nginx-proxy` IP/CIDR on `hule-network`, not a broad private-range fallback and never `'*'`. Without it only loopback is trusted, so every caller collapses to the proxy address (fail closed).
- Keep `skriptoteket_web` out of production `ALLOWED_HOSTS`; that host is for containerized dev only.
- Reserved HuleEdu hosts (`hule.education`, `api.hule.education`, `ws.hule.education`) are HuleEdu-owned runtime surfaces and must never fall through to Skriptoteket or the nginx-proxy default host.

### Hemma Reboot and Auth-Edge Readiness

Docker restart policy is not the Hemma boot-order contract. After HuleEdu
`TASK-0509`, the expected recovery shape is:

- Tier 0 edge/shared services (`nginx-proxy`, `acme-companion`, `shared-postgres`,
  `hemma-reserved-default-host`) may auto-recover through `restart: unless-stopped`.
- Runtime lanes, including `skriptoteket-web` and `skriptoteket-worker`, are
  normalized to `restart=no` so staged startup is not bypassed after reboot.
- HuleEdu host-wide startup restores Skriptoteket and then retains
  `api.hule.education` TLS/SNI, Gateway health, auth ceremony, and protected API
  proof.

Keep the readiness states separate:

- `https://skriptoteket.hule.education/healthz` proves Skriptoteket self-health
  only.
- Public Klassrumskartan app/share routes are direct Skriptoteket public
  surfaces and must not require a live HuleEdu browser session.
- Protected Skriptoteket APIs are certified only through
  `https://api.hule.education/api/...`; a green app-host health check is not
  auth readiness.

Run HuleEdu-owned post-reboot proof from the HuleEdu repo with its wrapper
surface:

```bash
pdm run run-local-pdm hemma-normalize-hostwide-restart-policy --verify
pdm run run-local-pdm hemma-start-hostwide
pdm run run-local-pdm hemma-skriptoteket-protected-api-proof
```

If these commands fail, treat the incident as HuleEdu auth-edge/provider
readiness until the Gateway, TLS/SNI, and protected-edge proof are healthy.
Do not replace that with a Skriptoteket direct protected-API shortcut.

### Canonical Deploy + Readiness Gate

The canonical local operator entrypoint is:

```bash
pdm run hemma-deploy
```

That command runs `scripts/hemma_deploy_start.sh`, which first syncs the Hemma
checkout to `origin/main` and then starts the on-host worker
`scripts/hemma_deploy_and_verify_seating_export.sh` under
`agent-secrets run --set skriptoteket-prod` as a detached remote process.
`pdm run hemma-deploy-share-previews` does the same with
`scripts/hemma_deploy_and_verify_share_previews.sh`. These launchers are the
only deploy routes; never start a deploy worker directly. The launcher prints:

- the remote PID
- the authoritative remote raw-log path
- the remote PID-file path
- the suggested `pdm run hemma-deploy-monitor -- <remote-log-path>` follow
  command

The launcher selects the revision (`origin/main`) and the secret set before it
starts the worker. The deploy logic remains in the on-host worker, which is
intentionally fail-closed. It:

- builds/redeploys Skriptoteket with `compose.prod.yaml` and the
  `compose.secrets.prod.yaml` overlay
- runs `pdm run db-upgrade` inside `skriptoteket-web`
- runs the mandatory local seating-export smoke and fails if the export does not reach immediate
  local terminal success with a Vault-backed download
- stores the smoke JSON output under `.artifacts/pr-0146-seat-export-cutover-<timestamp>/` as
  operator evidence

If you want a readable live monitor after launch, use:

```bash
pdm run hemma-deploy-monitor
```

or, for a specific log path printed by `pdm run hemma-deploy`:

```bash
pdm run hemma-deploy-monitor -- /home/paunchygent/apps/skriptoteket/.artifacts/hemma-deploy-YYYYMMDD-HHMMSS.log
```

The monitor's log display is best-effort. It replays milestone and failure
lines from the authoritative raw remote log, then follows new output with the
same filter. The monitor exits with the deploy's recorded exit status: `0` on
success, non-zero on failure. If the deploy supervisor is gone without a
recorded status, the monitor reports an error instead of inferring a result
from the log.
