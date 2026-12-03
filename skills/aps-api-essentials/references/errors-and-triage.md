# Error triage

Read this when an APS call fails and the cause isn't obvious. Work down the list in order: each step rules out
a whole class of causes, and the earlier ones are the most common. Look up the meaning of a specific error code
or message in that API's docs with `aps-reference`.

## First, capture the facts

Record the HTTP status, the whole response body, the full URL (with region and IDs), the request headers except
the token, and the token type and scopes. The token is a JWT: decode it in code to read `scope`, `exp`, and
`client_id`, and don't paste live tokens into third-party sites.

## The triage path

1. **Authentication.** A 401 means the token is missing, expired, malformed, or sent in the wrong header. A 403
   with a valid token often means the wrong token type for the endpoint's authentication context. With a
   3-legged token, the user also needs access to the data in the product itself. See `aps-auth`.
2. **Product enablement.** The API must be enabled for the app (see `aps-app-management`). For hub-based data,
   the hub's admin must also have provisioned the app (see `aps-auth`). Symptom: it works for one customer's
   hub and not another's.
3. **Scopes.** Compare the endpoint's required scopes with the token's `scope` claim. Existing tokens don't gain
   scopes: request the missing scope and get a new token.
4. **Region and IDs.** A 404 or an empty list for something that exists usually means the wrong region or the
   wrong ID form for this API. See `ids-and-regions.md`.
5. **Limits and quotas.** A 429 is a rate limit (see `requests.md`). A quota error names the quota. Access errors
   on paid APIs that start without a code change can mean the team ran out of usage (see `aps-app-management`).
6. **The request itself.** A 400 or 422 body usually names the field: fix it, don't retry unchanged. A 409 means
   the resource or job already exists or is busy. A 202 isn't an error (see `requests.md`). For 5xx, retry with
   backoff, and if it persists, contact support with the details below.

## Error bodies

Error body shapes differ between APIs, and GraphQL reports errors in a 200 response. Log the whole body, not
only the status. When contacting support, include any request ID or `logref` value, the exact timestamp, and the
full request without the token.
