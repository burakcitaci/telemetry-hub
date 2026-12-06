# Tracing

[Architecture index](README.md) · [Deutsch](tracing.de.md)

## Span creation and export

```mermaid
flowchart LR
    Auto["NodeSDK auto-instrumentation"] --> End["Ended span"]
    Mon["MonitoringTelemetry monitor.evaluate"] --> End
    End --> Scope["TenantSpanContextProcessor.onEnd"]
    Scope --> Batch["BatchSpanProcessor"]
    Batch --> Exporter["TenantSpanExporter and OTLPTraceExporter"]
    Exporter -->|"OTLP HTTP JSON /v1/traces :4318"| Internal["Collector traces"]
    Client["Customer trace SDK"] -->|"OTLP HTTP /api/ingest/v1/traces :3001"| Gateway["IngestionMiddleware"]
    Gateway -->|"OTLP HTTP /v1/traces :4319"| External["Collector traces/ingestion"]
    Internal -->|"ClickHouse exporter TCP :9000"| DB[("otel_traces")]
    External -->|"ClickHouse exporter TCP :9000"| DB
```

[tracing.ts](../../apps/backend/src/tracing.ts) starts `NodeSDK` with `getNodeAutoInstrumentations()` and configures a `BatchSpanProcessor` without repository-specific queue, timing or sampler settings. The locked SDK defaults are 2,048 queued spans, up to 512 per export, a 5,000 ms scheduled delay and a 30,000 ms export timeout. The SDK reads overrides from `OTEL_BSP_MAX_QUEUE_SIZE`, `OTEL_BSP_MAX_EXPORT_BATCH_SIZE`, `OTEL_BSP_SCHEDULE_DELAY` and `OTEL_BSP_EXPORT_TIMEOUT`. NodeSDK reads `OTEL_TRACES_SAMPLER` when provided and otherwise uses a parent-based sampler with always-on roots. The Collector configuration defines no sampling processor. See the [backend dependencies](../../apps/backend/package.json), [lockfile](../../yarn.lock) and [Collector config](../../infra/charts/observability/templates/collector-config.yaml). [MonitoringTelemetry](../../apps/backend/src/modules/monitors/monitoring.telemetry.ts) adds the active `monitor.evaluate` span with monitor ID and signal type, records its tenant scope, and sets ERROR on evaluation errors. [ClickhouseService](../../apps/backend/src/modules/telemetry/services/clickhouse.service.ts) suppresses tracing around ClickHouse calls to keep internal reads, health pings and schema maintenance out of this instrumentation path.

[TenantSpanContextProcessor](../../apps/backend/src/common/telemetry/tenant-traces.ts) resolves ownership at span end. [tenant-context.ts](../../apps/backend/src/common/telemetry/tenant-context.ts) keeps attribution for the specific span object in a `WeakMap` and falls back to request-local state. The JWT guard explicitly associates the active span with the verified scope and the evaluator does so for its own span. Then the processor falls back to the deployment resource organization. Team precedence is catalog assignment, captured scope, resource team, then empty string. `TenantSpanExporter` copies the finished span and merges the captured owner into span attributes and its resource. Parent context, IDs, timings, status and events are preserved. [Tests](../../apps/backend/src/common/telemetry/tenant-traces.test.ts) exercise attribution for the same trace ID across separate spans.

`OTLPTraceExporter` sends the batch to `OTEL_EXPORTER_OTLP_ENDPOINT` plus `/v1/traces` with the internal bearer header when configured. External spans keep their trace structure and are sent through [ingestion](ingestion.md). The Collector rewrites customer resource ownership and batches both flows for inserts into `otel_traces`. See [pipeline settings](telemetry-pipeline.md) and [storage schema](clickhouse.md).

## Trace lists, detail and correlation

| API                                                            | Query and display                                                                                                                                                                                                                                                                                                                                                 |
| -------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/traces`                                              | `getTraces` scopes rows by tenant and filters before aggregating by `TraceId`. It chooses a parentless span first, then the earliest timestamp, and matches service or text filters against grouped spans. Error takes precedence over OK and UNSET for aggregated status. Duration spans the earliest start and latest end of the selected rows, in nanoseconds. |
| `GET /api/traces/detail?traceId=…`, `GET /api/traces/:traceId` | Both call `getTraceById`, filter the requested ID within the tenant scope and return up to 500 spans ordered by timestamp. This lookup applies environment and global filters, with no list time window required.                                                                                                                                                 |
| `GET /api/services/:service/metrics`                           | Trace-derived request count, mean, p50, p95, p99 and error count use spans with an empty parent ID or server span kind in the required time window. These are service KPIs computed from spans.                                                                                                                                                                   |

Sources for the endpoints and aggregation are [TracesController](../../apps/backend/src/modules/telemetry/controllers/traces.controller.ts), [ServicesController](../../apps/backend/src/modules/telemetry/controllers/services.controller.ts) and [ClickhouseService](../../apps/backend/src/modules/telemetry/services/clickhouse.service.ts).

The [Traces Explorer](../../apps/frontend/src/features/traces/traces-page.tsx) lists summaries. The [trace detail sheet](../../apps/frontend/src/features/traces/components/trace-detail-sheet.tsx) builds a parent-child waterfall from `ParentSpanId`, timestamp and duration and displays selected span attributes. Filtering and the detail limit can hide spans and their parents. The [log correlation cell](../../apps/frontend/src/features/logs/components/logs-components.tsx) uses a valid `TraceId` to open the same sheet in the current investigation scope. Both signals store trace and span identifiers. The browser requests details by ID and the API applies tenant scope again. The Metrics Explorer does not use exemplars for trace drill-down.
