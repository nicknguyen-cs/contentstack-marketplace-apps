# Contentstack Marketplace Apps

This repository contains sample apps for the [Contentstack](https://www.contentstack.com) CMS. Use them as a starting point for a proof of concept.

The apps use the [Marketplace App Boilerplate](https://www.contentstack.com/docs/developers/developer-hub/marketplace-app-boilerplate/) and the [App SDK](https://www.contentstack.com/docs/developers/developer-hub/app-sdk). All apps are in **one Developer Hub app**. Each UI location is a route in one React, TypeScript, and Vite codebase. Examples of UI locations: sidebar widget, custom field, dashboard widget, full page. You install the app one time. Then you enable the locations that you need.

Each app has a README in its folder. This page is the catalog.

> **Caution: Proof of concept. Not ready for production. Use at your own risk.**
>
> These apps are samples and demos. Nobody did hardening, load tests, or a security review on them. Some apps write to entries, upload assets, or merge branch schemas. Try each app on a sandbox stack first. Read the limits in the README of the app before you use it on real content. There is no warranty and no support.
>
> AI (Claude) helped to write the code and the documentation. A person directed and reviewed the work.

## The apps

### Entry sidebar widgets

| App | What it does | Docs |
|-----|--------------|------|
| **Locale Status** | Shows one card for each stack locale. Each card shows if the entry is localized, when it was saved, where and when it was published, if that publish is old, and its workflow stage. | [`src/containers/SidebarLocaleStatus`](src/containers/SidebarLocaleStatus/README.md) |
| **Reference Publish Guardrail** | Before you publish a page with its references, compares each reference with the publish rules of the environment. Shows which can publish, which are blocked, and which have changes that no rule examines. Read only. | [`src/containers/SidebarPublishGuardrail`](src/containers/SidebarPublishGuardrail/README.md) |
| **Localize From Locale** | Localizes the locale that you edit. It copies content from a source locale that you select, not from the fallback chain. | [`src/containers/SidebarLocalizeFrom`](src/containers/SidebarLocalizeFrom/README.md) |
| **Entry Draft** | Saves the unsaved state of the editor to a JSON asset. You can load it again later. It does not make an entry version. | [`src/containers/SidebarWidget`](src/containers/SidebarWidget/README.md) |
| **AI Content Generator** | Fills each supported field in an entry with content from OpenAI. This includes modular blocks, groups, global fields, and JSON RTE. | [`src/containers/SidebarWidgetAiGen`](src/containers/SidebarWidgetAiGen/README.md) |
| **SEO/AEO/GEO Demo** | Sales demo. Makes an answer-engine layer for the entry. Scores an answer engine before and after. Read only. | [`src/containers/SidebarWidgetSeoPrompts`](src/containers/SidebarWidgetSeoPrompts/README.md) |

### Custom fields

| App | What it does | Docs |
|-----|--------------|------|
| **Live Collaboration** | Shows which editors are on the same entry and syncs their field changes, like Google Docs. Uses a small socket.io relay. | [`src/containers/CustomField`](src/containers/CustomField/README.md) |
| **Dynamic URL** | Makes the URL of the entry from a referenced parent, an optional taxonomy term, and the title. Keeps the URL up to date. | [`src/containers/DynamicUrl`](src/containers/DynamicUrl/README.md) |
| **Taxonomy URL** | Writes the URL field from taxonomy terms and text fields. Rules for each term let one content type have different URL patterns. Examples: `/blog/{field:slug}`, `/patchnotes/{term:franchise}/{term:season}/{field:slug}`. | [`src/containers/TaxonomyUrl`](src/containers/TaxonomyUrl/README.md) |
| **Reference Picker** | A reference field with a modal table. You can search and select entries from the allowed content types. | [`src/containers/CustomReferenceField`](src/containers/CustomReferenceField/README.md) |

### Stack dashboard widgets

| App | What it does | Docs |
|-----|--------------|------|
| **Find & Replace** | Finds and replaces plain text in all content types and locales of the stack. Shows a preview before it writes. | [`src/containers/FindReplace`](src/containers/FindReplace/README.md) |
| **Custom Dashboard** | A grid of widgets with global filters. Includes the Draft vs Published, Approval Aging, and Branch Merge Activity widgets. | [`src/containers/CustomDashboard`](src/containers/CustomDashboard/README.md) |

### Full page

| App | What it does | Docs |
|-----|--------------|------|
| **Branch Console** | Compares, merges, cherry-picks, and reverts branch schemas (content types and global fields) in Contentstack. | [`src/containers/BranchConsole`](src/containers/BranchConsole/README.md) |

### App configuration

| App | What it does | Docs |
|-----|--------------|------|
| **App Configuration** | The settings page for the other apps: stack credentials, region, and OpenAI keys. It validates the values and tests the connection. | [`src/containers/AppConfiguration`](src/containers/AppConfiguration/README.md) |

The other folders in `src/containers` are boilerplate demo pages with no changes: `AssetSidebarWidget`, `ContentTypeSidebar`, `DashboardWidget`, `FieldModifier`, `FullPage`, `GlobalFullPage`, `404`, `Tooltip`.

## Get started

### Run the app on your computer

1. Run `npm install`.
2. Run `npm run dev`. The app runs on `http://localhost:3000`.

### Add the app to Contentstack

1. In **Developer Hub**, create a new app for a stack.
2. In **Hosting**, select custom hosting. Set the URL to `http://localhost:3000` or to your hosting URL.
3. In **UI Locations**, add the locations that you need. [`manifest.json`](manifest.json) has the paths and names. Example: the Locale Status sidebar is `cs.cm.stack.sidebar` at `/sidebar-locale-status`.
4. Install the app on your stack.
5. In the stack, open the **Configuration** page of the app. Type the values that your apps need. See [App Configuration](src/containers/AppConfiguration/README.md) and the README of each app.

You can also send `manifest.json` to Developer Hub with the Contentstack CLI (`csdx app:create`, `csdx app:update`).

### Configuration for each app

| The app needs | Apps |
|-------|------|
| Only the role of the logged-in user | Locale Status, Localize From Locale, Find & Replace, Reference Picker, Dynamic URL, Taxonomy URL |
| Stack API key and management token | Entry Draft, Branch Console, Custom Dashboard (merge widget only), AI Content Generator |
| Management token (read only) | Reference Publish Guardrail (to read publish rules) |
| OpenAI API key | AI Content Generator, SEO/AEO/GEO Demo |
| A socket.io relay that runs (`server/`) | Live Collaboration |

## How the apps connect to Contentstack

The apps use three access patterns. The README of each app tells which pattern it uses.

| Pattern | Apps | How it works |
|---|---|---|
| **`appSdk.stack`** | Locale Status, Localize From Locale, Find & Replace, Reference Publish Guardrail | The host window calls the Management API as the logged-in user. The role of the user applies. You do not need a token or an app scope. Use this pattern for new apps. |
| **Management SDK over the App SDK adapter** | Dynamic URL, Taxonomy URL, Reference Picker | Uses the session of the user, like `appSdk.stack`. Uses `@contentstack/management` for typed calls. |
| **Direct `fetch` with the management token from App Configuration** | Entry Draft, Branch Console, AI Content Generator, Reference Publish Guardrail (publish rules only) | For endpoints that the App SDK proxy cannot get to. Examples: branch compare and merge, asset uploads, schema reads with a `branch` header, publish rules. |

The apps do not use the `appSdk.api` proxy for entry and branch work. The proxy returns 403 if the installation does not have the matching OAuth scopes. There is no scope for branch merge. See `src/common/hooks/useBranchCmaApi.ts` and `src/containers/FindReplace/api.ts` for the reasons.

## Repository layout

```
src/
  containers/          one folder per app (each with its own README)
  common/
    providers/         MarketplaceAppProvider + per-location providers
    hooks/             useAppSdk, useEntry, useAppConfig, useBranchCmaApi, ...
    utils/             shared helpers (findReferences, ...)
  components/          shared UI (ConfirmDialog, ErrorBoundary, ConfigModal)
server/                socket.io relay for Live Collaboration (deployed separately)
scripts/               one-off CMA scripts (e.g. global field usage report)
data/                  the demo content type schema these apps were built against
e2e/                   Playwright tests for the boilerplate locations
patches/               patch-package patch for @contentstack/app-sdk
manifest.json          Developer Hub app manifest (all UI locations and paths)
```

## Scripts

```bash
npm run dev            # dev server on :3000
npm run build          # production build to dist/
npm run preview        # serve the build
npm run format         # prettier
npm run test:chrome    # Playwright e2e (needs .env, see .env.sample)
```

> **Note:** `npm run typecheck` and `npm run lint` fail on a new checkout. The repository uses TypeScript 4.9, which cannot read the `moduleResolution: bundler` setting in tsconfig. Also, `@typescript-eslint/eslint-plugin` is not installed. Use `npm run build` to examine the code. For a full type check, run `npx -p typescript@5 tsc --noEmit`.

## Rules for the code

- `src/containers/App/App.tsx` loads each app on demand at its own route. When you add an app, add a route there and an entry in `manifest.json`.
- Put entry sidebar routes in `EntrySidebarExtensionProvider`. Put custom field routes in `CustomFieldExtensionProvider`.
- Each app has its own CSS module. You can use the Venus component library. Most apps use their own small stylesheets so that they fit in a 300px sidebar.
- `@typescript-eslint/no-explicit-any` is an error. The App SDK types the stack API as `any`. Thus, each app uses a small local interface for it. See `api.ts` in a sidebar app.
- Do not put secrets in the code. Tokens come from App Configuration. The socket relay URL comes from `VITE_SOCKET_URL`.

## Known gaps

- `/sidebar-draft` shows the same Entry Draft component as `/entry-sidebar`. It is not in the manifest.
- The Playwright tests examine only the boilerplate locations. They do not examine the apps above.

## License

MIT. The base is the Contentstack boilerplate (see [LICENSE](LICENSE)). The apps are built on it.
