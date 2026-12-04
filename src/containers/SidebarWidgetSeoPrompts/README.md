# SEO/AEO/GEO Demo Prompts: entry sidebar widget

This widget is for sales demos. It shows what answer-engine optimization does for an entry. The widget does not write to the entry.

When you click **Run demo**, the widget does these steps:

1. A generation agent reads the content of the entry. It makes an "answer layer" that is ready to publish. The layer contains:
   - Copy that starts with the answer.
   - A meta title and a meta description.
   - Key facts.
   - A buyer FAQ.
   - schema.org JSON-LD (`Article` + `FAQPage`). The widget builds the JSON-LD from the fields above with fixed code, not with the model.
2. The widget takes the buyer questions from the FAQ. It asks an answer engine each question two times:
   - One time with a reduced snippet of the page before optimization.
   - One time with the generated layer.

   The rule for both is strict: "answer only from the source, otherwise say Not stated".
3. The widget opens a modal. The modal shows the before/after scoreboard and the generated artifact.

> **Note:** The model is real. The retrieval after publish is **simulated**. The widget does not query a search engine.

## Where it runs

| | |
|---|---|
| UI location | Entry sidebar (`cs.cm.stack.sidebar`) |
| Route | `/sidebar-seo-prompts` |
| Manifest name | SEO/AEO/GEO Demo Prompts |
| Provider | `EntrySidebarExtensionProvider` |

## Configuration

Set the **OpenAI API Key** in [App Configuration](../AppConfiguration/README.md). The organization ID is optional. The widget needs no Contentstack tokens. It reads the entry through the App SDK.

> **Caution:** The browser calls OpenAI directly with the configured key. This is satisfactory for demos. For a shared installation, put a proxy in front of the OpenAI call.

## Use the widget

1. Open an entry that has content.
2. Click **Run demo**.
3. Wait for the modal to open.
4. Read the before/after scoreboard and the generated artifact.

The widget reads the editor data, so it includes changes that you did not save. The button is disabled until the key is set and the entry has content.

## Limits

- The widget uses `gpt-4o-mini` intentionally. A stronger model frequently answers the prompt well before optimization. This hides the difference that the demo must show.
- The widget tests a maximum of four questions in each run.
- If an entry has too little content, the agent can find no buyer questions. The widget then shows a message and stops.
- The header shows the cloud, the region, and the host where the app runs. The region comes from the App SDK. The cloud and the host come from the origin of the parent frame.

## Files

| File | Purpose |
|------|---------|
| `SidebarWidgetSeoPrompts.tsx` | Component, run orchestration, host detection |
| `agent.ts` | Generation agent and JSON-LD assembly |
| `promptBuilder.ts` | Degraded "before" snippet and answer-engine prompts |
| `runChat.ts` | OpenAI chat call |
| `ComparisonModal.tsx`, `Markdown.tsx` | Results UI |
