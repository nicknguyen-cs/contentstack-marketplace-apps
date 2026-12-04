# Custom Dashboard: stack dashboard widget

This dashboard is a grid of widgets. You select the widgets from a registry. Global filters for content type, locale, and workflow stage apply to all widgets. When a filter changes, the grid gets the data again. The browser keeps your widget selection.

## Where it runs

| | |
|---|---|
| UI location | Stack dashboard (`cs.cm.stack.dashboard`), full width |
| Route | `/custom-dashboard` |

## Widgets

| Widget | Shows | Needs |
|--------|-------|-------|
| **Draft vs Published** | For each content type: the number of draft entries, published entries, and entries changed after publish | Nothing more |
| **Approval Aging** | The time that entries stay in workflow stages that require approval | Nothing more |
| **Branch Merge Activity** | The number of branches and the latest merge jobs | Branches enabled, and a management token |

If no content type filter is set, **Draft vs Published** reads the first five content types. It reads a maximum of 100 entries for each content type.

## Configuration

Only the merge-activity widget needs a **Management Token** in [App Configuration](../AppConfiguration/README.md). The App SDK proxy cannot get to the branch queue endpoint. The other two widgets use the proxy.

> **Note:** The proxy can return 403 if the installation scopes do not agree with the calls. See the access patterns in the root `CLAUDE.md`.

## Use the dashboard

1. Open the stack dashboard.
2. Click **+ Add Widget**.
3. In the picker, click **Add** next to each widget that you want. To remove a widget, click **Remove**.
4. Select the filters for content type, locale, and workflow stage. The grid gets the data again.

## Add a widget

1. Make a folder under `widgets/`.
2. In the folder, export a `WidgetModule` (the shipped widgets do this in `manifest.ts`): `{ manifest, fetchData(filters, callCmaApi), Component }`.
3. Set these keys in the manifest:

| Key | Value |
|-----|-------|
| `id` | Unique ID of the widget |
| `title` | Title on the card |
| `description` | Description in the picker |
| `category` | `content`, `workflow`, or `analytics` |
| `supportedFilters` | The filters that the widget uses: `contentType`, `locale`, `workflowStatus`, `dateRange` |
| `defaultCols` | Width in the grid (1 to 3 columns) |

4. Register the module in `widgets/registry.ts`. The widget then shows in the **+ Add Widget** picker.

The shell controls the loading state and the error state of each widget.

## How it works

- The filter dropdowns get their options from `/v3/content_types`, `/v3/locales`, and `/v3/workflows`. If one call fails, its dropdown is empty. The other dropdowns still work.
- API calls go through `useBranchCmaApi().callBranchApi`. Branch endpoints go directly with the management token. All other calls go through the proxy.
- The widget selection is in `localStorage`, with the key `cs-dashboard-widgets`.

## Files

| File | Purpose |
|------|---------|
| `CustomDashboard.tsx` | Shell, filters, fetch orchestration |
| `components/` | DashboardHeader, GlobalFilters, WidgetGrid, WidgetCard, WidgetPicker |
| `widgets/registry.ts` | Widget registry |
| `widgets/*/` | One folder per widget |
