# Frontend design and implementation guidelines

Use this as a starting brief for harmonizing an existing application. Record project decisions in its own design system document and link it from the repository's contributor or agent instructions.

## 1. Establish the baseline

- Read the repository instructions, architecture, existing design documentation and previous reviews. Verify review findings against the current source.
- Inventory routes, shared primitives, stylesheets, theme entry points, data tables, charts and responsive layouts. Record each surface's data source, interactions and loading, empty, stale and error states.
- Inspect the dependency map before editing when one exists. Verify important edges and shared components against the source. Refresh the map once after the refactoring block according to repository policy.
- Capture representative screens with realistic fixtures. Record the route, viewport, theme, data scenario and relevant interaction state. Identify which supplied screenshots are references and which show problems. Record missing references and the working assumptions used in their place.
- Confirm which constraints are product requirements and which are adjustable defaults. Clarify changes to public contracts, permissions, data behavior or deployment where the repository requires approval.

## 2. Establish one visual foundation

Use the existing design system and component stack as the foundation. Introduce semantic tokens at its current theme entry point and keep app-wide changes in shared primitives. Use a neutral surface hierarchy, clear type, subtle dividers, and meaningful semantic color.

| Area                  | Guidance                                                                                                                                                                                                                                                                  |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Surfaces and text     | Define page, panel, elevated, primary text and supporting text roles. Keep light, dark and system preferences consistent where supported.                                                                                                                                 |
| Interactive states    | Define hover, selected, focused, disabled and invalid states. Give panel dividers and control boundaries separate roles so their contrast can be tuned independently.                                                                                                     |
| Semantic color        | Define success, warning, critical, information, unknown, stale and unavailable. Pair color with a readable label and use icons when they improve recognition.                                                                                                             |
| Type                  | Name roles for page titles, section titles, body, labels, table headers, table cells, captions and technical values. Use weight, line height and spacing to distinguish related roles. Use monospace for technical identifiers and tabular digits for comparable numbers. |
| Spacing and density   | Use one spacing scale and shared sizes for actions, controls and hit areas. Define compact and standard row density centrally. Choose row height and text size independently.                                                                                             |
| Borders and elevation | Use a small set of radius roles and subtle borders. Reserve elevation for floating content such as menus and dialogs.                                                                                                                                                     |
| Icons                 | Use the project icon set and a small set of sizes. Name icon-only controls and provide a tooltip when the action needs an explanation.                                                                                                                                    |

For a dense desktop application, start with a 4 px space scale, 14 px body type, 12–14 px table type, 28–40 px controls, and 32/44 px compact/standard rows. Validate those choices with real content, zoom and keyboard interaction before standardizing them. Telemetry Hub settled on 12 px table text in both densities, with medium-weight headers and actions and distinct row heights. Setting it at the shared table boundary kept the change consistent across Logs, Traces, Monitors, Services and Administration.

## 3. Compose pages and reusable components

- Give pages a recognizable order. Use the app shell, optional breadcrumbs, title and related actions, filters, main content and detail surfaces. Align a title-related action with its title where space allows. Let the action group wrap at narrow widths.
- Give a major action one clear route. Remove a redundant shortcut or card after verifying that users can still reach its destination. Keep the existing route and deep links when changing how users discover them.
- Use the smallest complete shared component. Keep reusable presentation free of feature imports. Pass domain data, labels and callbacks into it, and compose feature-specific adapters at the consuming boundary.
- Trace changes to a shared control through all of its call sites. Make a route-specific change at its composition boundary. Promote a pattern into a primitive once multiple consumers need it or a reusable contract is clear.
- Allocate horizontal space intentionally. Avoid stacking page, panel and table padding unnecessarily. Keep a filter rail narrow enough that it leaves room for results. Let long localized names and actions wrap at natural boundaries.

## 4. Use one table system

Reuse the project's existing table engine. Use semantic table markup and typed or validated column configuration. Feature code owns data and domain meaning. Shared code owns presentation and generic table interaction.

1. **Toolbar** — Place search, filters and active-filter controls together. Group sort, column visibility and contextual actions. Expose only controls the data source and the screen support.
2. **Table** — Use one bordered scroll region with horizontal row separators. Keep header and data alignment consistent. Right-align comparable numerical columns. Provide a way to inspect truncated values. Use sticky headers for bounded views where useful.
3. **Footer** — Report the count the application actually knows. Show numbered navigation for known page totals and previous/next controls for cursor-based results. Preserve the active page through refresh when it still exists. Reset or clamp it after filters or data changes as appropriate.

Keep the server's cursor order intact. If the API can sort the full result, give it the requested sort and reset the cursor. If the client sorts only loaded rows, label that scope explicitly. Telemetry Hub kept server cursor ordering for Logs and Traces and disclosed sorting within the current page.

For a row with details, put a native button or link on the most informative existing value, such as a name or timestamp. Use a separate detail column when it carries meaning, such as an expandable disclosure. Keep row clicks as a convenience alongside keyboard access. Test nested links, checkboxes and portaled menus so they trigger only their own action. For narrow screens preserve tabular comparisons with contained horizontal scrolling and wrapping toolbar controls. Use cards or a separate view when the task benefits from that presentation.

## 5. Preserve data meaning and specialized views

- Treat observed zero, empty results, missing observations, stale data and load errors as distinct states. A stale snapshot needs a freshness indicator even when it still has values.
- Keep actions and status copy tied to supported behavior and limits. Show what a search or filter covers. Preserve shareable route state, time ranges, tenant scope, deep links, and pause and refresh behavior.
- Keep domain-specific views such as timelines, trace waterfalls, maps and charts. Align their typography, grid, tooltip, legend and status colors with the design system.
- Keep series colors stable by identity. Label units and aggregation, distinguish thresholds from categorical series, and show gaps for missing samples.

## 6. Verify behavior and visual quality

- Check phone, intermediate and desktop widths. The intermediate width often exposes title and action misalignment. Exercise long text, a translated locale if applicable, the empty page, and a dense populated page.
- In each supported theme, check text contrast, selected surfaces, input boundaries and focus rings. Measure actual rendered token pairs. Telemetry Hub's browser review caught warning and success text that needed more contrast on tinted badges.
- Use the keyboard to open and close details, sort, toggle columns, operate menus and scroll contained tables. Verify focus restoration for dialogs and visible focus inside scroll regions. Respect reduced motion and zoom. Treat automated checks and a manual accessibility review as complementary.
- Use fixture-based browser tests for important user journeys and component tests for narrower behaviors. Assert computed styles and layout geometry when those are the acceptance criteria. For example, check that two routes use the same rendered table type size and that a title and its related action align at tablet width.
- Capture screenshots after fonts load and the layout and theme settle. Compare the same fixture, viewport and state. Recheck a real browser after tuning CSS. Rendered contrast, row heights and accidental overflow can differ from source expectations.
- Keep frontend development and browser smoke tests runnable against a local fixture or configurable API origin. Put deployment-specific checks in the deployment workflow. Telemetry Hub used Node and Vite to verify login, cookies and same-origin API requests on loopback, with a separate check for the packaged proxy.
- Run the repository's lint, formatting, type, tests and build checks relevant to the change. Record the command and result. If a browser run fails during navigation, rerun the affected cases and report the full-run result separately from the retry. Record unavailable infrastructure or manual checks and what they leave unverified.

## 7. Make consistency enforceable

- Document project-specific tokens, component variants, table anatomy, layouts, density, status meanings, chart styling and accessibility expectations in the project's design system.
- Add targeted lint or tests to prevent raw palette classes, ad hoc type sizes, duplicate table implementations and dependency inversions where the repository can enforce those rules reliably.
- Keep exceptions explicit and close to their use. Reasonable cases include external brand assets and data-derived chart geometry.
- Use stable task IDs and measurable acceptance criteria. Keep audits and rollout plans outside evergreen contributor instructions.

| Task                | Completion evidence                                                                                       |
| ------------------- | --------------------------------------------------------------------------------------------------------- |
| DS-01 Audit         | Route and component inventory, visual baseline, dependency findings and user flows to preserve            |
| DS-02 Foundation    | Shared tokens and primitives exercised across the relevant themes and states                              |
| DS-03 Migration     | Pages and tables use the shared conventions with equivalent task outcomes                                 |
| DS-04 Verification  | Representative screenshots or browser checks, accessibility observations and actual quality-check results |
| DS-05 Documentation | Design system reference, contribution rules and remaining project-specific exceptions                     |

Use the completed audit to list what was consolidated and why any exceptions remain. Report scope and verification limits so the next team can apply the same process to a different repository.
