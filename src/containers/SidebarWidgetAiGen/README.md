# AI Content Generator: entry sidebar widget

This widget uses OpenAI to write on-topic content for all supported fields of an entry. Open an entry and type a topic. If you do not type a topic, the widget selects a random one. Click **Generate with AI** to fill the fields.

The widget does not save the entry. You examine the content and save the entry yourself.

## Where it runs

| | |
|---|---|
| UI location | Entry sidebar (`cs.cm.stack.sidebar`) |
| Route | `/sidebar-ai-generate` |
| Manifest name | AI Content Generator |
| Provider | `EntrySidebarExtensionProvider` |

> **Caution:** The browser calls OpenAI directly with the configured key. Use this only for internal work. For a shared installation, put a proxy in front of the OpenAI call.

## Features

- **One-click generation** for text, number, boolean, date, link, select, and Rich Text (JSON RTE) fields.
- **Modular Blocks**: the widget writes content for the block instances in the entry. You can also add new blocks with checkboxes.
- **Nested structures**: the widget supports groups in blocks, groups in groups, multiple-instance groups, and global fields.
- **Rich Text**: the widget makes formatted HTML (headings, lists, bold, italic). Then it changes the HTML to the Contentstack JSON RTE format.
- **Progress**: the widget shows the field that it generates or applies at that time.

## Configuration

### 1. Fill in App Configuration

On the app settings page in Contentstack, fill in these fields:

| Field | Description |
|-------|-------------|
| **Stack API Key** | The API key of your stack |
| **Management Token** | A management token that can read content types |
| **Region** | US, EU, or Azure NA. This sets the CMA base URL. |
| **OpenAI API Key** | Your OpenAI API key. The app stores it in `configuration` and in `serverConfiguration`. |
| **OpenAI Organization ID** | *(Optional)* Your OpenAI organization ID |

### 2. Add the sidebar widget

1. Add the app as a **Sidebar Widget** on each content type that you want to use it with.
2. Open an entry of that content type. The widget shows in the sidebar of the entry editor.

## Use the widget

1. Open an entry.
2. In **Topic**, type a topic. To get a random demo topic, leave it empty.
3. Optional: under **Generate new blocks**, select each block type that you want to add.
4. Click **Generate with AI**.
5. Examine the content in the fields.
6. Save the entry.

## How it works

### Generation flow

1. **Get the schema.** The widget reads the content type schema of the entry from the CMA. The schema includes the global field definitions.
2. **Find the fields (slots).** The widget compares the schema with the entry data. It makes a flat list of "slots", one for each field instance to generate. Each slot has:
   - A `path` that finds the value in the entry (example: `["page_components", 0, "hero", "title"]`).
   - A `key` that is the JSON key in the LLM prompt and response (example: `page_components.0.hero.title`).
   - The `data_type` of the field, which tells the LLM what to make.
3. **Call OpenAI.** The widget sends all slot keys and types to `gpt-4o-mini`. The system prompt describes each output format. The model returns one JSON object with one value for each field.
4. **Change the types.** The widget parses the response and changes each value to the correct type (number, boolean, link object, ISO date). For JSON RTE fields, it changes the HTML string to a JSON RTE document with `@contentstack/json-rte-serializer`.
5. **Apply to the entry.** The widget sets each value with `entry.getField(uid).setData(value)` from the App SDK:
   - **Scalar fields** (top-level text, number, and other types): the widget sets them directly.
   - **Group fields**: the widget builds a nested object or array. Then it sets it on the top-level group field.
   - **Block fields**: the widget builds the full blocks array and merges it with the blocks in the entry. Then it sets it on the blocks field.

The widget changes the entry in the editor only. It does **not save** the entry. The user examines the content and saves.

### Supported field types

| Content type field | What the widget makes |
|--------------------|-------------------|
| Single-line text | On-topic string |
| Multi-line text | On-topic paragraph |
| Rich Text (JSON RTE) | Formatted HTML, changed to a JSON RTE document |
| Number | Number that agrees with the topic |
| Boolean | `true` / `false` |
| Date (ISO) | ISO 8601 date string |
| Link | `{ title, url }` object |
| Select (enum) | One of the permitted values |
| Group (single) | Values for each child field |
| Group (multiple) | Values for each instance in the entry. For new blocks, 2 instances. |
| Modular Blocks | Values for the instances in the entry, and for the new block types that the user selects |
| Global Fields | The widget gets the referenced schema, then makes values for its fields |

**Skipped:** reference fields, file and asset fields, fields with custom extensions, and text fields with the UID `url`.

### New blocks

The sidebar shows a checkbox for each block type in the content type. Select a block type to add a new instance of it. The widget fills the fields of the new instance and adds it after the blocks in the entry. The field count next to each block type includes the fields in nested groups.

## Files

| File | Purpose |
|------|---------|
| `SidebarWidgetAiGen.tsx` | React component: UI, SDK init, orchestration |
| `generator.ts` | Schema traversal, slot building, OpenAI call, type coercion, entry apply |
| `services.ts` | CMA API calls (content type schema fetch) |
| `types.ts` | TypeScript interfaces |
| `htmlToJsonRte.ts` | HTML to JSON RTE document conversion |
| `SidebarWidgetAiGen.css` | Component styles |

## Development

```bash
npm run dev          # Start dev server on localhost:3000
npm run build        # Production build
npm run typecheck    # TypeScript check
```

1. Start the dev server.
2. In Contentstack, open an entry that has the sidebar widget.
3. The widget loads from your dev server.
