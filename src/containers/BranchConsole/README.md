# Branch Console: full page app

This app does branch operations that the Contentstack web UI does not have: **compare**, **merge**, **cherry-pick**, and **revert**. It changes only the schema, that is, content types and global fields. The Management API merge endpoints cover only these items. The app never changes entries.

## Where it runs

| | |
|---|---|
| UI location | Full page (`cs.cm.stack.full_page`) |
| Route | `/branch-console` |
| Manifest name | Branch Console |

## Configuration

Add the **Management Token** and the **Stack API Key** in [App Configuration](../AppConfiguration/README.md).

Branches must be enabled on the stack. This feature depends on your plan. If branches are not enabled, the API returns 412 and the app shows this cause.

The app uses the stack API key and the CMA endpoint from the App SDK first. It uses the values from App Configuration only as a fallback. Thus an incorrect region selection cannot stop branch calls. A diagnostics panel shows the masked values that the app uses.

## Use the app

The app has three tabs: **Merge**, **Jobs**, and **Revert**.

### Merge

1. Select a base branch and a compare branch. To change the direction, click **⇄ Swap**.
2. Wait for the compare. The app compares the branches automatically when you change a branch. To compare again, click **Refresh**.
3. Read the list of content types and global fields. Each item has a tag: `modified`, `compare only`, or `base only`.
4. Do one of these steps:
   - To merge all items, select a strategy. Then click **Merge branches**.
   - To cherry-pick, select the items that you want. Then click **Merge selected items**.
5. In **Confirm merge**, type the name of the base branch.
6. Click **Start merge**. The app starts a merge job and opens the **Jobs** tab.

Cherry-pick uses the `ignore` default strategy. It adds a strategy for each item that you select.

### Jobs

The **Jobs** tab shows the branch merge queue and the status of each job. While a job runs, the tab polls the queue.

### Revert

Contentstack has no revert endpoint. But each merge automatically creates a backup branch of the base branch. To revert, the app merges that backup branch back into the target with `overwrite_with_compare`. This restores the schema from before the merge.

1. Open the **Revert** tab. Backup branches show at the top of the list.
2. Select the backup branch.
3. Select the target branch.
4. Click **Revert**.
5. In **Confirm revert**, type the name of the target branch.
6. Click **Revert branch**.

### Schema snapshot

You can download a **schema snapshot** of a branch. The snapshot is a JSON file with all content types and global fields of the branch. Use it as a manual backup when you merge without a revert branch.

## How it works

The app calls the branch endpoints directly with the management token: `/v3/stacks/branches_compare`, `branches_merge`, `branches_queue`. The App SDK proxy has no merge scope and returns 403.

Compare reads 100 items for each page, to a maximum of 20 pages. Schema snapshot reads also go directly, so that the API uses the `branch` header.

## Limits

- The app creates a revert branch by default. If you clear **Create revert branch (recommended)**, the app sends `no_revert`.
- The `no_revert` option is necessary because backup creation fails on some `am_v2` stacks. Contentstack has confirmed this bug.
- Merges change only the schema. Content does not change.
- Error messages show the probable cause for each status code:

| Status | Probable cause |
|--------|----------------|
| 401, 403 | Token problem |
| 422 | API key or region does not match |
| 412 | Branches are not enabled |
| 429 | Rate limit |

## Files

| File | Purpose |
|------|---------|
| `BranchConsole.tsx` | Tabs and page state |
| `api.ts` | Compare, merge, queue, snapshot, error mapping |
| `hooks/` | useBranches, useBranchCompare, useMergeJobs |
| `components/` | BranchPicker, CompareView, MergeWizard, MergeJobList, RevertPanel |
