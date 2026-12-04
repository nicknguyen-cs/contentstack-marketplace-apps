# Entry Draft: entry sidebar widget

This widget saves the current state of the editor to a JSON asset. The saved state includes changes that you did not save. Later, you can load the draft back into the editor.

The widget does not write to the entry. Thus, it does not make an entry version, and it does not publish.

Use the widget to keep work in progress that you do not want to save yet. You can also use it to give a draft to a colleague.

## Where it runs

| | |
|---|---|
| UI location | Entry sidebar (`cs.cm.stack.sidebar`) |
| Routes | `/entry-sidebar` and `/sidebar-draft`. Both routes show the same component. Only `/entry-sidebar` is in the manifest. |
| Provider | `EntrySidebarExtensionProvider` |

## Configuration

The widget needs a **Stack API Key** and a **Management Token** from [App Configuration](../AppConfiguration/README.md). The region sets the API base URL. Until you set the key and the token, the widget shows a warning and the buttons are disabled.

## Use the widget

To save a draft:

1. Open an entry.
2. Make your changes. You do not have to save the entry.
3. Click **Save as draft**.

The widget reads the draft data of the editor (`entry.getDraftData()`) and removes the system keys. Then it uploads the data as an asset with the name `draft_{contentType}_{entryUid}_{locale}`. If that asset exists, the widget replaces its file.

To load a draft:

1. Open the entry.
2. Click **Load draft**. The button is disabled if no draft exists.
3. Examine the values in the form.
4. Save the entry.

The widget finds the asset by its title and downloads the JSON. Then it writes each field into the open editor with `field.setData()`.

The card shows the time of the last save. If no draft exists, it shows "No draft saved yet".

## How it works

The widget sends asset requests directly to the Management API with the management token:

| Action | Endpoint |
|---|---|
| Create | `POST /v3/assets` |
| Replace | `PUT /v3/assets/{uid}` |

The widget downloads the asset file from the CDN without custom headers. Under CORS, asset URLs do not accept an `Authorization` header.

## Limits

- Drafts are usual stack assets. Each user who can read assets can read a draft.
- There is one draft for each entry and locale.
- Load writes values to the form only. Reference, file, and custom-extension fields work only if the App SDK accepts the stored value.

## Files

| File | Purpose |
|------|---------|
| `EntrySidebar.tsx` | Component and save/load flow |
| `services.ts` | Asset find, create, replace and download |
| `types.ts` | Config and asset types |
