import { friendlyApiError, mapWithConcurrency } from "../SidebarLocaleStatus/api";
import { findReferences } from "../../common/utils/findReferences";
import {
  Assessment,
  EntryRef,
  EntryWorkflow,
  PublishDetail,
  StackEnvironment,
  TreeEntry,
  TreeResult,
  Verdict,
} from "./types";

export { friendlyApiError };

interface Workflow {
  uid?: string;
  name?: string;
  enabled?: boolean;
  workflow_stages?: { uid?: string; name?: string; color?: string }[];
}

/** Where a stage sits in its workflow. */
export interface StageInfo {
  uid: string;
  name: string;
  color: string | null;
  /** 1-based position in the workflow. */
  position: number;
  total: number;
  workflowName: string;
}

/** Stage UID → its place in its workflow, across every workflow in the stack. */
export async function getStageIndex(stack: StackHandle): Promise<Map<string, StageInfo>> {
  const data = (await stack.getWorkflows()) as { workflows?: Workflow[] };
  const index = new Map<string, StageInfo>();
  for (const wf of data.workflows ?? []) {
    const stages = wf.workflow_stages ?? [];
    stages.forEach((st, i) => {
      if (!st.uid) return;
      index.set(st.uid, {
        uid: st.uid,
        name: st.name ?? st.uid,
        color: st.color ?? null,
        position: i + 1,
        total: stages.length,
        workflowName: wf.name ?? "",
      });
    });
  }
  return index;
}

/**
 * A publish rule as the CMA returns it. Fields are read defensively: some are
 * a string in one response shape and an array in another.
 */
export interface PublishRule {
  uid?: string;
  action?: string;
  environment?: string | string[];
  locale?: string | string[];
  locales?: string[];
  branches?: string[];
  content_types?: string[];
  workflow?: string;
  workflow_stage?: string;
  approvers?: { users?: string[]; roles?: string[] };
  disable_approver_publishing?: boolean;
  status?: boolean;
  disabled?: boolean;
}

/**
 * GET /v3/workflows/publishing_rules. `fetchers` are tried in order (the
 * management token first, then the App SDK proxy) because neither works on
 * every installation. Throws the last error when all fail.
 */
export async function getPublishRules(fetchers: Array<() => Promise<Response>>): Promise<PublishRule[]> {
  let lastError: unknown = new Error("No way to call the Content Management API.");
  for (const fetcher of fetchers) {
    try {
      const res = await fetcher();
      const body = (await res.json()) as { publishing_rules?: PublishRule[] };
      return body.publishing_rules ?? [];
    } catch (err: unknown) {
      lastError = err;
    }
  }
  throw lastError;
}

export const PUBLISH_RULES_ENDPOINT = "/v3/workflows/publishing_rules";

export const asList = (v: string | string[] | undefined): string[] => (v === undefined ? [] : Array.isArray(v) ? v : [v]);

/** The publish rules that govern publishing this content type to `environment` in `locale` on `branch`. */
export function rulesFor(
  rules: PublishRule[],
  contentTypeUid: string,
  environment: string,
  locale: string,
  branch: string | null
): PublishRule[] {
  return rules.filter((r) => {
    if (r.disabled === true || r.status === false) return false;
    if (r.action && r.action !== "publish") return false;
    if (!r.workflow_stage) return false;
    const envs = asList(r.environment);
    if (envs.length && !envs.includes(environment)) return false;
    const locales = [...asList(r.locale), ...(r.locales ?? [])];
    if (locales.length && !locales.includes(locale)) return false;
    const cts = r.content_types ?? [];
    if (cts.length && !cts.includes("$all") && !cts.includes(contentTypeUid)) return false;
    if (branch && r.branches?.length && !r.branches.includes(branch)) return false;
    return true;
  });
}

/** Minimal typing over appSdk.stack (typed `any` upstream). Runs as the logged-in user. */
export interface StackEntryHandle {
  language(code: string): StackEntryHandle;
  addParam(key: string, value: string): StackEntryHandle;
  fetch(): Promise<unknown>;
}

export interface StackHandle {
  getEnvironments(query?: Record<string, unknown>): Promise<unknown>;
  getWorkflows(query?: Record<string, unknown>): Promise<unknown>;
  ContentType(uid: string): { Entry(uid: string): StackEntryHandle };
}

const MAX_ENTRIES = 200;
const MAX_DEPTH = 5;
const CONCURRENCY = 4;

export async function getEnvironments(stack: StackHandle): Promise<StackEnvironment[]> {
  const data = (await stack.getEnvironments()) as { environments?: StackEnvironment[] };
  return (data.environments ?? []).sort((a, b) => a.name.localeCompare(b.name));
}

const refKey = (r: EntryRef) => `${r.contentTypeUid}/${r.uid}`;

/** An entry queued for reading, with the entry that first referenced it. */
type Pending = EntryRef & { parentKey: string | null };

async function readOne(
  stack: StackHandle,
  ref: Pending,
  depth: number,
  locale: string
): Promise<{ entry: TreeEntry; data: Record<string, unknown> | null }> {
  const base = {
    contentTypeUid: ref.contentTypeUid,
    uid: ref.uid,
    key: refKey(ref),
    parentKey: ref.parentKey,
    otherParents: 0,
    isRoot: depth === 0,
    depth,
  };
  try {
    const res = (await stack
      .ContentType(ref.contentTypeUid)
      .Entry(ref.uid)
      .language(locale)
      .addParam("include_publish_details", "true")
      .addParam("include_workflow", "true")
      .fetch()) as { entry?: Record<string, unknown> };
    const data = res.entry;
    if (!data) throw new Error(`Empty response for ${locale}.`);
    const servedFrom = typeof data.locale === "string" ? data.locale : null;
    const workflow = (data._workflow as EntryWorkflow | undefined) ?? null;
    return {
      data,
      entry: {
        ...base,
        title: typeof data.title === "string" && data.title ? data.title : ref.uid,
        version: typeof data._version === "number" ? data._version : null,
        // An unlocalized locale is served the fallback copy, whose `locale` is the fallback code.
        localized: servedFrom === locale,
        servedFrom,
        updatedAt: typeof data.updated_at === "string" ? data.updated_at : null,
        updatedBy: typeof data.updated_by === "string" ? data.updated_by : null,
        publishDetails: Array.isArray(data.publish_details) ? (data.publish_details as PublishDetail[]) : [],
        // Publishing an unlocalized locale sends the fallback copy, so its stage is the one that matters.
        workflow: workflow?.name ? workflow : null,
        error: null,
      },
    };
  } catch (err: unknown) {
    return {
      data: null,
      entry: {
        ...base,
        title: ref.uid,
        version: null,
        localized: false,
        servedFrom: null,
        updatedAt: null,
        updatedBy: null,
        publishDetails: [],
        workflow: null,
        error: friendlyApiError(err, "Cannot read the entry"),
      },
    };
  }
}

/** Breadth-first walk of the root and its nested references, as publish-with-references would take them. */
export async function readPublishTree(stack: StackHandle, root: EntryRef, locale: string): Promise<TreeResult> {
  const seen = new Set<string>([refKey(root)]);
  const entries: TreeEntry[] = [];
  let level: Pending[] = [{ ...root, parentKey: null }];
  let truncated = false;
  // Entries referenced from more than one place sit under their first parent;
  // this counts the other places.
  const extraParents = new Map<string, number>();

  for (let depth = 0; level.length && depth <= MAX_DEPTH; depth++) {
    const settled = await mapWithConcurrency(level, CONCURRENCY, (ref) => readOne(stack, ref, depth, locale));
    const next: Pending[] = [];
    for (const r of settled) {
      if (r.status !== "fulfilled") continue;
      const parentKey = r.value.entry.key;
      entries.push(r.value.entry);
      const own = new Set<string>();
      for (const child of findReferences(r.value.data ?? {})) {
        const key = refKey(child);
        if (own.has(key)) continue;
        own.add(key);
        if (seen.has(key)) {
          if (key !== refKey(root)) extraParents.set(key, (extraParents.get(key) ?? 0) + 1);
          continue;
        }
        if (seen.size >= MAX_ENTRIES) {
          truncated = true;
          break;
        }
        seen.add(key);
        next.push({ ...child, parentKey });
      }
    }
    level = next;
  }
  if (level.length) truncated = true;
  for (const e of entries) e.otherParents = extraParents.get(e.key) ?? 0;
  return { entries, truncated };
}

/** Latest publish of this entry to `environment` in `locale`. */
function latestPublish(details: PublishDetail[], environment: string, locale: string): PublishDetail | null {
  let best: PublishDetail | null = null;
  for (const d of details) {
    if (d.environment !== environment || d.locale !== locale) continue;
    if (!best || Date.parse(d.time) > Date.parse(best.time)) best = d;
  }
  return best;
}

export interface RuleContext {
  environment: string;
  locale: string;
  branch: string | null;
  currentUserUid: string | null;
  /** Null when the publish rules couldn't be read. */
  rules: PublishRule[] | null;
  stages: Map<string, StageInfo>;
}

export function assess(entry: TreeEntry, ctx: RuleContext): Assessment {
  const pub = latestPublish(entry.publishDetails, ctx.environment, ctx.locale);
  const publishedVersion = typeof pub?.version === "number" ? pub.version : null;
  const editedByOther = !!entry.updatedBy && !!ctx.currentUserUid && entry.updatedBy !== ctx.currentUserUid;
  const stage = entry.workflow?.uid ? ctx.stages.get(entry.workflow.uid) ?? null : null;
  const applicable = ctx.rules
    ? rulesFor(ctx.rules, entry.contentTypeUid, ctx.environment, ctx.locale, ctx.branch)
    : [];
  const requiredStages = applicable
    .map((r) => r.workflow_stage as string)
    .filter((uid, i, all) => all.indexOf(uid) === i)
    .map((uid) => ctx.stages.get(uid)?.name ?? uid);
  const hasApprovers = applicable.some((r) => (r.approvers?.users?.length ?? 0) + (r.approvers?.roles?.length ?? 0) > 0);

  let verdict: Verdict;
  if (entry.error) verdict = "error";
  else if (publishedVersion !== null && entry.version !== null && publishedVersion >= entry.version) verdict = "current";
  else if (!ctx.rules) verdict = "unknown";
  else if (!applicable.length) verdict = "unrestricted";
  else
    verdict = applicable.some((r) => r.workflow_stage === entry.workflow?.uid) ? "ready" : "blocked";

  return {
    entry,
    verdict,
    publishedVersion,
    publishedAt: pub?.time ?? null,
    editedByOther,
    stage,
    requiredStages,
    hasApprovers,
  };
}

/** Order the list by what needs attention first. */
export const VERDICT_ORDER: Verdict[] = ["blocked", "error", "unknown", "unrestricted", "ready", "current"];

/** Link to the entry in the Contentstack entry editor, in the same locale and branch. */
export function entryEditorUrl(
  apiKey: string | null,
  ref: EntryRef,
  locale: string,
  branch: string | null
): string | null {
  const origin = Array.from(window.location.ancestorOrigins ?? [])[0];
  if (!origin || !apiKey) return null;
  const query = branch ? `?branch=${encodeURIComponent(branch)}` : "";
  return `${origin}/#!/stack/${apiKey}/content-type/${ref.contentTypeUid}/${locale}/entry/${ref.uid}/edit${query}`;
}
