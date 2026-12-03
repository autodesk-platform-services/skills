# IDs and regions

Read this when a call returns 404, 400, or an empty list and the ID or the region might be wrong. The exact
formats and the way each API takes a region are in that API's docs; find them with `aps-reference`.

## IDs differ between APIs

The same project, file, or model can have a different ID in each API. Never reuse an ID from one API in another
without checking the format that the target API expects.

- **The `b.` prefix.** Data Management IDs for Forma (ACC) and BIM 360 hubs and projects start with `b.`. Most
  Forma APIs (Admin, Issues, and others) take the same GUID without it. A 404 on a project that exists usually
  means the prefix is wrong for that API.
- **GraphQL IDs are opaque.** The AEC Data Model and Manufacturing Data Model APIs use their own IDs. They
  expose the matching Data Management ID as an alternative identifier field (see the schema).
- **Versions, not items, identify content.** A Data Management item is the lineage of a file. Operations on
  the content of a file (translating, viewing, extracting) need a version ID, and the version query parameter
  is part of that ID.
- **URL-encode IDs in paths and query strings.** Many IDs are URNs that contain `:`, `?`, `=`, or `/`.

## URNs for Model Derivative and the Viewer

Model Derivative paths and the Viewer take the source ID (an OSS object ID or a version ID) as
**URL-safe Base64 without padding**:

```js
const toUrn = id => Buffer.from(id).toString('base64url');
const fromUrn = urn => Buffer.from(urn, 'base64url').toString();
```

```python
import base64
to_urn = lambda s: base64.urlsafe_b64encode(s.encode()).decode().rstrip('=')
```

```csharp
string ToUrn(string id) => Convert.ToBase64String(Encoding.UTF8.GetBytes(id))
    .TrimEnd('=').Replace('+', '-').Replace('/', '_');
```

- Don't encode a value that is already a URN from a manifest or job response.
- To debug, decode the URN. If the result isn't an `urn:adsk...` string, the wrong value was encoded.

## Regions

- **The data decides the region.** Hubs, buckets, translations, and webhooks live in a region. Establish the
  region of the data first (for hubs, read it from the Data Management hubs response), then send every
  request about that data to the same region. Don't infer it from the user's location or the app.
- **Each API takes the region differently**: a header, a query parameter, a body field, a region-specific URL,
  or automatic routing. Check the API's docs, and look for deprecated body fields in older code.
- **One value per request.** Send the region in one place only. Conflicting values can be ignored or rejected.
- **Keep a workflow in one region.** Store, translate, and read derivatives in the region where the source
  lives. Moving data to the US just to process it adds latency and a cross-region dependency.
- **Regional objects are only visible in their region.** For example, list, update, and delete webhooks in the
  region where they were created. To find all of an app's objects, query every region it uses.
- **Region codes change.** The old `APAC` code was retired in favor of `AUS`. Check the current list in the
  docs before adding a region, and migrate code that still sends a retired code.

To diagnose "not found" or an empty result: read the region of the data, repeat the request with that region,
and for regional objects like webhooks, repeat the list in every region the app uses.
