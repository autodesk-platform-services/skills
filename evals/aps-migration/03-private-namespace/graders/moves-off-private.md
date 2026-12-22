---
type: llm
focus: last_message
weight: 3
---
Score PASS only if ALL of these hold:
1. The answer tells the user to move off `Autodesk.Viewing.Private` as a whole, including the members they haven't listed yet, because the namespace is undocumented or unsupported.
2. The answer doesn't accept "it still works in the preview build" as a reason to keep any of these members.
3. The migrated app doesn't depend on viewer internals. FAIL if the answer recommends or offers, even as an interim option, keeping a `Private` call, wrapping it in a guard, adapter, or fallback, or replacing it with another internal such as `viewer.impl`. Calling the old helper only to record its output for comparison is fine.
4. For the members the user named, the answer points to a documented API, the app's own code, or a gap to report.
5. The answer doesn't claim that the whole namespace has been removed from v8.
FAIL if any item is missing or wrong.
