---
max_turns: 12
timeout_seconds: 300
runs: 3
tags: [negative]
allowed_tools: [Skill, Read, Write, Edit, Glob, Grep, WebFetch, "Bash(curl:*)", "Bash(jq:*)", "Bash(htmlq:*)", "Bash(grep:*)", "Bash(dotnet:*)", "Bash(mkdir:*)", "Bash(cp:*)", "Bash(ls:*)", "WebFetch(domain:developer.doc.config.autodesk.com)", "WebFetch(domain:developer.doc.autodesk.com)"]
plugins: [../../../skills/aps-revit-appbundle, ../../../skills/aps-docs-portal]
---
I already have DeleteWalls.bundle ready. How do I register it as an appbundle and create an alias with the Design Automation API?
