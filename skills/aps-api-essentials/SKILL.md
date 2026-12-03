---
name: aps-api-essentials
description: >
  Conventions shared by Autodesk Platform Services (APS) REST and GraphQL APIs. Use when a call to any APS API
  fails with a 401, 403, 404, 429, or an unexpected 200 or 202 and the cause isn't specific to one API; when
  IDs don't match between APIs (the b. prefix, URL-safe Base64 URNs); when requests seem to miss data because of
  the region; when paginating, retrying, polling, or waiting for async jobs; when writing GraphQL queries for any
  APS GraphQL API; or when choosing between an APS SDK and raw REST.
metadata:
  author: Developer Advocates @ Autodesk
  version: "0.2"
  products: "APS, Data Management, Model Derivative, Webhooks, AEC Data Model, Manufacturing Data Model"
  technologies: "REST, GraphQL, Node.js, .NET, TypeScript"
  industries: "AEC, Manufacturing, Media & Entertainment"
---

# APS API essentials

What APS APIs have in common, and the first place to look when a call fails for a reason that isn't specific
to one API. Behavior specific to one API belongs in that API's core skill.

This skill holds patterns, not facts that the docs own. Endpoint paths, parameter names, ID formats, region
codes, error codes, rate limit values, and page sizes are in each API's docs and change. Use the
`aps-reference` skill to read them, and don't copy them into code or code comments as facts.

## Where to look

| The problem is about | Read |
| --- | --- |
| A call fails and the cause isn't obvious | `references/errors-and-triage.md` (start here) |
| IDs that differ between APIs, URN encoding, and regions | `references/ids-and-regions.md` |
| 429s, retries, pagination, 202s, polling versus webhooks, and 200s with errors inside | `references/requests.md` |
| Any APS GraphQL API | `references/graphql.md` |
| Official SDK or raw REST, and shell quoting | `references/sdks-and-cli.md` |

## Rules that prevent most problems

- **Check the token type first.** Each reference page states its authentication context. A 2-legged token on
  a user-context endpoint is the most common 403. See `aps-auth`.
- **Match the region to the data.** The data's region decides where to send the request, not the app, the
  token, or the user's location. A wrong region looks like "not found" or an empty list.
- **Use the ID form the API expects.** The same resource can have different IDs in different APIs. Convert
  deliberately, and never guess a format.
- **Honor `Retry-After` on 429.** Back off with jitter and cap retries.
- **Follow `next` links and cursors.** Don't compute offsets, and don't treat a short page as the last one.
- **Treat the first response to an async job as a receipt.** Wait for completion with backoff or a webhook.
- **A 200 isn't always success.** Batch, async, and GraphQL responses can carry errors in the body. Read it.

## Known gaps

Last verified: 2026-11-20. Confirm against the OpenAPI spec or GraphQL schema before telling a user something isn't possible.

- Cursor lifetime for GraphQL pagination isn't documented as a number. Treat cursors as short-lived.
