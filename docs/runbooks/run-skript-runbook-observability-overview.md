---
type: runbook
id: RUN-SKRIPT-runbook-observability-overview
title: 'Runbook: Observability Overview'
repository: skriptoteket
owners:
  - kind: service
    id: skriptoteket
created: '2026-07-31'
status: active
retired_ids:
  - RUN-observability
summary: 'Runbook: Observability Overview'
system: skriptoteket
---

## Trigger

Entry point for observability in Skriptoteket. This runbook links to focused guides for logging, metrics, tracing, and
Grafana usage.

Reference: `docs/reference/reports/ref-external-observability-integration.md`.

### Access (Home Server)

| Service    | URL                                     | Notes                                                            |
| ---------- | --------------------------------------- | ---------------------------------------------------------------- |
| Grafana    | https://grafana.hemma.hule.education    | Credentials in `~/apps/skriptoteket/.env`                        |
| Prometheus | https://prometheus.hemma.hule.education | Basic auth password in `~/apps/skriptoteket/.env`                |
| Jaeger     | https://jaeger.hemma.hule.education     | Basic auth (user `admin`, password `JAEGER_BASIC_AUTH_PASSWORD`) |

Components (ports):

- Grafana: 3000
- Prometheus: 9090
- Jaeger: 16686
- Loki: 3100
- Promtail: agent (no UI)

### Home Server Lifecycle (Observability Stack)

The observability stack runs independently via `compose.observability.yaml`.

```bash
### Start observability stack
ssh hemma "cd ~/apps/skriptoteket && env -i HOME=\"\$HOME\" PATH=\"\$PATH\" agent-secrets run --set skriptoteket-prod -- bash -c 'unset AGENT_SECRETS_VARIABLES; exec sudo -E -H env -u DOCKER_HOST -u DOCKER_CONTEXT -u DOCKER_CONFIG docker compose -f compose.observability.yaml -f compose.secrets.observability.yaml up -d'"

### Stop observability stack
ssh hemma "cd ~/apps/skriptoteket && sudo docker compose -f compose.observability.yaml down"

### Restart (e.g., after config changes)
ssh hemma "cd ~/apps/skriptoteket && sudo docker compose -f compose.observability.yaml restart"
```

### Triage Flow (Fast Path)

1. **Health check**: confirm `/healthz` is responsive.
2. **Metrics**: check request rate/latency and session file gauges.
3. **Logs**: filter by correlation ID and error code.
4. **Trace**: if enabled, jump to Jaeger and inspect spans.

### Alerts (Prometheus)

Prometheus rules are loaded, but there is no Alertmanager in this stack yet. Alerts are visible in the Prometheus UI:

1. Open https://prometheus.hemma.hule.education
2. Go to **Alerts**
3. Inspect **Pending/Firing** alerts and their labels/annotations

### Alert response (quick playbooks)

- `SkriptoteketDown` (critical): check `docker ps`, inspect `skriptoteket-web` logs, restart via `compose.prod.yaml` if needed.
- `SkriptoteketHighErrorRate` (warning): use Grafana HTTP dashboard to identify endpoint → pivot to Loki logs by `correlation_id`/`trace_id` → open Jaeger trace.
- `SkriptoteketHighLatency` (warning): identify slow endpoint in Grafana → inspect trace spans in Jaeger for the slow path → correlate to logs.
- `SkriptoteketSessionFilesQuota` (warning): confirm `skriptoteket_session_files_bytes_total` and run the session-file cleanup commands if appropriate.

### End-to-End Verification (Grafana ↔ Loki ↔ Jaeger)

Notes:

- `/healthz` and `/metrics` are excluded from tracing; use an API route (e.g. `/api/v1/auth/me`) when you need a trace.
- Grafana correlation depends on pinned datasource UIDs: `prometheus`, `loki`, `jaeger` (see provisioning).

Minimal smoke (from `hemma`):

```bash
CID="$(python3 -c 'import uuid; print(uuid.uuid4())')"
curl -sS -o /dev/null -w "%{http_code}\n" -H "X-Correlation-ID: ${CID}" \
  https://skriptoteket.hule.education/api/v1/auth/me
```

Then in Grafana Explore:

1. Search Loki logs for `${CID}`.
2. Click **View Trace** on the extracted `trace_id` field → Jaeger opens.
3. In Jaeger, click **View Logs** → Loki opens with the trace filter.

### Runbooks

- Logging + correlation: `docs/runbooks/runbook-observability-logging.md`
- Metrics + Prometheus: `docs/runbooks/runbook-observability-metrics.md`
- Grafana dashboards + data sources: `docs/runbooks/runbook-observability-grafana.md`
- Tracing + Jaeger: `docs/runbooks/runbook-observability-tracing.md`

## Preconditions

The source material below remains authoritative for this section.

## Steps

The source material below remains authoritative for this section.

## Expected Results

Verification expectations remain in the retained source material below.

## Stop Conditions

The source boundaries and recovery limits remain preserved below.

## Rollback

The source boundaries and recovery limits remain preserved below.
