# Reference Picker: custom field

This custom field replaces the native reference field. It reads the allowed content types of the field from the schema. It opens a modal with a content type dropdown and a table of entries. You can select more than one entry. The field saves the selection in the same shape as a normal reference field: `[{ uid, _content_type_uid }]`.

## Where it runs

| | |
|---|---|
| UI location | Custom field (`cs.cm.stack.custom_field`) |
| Route | `/custom-reference-field` |
| Manifest name | Reference Picker |

## Use the field

1. Click **Select Reference**. The picker opens. The references that the field has now are selected.
2. In **Content Type**, select a content type.
3. Select the entries that you want.
4. To add entries from a different content type, select that content type. Then select the entries.
5. Click **Add Selected**.

The selected entries show as reference rows. To remove an entry, click the remove button on its row. The frame changes its height to fit the list.

## Configuration

None. The field gets entries through the Management SDK, with the App SDK adapter. Thus the role of the logged-in user applies. The allowed content types come from the `reference_to` setting of the field.

## How it works

1. When the field opens, it groups the saved references by content type.
2. For each group, it sends one query: `uid: { $in: [...] }`. This query gets the entry titles. Example: five references in two content types make two requests.
3. If a query fails, the row shows the entry UID in place of the title.
4. Each row uses the Venus `EntryReferenceDetails` component.

## Limits

- The entry table shows the default first page of results for each content type. There is no pagination and no search box.
- The saved order is the order of selection in the modal. The entries are grouped by content type. The content type that you changed last comes at the end.

## Files

| File | Purpose |
|------|---------|
| `CustomReferenceField.tsx` | Field, rehydration, frame sizing |
| `components/SelectModal.tsx` | Content type select and entry table |
