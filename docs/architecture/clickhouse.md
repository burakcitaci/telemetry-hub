# ClickHouse storage

[Architecture index](README.md) · [Deutsch](clickhouse.de.md)

## Schema ownership

The [Collector ClickHouse exporter](../../infra/charts/observability/templates/collector-config.yaml) owns base telemetry table creation (`create_schema: true`) and inserts through native TCP `9000`. It targets `default`, with table names `otel_logs` and `otel_traces` and the prefix `otel_metrics`. ClickHouse executes the DDL and inserts and stores the resulting parts. The SDK and ingestion gateway send OTLP and do not write rows. SQLite is the independent platform store for identities, configuration and monitor operations.

[ClickhouseService](../../apps/backend/src/modules/telemetry/services/clickhouse.service.ts) connects over HTTP, normally to `clickhouse:8123`. Its settings are `CLICKHOUSE_HOST`, `CLICKHOUSE_PORT`, `CLICKHOUSE_DATABASE`, `CLICKHOUSE_USERNAME`, `CLICKHOUSE_PASSWORD` and `CLICKHOUSE_TIMEOUT` (defaults `clickhouse`, `8123`, `default`, `default`, empty password and 30,000 ms). Changing the backend database alone leaves the Collector pointed at its configured destination. See [clickhouse.config.ts](../../apps/backend/src/config/clickhouse.config.ts) and [URL construction](../../apps/backend/src/modules/telemetry/services/clickhouse-url.ts).

Startup checks log and trace table presence and logs missing-table or connection warnings. The first tenant query waits for the five required tables (logs, traces, gauge, sum, histogram), checks for optional exponential histogram/summary tables and applies the following clauses via `ALTER TABLE` to each existing target:

```sql
ADD COLUMN IF NOT EXISTS org_slug String MATERIALIZED ResourceAttributes['org.slug'],
ADD COLUMN IF NOT EXISTS team_id String MATERIALIZED ResourceAttributes['team.id']
```

The process shares one in-flight schema promise. Failure resets it so the next query can try again. A successful initialization is cached until restart. A table created or replaced later may need separate schema reconciliation or a backend restart. The application adds these two materialized columns. The Collector is responsible for the base tables, and query readiness therefore depends on both components. The command uses `IF NOT EXISTS`, so it does not repair conflicting existing definitions. See [schema ownership and recovery](../operations.md#task-ops-4--schema-ownership-backup-and-restore).

## Deployed tables and types

The referenced [chart](../../infra/charts/observability/values.yaml) pins Collector contrib `0.153.0` and ClickHouse `26.3.17.56`. Base DDL comes from the exporter image. The types below were checked against `system.columns` and `system.tables` in the local Kind deployment of those versions. [ClickhouseService](../../apps/backend/src/modules/telemetry/services/clickhouse.service.ts) and [MetricsService](../../apps/backend/src/modules/telemetry/services/metrics.service.ts) define which columns the application queries. Inspect the running schema after upgrades or volume restores.

| Table in `default`                   | Data columns                                                                                                                                                                                                                                                                                                                              |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `otel_logs`                          | `Timestamp DateTime64(9)`; `TraceId`, `SpanId`, `Body`, `EventName`, `ScopeName` as `String`; `TraceFlags`, `SeverityNumber` as `UInt8`; `SeverityText`, `ServiceName`, `ResourceSchemaUrl`, `ScopeSchemaUrl`, `ScopeVersion` as `LowCardinality(String)`; `ResourceAttributes`, `ScopeAttributes`, `LogAttributes` as attribute maps.    |
| `otel_traces`                        | `Timestamp DateTime64(9)`; `TraceId`, `SpanId`, `ParentSpanId`, `TraceState`, `StatusMessage` as `String`; `Duration UInt64` in ns; `SpanName`, `SpanKind`, `ServiceName`, `ScopeName`, `ScopeVersion`, `StatusCode` as `LowCardinality(String)`; `ResourceAttributes`, `SpanAttributes` as maps; nested `Events.*` and `Links.*` arrays. |
| `otel_metrics_gauge`                 | Common metric columns plus `Value Float64` and exemplars.                                                                                                                                                                                                                                                                                 |
| `otel_metrics_sum`                   | Common metric columns plus `Value Float64`, `AggregationTemporality Int32`, `IsMonotonic Bool` and exemplars.                                                                                                                                                                                                                             |
| `otel_metrics_histogram`             | Common metric columns plus `Count UInt64`, `Sum`, `Min`, `Max` as `Float64`, `BucketCounts Array(UInt64)`, `ExplicitBounds Array(Float64)`, `AggregationTemporality Int32` and exemplars.                                                                                                                                                 |
| `otel_metrics_exponential_histogram` | Common metric columns plus `Count`, `ZeroCount` as `UInt64`, `Sum`, `Min`, `Max` as `Float64`, `Scale`, `PositiveOffset`, `NegativeOffset`, `AggregationTemporality` as `Int32`, positive/negative bucket arrays of `UInt64` and exemplars.                                                                                               |
| `otel_metrics_summary`               | Common metric columns plus `Count UInt64`, `Sum Float64` and nested `ValueAtQuantiles.Quantile` / `ValueAtQuantiles.Value` arrays of `Float64`.                                                                                                                                                                                           |

The attribute maps use `Map(LowCardinality(String), String)`. `ResourceAttributes` contains producer metadata such as `service.name` and `deployment.environment.name` and the trusted `org.slug` and `team.id` on the ingestion path. `LogAttributes` contains event-level data such as `context`, `url` or `stack_trace`. `SpanAttributes` describes individual spans, and metric `Attributes` describes data points. Scope columns describe the instrumentation scope. Individual signal maps that happen to carry tenant-like keys have no role in the materialized ownership columns.

Common metric columns are `StartTimeUnix` and `TimeUnix` (`DateTime64(9)`), `ServiceName` (`LowCardinality(String)`), `MetricName`, `MetricDescription`, `MetricUnit`, `ResourceSchemaUrl`, `ScopeName`, `ScopeVersion`, `ScopeSchemaUrl` (`String`), `ResourceAttributes`, `ScopeAttributes`, `Attributes` (maps) and `Flags`, `ScopeDroppedAttrCount` (`UInt32`). Where present, `Exemplars.*` stores arrays of filtered attribute maps, timestamps, values, span IDs and trace IDs.

The observed `otel_logs` also has exporter-materialized columns for `deployment.environment.name` and selected Kubernetes resource keys. The exporter creates the `otel_traces_trace_id_ts` helper table with `TraceId String` and `Start`/`End DateTime`, populated by `otel_traces_trace_id_ts_mv`. The current trace detail API queries `otel_traces` directly. The observed data tables use MergeTree and daily partitions on `Timestamp` or `TimeUnix`. The helper partitions by `Start`.

## Retention, batches and failures

- **Retention.** The exporter configures `ttl: 168h`. The observed MergeTree signal tables have a seven-day TTL relative to `Timestamp` for logs/traces and `TimeUnix` for metrics, with the helper table based on `Start`. TTL cleanup is asynchronous. A configured TTL is separate from application time windows, SQLite alert retention and actual backup policy. Existing DDL can differ from current configuration.
- **Export buffering.** The Collector batch processor has a 10 s timeout and send threshold of 512. The exporter has a 30 s write timeout and 10 s dial timeout. Its sending queue is enabled, sized at 5,000, with 10 consumers and no storage extension configured. Retries are enabled with 5 s initial interval, 30 s maximum interval and 300 s maximum elapsed time.
- **Availability.** A short ClickHouse outage can be absorbed while buffers and retry budget remain. Queue overflow, deadline exhaustion, permanent schema or permissions errors and process restarts can drop telemetry. Acknowledgement from the OTLP receiver precedes any guarantee that the row is queryable. ClickHouse PVCs and Compose volumes protect already stored data across ordinary restarts, subject to volume retention. See [the chart deployment](../../infra/charts/observability/templates/clickhouse-deployment.yaml), [Compose](../../compose.yaml) and [backup and recovery](../operations.md#task-ops-4--schema-ownership-backup-and-restore).
- **Read behavior.** Readiness pings ClickHouse. Missing tables can still block tenant reads and resource budgets can fail a query under load. Log and trace lists cap rows scanned at 200,000, bytes scanned at 64 MiB, result rows at 500, result bytes at 8 MiB, execution time at 10 s and query memory at 256 MiB with overflow modes set to throw. These are list-query settings and other reads may use different budgets. See [ClickhouseService](../../apps/backend/src/modules/telemetry/services/clickhouse.service.ts).

## Example read queries

Bind placeholders using a ClickHouse client. These examples illustrate predicates and key columns. Access through the API derives `tenant` from the session and can add more filters, including catalog-aware team selection. Direct database queries rely on the operator's own authorization.

```sql
SELECT Timestamp, ServiceName, SeverityText, TraceId, Body
FROM default.otel_logs
WHERE org_slug = {tenant:String}
  AND team_id = {team:String}
  AND Timestamp >= now() - INTERVAL 1 HOUR
ORDER BY Timestamp DESC
LIMIT 100;

SELECT TraceId, SpanId, ParentSpanId, SpanName, Duration
FROM default.otel_traces
WHERE org_slug = {tenant:String} AND TraceId = {traceId:String}
ORDER BY Timestamp
LIMIT 500;

SELECT TimeUnix, Value, Attributes
FROM default.otel_metrics_gauge
WHERE org_slug = {tenant:String}
  AND ServiceName = {service:String}
  AND MetricName = {metric:String}
ORDER BY TimeUnix DESC
LIMIT 100;
```

Logs and traces can correlate via stored `TraceId` and `SpanId`; the UI requests the trace by ID under the current scope. Metrics can share organization, team, service, environment and time dimensions. The stored exemplar columns do not form a cross-signal join in the Metrics Explorer. See [multi-tenancy](multi-tenancy.md), [tracing](tracing.md) and [metrics](metrics.md).
