# Local backend development

Use Node.js 24+ and Yarn 1.22.22. Install dependencies from the repository root.

```sh
yarn install --frozen-lockfile
```

For Kind dependencies, provision the stack with `yarn setup` and `yarn cluster:init`. Keep the ClickHouse and Collector port-forwards open in separate terminals. The SDK sends to the internal HTTP receiver on `4318` and the ingestion gateway forwards external traffic to `4319`.

```sh
yarn ports:clickhouse
```

```sh
kubectl --context kind-observability -n telemetry-hub port-forward svc/opentelemetry-collector 4318:4318 4319:4319
```

Set up `apps/backend/.env` using the [local settings in the advanced setup guide](./advanced-setup.en.md#local-backend-development). Specify a separate SQLite path and the internal Collector token established during local setup.

```sh
yarn build:backend
cd apps/backend
node --env-file=.env dist/app.js
```

TypeScript compilation preserves the decorator metadata NestJS needs. The Node CLI loads the file before [tracing.ts](../apps/backend/src/tracing.ts) evaluates. Use `yarn dev:backend` when the SDK-related variables are already available in the process environment. Rebuild and restart after backend code changes. Run `yarn dev:frontend` separately from the repository root. See the [deployment comparison](./architecture/overview.md#kubernetes-and-local-development).

Run backend tests and type checking from the root:

```sh
yarn check:backend
yarn test:backend
```

For a complete repository check, use `yarn verify`. Use `yarn cluster:reload-backend` to update the Kind backend independently of the host development process.
