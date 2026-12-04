# App Configuration

This is the settings page of the app. Contentstack shows it when you install the app on a stack. Each other app in this repo that needs credentials reads them from this page.

## Where it runs

| | |
|---|---|
| UI location | App configuration (`cs.cm.stack.config`) |
| Route | `/app-configuration` |
| Provider | `AppConfigurationExtensionProvider` |

## Fields

| Section | Field | Used by |
|---------|-------|---------|
| Stack | **Stack API Key** (`blt…`) | Entry Draft, Branch Console, Custom Dashboard, AI Content Generator |
| Stack | **Management Token** (`cs…`) | Same as above, and Reference Publish Guardrail |
| Stack | **Delivery Token** (`cs…`) | Reserved. No app reads it at this time. |
| Region | **US / EU / Azure NA**, or a custom API URL | Sets the Management API base URL for the apps above |
| OpenAI | **API Key**, optional **Org ID** | AI Content Generator, SEO/AEO/GEO Demo |

> **Note:** The page requires a value for **Delivery Token** before you can save. The value must start with `cs`.

These apps use `appSdk.stack` and need nothing from this page: Locale Status, Localize From Locale, Find & Replace.

## Use the page

1. Install the app on a stack. Contentstack opens this page.
2. Type the **Stack API Key**, **Management Token**, and **Delivery Token**.
3. Select the **Region**.
4. If your stack uses a different API URL, select **Use custom API URL**. Then type the URL in **Custom API URL**.
5. If you use the OpenAI apps, type the OpenAI **API Key**. The **Org ID** is optional.
6. Read the checklist. Correct each item that it shows.
7. Click **Test Connection** to make sure that the key and token are correct.
8. Click **Save**.

## Behavior

- The page validates each field when you change it and when you leave it. It examines the prefix (`blt`, `cs`), the URL format, and the region. The region must be in the allow-list.
- A live checklist shows the errors that remain. Until all fields are valid, `installation.setValidity` blocks the **Save** button.
- The page saves the values through `installation.setInstallationData`. It also copies the OpenAI keys into `serverConfiguration`.
- **Test Connection** sends one direct request to the Management API (`GET /v3/content_types`). It uses the key and token that you typed. Then it shows the result.
- Older installations saved keys with legacy names: `stackApiKey`, `managementToken`, `accessToken`, `openai_api_key`. The page still reads these names, with a one-time fallback.

## Security

The app keeps the management token and the OpenAI key in its installation data. The browser uses them directly. This is acceptable for internal tools and demos.

> **Caution:** For a shared or production deployment, put a backend proxy in front of OpenAI. Give the management token only the permissions that the enabled apps need.

## Files

| File | Purpose |
|------|---------|
| `AppConfiguration.tsx` | Form, validation status, save and test flows |
| `configValidation.ts` | Validation rules |
| `types.ts` | Config shape |
