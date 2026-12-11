# Telemetry Hub design system

Telemetry Hub uses a compact, neutral interface for operational work. Keep content close to its controls, use borders and spacing to establish hierarchy, and reserve saturated colors for signals and actions that benefit from them. Use the existing Radix primitives and the shared TanStack table. [shadcn/ui theming](https://ui.shadcn.com/docs/theming) · [tablecn](https://github.com/sadmann7/tablecn)

## Theme and design tokens

Edit the light and dark values in [index.css](../apps/frontend/src/index.css). Tailwind utilities and chart CSS variables read the same values. The theme follows the stored light, dark or system preference and declares the matching browser color scheme.

| Purpose                 | Tokens                                                                                       |
| ----------------------- | -------------------------------------------------------------------------------------------- |
| Page and content        | `background`, `foreground`, `card`, `card-foreground`, `popover`, `popover-foreground`       |
| Actions and interaction | `primary`, `secondary`, `accent`, corresponding foregrounds, `hover`, `selected`, `disabled` |
| Fields and separation   | `border`, `input`, `input-surface`, `ring`, `overlay`                                        |
| Supporting text         | `muted`, `muted-foreground`                                                                  |
| Operational meaning     | `success`, `warning`, `destructive`, `information`, `stale`, `unavailable`, `severity-*`     |
| Product identity        | `brand`, `brand-foreground`, `sidebar-*`                                                     |
| Series                  | `chart-1` through `chart-5`                                                                  |

Use the neutral background, card and muted surfaces for content. Pair a filled action or status with its matching foreground. Outlined fields use the stronger input border and keyboard focus uses the ring token. The sidebar selection shares the selected surface and the product mark uses the brand token.

## Typography, spacing and controls

Inter is the application font. The monospace stack is used for identifiers, queries and code. Use tabular numerals for comparable telemetry and right-align comparable numeric table columns through column metadata.

| Utility                                | Size / line height | Weight |
| -------------------------------------- | ------------------ | ------ |
| `type-page-title`                      | 24 / 32 px         | 600    |
| `type-section-title`                   | 18 / 28 px         | 600    |
| `type-card-title`                      | 16 / 24 px         | 600    |
| `type-body`                            | 14 / 20 px         | 400    |
| `type-button-label`, `type-form-label` | 14 / 20 px         | 500    |
| `type-secondary`                       | 13 / 20 px         | 400    |
| `type-caption`, `type-table-cell`      | 12 / 16 px         | 400    |
| `type-badge`, `type-table-header`      | 12 / 16 px         | 500    |
| `type-technical`                       | 12 / 20 px         | 400    |

Use the Tailwind 4 px space scale. Prefer 8 px between related controls, 24 px between page sections, and 16–24 px inside panels. Page padding is 16 px on small screens and 24 px from the medium breakpoint. Use `rounded-sm` (4 px) for small elements, `rounded-md` (6 px) for controls, `rounded-lg` (8 px) for panels and tables, and `rounded-xl` (12 px) for larger floating surfaces. Apply subtle elevation to floating menus and dialogs.

The expanded navigation sidebar is 176 px wide and uses 12 px labels. The desktop filter rail uses a 208 px width, 8 px horizontal padding and compact controls so the results retain more room. Align a page-level link with its heading when the link is closely tied to the title. Let actions wrap when their widths exceed the available space.

Buttons have compact (28 px), small (32 px), default (36 px) and large (40 px) variants. Use `icon-compact`, `icon-sm` or `icon` for square actions. Inputs and selects use the default control size. Use Lucide at 12, 14, 16, 20 or 24 px with its default stroke. Give icon actions a visible focus ring, an accessible name and a tooltip or title when the action needs an explanation. The icon size is independent of the hit area.

## Page layout and shared components

Authenticated routes use the application shell for navigation, tenant context and a single main landmark. Use `PageLayout` and `FeatureHeader` for page content, title and actions. Use `FeatureBody` and `FeatureContent` when a route has a filter sidebar. Use breadcrumbs where the route hierarchy would otherwise be unclear. Use existing Card, Sheet, Alert and form primitives. Use `ViewSkeleton`, `QueryError` and `FeatureEmptyState` for their corresponding request states. Visible loading messages and error recovery belong near the affected surface.

Use Button variants to distinguish primary, secondary, outline, ghost and destructive actions. Keep labels associated with their inputs and validation messages. Keep Radix focus management and assign an opener when a feature opens a detail sheet imperatively. Use accessible live regions for meaningful status updates. Respect reduced motion and keep comparable data usable on narrow screens.

Target 4.5:1 contrast for normal text and 3:1 for large text and the visual information that identifies controls. Keep interactive targets at least 24 by 24 CSS pixels or provide the spacing required for smaller targets. [WCAG 2.2 AA](https://www.w3.org/TR/WCAG22/)

## Data tables

Use [DataTable](../apps/frontend/src/shared/components/data-table.tsx) with typed column definitions. The feature supplies rows, data scope, labels, filters and actions. Use three areas in order.

1. The toolbar places search and supplied facet or date filters on the left. Sort and View controls appear on the right when available. External investigation toolbars and URL-driven filters can sit above this toolbar.
2. The table uses semantic headers and rows, a single outline, horizontal separators and one overflow region. Standard rows are at least 44 px. Compact rows are at least 32 px and cover logs, traces, infrastructure and raw samples. Headers are 40 px. Actionable rows expose a native details button. Use visible titles, details or copy actions to disclose truncated values. Opt into the sticky header for bounded scrolling.
3. The footer reports the result or selection count. Numbered client pagination offers row count and first, previous, next and last controls. A cursor footer shows the current page and available directions. Pass a stable row identity for selection or expandable detail.

Tables use 12 px text for headings, cells, toolbar controls and footer labels in both densities. Keep medium weight for headings and actions, tabular numerals for measurements and timestamps, and monospace for technical identifiers.

Use client sort for the rows the browser owns. Log and trace cursors retain their server order and URL-synchronized search. Header sorting reorders the current page and the footer indicates that scope. The timestamp opens the row details. Give local filters slots in the same toolbar. Use the shared ellipsis menu for contextual commands. Inline management actions can remain when the visible link or the control that restores sheet focus is part of the task. Alert inbox cards, trace waterfalls and host summaries remain specialized views.

## Status and charts

| Tone                   | Meaning                                                                            |
| ---------------------- | ---------------------------------------------------------------------------------- |
| Success                | Observed healthy result or successful operation                                    |
| Warning                | Degraded condition or approaching threshold                                        |
| Destructive / critical | Failure, critical threshold or destructive action                                  |
| Information            | Active or informational state                                                      |
| Neutral                | Category, inactive or unknown state                                                |
| Stale / unavailable    | Previously observed data with uncertain freshness, or data that cannot be observed |

Use readable domain labels in badges and legends. Retain different meanings for log severity, monitor evaluation and alert lifecycle. Unknown and missing telemetry must be visible as such. Show gaps for missing samples and use zero for measured zero.

Use the shared chart axes, grid and tooltip styles from [chart-theme.ts](../apps/frontend/src/shared/lib/chart-theme.ts). Assign categorical colors by series identity and label them in the legend. Use semantic warning and critical tokens for thresholds. Preserve unit-aware formatting at each signal's domain boundary. Waterfall percentages, indentation, chart coordinates and other data-derived geometry can use calculated dimensions.

## Contribution checklist

- Use the primitive in `components/ui/` and reusable compositions in `shared/`. Compose feature and app dependencies at the consuming boundary.
- Use semantic colors, named type roles and the Tailwind spacing scale. For external assets or specialized geometry requiring a literal, document the exception at the call site. For a literal covered by the design-system test, add `design-system-exception: <reason>` on the same line.
- Check the touched surface in both themes and at narrow and desktop widths. Verify visible focus, labels, contrast, overflow, action hit areas, loading, empty and error recovery.
- Extend the existing frontend component or browser fixtures for new shared behavior. The frontend suite checks token usage and the root lint configuration checks UI imports.

Use semantic presentation and typed alignment as shown below.

```tsx
<Button variant="outline" size="sm">Refresh</Button>
<StatusBadge status="warning">Degraded</StatusBadge>

const durationColumn = {
  accessorKey: 'durationMs',
  header: 'Duration',
  meta: { align: 'right' },
} satisfies ColumnDef<TraceRow>;
```

These classes bypass the theme and control system and fail the design checks.

```tsx
<button className="rounded-[5px] bg-blue-500 p-[9px] text-[11px]">Refresh</button>
```
