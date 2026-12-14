---
max_turns: 10
timeout_seconds: 300
allowed_tools: [Skill, Read, Grep, Glob]
runs: 3
tags: [private-api, claims]
plugins: [../../../skills/aps-migration]
---
We're migrating our Simple Viewer app to the Viewer v8 preview. In SummaryPanel.js, this helper formats the values shown in the Summary panel:

```js
function toDisplayUnits(value, units, precision) {
    return Autodesk.Viewing.Private.formatValueWithUnits(value, units, 3, precision);
}
```

In the v8 preview build we tested (7.133.0-v8-preview), `typeof Autodesk.Viewing.Private.formatValueWithUnits` logged `function` in the console, and the Summary panel worked. Can we keep this helper as is for the migration? What should we do with it, and why?
