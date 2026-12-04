# Localize From Locale: entry sidebar widget

The native "localize" function of Contentstack copies content from the fallback chain into a locale. With this widget, an editor can select **any** locale where the entry is already localized as the source. The widget then copies that content into the locale that the editor is editing.

Example: `fr-ca` must start from `fr-fr`, not from the `en-us` master that it falls back to.

## Where it runs

| | |
|---|---|
| UI location | Entry sidebar (`cs.cm.stack.sidebar`) |
| Route | `/sidebar-localize-from` |
| Manifest name | Localize From Locale |
| Provider | `EntrySidebarExtensionProvider` |

## Use the widget

1. Open a saved entry.
2. Change to the locale that you want to localize. Do not use the master locale.
3. Read the banner. It tells you if the locale is already localized or if it inherits fallback content.
4. In **Copy from**, select a source locale. The list shows locales where the entry is not localized, but you cannot select them.
5. Click **Copy & localize**.
6. If the target locale already has its own content, a dialog opens. Type the locale code to confirm the replacement.
7. Reload the entry to see the copied content.

> **Note:** The copy does not include changes in the open editor that you did not save.

## Configuration

None. Reads and writes go through `appSdk.stack` as the logged-in user. The role of the user must let the user update entries in the target locale.

## How it works

- The widget reads the entry in the source locale. It removes the system keys (`uid`, `_version`, `_workflow`, `publish_details`, `ACL`, and others). It writes the other fields to the target locale with `Entry.language(target).update()`. This write localizes the target. It makes a new entry version, so the history stays.
- Fields that are not localizable keep their shared values. The API ignores them in the update.
- The widget finds the localized status of the current locale without a network call. The editor payload gives the locale of the content that it shows. For an entry that is not localized, this is the fallback locale. If it is the same as the editing locale, the entry is localized.
- After a successful copy, the widget sets the status to "localized" itself. The payload of the editor stays old until the page reloads.

## Limits

- Master locale: the widget shows a message and does nothing. There is no source to localize the master from.
- You cannot localize a new draft that has no entry UID. Save the entry first.
- The widget copies the full entry. You cannot select individual fields.

## Files

| File | Purpose |
|------|---------|
| `SidebarLocalizeFrom.tsx` | Component, status banner, confirm flow |
| `api.ts` | Stack API wrapper, copy routine, system key list, error mapping |
| `types.ts` | Locale and status types |
