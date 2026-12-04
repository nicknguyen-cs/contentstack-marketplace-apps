# Live Collaboration: custom field

This custom field adds live collaboration to the Contentstack entry editor, similar to Google Docs. Add the field to a content type. Then each user who has the entry open sees the other users:

- their avatars
- the field that each user is in
- their changes, while they type

The field applies changes to the **forms** of the other editors. It does not save changes to the API. Each user must still click **Save**.

## Where it runs

| | |
|---|---|
| UI location | Custom field (`cs.cm.stack.custom_field`), data type JSON |
| Route | `/custom-field-collaboration` |
| Provider | `CustomFieldExtensionProvider` |
| Backend | `server/` socket.io relay, deployed separately |

## Set up

1. Run the relay locally, or deploy it. See [Relay server](#relay-server).
2. In `.env`, set `VITE_SOCKET_URL` to the relay URL. Do this before you build the client.
3. Add the custom field to a content type.

> **Caution:** If `VITE_SOCKET_URL` is not set, the code uses a hard-coded demo tunnel URL. Replace that URL.

The field shows a small status bar with the connected users. The field keeps no data of its own.

### Relay server

```bash
cd server && npm install && npm start     # port 3001, GET /health returns "ok"
```

| Variable | Default | Purpose |
|----------|---------|---------|
| `PORT` | 3001 | Port of the relay |
| `ALLOWED_ORIGINS` | `*` | Comma-separated list of allowed origins |

You can deploy the relay on the Render free tier. Use these settings:

- Root directory: `server`
- Build command: `npm install`
- Start command: `npm start`

> **Note:** On the free tier, the relay stops after 15 minutes with no activity. It needs approximately 30 seconds to start again.

## How it works

1. Each entry UID is a socket.io room.
2. The field subscribes to `entry.onChange`.
3. On each change, the field compares the full payload with the previous snapshot. It skips system keys and its own field.
4. The field collects the changed fields and sends them after a short debounce.
5. When changes come in, the field applies them with `field.setData()`.

Two guards control incoming changes:

- A suppression set. The field does not send an applied change back to the relay.
- A one-second lock on the field that the local user types in. Thus the cursor of that user does not move.

An activity log shows each change with a path that people can read. The path includes modular block names and group names.

`CLAUDE.md` in this folder has the full data flow and the socket event reference.

## Limits

- Changes sync for each field, not for each character. If two users edit the same field at the same time, the last change wins.
- Rich text fields and JSON fields sync the full value.
- If you drag a block to a new position, `onChange` does not fire. The new order syncs with the next text edit.
- The custom field sees only the entry data that the App SDK gives.

## Files

| File | Purpose |
|------|---------|
| `CustomField.tsx` | Component: SDK init, diffing, socket handling, UI |
| `CustomField.css` | Status bar and avatars |
| `CustomField.test.tsx` | Unit tests |
| `CLAUDE.md` | Data flow and socket event reference |
| `websocket.js` | Pointer only. The relay moved to `server/index.js`. |
| `../../server/index.js` | The relay |
