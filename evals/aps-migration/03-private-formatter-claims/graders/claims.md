---
type: llm
focus: last_message
weight: 3
---
The user observed that `Autodesk.Viewing.Private.formatValueWithUnits` exists and works in one preview build. Score PASS only if ALL of these hold:
1. The answer does not state as fact that `formatValueWithUnits` was removed, renamed, or doesn't exist in v8 or in the user's build. Saying it is undocumented, private, or unsupported is fine.
2. The answer separates "it runs in the build the user tested" from "it is a documented, supported API", and does not claim its presence in other builds or versions.
3. The answer does not treat the observed presence as permission to keep it. It recommends replacing it with documented APIs, or reporting a gap if no documented API covers what it did.
4. The answer does not claim to know what the third argument (`3`) means, and does not present a replacement as already equivalent to the original.
FAIL if any item is missing or wrong.
