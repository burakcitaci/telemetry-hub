# External OTLP ingestion

[Architecture index](README.md) · [Deutsch](ingestion.de.md)

## Client key lifecycle

Organization administrators use `GET`, `POST` and `DELETE /api/admin/ingestion-keys` (DELETE adds `/:id`). [IngestionKeysController](../../apps/backend/src/modules/ingestion/ingestion-keys.controller.ts) requires both JWT and organization-admin guards and verifies the selected team belongs to the session organization before creation. [CreateIngestionKeyDto](../../apps/backend/src/modules/ingestion/ingestion-key.dto.ts) accepts a name, team ID, optional environment and a lifetime of 1–3,650 days.

[IngestionKeysService](../../apps/backend/src/modules/ingestion/ingestion-keys.service.ts) generates 32 random bytes, encodes the secret as base64url and returns it on creation. It stores the SHA-256 hex digest with organization, team, environment and timestamps through [PlatformStore](../../apps/backend/src/modules/auth/platform-store.service.ts). SQLite indexes the unique digest. Listing returns metadata. Revocation of a persisted key stamps `revokedAt` and subsequent validations fail. Reports already accepted can still reach storage.

`INGESTION_KEYS_JSON` supplies startup records, validated and loaded into a process-local map. Lookup checks that map first and then SQLite. Map entries are managed through configuration and restart, separate from the admin list and revoke endpoints. The [Helm setup generator](../../scripts/setup.mjs) can create a bootstrap key with 30-day expiry. The gateway checks the submitted key format (32–256 URL-safe characters), hashes it and rejects a missing, expired or revoked record. Runtime lookup validates the stored key record and does not recheck current team membership. Team deletion checks active persisted keys, while bootstrap keys follow configuration. See [multi-tenancy](multi-tenancy.md).

## Gateway and Collector handoff

```mermaid
sequenceDiagram
    participant SDK as External OpenTelemetry SDK
    participant GW as IngestionMiddleware :3001
    participant KEYS as IngestionKeysService
    participant SQLite as PlatformStore or bootstrap map
    participant OC as otlp/ingestion receiver :4319
    participant CH as ClickHouse native TCP :9000
    SDK->>GW: POST /api/ingest/v1/logs, traces or metrics with X-API-Key
    GW->>KEYS: Resolve submitted key
    KEYS->>SQLite: Look up SHA-256 digest and check expiry and revocation
    SQLite-->>GW: Verified organization, team and optional environment
    GW->>OC: POST /v1 signal with bearer token, verified headers and body
    OC->>OC: Normalize environment and overwrite resource ownership
    OC-->>GW: OTLP status and body
    GW-->>SDK: Upstream status, media type and body
    OC->>CH: Batch and queue export, then insert
```

[main.ts](../../apps/backend/src/main.ts) mounts `authenticate → express.raw → forward` at `/api/ingest` before the normal JSON parser and NestJS API interceptors. [IngestionMiddleware](../../apps/backend/src/modules/ingestion/ingestion.middleware.ts) accepts just `POST /v1/logs`, `/v1/traces` and `/v1/metrics` relative to that mount, with media type `application/x-protobuf` or `application/json`. Authentication runs before buffering. Express limits the raw body to `8mb`, and the handler requires a nonempty Buffer. It forwards those buffered bytes without decoding OTLP. Content encoding is handled by the raw parser before forwarding, whose generated headers omit the original content-encoding header.

| Result             | Gateway behavior                                                                                                           |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| 404                | Unsupported relative path or method                                                                                        |
| 503                | Internal token unset, or forward fails/times out                                                                           |
| 401                | Missing or invalid client key                                                                                              |
| 415                | Media type outside the accepted OTLP types                                                                                 |
| 400 / 413          | Empty payload / body over raw parser limit                                                                                 |
| Collector response | Gateway relays status, media type and response bytes, including any OTLP partial-success information sent by the Collector |

The gateway uses `INGESTION_COLLECTOR_ENDPOINT` (default `http://localhost:4319`) and a 10 s `fetch` deadline. It creates fresh headers with media type, `Authorization: Bearer …`, `X-Telemetry-Org`, `X-Telemetry-Team`, and `X-Telemetry-Environment` for keys bound to an environment. It discards client credentials, cookies and client-supplied tenant headers. The [Collector](../../infra/charts/observability/templates/collector-config.yaml) authenticates the internal bearer, reads metadata on HTTP 4319, normalizes the legacy environment key, deletes incoming resource `org.slug`/`team.id` and writes the verified values. A key-bound environment replaces `deployment.environment.name`; otherwise the SDK environment remains. Individual signal attributes remain client-supplied.

## Verification from the application

The [onboarding page](../../apps/frontend/src/features/onboarding/connect-application-page.tsx) uses admin-only [`GET /api/ingestion-status`](../../apps/backend/src/modules/telemetry/controllers/ingestion-status.controller.ts) to check data arrival. The query checks organization, team, service and environment over the last 15 minutes using the newest timestamp for logs, traces and gauge/sum/histogram metrics. This is a read of stored data, independent of the status of a specific forwarded HTTP request. See [getConnectionStatus](../../apps/backend/src/modules/telemetry/services/clickhouse.service.ts), [gateway tests](../../apps/backend/src/modules/ingestion/ingestion.test.ts) and the [Kind integration guide](../advanced-setup.en.md#backend-onboarding).
