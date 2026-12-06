# Metrics

[Architecture index](README.md) · [Deutsch](metrics.de.md)

## Producers and periodic export

```mermaid
flowchart LR
    Auto["NodeSDK instrumentations"] --> Meter["Global MeterProvider"]
    Mon["MonitoringTelemetry histograms and counters"] --> Meter
    Meter --> Reader["PeriodicExportingMetricReader"]
    Reader --> Partition["TenantMetricExporter / partitionTenantMetrics"]
    Partition -->|"HTTP JSON POST /v1/metrics :4318"| Internal["Collector metrics"]
    Customer["Customer measurements"] -->|"OTLP HTTP /api/ingest/v1/metrics :3001"| Gateway["IngestionMiddleware"]
    Gateway -->|"OTLP HTTP /v1/metrics :4319"| External["Collector metrics/ingestion"]
    Internal -->|"ClickHouse exporter TCP :9000"| DB[("otel_metrics_*")]
    External -->|"ClickHouse exporter TCP :9000"| DB
    DB -->|"ClickHouse HTTP :8123"| Api["MetricsService / MetricsController"]
    Api -->|"GET /api/metrics and /api/metrics/detail"| UI["Metrics Explorer"]
```

[tracing.ts](../../apps/backend/src/tracing.ts) registers `PeriodicExportingMetricReader` with the NodeSDK meter provider. The export interval is 15,000 ms, the reader deadline is 8,000 ms, and the `TenantMetricExporter` transport timeout is 10,000 ms. It sends HTTP JSON to the base OTLP endpoint plus `/v1/metrics`, with the shared bearer header when configured. `flushMetrics()` calls the reader's `forceFlush()`. SDK shutdown runs through the [logger shutdown hook](../../apps/backend/src/common/logger/central-logger.service.ts).

[MonitoringTelemetry](../../apps/backend/src/modules/monitors/monitoring.telemetry.ts) creates two duration histograms in seconds (`monitoring.evaluation.duration` and `monitoring.cycle.duration`) and counters for evaluations, evaluation errors, alerts and notifications. It attaches dimensions such as `signal_type`, `outcome`, `state` or `status` where applicable. These instruments currently record without explicit point-level tenant ownership. An active log/span scope around evaluation does not supply metric ownership by itself.

[partitionTenantMetrics](../../apps/backend/src/common/telemetry/tenant-metrics.ts) groups points by `org.slug` and `team.id`. A point with a string organization owns its group and defaults its team to an empty string. Otherwise the deployment resource supplies organization and team. Partition ownership is copied to each group's resource and the original point attributes and instrument scopes are preserved. The exporter forwards groups in parallel and returns the first reported failure, or one success result when all groups succeed. Empty exports return success. There is no application queue on top of the reader.

Customer SDKs export measurements using the [OTLP gateway](ingestion.md). The Collector rewrites customer resource ownership before batching and uses the same metric table prefix for both paths. Gauge, sum and explicit histogram tables are required by the API tenant schema. Exponential histogram and summary tables may appear in inventory when present. The Metrics Explorer detail implementation reads gauge, sum and explicit histogram rows. See [Collector config](../../infra/charts/observability/templates/collector-config.yaml), [schema](clickhouse.md) and [MetricsService](../../apps/backend/src/modules/telemetry/services/metrics.service.ts).

## Query and visualization

| API                                              | Behavior                                                                                                                                                                                                                                                                             |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `GET /api/metrics`                               | Discovers compatible tables from ClickHouse metadata, selects distinct service/metric pairs per table with tenant and time/environment scope, combines and paginates results in the backend. A failing table results in HTTP 503 with failed-table information.                      |
| `GET /api/metrics/detail?service=…&metric=…`     | Reads gauge, sum and histogram in parallel with a per-table limit (controller default 1,000). Normalizes resource and point maps, numeric values and histogram buckets. Returns a combined time-ordered result with a count and truncation flag. A failing source produces HTTP 503. |
| `GET /api/metrics/statistics?service=…&metric=…` | Derives statistics from a bounded detail read. Histogram quantiles use weighted bucket bounds. Quantiles depending on an unbounded overflow bucket and standard deviation with an overflow bucket return null, with incomplete distribution flagged.                                 |
| Other `/api/metrics` routes                      | Discovery, service-specific available/scope/statistics routes and specialized HTTP, GC, memory and compare routes. The query service defines the filters and supported types for each route.                                                                                         |

See [MetricsController](../../apps/backend/src/modules/telemetry/controllers/metrics.controller.ts), [MetricsService](../../apps/backend/src/modules/telemetry/services/metrics.service.ts) and [time-window normalization](../../apps/backend/src/modules/telemetry/services/telemetry-time-window.ts). Storage distinguishes point `Attributes` from producer `ResourceAttributes`. The detail SQL preserves `AggregationTemporality` for sum and histogram rows and projects the gauge value directly.

The [Metrics Explorer hook](../../apps/frontend/src/features/metrics/hooks/use-metrics.tsx) loads the catalog and selected series by service/metric name. It groups by facets including `host.name` and supports optional refresh every 30 seconds. The [chart value selector](../../apps/frontend/src/features/metrics/model.ts) shows observed values for gauge/sum and computes `sum / count` for histogram points with positive count. The [chart view](../../apps/frontend/src/features/metrics/components/metrics-view.tsx) uses the returned samples for charts, summary cards and a data table. The chart path does not compute counter rates or use exemplar IDs for trace navigation. [Service summaries](tracing.md#trace-lists-detail-and-correlation) derive request KPIs independently from spans.
