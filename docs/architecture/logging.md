# Logging

[Architecture index](README.md) · [Deutsch](logging.de.md)

## Internal log creation and export

```mermaid
flowchart LR
    Nest["NestJS and LoggerMiddleware / LoggingInterceptor"] --> CLS["CentralLoggerService"]
    CLS -->|"logs.getLogger and emit"| LP["Global LoggerProvider"]
    Mon["MonitoringTelemetry"] -->|"logs.getLogger monitoring and emit"| LP
    LP --> TCP["TenantLogContextProcessor"]
    TCP -->|"Owner captured on emit"| Batch["BatchLogRecordProcessor"]
    Batch --> Tenant["TenantLogExporter"]
    Tenant --> OTLP["OTLPLogExporter"]
    OTLP -->|"HTTP JSON POST /v1/logs :4318 + Bearer"| Col["Collector logs pipeline"]
    Col -->|"Native TCP :9000"| DB[("default.otel_logs")]
```

[main.ts](../../apps/backend/src/main.ts) imports [tracing.ts](../../apps/backend/src/tracing.ts) before creating NestJS and installs [CentralLoggerService](../../apps/backend/src/common/logger/central-logger.service.ts) through `app.useLogger`. [LoggerMiddleware](../../apps/backend/src/common/middleware/logger.middleware.ts) creates request-local state and emits an INFO record at response finish with method, path, status and IP. [LoggingInterceptor](../../apps/backend/src/common/interceptors/logging.interceptor.ts) emits DEBUG records at request entry and successful completion, and ERROR records with an error message and stack on failure. URLs and IPs are stored as attributes in these paths. `MonitoringTelemetry` can also emit directly under the `monitoring` instrumentation scope. See [monitor telemetry](../../apps/backend/src/modules/monitors/monitoring.telemetry.ts).

`CentralLoggerService` looks up the global OTel logger lazily using `OTEL_SERVICE_NAME` or `backend-service` as its instrumentation scope name. It calls `emit` with severity number/text, a formatted body and attributes. A string stays a string, an `Error` contributes its message, and other values go through `JSON.stringify`. `logWithAttributes` merges custom attributes, `error` adds `stack_trace`, and `verbose` uses severity `DEBUG2` and attribute `level: verbose`. The SDK creates the associated LogRecord and attaches span context when one is active. The logger catches synchronous emission failures and reports them through `console.error`. Console calls do not use this service's `emit` path. See [CentralLoggerService](../../apps/backend/src/common/logger/central-logger.service.ts) and [SDK bootstrap](../../apps/backend/src/tracing.ts).

1. `tracing.ts` creates a standalone `LoggerProvider` with the shared resource and registers it using `logs.setGlobalLoggerProvider(loggerProvider)`. The configured processor order is context capture, then batching.
2. `TenantLogContextProcessor.onEmit` gets the current trusted request or worker organization, falling back to resource `org.slug`. Given an organization, it resolves team by catalog service assignment, then context team, then resource team, then an empty string. It saves the owner in a `WeakMap` keyed by the record and writes the same fields into the log attributes. Records without an organization are left as emitted.
3. `BatchLogRecordProcessor` queues up to 2,000 records in memory, exports up to 10 per batch, uses a 1,000 ms scheduled delay and a 10,000 ms export timeout.
4. `TenantLogExporter` reads the captured owner from the record, merges it into the exported resource and explicitly copies SDK fields such as body, timestamps, severity, span context, attributes and instrumentation scope. This preserves fields exposed as getters and keeps tenant attribution independent of the context active when a batch flushes.
5. The underlying `OTLPLogExporter` serializes and sends HTTP JSON to the configured endpoint plus `/v1/logs`; the internal token is sent if configured. The Collector's internal pipeline applies environment normalization and batching, then exports to ClickHouse and to its basic debug output. The exporter submits inserts to ClickHouse, which stores the rows in `otel_logs`.

Source links for the processor and delivery behavior are [tenant-logs.ts](../../apps/backend/src/common/telemetry/tenant-logs.ts), [tenant-context.ts](../../apps/backend/src/common/telemetry/tenant-context.ts), [tracing.ts](../../apps/backend/src/tracing.ts) and the [Collector config](../../infra/charts/observability/templates/collector-config.yaml). The provider registration and log batch settings in `tracing.ts` include:

```ts
      maxExportBatchSize: 10,
      maxQueueSize: 2000,
      exportTimeoutMillis: 10000,
      scheduledDelayMillis: 1000,
```

Nest enables shutdown hooks. `CentralLoggerService.onApplicationShutdown` calls the cached `shutdownTelemetry()`, which shuts down the NodeSDK and separately flushes and shuts down the standalone logger provider. This is a graceful-shutdown path. A process kill or failed flush can still lose buffered records.

## Customer logs

Customer SDKs submit OTLP log payloads to `/api/ingest/v1/logs` with a client API key. They use their own logger/provider configuration. The gateway forwards the payload to `4319` and the Collector derives ownership from verified headers. The `logs/ingestion` pipeline uses the same ClickHouse exporter and table as internal logs. Customer log attributes and body remain producer data, including any tenant-like signal attributes. Row ownership comes from the resource map. See [ingestion](ingestion.md) and the [Collector config](../../infra/charts/observability/templates/collector-config.yaml).

## Query and display

[LogsController](../../apps/backend/src/modules/telemetry/controllers/logs.controller.ts) exposes `GET /api/logs` to authenticated browser sessions. [ClickhouseService.getLogs](../../apps/backend/src/modules/telemetry/services/clickhouse.service.ts) combines organization isolation with optional team, service, environment, severity, text and time filters. The search covers body, service, severity text and trace ID. Results are ordered newest first with tie breakers and bounded by limit/offset (default 100, maximum 500 rows). SQL projects the event timestamp, IDs, severity, body, resource, scope and log attributes. See [ClickHouse columns and SQL](clickhouse.md).

The [Logs API client](../../apps/frontend/src/features/logs/api.ts) and [explorer hook](../../apps/frontend/src/features/logs/hooks/use-logs.tsx) load the rows. The [logs table](../../apps/frontend/src/features/logs/components/logs-components.tsx) opens the trace detail for a valid, nonzero 32-digit hexadecimal `TraceId`. The [log detail sheet](../../apps/frontend/src/features/logs/components/log-detail-sheet.tsx) displays the log body, correlation IDs and attribute groups. A trace link can return no matching spans when spans were unsampled, have expired, or fall outside the viewer's filter scope.
