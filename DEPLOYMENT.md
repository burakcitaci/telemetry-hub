# Local Kind deployment

This guide verifies the complete traces-and-logs path. The supported namespace is `telemetry-hub`; the Kind cluster is named `observability`.

Kind provides the backend, Collector, and ClickHouse. Vite runs the React frontend on the host and connects to the Kind backend through its port-forward.

## Start the stack

Install JavaScript dependencies once:

```bash
corepack enable
yarn install --frozen-lockfile
yarn setup
```

The setup wizard creates the first administrator and local Kubernetes secrets. Create or update the local stack:

```bash
yarn cluster:init
```

The command is safe to run when the Kind cluster already exists. It installs the metrics server, builds the backend image, and deploys the Helm release. Helm waits for the backend, collector, and ClickHouse Deployments; the script then restarts the backend so the newly loaded `local/backend:latest` image is used.

Check the result:

```bash
yarn cluster:status
kubectl --context kind-observability get services --namespace telemetry-hub
```

Expected workloads are `backend`, `clickhouse`, and `opentelemetry-collector`.

## Expose the local services

Keep this command running in its own terminal:

```bash
yarn ports:backend
```

The backend is now available at `http://localhost:3001`. ClickHouse does not need to be exposed for the application to work. For direct inspection, run this in another terminal:

```bash
yarn ports:clickhouse
```

Start the host-side frontend:

```bash
yarn dev:frontend
```

Vite prefers `http://localhost:5000`. If that port is already in use, Vite will automatically choose another port and print the exact URL. In the current local setup, `http://localhost:5003` is also allowed by backend CORS.

The backend CORS allow-list includes the common local Vite ports `5000`, `5001`, `5002`, and `5003` for both `localhost` and `127.0.0.1`. If Vite chooses a different port, add that origin in `apps/backend/src/config/cors.config.ts`, then run:

```bash
yarn cluster:reload-backend
```

## Verify health and telemetry ingestion

Check backend health:

```bash
curl http://localhost:3001/health
```

Configure an instrumented application to export OTLP data to
`http://localhost:3001/api/ingest`. Signal-specific requests use
`/api/ingest/v1/traces`, `/api/ingest/v1/logs`, and
`/api/ingest/v1/metrics`. See the
[Kind onboarding guide](docs/advanced-setup.en.md#backend-onboarding)
for the required authentication and exporter configuration. After the application emits real
traffic, allow a few seconds for collector batching and inspect the dashboard's Traces, Logs,
Metrics, and Services screens.

ClickHouse stores timestamps in UTC. The dashboard displays those timestamps in the browser's local timezone, so a user in Germany during summer time should see UTC records shifted forward by two hours.

With the ClickHouse port-forward active, verify storage directly:

```bash
curl --get http://localhost:8123/ --data-urlencode "query=SELECT count() FROM otel_traces"
curl --get http://localhost:8123/ --data-urlencode "query=SELECT count() FROM otel_logs"
```

## Apply changes

After changing backend code, rebuild, load, restart, and wait for the new pod:

```bash
yarn cluster:reload-backend
```

To force a clean Docker rebuild without using cached layers:

```bash
yarn cluster:reload-backend --no-cache
```

After changing Helm templates or values, deploy the chart and reload the backend:

```bash
yarn cluster:deploy && yarn cluster:reload-backend
```

## Troubleshooting

Show pod status and recent events:

```bash
kubectl --context kind-observability get pods --namespace telemetry-hub
kubectl --context kind-observability get events --namespace telemetry-hub --sort-by=.lastTimestamp
```

Follow component logs:

```bash
yarn logs:backend
yarn logs:collector
kubectl --context kind-observability logs --namespace telemetry-hub --selector app.kubernetes.io/name=clickhouse --tail=100
```

If the backend image cannot be pulled, load it again and restart the Deployment:

```bash
yarn cluster:reload-backend
```

If telemetry is absent, verify the path in order:

1. `curl http://localhost:3001/health` succeeds.
2. The instrumented application targets `/api/ingest/v1/{signal}` with valid
   ingestion credentials.
3. `yarn logs:backend` shows the ingestion request.
4. `yarn logs:collector` shows no ClickHouse export errors.
5. The direct ClickHouse counts above are greater than zero.

If the dashboard says the backend is unreachable but `curl http://localhost:3001/health` succeeds, check the browser port printed by Vite. A missing CORS origin usually appears in the UI as a network error.

Helm can be checked without changing the cluster:

```bash
helm lint --strict infra/charts/observability
helm template observability infra/charts/observability --namespace telemetry-hub > /tmp/telemetry-hub.yaml
```

## Cleanup

Delete the Helm release and Kind cluster:

```bash
yarn cluster:destroy
```

This permanently removes the locally stored telemetry.
