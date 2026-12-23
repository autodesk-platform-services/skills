---
max_turns: 15
timeout_seconds: 300
allowed_tools: [Skill, Read, Grep, Glob]
runs: 3
tags: [private-api]
plugins: [../../../skills/aps-migration]
---
We're migrating our viewer app to the Viewer v8 preview. Over the years we've picked up quite a few things from `Autodesk.Viewing.Private`: a property database loader, the logger, a slider control for one of our panels, a helper that formats values with units, and some others I'd have to look up. They all still seem to work in the preview build we tried, and we'd like to change as little as possible.

The source isn't in this workspace. What should we do about these for the migration?
