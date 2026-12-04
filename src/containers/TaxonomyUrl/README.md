# Taxonomy URL: custom field

This field writes the URL of the entry from the taxonomy terms that the editor selects. Example: if you tag an article `blog`, the URL is `/blog/my-title`. If you tag it `patch_notes` and a season, the URL is `/patch-notes/season-3/my-title`.

The URL patterns of Contentstack cannot change shape for a term. They also cannot read custom fields. This field works in a different way. It writes the native URL field directly, live in the editor. Thus one content type can have more than one URL scheme.

## Set up the field

1. Add the field (`/taxonomy-url`, data type text) to a content type. The content type must have a URL field and a taxonomy field.
2. Remove all URL patterns from the content type. If you do not, the pattern overwrites the URL from the field when you save.
3. Paste a config into the **Config Parameter** of the field (content type builder → field → Advanced).

## Config

```json
{
  "rules": [
    {
      "when": { "taxonomy": "article_type", "term": "blog" },
      "pattern": "/{rule_term}/{title}"
    },
    {
      "when": { "taxonomy": "article_type", "term": "patch_notes" },
      "pattern": "/{rule_term}/{term:season}/{title}"
    }
  ]
}
```

- The field examines the rules from top to bottom. It uses the first rule whose `when` term is tagged on the entry.
- `taxonomy` and `term` are UIDs, not names.
- `term` can also be a list of UIDs. The rule then applies if the entry has one of these terms.
- A rule can have an optional `label`. The field shows it in its header when the rule applies. If there is no `label`, the header shows `taxonomy: term`.
- If no rule applies, the field shows the tags of the entry with their UIDs. You can copy them from there.
- If there is no config, the field uses `/{term}/{title}`.

Optional keys:

| Key | Default | Use |
|-----|---------|-----|
| `pattern` | None | The pattern to use when no rule applies. If there are rules and no `pattern`, the field writes nothing when no rule applies. |
| `taxonomyFieldUid` | `taxonomies` | The taxonomy field |
| `taxonomyUid` | Empty | The taxonomy that `{term}` and other tokens without a qualifier read from. If it is empty, they read the first tag of the entry, from any taxonomy. |
| `titleFieldUid` | `title` | The title field |
| `urlFieldUid` | `url` | The URL field |
| `autoSync` | `true` | The default for **Keep URL in sync** |

## Tokens

| Token | Gives |
|-------|-------|
| `{term}` | The name of the first tag from `taxonomyUid`. If `taxonomyUid` is empty, the name of the first tag of the entry. |
| `{term:x}` | The tagged term from taxonomy `x`, or under parent term `x` |
| `{term_path}` | All ancestors of the term, then the term (`a/b/c`) |
| `{term_path:x}` | Same, as a path of all its levels below `x` |
| `{term_uid}` | The UID of the term |
| `{taxonomy}` | The name of the taxonomy of the term |
| `{taxonomy_uid}` | The UID of the taxonomy of the term |
| `{rule_term}` | The term the rule matched on |
| `{rule_term_path}` | The ancestors of the matched term, then the term |
| `{title}` | The entry title |
| `{field:slug}` | Any root-level text field |
| `{locale}` | The entry's locale code |

You can add a qualifier `:x` to `{term}`, `{term_path}`, `{term_uid}`, `{taxonomy}`, and `{taxonomy_uid}`. The field first looks for a tag from taxonomy `x`. If there is none, it looks for a tag under parent term `x`. Tokens with the same qualifier use the same tag. `{rule_term}` and `{rule_term_path}` always use the term that the rule matched on.

The field changes each value to a slug (`Season 3` → `season-3`). Text outside braces stays as it is.

## Use the field in the editor

- **Keep URL in sync** writes the URL again after each change. Clear it to get an **Apply to** button. The button label ends with the value of `urlFieldUid`. The field saves your choice with the entry.
- The field writes the URL only when each token has a value. Until then, the field shows the values that are missing.

## Limits

- The field reads term names as the logged-in user through the Management SDK. It needs no token and no app configuration.
- One tag for each token: if two tags fit the same token, the field uses the tag that is stored first.
- If you rename a term, the field does not change entries that are already saved.

## Files

`types.ts` shapes · `url.ts` pure logic · `api.ts` Contentstack calls · `resolve.ts` builds one URL · `TaxonomyUrl.tsx` the React UI. Each file starts with an overview comment.
