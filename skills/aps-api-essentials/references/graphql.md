# GraphQL patterns

Read this when writing or debugging queries for any APS GraphQL API (AEC Data Model, Manufacturing Data Model,
Data Exchange). Types, fields, endpoints, and limits are in each API's schema and docs, and API-specific advice
is in that API's core skill. This file covers what they share.

- **Don't guess field names.** Read the schema (find it with `aps-reference`) or run introspection with a valid
  token. If a field disappears, re-fetch the schema before changing code.
- **Send variables separately**, never by string interpolation.
- **Check `errors` before `data`.** The HTTP status is 200 even when the query failed, and `data` can be partial,
  with `null` for the failed fields.
- **A `NOT_FOUND` for something that exists** usually means the wrong ID form, the wrong region, or data that
  isn't available to the API yet. See `ids-and-regions.md` and the API's core skill.
- **Use the token type the API requires.** Some APS GraphQL APIs need a user token for every call.

## Cursor pagination

List fields take a `pagination` argument with a `limit` and a `cursor`, and return a `pagination { cursor }`
next to the `results`.

1. Request the first page without a cursor.
2. Pass the returned cursor into the next request, with the same query and variables.
3. Stop when the cursor is empty or `null`.
4. Treat cursors as short-lived. If one is rejected, restart the listing.

## Keep queries cheap

APS GraphQL APIs limit usage by query cost, with a cap per minute and a cap per query, so a smaller query is
faster, cheaper, and less likely to be throttled.

- Filter on the server instead of listing everything and filtering in code.
- Select only the fields you need, including only the properties you need.
- Cache lookups that rarely change instead of resolving them in every request.
- Split a query that exceeds the per-query cap instead of nesting deeper.
- Measure which query costs the most in a workflow before optimizing.
