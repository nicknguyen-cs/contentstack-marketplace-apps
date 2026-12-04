import { EntryWorkflow, PublishDetail, StackEnvironment } from "../SidebarLocaleStatus/types";
import type { StageInfo } from "./api";

export type { EntryWorkflow, PublishDetail, StackEnvironment };

export interface EntryRef {
  contentTypeUid: string;
  uid: string;
}

/** One entry in the publish tree (the root or a nested reference), read in the current locale. */
export interface TreeEntry extends EntryRef {
  key: string;
  isRoot: boolean;
  /** Key of the entry this one sits under in the tree (its first referrer); null for the root. */
  parentKey: string | null;
  /** How many other entries in the tree also reference this one. */
  otherParents: number;
  /** Nesting depth: 0 is the root, 1 a direct reference. */
  depth: number;
  title: string;
  /** Version of the copy that would be published (the fallback copy when not localized). */
  version: number | null;
  /** True when the entry has its own copy in the current locale. */
  localized: boolean;
  /** Locale whose content would be published. */
  servedFrom: string | null;
  updatedAt: string | null;
  updatedBy: string | null;
  publishDetails: PublishDetail[];
  /** Stage of the copy that would be published. */
  workflow: EntryWorkflow | null;
  error: string | null;
}

export interface TreeResult {
  entries: TreeEntry[];
  /** True when the crawl stopped at the entry or depth cap. */
  truncated: boolean;
}

/**
 * - blocked: has changes for the environment, a publish rule governs it, and
 *   it isn't in the stage the rule requires. The publish would be refused or
 *   would need approval.
 * - unrestricted: has changes, and no publish rule governs it, so they go live as is.
 * - ready: has changes, and it's in the stage its publish rule requires.
 * - current: the published version is the latest. Republishing sends nothing new.
 * - unknown: has changes, but the publish rules couldn't be read.
 * - error: the entry couldn't be read.
 */
export type Verdict = "blocked" | "unrestricted" | "ready" | "current" | "unknown" | "error";

export interface Assessment {
  entry: TreeEntry;
  verdict: Verdict;
  /** Version live on the environment in this locale, null when never published there. */
  publishedVersion: number | null;
  publishedAt: string | null;
  /** True when the last save was made by someone other than the current user. */
  editedByOther: boolean;
  /** The entry's stage and where it sits in its workflow, when known. */
  stage: StageInfo | null;
  /** Names of the stages the applicable publish rules allow publishing from. */
  requiredStages: string[];
  /** True when an applicable rule names approvers. */
  hasApprovers: boolean;
}
