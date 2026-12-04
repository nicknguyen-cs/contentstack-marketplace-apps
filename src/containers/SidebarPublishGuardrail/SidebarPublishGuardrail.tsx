import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import styles from "./SidebarPublishGuardrail.module.css";
import { useAppLocation } from "../../common/hooks/useAppLocation";
import { useAppSdk } from "../../common/hooks/useAppSdk";
import { useCurrentBranch } from "../../common/hooks/useCurrentBranch";
import { useEntry } from "../../common/hooks/useEntry";
import { useAppSdkApi } from "../../common/hooks/useApi";
import { useBranchCmaApi } from "../../common/hooks/useBranchCmaApi";
import { absoluteTime, relativeTime } from "../SidebarLocaleStatus/format";
import {
  PUBLISH_RULES_ENDPOINT,
  asList,
  PublishRule,
  StackHandle,
  StageInfo,
  assess,
  entryEditorUrl,
  friendlyApiError,
  getEnvironments,
  getPublishRules,
  getStageIndex,
  readPublishTree,
} from "./api";
import { Assessment, StackEnvironment, TreeResult, Verdict } from "./types";

interface SidebarEntryHandle {
  content_type?: { uid?: string };
  locale?: string;
  onSave?: (cb: () => void) => void;
  onPublish?: (cb: () => void) => void;
  onUnPublish?: (cb: () => void) => void;
}

/** Three buckets the editor scans for: won't publish, publishes unchecked, fine. */
type Tone = "bad" | "warn" | "ok";

const toneOf = (v: Verdict): Tone =>
  v === "blocked" || v === "error" ? "bad" : v === "unrestricted" || v === "unknown" ? "warn" : "ok";

const TONE_ORDER: Tone[] = ["bad", "warn", "ok"];
const TONE_ICON: Record<Tone, string> = { bad: "✕", warn: "!", ok: "✓" };
const TONE_LABEL: Record<Tone, string> = { bad: "blocked", warn: "no rule", ok: "ok" };
const TONE_TITLE: Record<Tone, string> = {
  bad: "These entries are not in the stage that the publish rule requires, or the app cannot read them",
  warn: "These entries have changes. No publish rule controls them",
  ok: "These entries agree with their publish rule, or they are already live",
};

const VERDICT_HINT: Record<Verdict, string> = {
  blocked: "A publish rule controls this entry. The entry is not in the stage that the rule requires. Contentstack will not publish it.",
  error: "Your role cannot read this entry. Examine it before you publish.",
  unknown: "This entry has changes. The app cannot read the publish rules.",
  unrestricted: "This entry has changes. No publish rule controls it. The changes will go live.",
  ready: "This entry is in the stage that its publish rule requires.",
  current: "The live version is the latest version. A new publish sends no changes.",
};

/** The few words that fit on the row. */
function shortStatus(a: Assessment): string {
  const stage = a.stage?.name ?? a.entry.workflow?.name ?? null;
  switch (a.verdict) {
    case "blocked":
      return `${stage ?? "No stage"} → ${a.requiredStages.join("/")}`;
    case "error":
      return "Can't read";
    case "unknown":
      return "Rules unknown";
    case "unrestricted":
      return "No rule";
    case "ready":
      return stage ?? "OK";
    case "current":
      return "Live";
  }
}

interface TreeNode {
  a: Assessment;
  tone: Tone;
  children: TreeNode[];
  /** Tones of this node and everything under it. */
  counts: Record<Tone, number>;
  /** Number of descendants. */
  size: number;
}

const worstTone = (n: TreeNode): Tone => (n.counts.bad ? "bad" : n.counts.warn ? "warn" : "ok");

function buildTree(assessments: Assessment[]): TreeNode | null {
  const nodes = new Map<string, TreeNode>();
  for (const a of assessments) {
    nodes.set(a.entry.key, { a, tone: toneOf(a.verdict), children: [], counts: { bad: 0, warn: 0, ok: 0 }, size: 0 });
  }
  let root: TreeNode | null = null;
  for (const node of nodes.values()) {
    const parent = node.a.entry.parentKey ? nodes.get(node.a.entry.parentKey) : undefined;
    if (parent) parent.children.push(node);
    else if (node.a.entry.isRoot) root = node;
  }
  const finish = (node: TreeNode) => {
    node.counts[node.tone]++;
    for (const child of node.children) {
      finish(child);
      for (const t of TONE_ORDER) node.counts[t] += child.counts[t];
      node.size += child.size + 1;
    }
    // Branches with problems first, then by title.
    node.children.sort(
      (x, y) =>
        TONE_ORDER.indexOf(worstTone(x)) - TONE_ORDER.indexOf(worstTone(y)) ||
        x.a.entry.title.localeCompare(y.a.entry.title)
    );
  };
  if (root) finish(root);
  return root;
}

const envStorageKey = (apiKey: string | null) => `publish-guardrail-env:${apiKey ?? ""}`;

/**
 * "Reference Publish Guardrail" — entry sidebar widget. Shows the open entry
 * and every (nested) reference that publish-with-references would include as
 * a tree, and checks each against the stack's publish rules for the chosen
 * environment, locale and branch: can it be published in its current stage?
 * Read-only: it never publishes.
 */
const SidebarPublishGuardrail: React.FC = () => {
  const { location } = useAppLocation();
  const { entryData } = useEntry();
  const appSdk = useAppSdk();
  const { branchUid } = useCurrentBranch();

  const stack = (appSdk?.stack as unknown as StackHandle | undefined) ?? undefined;
  const sidebarEntry: SidebarEntryHandle | undefined =
    location && "entry" in location ? (location as { entry?: SidebarEntryHandle }).entry : undefined;
  const contentTypeUid = sidebarEntry?.content_type?.uid ?? "";
  const data = (entryData ?? {}) as Record<string, unknown>;
  const locale = sidebarEntry?.locale ?? (typeof data.locale === "string" ? data.locale : "");
  const entryUid = typeof data.uid === "string" ? data.uid : "";
  const apiKey = (appSdk?.stack?.getData() as { api_key?: string } | undefined)?.api_key ?? null;
  const currentUserUid = (appSdk as unknown as { currentUser?: { uid?: string } } | null)?.currentUser?.uid ?? null;
  const { callCmaApi } = useAppSdkApi();
  const { callTokenApi, hasManagementToken } = useBranchCmaApi();

  const [environments, setEnvironments] = useState<StackEnvironment[]>([]);
  const [envUid, setEnvUid] = useState<string>("");
  const [tree, setTree] = useState<TreeResult | null>(null);
  const [stages, setStages] = useState<Map<string, StageInfo>>(new Map());
  const [rules, setRules] = useState<PublishRule[] | null>(null);
  const [rulesError, setRulesError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Tone | null>(null);
  // Branches the editor opened or closed by hand; everything else follows the default.
  const [toggled, setToggled] = useState<Map<string, boolean>>(new Map());
  const [selected, setSelected] = useState<string | null>(null);
  const seq = useRef(0);

  const refresh = useCallback(async () => {
    if (!stack || !contentTypeUid || !entryUid || !locale) return;
    const mine = ++seq.current;
    setLoading(true);
    setError(null);
    try {
      // appSdk.stack has no publish-rules call: try the management token from
      // App Configuration, then the App SDK proxy (needs the
      // cm.workflows.publishing-rules:read scope).
      const ruleFetchers = [
        ...(hasManagementToken ? [() => callTokenApi(PUBLISH_RULES_ENDPOINT)] : []),
        () => callCmaApi(PUBLISH_RULES_ENDPOINT),
      ];
      const [envs, stageIndex, ruleResult, result] = await Promise.all([
        getEnvironments(stack),
        getStageIndex(stack).catch(() => new Map<string, StageInfo>()),
        getPublishRules(ruleFetchers).then(
          (r) => ({ rules: r, error: null }),
          (err: unknown) => ({ rules: null, error: friendlyApiError(err, "Cannot read the publish rules") })
        ),
        readPublishTree(stack, { contentTypeUid, uid: entryUid }, locale),
      ]);
      if (mine !== seq.current) return;
      setEnvironments(envs);
      setStages(stageIndex);
      setRules(ruleResult.rules);
      setRulesError(ruleResult.error);
      setEnvUid((prev) => {
        if (prev && envs.some((e) => e.uid === prev)) return prev;
        const saved = window.localStorage.getItem(envStorageKey(apiKey));
        if (saved && envs.some((e) => e.uid === saved)) return saved;
        return (envs.find((e) => /prod/i.test(e.name)) ?? envs[0])?.uid ?? "";
      });
      setTree(result);
    } catch (err: unknown) {
      if (mine === seq.current) setError(friendlyApiError(err, "Cannot read the references"));
    } finally {
      if (mine === seq.current) setLoading(false);
    }
  }, [stack, contentTypeUid, entryUid, locale, apiKey, hasManagementToken, callTokenApi, callCmaApi]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  // Stages and publishes change under the editor; re-check after save and (un)publish.
  useEffect(() => {
    if (!sidebarEntry) return;
    const rerun = () => void refresh();
    sidebarEntry.onSave?.(rerun);
    sidebarEntry.onPublish?.(rerun);
    sidebarEntry.onUnPublish?.(rerun);
  }, [sidebarEntry, refresh]);

  const chooseEnv = (uid: string) => {
    setEnvUid(uid);
    setToggled(new Map());
    window.localStorage.setItem(envStorageKey(apiKey), uid);
  };

  const root = useMemo(() => {
    const ctx = { environment: envUid, locale, branch: branchUid, currentUserUid, rules, stages };
    return buildTree((tree?.entries ?? []).map((e) => assess(e, ctx)));
  }, [tree, envUid, locale, branchUid, currentUserUid, rules, stages]);

  const isOpen = (node: TreeNode): boolean => {
    const manual = toggled.get(node.a.entry.key);
    if (manual !== undefined) return manual;
    if (node.a.entry.isRoot) return true;
    // Open the paths that lead to what the filter (or, unfiltered, a problem) points at.
    const below = (t: Tone) => node.counts[t] - (node.tone === t ? 1 : 0);
    return filter ? below(filter) > 0 : below("bad") + below("warn") > 0;
  };

  const toggle = (node: TreeNode) => setToggled((m) => new Map(m).set(node.a.entry.key, !isOpen(node)));

  const envName = environments.find((e) => e.uid === envUid)?.name ?? "this environment";

  let body: React.ReactNode;
  if (!appSdk || (loading && !tree && !error)) {
    body = <div className={styles.empty}>Checking references…</div>;
  } else if (!entryUid) {
    body = (
      <div className={styles.empty}>Save the entry. Then the app can examine its references.</div>
    );
  } else if (error) {
    body = <div className={`${styles.banner} ${styles.bannerError}`}>{error}</div>;
  } else if (root) {
    body = (
      <>
        <label className={styles.field}>
          <span className={styles.muted}>Publishing to</span>
          <select className={styles.select} value={envUid} onChange={(e) => chooseEnv(e.target.value)}>
            {environments.map((e) => (
              <option key={e.uid} value={e.uid}>
                {e.name}
              </option>
            ))}
          </select>
        </label>

        {rulesError && (
          <div className={`${styles.banner} ${styles.bannerWarn}`}>
            The app cannot read the publish rules: {rulesError}
            {!hasManagementToken && " Add a management token on the App Configuration page."}
          </div>
        )}

        <div className={styles.chips} role="group" aria-label="Filter by status">
          {TONE_ORDER.map((t) => (
            <button
              key={t}
              className={`${styles.chip} ${styles[`chip_${t}`]} ${filter === t ? styles.chipOn : ""}`}
              disabled={root.counts[t] === 0}
              onClick={() => {
                setFilter((f) => (f === t ? null : t));
                setToggled(new Map());
              }}
              title={`${TONE_TITLE[t]} on ${envName}. Click to ${filter === t ? "show all entries" : "show only these entries"}.`}
            >
              <span className={styles.chipIcon}>{TONE_ICON[t]}</span>
              {root.counts[t]} {TONE_LABEL[t]}
            </button>
          ))}
        </div>

        {tree?.truncated && (
          <div className={`${styles.banner} ${styles.bannerWarn}`}>
            The app stopped at 200 entries or 5 levels. It did not examine the entries below that.
          </div>
        )}

        <ul className={styles.tree} role="tree">
          <TreeRow
            node={root}
            filter={filter}
            isOpen={isOpen}
            onToggle={toggle}
            selected={selected}
            onSelect={(k) => setSelected((s) => (s === k ? null : k))}
            locale={locale}
            apiKey={apiKey}
            branch={branchUid}
          />
        </ul>

        <p className={styles.footnote}>Click an entry to see more data.</p>

        <RulesPanel
          rules={rules}
          envUid={envUid}
          envName={envName}
          locale={locale}
          branch={branchUid}
          stages={stages}
        />
      </>
    );
  }

  return (
    <div className={styles.shell}>
      <div className={styles.titleRow}>
        <h4 className={styles.title}>Reference publish check</h4>
        <button className={styles.linkBtn} onClick={() => void refresh()} disabled={loading} title="Check again">
          {loading ? "Checking…" : "↻ Refresh"}
        </button>
      </div>
      {body}
    </div>
  );
};

/** Plain-language summary of the publish rules for the chosen environment. */
const RulesPanel: React.FC<{
  rules: PublishRule[] | null;
  envUid: string;
  envName: string;
  locale: string;
  branch: string | null;
  stages: Map<string, StageInfo>;
}> = ({ rules, envUid, envName, locale, branch, stages }) => {
  const forEnv = (rules ?? []).filter((r) => {
    if (r.action && r.action !== "publish") return false;
    const envs = asList(r.environment);
    return !envs.length || envs.includes(envUid);
  });
  const others = (rules?.length ?? 0) - forEnv.length;
  return (
    <section className={styles.rules}>
      <h5 className={styles.rulesTitle}>Publish rules</h5>
      {rules === null ? (
        <p className={styles.rulesIntro}>Cannot read the publish rules.</p>
      ) : forEnv.length === 0 ? (
        <p className={styles.rulesIntro}>
          No rule applies to <strong>{envName}</strong>. You can publish from all stages.
        </p>
      ) : (
        <ul className={styles.ruleList}>
          {forEnv.map((r, i) => {
            const cts = r.content_types ?? [];
            const langs = [...asList(r.locale), ...(r.locales ?? [])];
            const approvers = (r.approvers?.users?.length ?? 0) + (r.approvers?.roles?.length ?? 0);
            const applies = langs.length === 0 || langs.includes(locale);
            return (
              <li key={r.uid ?? i} className={applies ? "" : styles.ruleOff}>
                Move the entry to{" "}
                <strong>{stages.get(r.workflow_stage ?? "")?.name ?? r.workflow_stage ?? "?"}</strong> before you
                publish.
                <div className={styles.ruleMeta}>
                  {!cts.length || cts.includes("$all") ? "All content types" : cts.join(", ")}
                  {" · "}
                  {langs.length ? langs.join(", ") : "All languages"}
                  {r.branches?.length ? ` · ${r.branches.join(", ")}` : ""}
                  {approvers > 0 && ` · ${approvers} approver${approvers === 1 ? "" : "s"}`}
                </div>
                {!applies && <div className={styles.ruleMeta}>This rule is not for {locale}.</div>}
              </li>
            );
          })}
        </ul>
      )}
      <p className={styles.rulesContext}>
        Environment: {envName}. Language: {locale}.{branch ? ` Branch: ${branch}.` : ""}
        {others > 0 ? ` ${others} other rule${others === 1 ? " applies" : "s apply"} to other environments.` : ""}
      </p>
    </section>
  );
};

interface TreeRowProps {
  node: TreeNode;
  filter: Tone | null;
  isOpen: (n: TreeNode) => boolean;
  onToggle: (n: TreeNode) => void;
  selected: string | null;
  onSelect: (key: string) => void;
  locale: string;
  apiKey: string | null;
  branch: string | null;
}

const TreeRow: React.FC<TreeRowProps> = (props) => {
  const { node, filter, isOpen, onToggle, selected, onSelect } = props;
  const { a } = node;
  const hasChildren = node.children.length > 0;
  const open = hasChildren && isOpen(node);
  const visibleChildren = filter ? node.children.filter((c) => c.counts[filter] > 0) : node.children;
  const isSelected = selected === a.entry.key;
  const dimmed = !!filter && node.tone !== filter;
  const look = a.verdict === "current" ? "live" : node.tone;
  const inside = worstTone({ ...node, counts: subtractSelf(node) });

  return (
    <li role="treeitem" aria-expanded={hasChildren ? open : undefined}>
      <div className={`${styles.node} ${isSelected ? styles.nodeSelected : ""} ${dimmed ? styles.nodeDim : ""}`}>
        {hasChildren ? (
          <button className={styles.caret} onClick={() => onToggle(node)} aria-label={open ? "Collapse" : "Expand"}>
            {open ? "▾" : "▸"}
          </button>
        ) : (
          <span className={styles.caret} />
        )}
        <button className={styles.nodeMain} onClick={() => onSelect(a.entry.key)} title={VERDICT_HINT[a.verdict]}>
          <span className={`${styles.icon} ${styles[`icon_${look}`]}`}>{TONE_ICON[node.tone]}</span>
          <span className={styles.nodeTitle}>{a.entry.title}</span>
          {!open && node.size > 0 && (
            <span
              className={`${styles.count} ${styles[`count_${inside}`]}`}
              title={`${node.size} entr${node.size === 1 ? "y" : "ies"} inside${inside === "ok" ? ", all OK" : ""}`}
            >
              +{node.size}
            </span>
          )}
          <span className={`${styles.status} ${styles[`status_${look}`]}`}>{shortStatus(a)}</span>
        </button>
      </div>
      {isSelected && <Details {...props} />}
      {open && visibleChildren.length > 0 && (
        <ul className={styles.children} role="group">
          {visibleChildren.map((c) => (
            <TreeRow key={c.a.entry.key} {...props} node={c} />
          ))}
        </ul>
      )}
    </li>
  );
};

/** Tone counts of a node's descendants only. */
const subtractSelf = (node: TreeNode): Record<Tone, number> => ({
  ...node.counts,
  [node.tone]: node.counts[node.tone] - 1,
});

const Details: React.FC<TreeRowProps> = ({ node, locale, apiKey, branch }) => {
  const { a } = node;
  const { entry, stage } = a;
  const url = entryEditorUrl(apiKey, entry, locale, branch);
  const stageName = stage?.name ?? entry.workflow?.name;
  return (
    <div className={styles.details}>
      <p className={styles.detailHint}>{VERDICT_HINT[a.verdict]}</p>
      {entry.error ? (
        <p>{entry.error}</p>
      ) : (
        <dl className={styles.facts}>
          <dt>Stage</dt>
          <dd>
            {stageName ? (
              <>
                {stageName}
                {stage && (
                  <span className={styles.muted}>
                    {" "}
                    · {stage.position} of {stage.total}
                    {stage.workflowName ? ` in ${stage.workflowName}` : ""}
                  </span>
                )}
              </>
            ) : (
              <span className={styles.muted}>Not in a workflow</span>
            )}
          </dd>
          {a.requiredStages.length > 0 && (
            <>
              <dt>Rule needs</dt>
              <dd>
                {a.requiredStages.join(" or ")}
                {a.hasApprovers && <span className={styles.muted}> · has approvers</span>}
              </dd>
            </>
          )}
          <dt>Version</dt>
          <dd>
            v{entry.version ?? "?"}{" "}
            {a.publishedVersion !== null ? (
              <span className={styles.muted} title={a.publishedAt ? absoluteTime(a.publishedAt) : undefined}>
                · live v{a.publishedVersion}
              </span>
            ) : (
              <span className={styles.muted}>· never published here</span>
            )}
          </dd>
          {entry.updatedAt && (
            <>
              <dt>Edited</dt>
              <dd title={absoluteTime(entry.updatedAt)}>
                {relativeTime(entry.updatedAt)} {a.editedByOther ? "by someone else" : "by you"}
              </dd>
            </>
          )}
          <dt>Content Type</dt>
          <dd className={styles.mono}>{entry.contentTypeUid}</dd>
          {!entry.localized && entry.servedFrom && (
            <>
              <dt>Locale</dt>
              <dd>
                Not localized. Uses <span className={styles.mono}>{entry.servedFrom}</span>
              </dd>
            </>
          )}
          {entry.otherParents > 0 && (
            <>
              <dt>Also used by</dt>
              <dd>
                {entry.otherParents} other entr{entry.otherParents === 1 ? "y" : "ies"} in this tree
              </dd>
            </>
          )}
        </dl>
      )}
      {url && (
        <a className={styles.linkBtn} href={url} target="_blank" rel="noreferrer">
          Open entry ↗
        </a>
      )}
    </div>
  );
};

export default SidebarPublishGuardrail;
