export interface EntryRef {
  contentTypeUid: string;
  uid: string;
}

/**
 * Collect entry references anywhere in an entry payload: reference fields
 * (`{ uid, _content_type_uid }`) inside groups, modular blocks and global
 * fields, plus entries embedded in JSON RTE (`attrs["entry-uid"]`). Assets
 * are skipped.
 */
export function findReferences(value: unknown, out: EntryRef[] = []): EntryRef[] {
  if (Array.isArray(value)) {
    for (const item of value) findReferences(item, out);
    return out;
  }
  if (!value || typeof value !== "object") return out;
  const obj = value as Record<string, unknown>;
  if (
    typeof obj.uid === "string" &&
    typeof obj._content_type_uid === "string" &&
    obj._content_type_uid !== "sys_assets"
  ) {
    out.push({ uid: obj.uid, contentTypeUid: obj._content_type_uid });
  }
  const attrs = obj.attrs as Record<string, unknown> | undefined;
  if (
    attrs &&
    typeof attrs["entry-uid"] === "string" &&
    typeof attrs["content-type-uid"] === "string" &&
    attrs["content-type-uid"] !== "sys_assets"
  ) {
    out.push({ uid: attrs["entry-uid"], contentTypeUid: attrs["content-type-uid"] });
  }
  for (const [key, child] of Object.entries(obj)) {
    if (key !== "attrs" && child && typeof child === "object") findReferences(child, out);
  }
  return out;
}
