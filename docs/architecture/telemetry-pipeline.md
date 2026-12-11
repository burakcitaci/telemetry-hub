# Telemetry pipeline

[Architecture index](README.md) · [Deutsch](telemetry-pipeline.de.md)

## Producers and transport

All three signals converge at the Collector and use its ClickHouse exporter. The backend has two distinct roles. It produces its own telemetry through the Node OpenTelemetry SDK, and forwards customer OTLP through the [ingestion gateway](ingestion.md). The query API is a separate read path.

| Hop                                  | Protocol and route                                                                           | Authority                                                                         |
| ------------------------------------ | -------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Customer SDK → gateway               | OTLP/HTTP JSON or protobuf, `POST /api/ingest/v1/{logs,traces,metrics}`, backend port `3001` | `X-API-Key` determines organization, team and optionally environment              |
| Gateway → Collector                  | OTLP/HTTP with the accepted media type, `POST /v1/{logs,traces,metrics}` on `4319`           | Internal bearer token and gateway-generated metadata                              |
| Backend SDK → Collector              | OTLP/HTTP JSON, `POST /v1/{logs,traces,metrics}` on `4318` by default                        | Internal bearer token; producer sets resource attribution                         |
| Trusted OTLP gRPC sender → Collector | OTLP/gRPC on `4317`                                                                          | Same internal bearer authenticator; the backend SDK uses HTTP                     |
| Collector → ClickHouse               | Native TCP `9000`, database `default`                                                        | Exporter creates the base schema and submits inserts                              |
| Query API → ClickHouse               | HTTP `8123` by default                                                                       | API derives tenant filter from user session, runs queries and adds tenant columns |

The [SDK bootstrap](../../apps/backend/src/tracing.ts) builds signal URLs from `OTEL_EXPORTER_OTLP_ENDPOINT` (fallback `http://localhost:4318`) and adds the bearer header when `INGESTION_COLLECTOR_TOKEN` is set. Its resource starts with `service.name` (`OTEL_SERVICE_NAME`, default `backend-service`), `service.version` (`OTEL_SERVICE_VERSION`, default `1.0.0`), `deployment.environment.name` (`DEPLOY_ENV`, default `production`), `host.name` and [deployment tenant attributes](multi-tenancy.md). [main.ts](../../apps/backend/src/main.ts) loads this module before NestJS builds the application. SDK environment settings therefore need to exist before module evaluation.

## Collector pipelines

The [Helm Collector config](../../infra/charts/observability/templates/collector-config.yaml) defines six pipelines. The [CI telemetry journey](../../scripts/telemetry-journey.mjs) uses the same Collector configuration in an isolated test container.

| Pipelines                                                 | Receiver                                               | Ordered processors                                                         | Exporters                               |
| --------------------------------------------------------- | ------------------------------------------------------ | -------------------------------------------------------------------------- | --------------------------------------- |
| `logs`, `traces`, `metrics`                               | `otlp` (gRPC 4317, HTTP 4318)                          | `memory_limiter` → `resource/environment` → `batch`                        | `clickhouse`, `debug` (basic verbosity) |
| `logs/ingestion`, `traces/ingestion`, `metrics/ingestion` | `otlp/ingestion` (HTTP 4319, `include_metadata: true`) | `memory_limiter` → `resource/environment` → `resource/ingestion` → `batch` | `clickhouse`                            |

1. `memory_limiter` checks every second and uses a 192 MiB limit with a 48 MiB spike allowance. It can refuse data under memory pressure.
2. `resource/environment` copies `deployment.environment` to `deployment.environment.name` when the current key is absent.
3. `resource/ingestion` replaces client resource ownership with gateway metadata and applies the environment bound to the key when provided. It runs before batching while the request metadata is available.
4. `batch` uses a 10-second timeout and `send_batch_size: 512`. The latter triggers sending and the config sets no separate maximum batch size.
5. The ClickHouse exporter connects to `tcp://clickhouse:9000?dial_timeout=10s` and performs inserts. Its queue and retry settings are documented in [ClickHouse](clickhouse.md). The debug exporter is an additional internal Collector output.

## Delivery and visibility

The gateway forwards the Collector's status and body. A successful response means the request was accepted at that boundary, and the payload can still be buffered. The application stores neither external OTLP payloads nor an ingestion receipt in SQLite. An unsuccessful write can be retried by the Collector within its configured budget. SDK buffers, the Collector batch and the exporter queue are in memory with the checked-in setup. A restart, overload, expired retries or permanent write errors can lose data that has yet to reach ClickHouse. The gateway implements a single forwarding attempt with a 10-second deadline. There is no application-level deduplication contract. See [gateway implementation](../../apps/backend/src/modules/ingestion/ingestion.middleware.ts) and [Collector config](../../infra/charts/observability/templates/collector-config.yaml).

Use the signal-specific [logs](logging.md), [traces](tracing.md) and [metrics](metrics.md) pages to follow the stored data into the dashboard. The development journey in [telemetry-journey.mjs](../../scripts/telemetry-journey.mjs) exercises gateway ingestion and subsequent application reads.
