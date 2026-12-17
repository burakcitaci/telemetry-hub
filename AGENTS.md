# Telemetry Hub

Use this guide for repository-specific working rules and verification. Start with the [README](README.md) for setup and the [operations guide](docs/operations.md) for runtime procedures.

## Workflow

- Before the first edit in each implementation block, check the affected dependencies in `graphify-out/graph.json`. Trace relevant import paths, highly connected nodes, and potential cycles. Verify the edges that matter against the source and report the findings before editing.
- Keep changes within the task scope and preserve user changes, existing behavior, and quality checks. Get approval before significant changes to architecture, public contracts, data storage, security, business workflows, or compatibility, and before major dependency changes or irreversible actions.
- After the final edit in each implementation block, manually run `yarn graph:update` once. If Yarn is unavailable, run the same script with `node scripts/graphify.mjs update .`. In the final report, include the dependency check, the update command, and its result, including unchanged outputs or errors.

## Repository and toolchain

- Use Node.js 24 and Yarn Classic 1.22.22. If dependencies are missing, run `yarn install --frozen-lockfile` from the root. Both workspaces under `apps/*` share the root TypeScript, ESLint, and Prettier configuration. Preserve the split between the `typescript` dependency, which provides the TypeScript 6 API for ESLint, and `@typescript/native`, which provides the TypeScript 7 compiler for type checks and builds.
- The frontend and backend communicate over HTTP and SSE. Keep local source imports within their respective app workspaces. Use `kebab-case` for new TypeScript files, `PascalCase` for components and types, and `camelCase` for functions.
- Update the relevant documentation when contracts, architecture, or operations change. Use the [architecture guide](docs/architecture/README.md) to trace modules, data flows, and tenant boundaries.

## Frontend

- `apps/frontend/src/app` wires up the router, app shell, and providers. Feature pages, hooks, and API adapters live in `features`, reusable building blocks in `shared`, and Radix primitives in `components/ui`. Dependencies flow from features to shared code. Keep the `@/` alias aligned with `src` in Vite and TypeScript.
- Follow the [design system](docs/DESIGN_SYSTEM.md) for tokens, layouts, tables, and charts. Reuse existing primitives and the i18next integration. Check UI changes in both themes and at narrow and wide viewport widths. For broader alignment work, see the [frontend guidelines](docs/FRONTEND_DESIGN_GUIDELINES.md).
- Use the shared [Axios client](apps/frontend/src/shared/api/client.ts) and [SSE adapter](apps/frontend/src/shared/api/event-stream.ts). Preserve session and filter behavior and shareable URL state. Handle loading, empty, and error states, and guard views against late responses.

## Backend and infrastructure

- `apps/backend/src/app.module.ts` wires up NestJS and Express. Use exported module interfaces and the existing contracts for monitor signals, repositories, and notifications. `PlatformStore` owns the SQLite connection for control data. Telemetry queries run against ClickHouse.
- Validate inputs at HTTP boundaries, derive the tenant from the verified request, and use the existing scope helpers. Parameterize SQLite and ClickHouse queries. Preserve time windows, limits, and stale-write protection. Use `withImmediateTransaction` for related synchronous SQLite writes. Translate known errors at the interface and prevent exposure of secrets, internal details, and sensitive telemetry.
- Make local runtime changes in `infra/kind` and `infra/charts/observability`. Confirm changes to the frontend API origin against the HTTP and SSE settings in the [operations guide](docs/operations.md#task-ops-2--browser-and-server-settings).

## Verification

- Run targeted tests during development. Reproduce relevant bugs with a regression test before fixing them, and use isolated fixtures and databases.
- Choose checks based on the behavior or contract affected.

| Change                  | Checks                                                                                                                         |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Frontend code           | `yarn check:frontend`, `yarn test:frontend`, `yarn build:frontend`                                                             |
| Vite config             | `yarn check:config`, `yarn test:frontend:smoke`, `yarn build:frontend`                                                         |
| Backend code            | `yarn check:backend`, `yarn test:backend`, `yarn build:backend`. Add `yarn test:integration` for HTTP or data adapter changes. |
| Onboarding or setup     | `yarn test:onboarding` for application connection, `yarn test:setup` for first-admin setup                                     |
| Kind or Helm tooling    | `yarn test:infra` and the relevant runtime check in the operations guide                                                       |
| Cross-workspace changes | `yarn verify`                                                                                                                  |

- Use `yarn dev:frontend:demo` for read-only visual inspection and `yarn test:frontend:smoke` for the demo login and API path. Both use a local fixture. If browser auto-detection fails, set `TEST_BROWSER` to a Chromium executable. Run the optional ClickHouse integration with `TEST_KIND_CLICKHOUSE=1` only in an isolated Kind cluster. See the [operations guide](docs/operations.md) and [CI workflow](.github/workflows/verify.yml).
- Before finishing, run the relevant suite and the build for code changes. Run `yarn lint` for source changes, `yarn format:check` for files it covers, and `git diff --check` for every diff. Report failed or skipped checks and their impact. See [`package.json`](package.json) for the full command list.

## Git and Graphify artifacts

- Commit and push only when explicitly requested. Before pushing, review the working tree and outgoing commits, confirm the working tree is clean, and ensure the build, tests, and `git diff --check` have passed.
- Keep `graphify-out/` local and include its artifacts in commits only when explicitly requested. Before pushing, check the outgoing range (`origin/<branch>..HEAD`) and remove unintended artifacts from it. Run Graphify updates manually and leave automatic Graphify post-commit hooks uninstalled and inactive.
