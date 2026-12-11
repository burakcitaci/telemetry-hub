# Design system implementation audit

## TASK-DS-01 · Initial audit

The local frontend is one React 19 and Vite application. Root TypeScript, ESLint and Prettier configuration already serves both workspaces. Tailwind 4 consumes CSS variables in `src/index.css`, and the existing primitives use Radix, CVA and Lucide. Axios and the SSE adapter cover HTTP and live updates. The Graphify baseline shows the shared class utility and Button as the highest-degree local UI nodes (139 and 108 incident edges). Source review found two shared-to-feature imports around trace detail and organization filters.

| Route or surface                   | Baseline and acceptance focus                                                                                                                                                          |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Shell, navigation and route errors | Shared sidebar and persisted theme already exist. Theme toggles and some borders use separate palettes. Preserve route matching, logout and filter links.                              |
| Login and connect                  | Authentication already follows the current theme. Remove bespoke elevation and align title, labels and code samples. Preserve the setup and sign-in forms.                             |
| Logs and traces                    | Share TanStack Table and server-filtered cursor navigation. Retain pause, refresh, scoped queries, keyboard detail access, correlation and trace waterfall.                            |
| Metrics                            | Uses the same table for sample rows. Time-series charts already use real timestamps and explicit gaps. Align axes, tooltips, series and numeric cells.                                 |
| Services and service detail        | Catalog uses TanStack Table. Preserve ownership links, source labels and missing measurements. Harmonize headings and detail charts.                                                   |
| Monitors and alerts                | Monitor list has custom grid rows and alert inbox has action-oriented cards. Retain distinct evaluation and alert lifecycle labels, editors and evidence.                              |
| Infrastructure                     | Four resource tables have independent CSS and expandable workload, pod and image evidence. Retain disclosure and the host visualizations.                                              |
| Administration                     | Users, teams, maintenance windows and ingestion keys use an adapter on TanStack Table with an automatic card layout. Retain forms, row actions, confirmation and narrow-screen access. |

The historical UI review describes obsolete route and chart behavior. Its findings about inconsistent visual treatments still apply. The uploaded brief contains no screenshot. The rollout uses the brief's written specification and the tablecn and shadcn references.

## Implementation plan

| Task       | Acceptance criteria                                                                                                      |
| ---------- | ------------------------------------------------------------------------------------------------------------------------ |
| TASK-DS-02 | One semantic palette for both themes. Shared type, control, density and radius roles.                                    |
| TASK-DS-03 | Existing primitives share control sizes, panel surfaces, focus and status variants.                                      |
| TASK-DS-04 | One TanStack table with consistent toolbar, sort and view controls, semantic rows, and numbered or cursor pagination.    |
| TASK-DS-05 | Common page spacing and titles across the shell, explorers, administration and standalone routes.                        |
| TASK-DS-06 | Route tables use shared anatomy and preserve supported columns, filters, actions and detail flows.                       |
| TASK-DS-07 | Series, axes and severity styles use central tokens. Unobserved measurements and chart gaps remain explicit.             |
| TASK-DS-08 | Verify keyboard controls, responsive scrolling, visible focus, contrast and reduced motion.                              |
| TASK-DS-09 | Publish the design system and enforce representative token and dependency rules in automated checks.                     |
| TASK-DS-10 | Verify lint, formatting, types, frontend tests, build and the final diff. Refresh Graphify once at the end of the block. |

Apply the foundation and primitives first, then migrate tables and their consumers, then verify routes and browser interactions. Keep the existing workspace boundaries. The frontend is the sole consumer of these UI components.

## Migration results

- Thirteen table surfaces now render through one TanStack implementation. The administration card fallback, monitor grid, infrastructure table wrapper and explorer-only pagination footer were consolidated. Infrastructure details use expandable rows and monitor commands use the shared row menu.
- Repository source inspection found two imports from shared code into features before the migration and zero afterward. App composition now supplies the trace detail renderer and organization filter scope. Direct frontend imports increased from 542 to 565 across 164 to 169 modules as shared capabilities were added. The resulting import graph had zero cycles in the source check.
- Trace waterfalls, alert evidence cards and infrastructure summaries retain their specialized layouts. Monitoring, ingestion, authorization and telemetry query contracts remain the responsibility of their existing feature adapters and backend modules.
- Chromium regression coverage includes keyboard detail and row actions, compact and standard row sizing, narrow horizontal scrolling, column visibility, light and dark token contrast, monitor pagination across refresh, and Kubernetes namespace filtering and pod detail. Screens were exercised with fixture data.
