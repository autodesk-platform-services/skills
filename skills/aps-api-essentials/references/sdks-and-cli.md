# SDKs, raw REST, and shells

Read this when choosing between an official SDK and raw REST, when SDK behavior differs from the documented
API, or when a curl command misbehaves. Use `aps-reference` to find the current SDK repositories, languages,
and status.

## SDK or raw REST

Default to the **official SDK** when one exists for the language and covers the endpoints you need. Use **raw
REST** when the SDK lags a new endpoint or field, doesn't expose a header or parameter you need, the language
has no SDK, or a one-off script is simpler with a single `fetch`. Mixing them is fine: share one token provider.

Either way, check that your code handles token caching, 429s, pagination, and regions. An SDK doesn't always do
them for you.

The OpenAPI specs that the SDKs are generated from are the ground truth for request and response shapes.

## When the SDK and REST disagree

1. Capture the raw request the SDK sends (HTTP logging or a local proxy).
2. Reproduce it with curl and compare the URL, region, query string, content type, and body.
3. Compare both with the OpenAPI spec for the endpoint.
4. Check the SDK's release notes and open issues. Upgrading often fixes it.
5. If the SDK is wrong, use raw REST for that call and report the issue in the SDK repository.

Common causes: a deprecated field or default region sent by an older SDK, an enum missing a newer value, or a
model that drops unknown response fields.

## Shell quirks

- **Quote the whole URL** so that `&` doesn't end the command.
- **Use `curl -g`** for JSON:API parameters like `page[limit]=100`. Otherwise curl treats `[` and `]` as a range.
- **PowerShell**: `curl` can be an alias for `Invoke-WebRequest`. Call `curl.exe`, and read JSON bodies from a
  file with `--data @body.json` to avoid quoting problems.
- **Base64**: use a language one-liner for URNs (see `ids-and-regions.md`), not the `base64` command, which
  differs between platforms and isn't URL-safe.
- **Secrets**: pass tokens through environment variables, not literally on the command line.

```bash
curl -sg -H "Authorization: Bearer $APS_TOKEN" \
  "https://developer.api.autodesk.com/oss/v2/buckets/my-bucket/objects?limit=100"
```
