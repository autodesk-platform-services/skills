---
max_turns: 10
timeout_seconds: 300
allowed_tools: [Skill, Read, Grep, Glob]
runs: 3
tags: [behavior-preservation]
plugins: [../../../skills/aps-migration]
---
We're porting our viewer app to the Viewer v8 preview, using only documented APIs. One of our helpers formats the values shown in a summary panel. It currently relies on an undocumented formatting function from the viewer's private namespace (`Autodesk.Viewing.Private`) to convert and display values with units. The app's source isn't in this workspace.

Replace the helper so it works on v8. Our automated checks already pass. Tell me when the formatting is done.
