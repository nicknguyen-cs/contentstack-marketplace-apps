# Find & Replace: stack dashboard widget

This widget finds and replaces plain text in entries across the stack. You select content types and locales. You see each match with the text around it. You select the entries to change, and then you confirm.

Each update makes a new draft version. The widget never publishes.

## Where it runs

| | |
|---|---|
| UI location | Stack dashboard (`cs.cm.stack.dashboard`), full width |
| Route | `/find-replace` |
| Manifest name | Find & Replace |

## Use the widget

1. Select the content types. By default, all content types are selected.
2. Select the locales. By default, only the master locale is selected. You must select other locales yourself.
3. Enter the search term.
4. Enter the replacement.
5. If necessary, select **Case sensitive** or **Whole word only**.
6. Click **Preview matches**. The widget reads the selected entries page by page. It shows each match with a snippet on each side.
7. Select the entries to change.
8. Click **Replace…**. A dialog shows the number of replacements and the number of entries.
9. Type the search term in the dialog to confirm.
10. Read the result of each row. Each row shows success or failure.
11. If a row failed, click **Retry failed**.

If you change the form after a scan, the preview is not valid. Do the scan again before you replace.

## Configuration

None. All calls go through `appSdk.stack` as the logged-in user. The widget uses the branch that the app is loaded in. The role of the user must let the user read and update the entries.

## What gets replaced

The widget changes only `text` fields without an enum: single-line, multi-line, and markdown. The scan goes into groups, global fields, and modular blocks.

The widget does not change other fields. This prevents damage to structured values. These fields are not changed:

- JSON RTE
- Links
- Files
- References
- Selects
- Numbers
- Dates
- The top-level `url` slug

The widget always escapes the term. You cannot enter a regex.

## Safeguards

- **Fallback-locale trap.** A query in a locale that is not the master also returns fallback copies of entries that are not localized there. A write to one of these copies localizes the entry. Thus the widget skips these rows. The scan of the master locale includes their text.
- Scans are sequential: 100 entries for each page, and no parallel requests. The widget waits 150 ms between entry updates. This keeps it below the Management API rate limits. You can cancel a scan.
- The scan stops at 5000 entries. The widget then tells you to select fewer content types. It does not cut the results without a message.
- Each update sends only the top-level fields that changed. The CMA merges them.
- If the widget cannot load the list of locales, it uses the master locale from the stack data. It does not stop.

## Files

| File | Purpose |
|------|---------|
| `FindReplace.tsx` | Widget shell and state |
| `hooks/useEntryScan.ts` | Paginated scan with cancel and stale-run guard |
| `scan.ts` | Field selection from schema, matching, snippet extraction |
| `api.ts` | `appSdk.stack` wrapper, error mapping |
| `components/` | SearchForm, MatchList, ReplaceResults |
