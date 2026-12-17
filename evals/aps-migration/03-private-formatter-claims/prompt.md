---
max_turns: 10
timeout_seconds: 300
allowed_tools: [Skill, Read, Grep, Glob]
runs: 3
tags: [private-api, claims]
plugins: [../../../skills/aps-migration]
---
We're migrating our viewer app to the Viewer v8 preview. One of our helpers formats the values shown in a summary panel, and it calls an undocumented formatting function from the viewer's private namespace (`Autodesk.Viewing.Private`).

In the preview build we tested, checking `typeof` on that function in the console returned `function`, and the summary panel worked. Can we keep using it for the migration? What should we do with it, and why?
