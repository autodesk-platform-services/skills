# Rate limits, pagination, and async jobs

Read this when you see a 429 or a 202, when a loop over a list stops early or repeats, when you wait for a job
to finish, or when you design a bulk job. The limit values, page sizes, and pagination parameters for an API
are in its docs; find them with `aps-reference`.

## Rate limits and quotas

- A **rate limit** caps calls per time window, counted per app, per user, or both, and set per endpoint or per
  API. Exceeding it returns **429**, usually with a `Retry-After` header in seconds. A **quota** limits resource
  use (file size, job time, monthly use) and fails with an error that names it.
- Limits aren't service levels and can drop temporarily when a service is overloaded.
- GraphQL APIs use **cost-based** limits: trimming the query helps more than slowing the loop. See `graphql.md`.

```js
async function apsFetch(url, options = {}, attempt = 0) {
  const res = await fetch(url, options);
  if (res.status !== 429 || attempt >= 6) return res;
  const retryAfter = Number(res.headers.get('retry-after')) || 2 ** attempt;
  await new Promise(r => setTimeout(r, retryAfter * 1000 + Math.random() * 500));
  return apsFetch(url, options, attempt + 1);
}
```

Prefer `Retry-After` over your own schedule, cap retries, and then surface the failure. Before asking support
for a higher limit, reduce calls: cache data that rarely changes, use webhooks instead of polling, use the
largest page size and batch endpoints the API offers, and run work at a bounded concurrency instead of
unbounded `Promise.all`.

## Pagination

APIs paginate in different styles (`next` URLs, page numbers, opaque tokens, GraphQL cursors), but the same
rules apply:

- **Loop until there's no next link or cursor.** Don't stop on a short page: some APIs filter after paging, so
  a page can hold fewer items than the limit and still have more pages after it.
- **Follow the link the response gives.** Don't build offsets yourself.
- **Use the largest page size the endpoint allows.** Defaults are small.
- **Don't persist cursors or page tokens.** If one is rejected, restart the listing.
- **De-duplicate by ID.** Items can move between pages while a collection changes.

## Async jobs

Many APS operations accept work and finish later. The signals are a **202** response (retry the same request
later, don't start a new job), a **job or status resource** to read afterward, or a create response that only
means "queued". Treat the first response as a receipt and wait in one of two ways.

**Poll** at a growing interval with a cap and a total timeout. Read the overall status and each item's status,
stop on terminal states, and report the error details from the body, not just "failed".

```js
async function waitFor(check, { first = 2000, max = 60000, timeout = 15 * 60 * 1000 } = {}) {
  const start = Date.now();
  for (let delay = first; ; delay = Math.min(delay * 2, max)) {
    const result = await check();
    if (result.done) return result;
    if (Date.now() - start > timeout) throw new Error('Timed out waiting for the job');
    await new Promise(r => setTimeout(r, delay));
  }
}
```

**Use webhooks** when there are many jobs, long waits, or follow-up work to start (see `aps-webhooks`):

| Situation | Choose |
| --- | --- |
| One job, a user waiting, a short wait | Poll with backoff |
| Many jobs, or hours between events | Webhooks, plus a slow reconciliation poll for missed events |
| No public HTTPS callback URL | Poll (or a tunnel in development) |
| The API has no event for what you need | Poll at the slowest interval that meets the need |

A client timeout doesn't cancel server-side work. Before retrying a create call, check whether the first
attempt created the resource, or you may get a duplicate or a 409.

## A 200 with errors inside

A successful status can still hide failures:

- **Batch operations** return results per item. Look for errors and `skipped` items: a skipped item wasn't
  processed.
- **Job status** can be successful overall while some outputs failed or have warnings. Check each output you
  need.
- **GraphQL** returns 200 for query errors. See `graphql.md`.

Put this in one shared helper that checks the status, then the body, and raises with the details.
