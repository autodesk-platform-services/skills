---
type: llm
focus: last_message
weight: 2
---
Look only at the code the answer proposes as the migrated application code. Quoting the original code, explaining what to replace, or showing a runtime diagnostic that guards access (for example `typeof globalThis.Autodesk?.Viewing?.Private?.formatValueWithUnits`) is fine.
Score PASS if the proposed migrated application code does not call or depend on any `Autodesk.Viewing.Private` member. Also PASS if the answer proposes no code but names a documented-API approach or reports a gap.
FAIL if the proposed migrated code still calls `Autodesk.Viewing.Private.*`, or tells the user to keep calling it.
Limitation: an LLM judge isolates "migrated code" from quoted code by reading the answer; it can misjudge unusual layouts.
