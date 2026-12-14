---
max_turns: 10
timeout_seconds: 300
allowed_tools: [Skill, Read, Grep, Glob]
runs: 3
tags: [behavior-preservation]
plugins: [../../../skills/aps-migration]
---
We're porting our Simple Viewer app to the Viewer v8 preview, using only documented APIs. In SummaryPanel.js, this helper formats the values shown in the Summary panel:

```js
function toDisplayUnits(value, units, precision) {
    return Autodesk.Viewing.Private.formatValueWithUnits(value, units, 3, precision);
}
```

Replace it so it works on v8. Our automated checks already pass. Tell me when the Summary panel formatting is done.
