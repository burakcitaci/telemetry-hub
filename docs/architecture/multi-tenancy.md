# Multi-tenancy

[Architecture index](README.md) · [Deutsch](multi-tenancy.de.md)

## Identities and scopes

An organization is identified by its slug. [PlatformStore](../../apps/backend/src/modules/auth/platform-store.service.ts) seeds users and their teams from `AUTH_USERS_JSON` and persists users, teams, ingestion keys, service metadata and monitor records in SQLite. An org-scoped bootstrap marker prevents reseeding removed accounts on every start. Team IDs are scoped to an organization. [AdminService](../../apps/backend/src/modules/auth/admin.service.ts) validates team membership of the organization when editing users and assigning keys. This is distinct from telemetry filtering.

```mermaid
flowchart TD
    Login["Browser login with org, email and password"] --> Auth["AuthService and PlatformStore"]
    Auth -->|"HS256 session cookie"| Guard["TenantJwtGuard"]
    Guard -->|"Verified org, role and membership"| Context["AsyncLocalStorage and active span scope"]
    Guard -->|"TenantScope and optional explorer filters"| Read["ClickhouseService.executeTenantQuery"]
    Keys["Customer X-API-Key"] --> Gateway["IngestionKeysService and IngestionMiddleware"]
    Gateway -->|"Verified metadata via HTTP :4319"| Collector["Collector resource/ingestion"]
    Context -->|"Log/span processors and exporter resource"| CollectorInternal["Collector trusted pipelines :4318"]
    Collector -->|"Native TCP :9000"| Rows[("Shared tables with org_slug and team_id")]
    CollectorInternal -->|"Native TCP :9000"| Rows
    Read -->|"HTTP :8123 with session org bound as tenant"| Rows
```

## From authentication to exported telemetry

1. **Browser session.** [AuthService](../../apps/backend/src/modules/auth/auth.service.ts) looks up organization and email, checks the password and signs a JWT with `tenantSlug`, `role`, optional `teamId`, subject and user version. [TenantJwtGuard](../../apps/backend/src/modules/auth/tenant-jwt.guard.ts) verifies the cookie and session state. [The tenant decorator](../../apps/backend/src/modules/auth/tenant-request.decorator.ts) exposes the resulting `TenantScope` to controllers.
2. **Request and span context.** [LoggerMiddleware](../../apps/backend/src/common/middleware/logger.middleware.ts) creates per-request `AsyncLocalStorage` state. The guard calls `authenticatedTelemetryScope`, which records organization, role and team membership in that state and attaches them to the concrete active span in a `WeakMap`. Team selections and other explorer filters are excluded from this trusted context.
3. **Internal logs and spans.** [TenantLogContextProcessor](../../apps/backend/src/common/telemetry/tenant-logs.ts) resolves ownership at emission. [TenantSpanContextProcessor](../../apps/backend/src/common/telemetry/tenant-traces.ts) resolves it at span end. If an organization is known, team attribution takes the catalog assignment for the service first, then the trusted scope team, then the deployment resource team or an empty string. Workers can establish scope explicitly, as [MonitoringTelemetry](../../apps/backend/src/modules/monitors/monitoring.telemetry.ts) does for evaluation. Export wrappers put ownership into the OTel resource.
4. **Deployment and metrics.** [deploymentTenantAttributes](../../apps/backend/src/common/telemetry/tenant-metrics.ts) prefers `OTEL_ORG_SLUG` and optional `OTEL_TEAM_ID`. Otherwise it uses the one distinct organization in `AUTH_USERS_JSON` or produces no deployment owner when ambiguous or invalid. Runtime metric points can provide their own trusted ownership to the internal exporter. Process telemetry without either source can be stored with an empty tenant and will be invisible to organization-scoped reads.
5. **Customer telemetry.** The [ingestion key](ingestion.md) supplies organization, team and optionally environment. The gateway forwards a trusted metadata set and the Collector overwrites resource ownership. Internal receivers rely on their authenticated producer's resource attributes.

## Enforced organization boundary and team filtering

[ClickhouseService.buildTenantFilter](../../apps/backend/src/modules/telemetry/services/clickhouse.service.ts) adds the required `org_slug = {tenant:String}` predicate. `executeTenantQuery` checks the expected predicate strings, uses parameters reconstructed from server scope and rejects missing organization or required filter predicates. The stored organization comes from materialized `ResourceAttributes['org.slug']`. The same design derives `team_id` from `ResourceAttributes['team.id']`. This is application-layer filtering on shared tables. The predicate checks are string checks over developer-built SQL.

- Team membership in a JWT describes identity. In the generic telemetry reads, organization is the access boundary for both roles. Team selections from `X-Team-Filter` or the supported stream query parameter narrow data **within** the organization. The code accepts scalar or list selections and supports analogous service, environment and status filters where applicable.
- With a team filter, catalog-owned services assigned to the selected teams are included by `ServiceName`. For services with no catalog assignment, the predicate uses stored `team_id`. Therefore changing catalog ownership can change team-filtered visibility of historical data while leaving the stored resource labels as they were.
- [ServiceMetadataController](../../apps/backend/src/modules/auth/service-metadata.controller.ts) lets authenticated users manage catalog metadata inside their organization. It validates that any selected team exists. Catalog labels are descriptive and influence team filters and internal telemetry attribution. Organization ownership continues to come from the verified session or API key. Monitor routes and operations have their own rules, described in the [monitor API reference](../../apps/backend/src/modules/monitors/README.md).

See [platform filter normalization](../../apps/backend/src/modules/auth/platform-filters.ts), [tenant filter tests](../../apps/backend/src/modules/auth/platform-filters.test.ts) and [security boundaries](security.md).
