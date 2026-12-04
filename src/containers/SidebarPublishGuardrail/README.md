# Reference Publish Guardrail: entry sidebar widget

When you publish an entry with its references, Contentstack also publishes each referenced entry. Some of these entries can have changes that are not approved. This widget shows each reference before you publish. It compares each reference with the publish rules of the stack.

The widget does not publish. It only reads data.

```
Publishing to  [production ▾]
✕ 2 blocked   ! 1 no rule   ✓ 9 ok

▾ ✓ Home Page               Approved
  ▾ ✕ Hero Banner           Draft → Approved
      ✓ CTA Button          Live
  ▸ ✓ Feature Grid  +3      Approved
  ▾ ! Footer                No rule
      ✕ Legal Links         Draft → Approved

Publish rules
  Move the entry to Approved before you publish.
  All content types · en-us · 2 approvers
```

## Where it runs

| | |
|---|---|
| UI location | Entry sidebar (`cs.cm.stack.sidebar`) |
| Route | `/sidebar-publish-guardrail` |
| Manifest name | Reference Publish Guardrail |
| Provider | `EntrySidebarExtensionProvider` |

## Configuration

Add a **Management Token** on the App Configuration page. Give the token **Read** permission only. The widget uses the token to read the publish rules.

Why a token: `appSdk.stack` has no call for publish rules. The widget calls `GET /v3/workflows/publishing_rules` in two ways, in this order:

1. Direct, with the management token from App Configuration. Branch Console uses the same token.
2. Through the App SDK proxy. The proxy needs the `cm.workflows.publishing-rules:read` scope on the app. In this app, the proxy can return 403 also with the scope.

If both ways fail, the widget shows a yellow box. Changed entries then get the status `Rules unknown`.

The widget reads entries, workflows, and environments through `appSdk.stack`, with the access of the logged-in user.

## Use the widget

1. Open an entry. Example: a page.
2. In **Publishing to**, select the environment. The widget keeps your selection for each stack.
3. Read the counts at the top:
   - **✕ blocked**: these entries will not publish.
   - **! no rule**: these entries will publish, and no rule examines them.
   - **✓ ok**: these entries agree with their rule, or they are already live.
4. To see only one group, click its count. To see all entries again, click the count again.
5. Read the tree. The tree shows the entry and each reference, level by level.
   - The widget opens each branch that contains a problem.
   - The widget closes each branch that has no problem. The `+N` label shows the number of entries in it.
6. Click an entry to see more data: stage, required stage, version, last editor, content type. Click **Open entry ↗** to open it in a new tab.
7. Read **Publish rules** at the bottom. It shows the stage that each entry must be in.
8. Move each blocked entry to the required stage. Then click **↻ Refresh**.

The widget refreshes automatically after you save, publish, or unpublish the entry. If another user changes a reference, click **↻ Refresh**.

## Status of an entry

Each status applies to the selected environment, the current language, and the current branch.

| Icon | Status on the row | Meaning | Action |
|---|---|---|---|
| ✕ red | `Draft → Approved` | A publish rule controls the entry. The entry is not in the stage that the rule requires. Contentstack will not publish it. | Move the entry to the stage after the arrow. |
| ✕ red | `Can't read` | Your role cannot read the entry. | Ask an administrator for access. |
| ! amber | `No rule` | The entry has changes. No publish rule controls it. The changes will go live. | Examine the changes before you publish. |
| ! amber | `Rules unknown` | The entry has changes. The widget cannot read the publish rules. | Add the management token. |
| ✓ green | Stage name | The entry is in the stage that its rule requires. | None. |
| ✓ grey | `Live` | The live version is the latest version. A new publish sends no changes. | None. |

## How it works

1. Read the entry and its references, level by level. References come from reference fields, groups, modular blocks, global fields, and entries embedded in JSON RTE. Each entry is read in the current language with `include_publish_details=true` and `include_workflow=true`. A maximum of four requests run at the same time.
2. Read the environments, the workflows (for the stage names and positions), and the publish rules.
3. For each entry, compare the current version with the version on the selected environment. If they are the same, the status is `Live`.
4. Find the publish rules that apply. A rule applies when it is for the publish action, the environment, the content type (or `$all`), the language, and the branch. An empty list in the rule means "all".
5. If no rule applies, the status is `No rule`. If the entry is in the stage of a rule that applies, the status is the stage name. If not, the status is blocked.
6. Build the tree. An entry that two or more entries use shows one time, below the first entry that uses it. Its details show the number of other entries that use it.

## Limits

- A maximum of 200 entries and 5 levels of references.
- Assets are not examined.
- The widget shows the approvers of a rule. It does not examine if you are an approver.
- Changes that you did not save are not included.
- If an entry is not localized in your language, the widget uses the fallback version. Contentstack publishes that version.
- The fields of a publish rule are read defensively. The environment and the language can be a string or a list. The API documentation does not show the response schema.
- Each user who opens the widget can get the management token from the browser. Use a token with **Read** permission only.

## Files

| File | Purpose |
|------|---------|
| `SidebarPublishGuardrail.tsx` | Sidebar: environment selector, counts, tree, details, publish rules |
| `api.ts` | Reference crawl, workflow stage index, publish-rule matching, status of each entry |
| `types.ts` | Shared types |
| `SidebarPublishGuardrail.module.css` | Styles |
