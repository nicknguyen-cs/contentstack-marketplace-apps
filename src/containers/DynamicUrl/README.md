# Dynamic URL: custom field

This field makes the URL of an entry from three sources. It keeps the URL in sync when a source changes.

```
/{parent-url}/{taxonomy-term}/{title-slug}
```

If you rename the entry, change its taxonomy term, or change its parent, the field changes only one segment. The result is always the same for the same inputs. Thus the field can make the URL again after each change, and the URL does not drift.

## Where it runs

| | |
|---|---|
| UI location | Custom field (`cs.cm.stack.custom_field`), data type text |
| Route | `/dynamic-url` |
| Manifest name | Dynamic URL |
| Provider | `CustomFieldExtensionProvider` |

## Use the field

The field shows these values:

- The current locale.
- The URL of the parent, and the locale that the URL came from.
- The taxonomy term.
- The title slug.
- The current value of the URL field.
- The composed URL.

**Auto-sync** is on by default. When an input changes, the field writes the composed URL into the URL field of the entry.

To control the URL manually:

1. Clear **Auto-sync**.
2. Click **Apply to URL field**.

## Configuration

The app has no app configuration. You can change the field UIDs for each instance of the field. Use the **config** JSON of the custom field in the content type builder:

```json
{
  "referenceFieldUid": "parent",
  "urlFieldUid": "url",
  "parentSlugFieldUid": "url",
  "taxonomyFieldUid": "taxonomies",
  "taxonomyUid": "",
  "titleFieldUid": "title"
}
```

The values above are the defaults.

- `taxonomyUid` selects the taxonomy to use when the entry has terms from more than one taxonomy. If it is empty, the field uses the first term that it finds.
- If the entry has no term, the field does not include the taxonomy segment.

## How it works

- The field reads the parent entry in the current locale of the entry. It uses the Management SDK through the App SDK adapter, so it uses the session of the user. If the parent has no URL value in that locale, the field reads the master locale.
- Taxonomy values are not localizable. Thus the field reads the term in the current locale to get its localized name. If that fails, the field makes a slug from the term UID.
- The field writes with `entry.getField(urlFieldUid).setData()`. A last-written guard prevents a write from starting a second write.
- If the entry has no parent reference, the field shows the composed URL without a parent segment. In this case it does not write the URL field.

## Bulk updates when a parent changes

If you change the URL of a parent, the field does not change its child entries from the editor. This folder has two scripts for this task. Use them as **Contentstack Automate** steps. They need Node 18 or later and no dependencies.

1. `script_1.js` finds the child entries of a changed parent entry. It returns `{ parent_url, parent_uid, references }`.
2. `script.js` writes the URL of each child in the master locale. It uses the same composition as the field, so the field and the script always agree.

Both scripts take `api_key` and `management_token` as inputs.

## Files

| File | Purpose |
|------|---------|
| `DynamicUrl.tsx` | The field (component name `ParentUrlField`) |
| `script_1.js`, `script.js` | Automate steps for cascading parent URL changes |
