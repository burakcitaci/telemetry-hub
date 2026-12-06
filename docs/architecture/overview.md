# Platform overview

[Architecture index](README.md) · [Deutsch](overview.de.md)

## Components and responsibilities

```mermaid
flowchart LR
    Client["External application SDK"] -->|"OTLP HTTP POST /api/ingest/v1/* + X-API-Key"| Gateway["NestJS IngestionMiddleware :3001"]
    SDK["Backend OpenTelemetry SDK"] -->|"OTLP HTTP JSON :4318 + Bearer"| Collector["OpenTelemetry Collector"]
    Gateway -->|"OTLP HTTP :4319 + Bearer and tenant headers"| Collector
    Collector -->|"ClickHouse native TCP :9000, inserts"| CH[("ClickHouse default database")]
    Browser["React dashboard"] -->|"HTTP /api, session cookie"| API["NestJS controllers :3001"]
    API -->|"ClickHouse HTTP :8123, queries and tenant DDL"| CH
    Gateway -->|"Key digest lookup"| SQLite[("PlatformStore / SQLite")]
    API -->|"Sessions, teams, catalog, monitors"| SQLite
    API -->|"Inventory and metrics.k8s.io"| Kube["Kubernetes API"]
```

- **Backend.** [AppModule](../../apps/backend/src/app.module.ts) assembles auth, ingestion, telemetry, metrics, health, infrastructure and monitors. [Bootstrap](../../apps/backend/src/main.ts) registers raw OTLP forwarding before regular NestJS parsing, validation, interceptors and exception filters. [TelemetryModule](../../apps/backend/src/modules/telemetry/telemetry.module.ts) and [MetricsModule](../../apps/backend/src/modules/telemetry/metrics.module.ts) expose the query APIs.
- **Frontend.** The [React router](../../apps/frontend/src/app/app.tsx) mounts authenticated routes under `/org/:tenant/*` and reconciles that path with the session. The shared [Axios client](../../apps/frontend/src/shared/api/client.ts) uses `VITE_BACKEND_URL` (fallback `http://localhost:3001`), includes credentials, and forwards URL-based filters to telemetry routes. The tenant in the SPA URL supports navigation. The API takes the organization from the verified cookie.
- **Monitoring.** [MonitorsModule](../../apps/backend/src/modules/monitors/monitors.module.ts) wires evaluation, signal adapters and notification handling. [MonitorEvaluatorService](../../apps/backend/src/modules/monitors/monitor-evaluator.service.ts) evaluates against ClickHouse, with rules, state and alert history held in [SQLite](../../apps/backend/src/modules/monitors/sqlite-monitor.repository.ts). Notification and API details live in the [monitor reference](../../apps/backend/src/modules/monitors/README.md).
- **Infrastructure status.** [KubernetesService](../../apps/backend/src/modules/infrastructure/kubernetes.service.ts) uses in-cluster credentials or local kubeconfig for inventory, and reads `metrics.k8s.io` for current resource usage. The admin-only [status API](../../apps/backend/src/modules/infrastructure/infrastructure.controller.ts) uses a separate data path from stored OTLP metrics. See [infrastructure status](../infrastructure-status.md).

## Dashboard read path

```mermaid
sequenceDiagram
    participant UI as React feature hook
    participant HTTP as shared Axios client
    participant API as NestJS controller and TenantJwtGuard
    participant DB as ClickhouseService
    participant CH as ClickHouse HTTP :8123
    UI->>HTTP: Load logs, traces, metrics or services
    HTTP->>API: GET /api/* with session cookie and optional filters
    API->>API: Verify session and extract TenantScope
    API->>DB: Build a parameterized tenant query
    DB->>CH: Query JSONEachRow after tenant schema check
    CH-->>DB: Rows or query error
    DB-->>API: Result or error
    API-->>HTTP: JSON API response
    HTTP-->>UI: Unwrapped data for tables and details
```

[ClickhouseService](../../apps/backend/src/modules/telemetry/services/clickhouse.service.ts) serves logs, traces, service discovery and trace-derived service summaries. [MetricsService](../../apps/backend/src/modules/telemetry/services/metrics.service.ts) builds metric-specific queries through the same tenant-aware client. The [transform interceptor](../../apps/backend/src/common/interceptors/transform.interceptor.ts) wraps ordinary responses as `{ data, timestamp, path, method }` and the [frontend API client](../../apps/frontend/src/shared/api/client.ts) unwraps `data`. The [filter hook](../../apps/frontend/src/shared/hooks/use-filter-options.ts) refreshes facets every 30 seconds.

| Endpoint                                             | Data source and behavior                                                                                                                                                                                                                                                                                         |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/services`                                  | `DISTINCT ServiceName` across the required log, trace and metric tables. [Services controller](../../apps/backend/src/modules/telemetry/controllers/services.controller.ts)                                                                                                                                      |
| `GET /api/services/:service/metrics`                 | Trace-derived request counts, latencies and errors for a required time window. [Trace aggregation](tracing.md#trace-lists-detail-and-correlation)                                                                                                                                                                |
| `GET /api/filters`                                   | Service and environment options within the organization and queried time window (five minutes by default). Status options are source-dependent and use the applicable filters. Monitor facets come from SQLite. [Filters controller](../../apps/backend/src/modules/telemetry/controllers/filters.controller.ts) |
| `GET /api/environments?source=logs\|traces\|metrics` | Distinct nonempty environment resource values for the requested signal. [Environments controller](../../apps/backend/src/modules/telemetry/controllers/environments.controller.ts)                                                                                                                               |
| `GET /api/service-metadata`                          | Organization-scoped catalog data from SQLite. [Catalog controller](../../apps/backend/src/modules/auth/service-metadata.controller.ts)                                                                                                                                                                           |

[EventsController](../../apps/backend/src/modules/telemetry/controllers/events.controller.ts) exposes `GET /api/events/stream`. It rechecks sessions and polls ClickHouse for log and trace fingerprints every three seconds after the previous poll, with a 15-second overlap to account for Collector delay. It sends invalidation flags and 15-second heartbeats. The [EventSource client](../../apps/frontend/src/shared/api/event-stream.ts) passes filters in the query string and the [stream hook](../../apps/frontend/src/shared/hooks/use-telemetry-stream.ts) invokes the explorer callback. Subsequent GET requests fetch rows. Metrics are outside this SSE change detection.

## Kubernetes and local development

```mermaid
flowchart LR
    Dev["Browser on localhost:5000"] -->|"HTTP port-forward localhost:3001"| BackendSvc["backend ClusterIP :3001"]
    Sender["Instrumented application"] -->|"OTLP HTTP /api/ingest/v1/* :3001"| BackendSvc
    subgraph K8s["Kind namespace telemetry-hub"]
        BackendSvc --> Backend["backend Deployment"]
        Backend -->|"OTLP HTTP :4318 or :4319"| Collector["Collector Deployment and ClusterIP :4317 / :4318 / :4319"]
        Backend -->|"HTTP :8123"| CH["ClickHouse Deployment and ClusterIP :8123 / :9000"]
        Collector -->|"native TCP :9000"| CH
        Secrets["backend-auth and telemetry-ingestion Secrets"] --> Backend
        Secrets -->|"telemetry-ingestion token"| Collector
        Config["collector-config ConfigMap"] --> Collector
        Backend --> Platform[("SQLite PVC 1 GiB")]
        CH --> Data[("ClickHouse PVC 10 GiB")]
    end
    Backend -->|"ServiceAccount via Kubernetes client"| API["Kubernetes API and metrics-server"]
```

| Mode             | Frontend and API                                                                                                                                                          | Internal dependencies                                                                                                                                                                                          |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Kind quickstart  | Host Vite defaults to `5000`; browser calls the backend forwarded to `localhost:3001`. The chart deploys no frontend or Ingress.                                          | Chart Services are ClusterIP by default. SDK uses Collector `4318`, gateway uses `4319`, reads use ClickHouse `8123`, writes use `9000`. Chart defaults set `NODE_ENV=production` and `DEPLOY_ENV=production`. |
| Compose          | Frontend published on loopback `5000` by default, nginx listens on `8080` and proxies `/api/` to `backend:3001`. The API is also published on loopback `3001` by default. | Collector and ClickHouse stay on the Compose network. Setup can render the same Collector config for the Compose mount. The backend sets `NODE_ENV=production` and `DEPLOY_ENV=local`.                         |
| Host development | Vite and NestJS can run separately. Follow the [local backend guide](../backend-dev-startup.md) for early environment loading and dependency access.                      | SDK and gateway fallbacks are `localhost:4318` and `localhost:4319`. ClickHouse defaults to `clickhouse:8123`; a host process needs a reachable address and a dedicated local SQLite path.                     |

The [Kind application deployment helper](../../scripts/deploy-backend.mjs) configures the app SDK to use `http://127.0.0.1:13001/api/ingest`. A local proxy sidecar forwards TCP to the backend service on port `3001`. Direct external clients use the gateway endpoint reachable from their own network.

The default chart runs one backend, Collector and ClickHouse replica. The backend template enforces one replica for SQLite and uses `Recreate` with persistence enabled. Both PVCs are enabled by default, with `emptyDir` as the alternative. The backend health probes use `/health` and `/health/ready`. Readiness checks ClickHouse connectivity, while the first tenant query also requires the telemetry tables and permission to add tenant columns. The Collector NetworkPolicy permits ingress on the OTLP ports from backend-labeled pods in the namespace, subject to CNI enforcement.

Sources: [Kind bootstrap](../../infra/kind/cluster-up.mjs), [Helm values](../../infra/charts/observability/values.yaml), [backend Service](../../infra/charts/observability/templates/backend-service.yaml), [backend Deployment](../../infra/charts/observability/templates/backend-deployment.yaml), [Collector Deployment](../../infra/charts/observability/templates/collector-deployment.yaml), [Collector NetworkPolicy](../../infra/charts/observability/templates/collector-network-policy.yaml), [ClickHouse Deployment](../../infra/charts/observability/templates/clickhouse-deployment.yaml), [RBAC](../../infra/charts/observability/templates/backend-rbac.yaml), [health controller](../../apps/backend/src/modules/health/controllers/health.controller.ts), [Compose](../../compose.yaml), [setup renderer](../../scripts/setup.mjs), [Vite](../../apps/frontend/vite.config.ts), [nginx](../../apps/frontend/nginx.conf).
