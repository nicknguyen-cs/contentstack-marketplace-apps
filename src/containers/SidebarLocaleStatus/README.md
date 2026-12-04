# Locale Status: entry sidebar widget

This widget shows one card for each locale of the stack. Each card shows this data for the open entry:

| Item | Shows |
|---|---|
| **Localized** | If the entry has its own copy in that locale. If not, the locale that it falls back to. |
| **Saved** | The time of the last save of the localized copy, and its version number. |
| **Published** | One line for each environment, with the publish time and version. A **stale** chip shows if the entry was saved after that publish. |
| **Workflow** | The workflow stage of the localized copy, with its color. The due date shows if it is set. |

The master locale and the locale that you edit have a chip (**master**, **editing**). They show at the top of the list. The **Hide locales that aren't localized** checkbox hides the locales where the entry is not localized. The header shows "X of Y locales localized".

## Where it runs

| | |
|---|---|
| UI location | Entry sidebar (`cs.cm.stack.sidebar`) |
| Route | `/sidebar-locale-status` |
| Manifest name | Locale Status |
| Provider | `EntrySidebarExtensionProvider` |

## Configuration

None. All reads go through `appSdk.stack`, which runs as the logged-in user. If the role of the user cannot read the entry in a locale, that card shows an error. The other cards show as usual.

## How it works

1. Read the locales and environments of the stack one time.
2. Read the entry one time for each locale, with `include_publish_details=true` and `include_workflow=true`. A maximum of four requests run at the same time. Thus a stack with many locales stays below the Management API rate limit.
3. Make one row for each locale. For a locale where the entry is not localized, the CMA returns the fallback copy. The `locale` field of that copy is the fallback locale. Thus `response.locale === requested locale` is the test for localization. No separate "entry languages" call is necessary.
4. Do the steps again when the editor sends `onSave`, `onPublish`, or `onUnPublish`. Also do them again when you click the refresh button. The widget ignores the results of an older refresh.

## Design decisions

- **Rows that are not localized show a dash for Saved and Workflow.** The copy that the widget reads is from the fallback locale. Its save time and workflow stage would show with the wrong label. The widget shows the publish data, because Contentstack records each publish for the target locale. This data is correct also for inherited content.
- **Stale detection** compares the published version with the current version of the same copy. Thus it is correct also for inherited publishes. If the API does not give the version, the widget does not show a stale chip.
- Errors apply to one row only. An error never clears the widget.

## Files

| File | Purpose |
|------|---------|
| `SidebarLocaleStatus.tsx` | Component, refresh orchestration, card rendering |
| `api.ts` | Typed wrapper over `appSdk.stack`, concurrency limiter, row builder, error mapping |
| `format.ts` | Relative and absolute time formatting |
| `types.ts` | Row and API response types |
| `SidebarLocaleStatus.module.css` | Styles |
