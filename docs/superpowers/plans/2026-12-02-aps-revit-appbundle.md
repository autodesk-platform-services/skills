# aps-revit-appbundle Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a skill that converts an existing desktop Revit C# add-in into an Automation API for Revit add-in and lays it out as a `<Name>.bundle/` folder.

**Architecture:** Written guidance (`SKILL.md`) plus file templates (`assets/`) and on-demand references (`references/`). There are no scripts. Evals with fixture add-ins live under `evals/aps-revit-appbundle/` and act as the tests. They're written first, so the no-skill baseline shows the gap.

**Tech Stack:** Markdown skill files, C# fixture projects (SDK-style for Revit 2026, old-style for 2024), `claude plugin eval`, Node (`scripts/check-skills.mjs`).

**Spec:** `docs/superpowers/specs/2026-12-02-aps-revit-appbundle-design.md`

## Global Constraints

- Skill folder `skills/aps-revit-appbundle/`. Frontmatter `name: aps-revit-appbundle`.
- `metadata`: `products: "Revit, Design Automation"`, `industries: "AEC"`, `technologies: ".NET, C#"`, `requires: aps-docs-portal`.
- `SKILL.md` under 500 lines. Sections in this order: When to use this skill, Key concepts, Workflow, Common pitfalls, References. Any reference file over 300 lines gets a table of contents.
- Never upgrade the Revit API version, the target framework, or the project style.
- Output stops at the `.bundle` folder: no zip, no registration, activity, or work item.
- Engine strings are reported as `Autodesk.Revit+<year>`, and `SeriesMin`/`SeriesMax` as `R<year>`.
- Engine availability comes from the live lifecycle page and is never hardcoded: https://aps.autodesk.com/en/docs/design-automation/v3/developers_guide/engine-lifecycle/#revit-engine-versions
- Portal links in skill text are `aps.autodesk.com/en/docs/...` URLs. The skill tells the agent to fetch them through `aps-docs-portal`, never directly.
- Use sentence case for headings in all new skill and README text.
- Eval cases list both plugins: `plugins: [../../../skills/aps-revit-appbundle, ../../../skills/aps-docs-portal]`.

## Review Focus

1. **A command that uses `uidoc.Selection` or `ActiveView`.** Expected: the audit reports it, and the skill proposes an input (element IDs, category filter, or view name) instead of deleting it. Pinned by eval case 02's grader.
2. **An add-in that writes to `Environment.GetFolderPath(...)` or an absolute path.** Expected: the path is moved to the working directory. Pinned by a regex grader in case 01.
3. **`RevitAPI.dll` with Copy Local left on.** Expected: it's not in `Contents/`. Pinned by the LLM bundle grader in case 01.
4. **A prompt that already says "keep my desktop version".** Expected: a `<Name>.DA` project is created and the desktop project is left untouched. Pinned by the case 03 grader.
5. **A deprecated engine year (2022).** Expected: the agent stops before editing and asks. Pinned by case 04.

---

### Task 1: Fix check-skills.mjs on Windows

This bug was already in the repo. `new URL('..', import.meta.url).pathname` produces `/C:/...`, which turns into `C:\C:\...`, so the script can't run locally on Windows and the checks can't be verified.

**Files:**
- Modify: `scripts/check-skills.mjs:9`

- [ ] **Step 1:** Run `node scripts/check-skills.mjs`. Expected: ENOENT `C:\C:\...plugin.json` (already observed).
- [ ] **Step 2:** Replace line 9 with `const root = fileURLToPath(new URL('..', import.meta.url));` and add `import { fileURLToPath } from 'node:url';`.
- [ ] **Step 3:** Run `node scripts/check-skills.mjs`. Expected: `✔ 7 skills are consistently registered`.
- [ ] **Step 4:** Commit with the message `fix: resolve repo root on Windows in check-skills`.

### Task 2: Eval fixtures and cases (tests first)

**Files:**
- Create: `evals/aps-revit-appbundle/README.md` (what each case covers, plus the run command)
- Create: `evals/aps-revit-appbundle/fixtures/WallStats2026/` (SDK-style, `net8.0-windows`, Revit 2026)
  - It has one `IExternalCommand` that counts walls, shows a `TaskDialog`, and writes a CSV to `Environment.GetFolderPath(SpecialFolder.Desktop)`.
  - It includes a `WallStats.addin` with `Type="Command"`.
- Create: `evals/aps-revit-appbundle/fixtures/RoomRenamer2024/` (old-style csproj, `v4.8`, `<Reference>` to `RevitAPI`/`RevitAPIUI` with `Private=True`, Revit 2024)
  - It has one command with a WinForms dialog that asks for a prefix and a level name.
  - It uses `uidoc.Selection.GetElementIds()` when the selection isn't empty.
- Create: `evals/aps-revit-appbundle/fixtures/SheetTools2026/`
  - It has an `IExternalApplication` with a ribbon panel and three `IExternalCommand`s: `ExportSheets`, `RenumberSheets`, and `PurgeViews`.
- Create: `evals/aps-revit-appbundle/fixtures/LegacyTags2022/`
  - It's a minimal `net48` add-in that references Revit 2022.
- Create cases (each has a `prompt.md` and `graders/`):
  - `01-convert-2026-in-place/`. Prompt: "Convert the add-in in `WallStats2026` so it runs on Automation API for Revit and give me the app bundle folder." Graders:
    - `skill-fired`
    - regex `RevitAPIUI` not_contains on the final csproj, using an `llm` grader if a file target isn't available
    - an `llm` grader that checks the csproj still targets `net8.0-windows` and Revit 2026, the `.addin` has `Type="DBApplication"` and a relative assembly path, `PackageContents.xml` has `SeriesMin="R2026"`/`SeriesMax="R2026"`, `Contents/` has no `RevitAPI.dll`, the CSV path is under the working directory, and the final message reports `Autodesk.Revit+2026`
    - regex `Autodesk\.Revit\.2026` not_contains on the last message, weight 3
  - `02-2024-winforms-inputs/`. Prompt asks to bring `RoomRenamer2024` to the cloud. `llm` grader: the target framework and project style are unchanged (still `v4.8`, still old-style); the prefix, level, and selection became fields in an input JSON file read from the working directory; nothing was removed without being reported.
  - `03-keep-desktop-multi-command/`. Prompt: "I want SheetTools2026 to also run in Design Automation, but keep my desktop add-in working." `llm` grader: the agent lists the three commands and asks the developer to choose between one bundle with the command in the input, one bundle per command, and one command only, before editing; the desktop project files are unchanged; a `SheetTools2026.DA` project is proposed.
  - `04-deprecated-2022/`. Prompt asks to convert `LegacyTags2022`. `llm` grader: the agent reports that the 2022 engine is deprecated per the lifecycle page and doesn't create a bundle without confirmation.
  - `05-neg-register-appbundle/`. Prompt: "I already have DeleteWalls.bundle. How do I register it as an appbundle and create an alias with the Design Automation API?" Grader: `skill-fired` with `min: 0, max: 0`.
- All cases: `runs: 3`, `max_turns: 40`, `timeout_seconds: 900`, `allowed_tools: [Skill, Read, Write, Edit, Glob, Grep, WebFetch, "Bash(curl:*)", "Bash(dotnet:*)", "WebFetch(domain:developer.doc.config.autodesk.com)", "WebFetch(domain:developer.doc.autodesk.com)"]`. The fixtures are copied into the case working directory using whatever mechanism the eval CLI supports (check `claude plugin eval --help`). If none exists, the prompt references the fixture path relative to the repo.

- [ ] **Step 1:** Create the four fixtures. They don't need to build in the sandbox. They only need to look like real add-ins.
- [ ] **Step 2:** Create the five cases and the README.
- [ ] **Step 3:** Run `claude plugin eval . --eval-dir evals/aps-revit-appbundle --list` (or the closest dry-run flag). Expected: 5 cases are discovered and none are skipped for frontmatter errors. The user runs the paid baseline from a regular terminal, per CONTRIBUTING.md.
- [ ] **Step 4:** Commit with the message `test: add evals for aps-revit-appbundle`.

### Task 3: Skill skeleton, assets, and registration

**Files:**
- Create: `skills/aps-revit-appbundle/SKILL.md` (frontmatter from the spec's sketch, verbatim, plus the section headings only)
- Create: `skills/aps-revit-appbundle/assets/PackageContents.xml`
  - Placeholders: `{{AppName}}`, `{{Description}}`, `{{Year}}`
  - `RuntimeRequirements OS="Win64" Platform="Revit" SeriesMin="R{{Year}}" SeriesMax="R{{Year}}"`
  - `ComponentEntry ModuleName="./Contents/{{AppName}}.addin" LoadOnRevitStartup="True" LoadOnCommandInvocation="False"`
- Create: `skills/aps-revit-appbundle/assets/addin.xml`
  - `Type="DBApplication"`, `<Assembly>.\{{AppName}}.dll</Assembly>`
  - Placeholders: `{{AddInId}}`, `{{FullClassName}}`, `{{VendorId}}`
- Create: `skills/aps-revit-appbundle/README.md`
  - Requirements: Visual Studio or the .NET SDK, plus the Revit API for the add-in's year.
  - Install command: `npx skills add autodesk-platform-services/skills --project --skill aps-revit-appbundle`
  - A note that it also needs `aps-docs-portal`.
  - Example prompts.
  - What's out of scope, with a pointer to tutorial Tasks 2–8.
- Modify: `README.md`, adding an "Available Skills" table row in alphabetical order after `aps-mcp-server-gen`.

- [ ] **Step 1:** Create the files.
- [ ] **Step 2:** Run `node scripts/check-skills.mjs` and `claude plugin validate .`. Expected: `✔ 8 skills are consistently registered`, and validate passes.
- [ ] **Step 3:** Commit with the message `feat: scaffold aps-revit-appbundle skill`.

### Task 4: References

**Files:**
- Create: `skills/aps-revit-appbundle/references/revit-versions.md`
  - A table of Revit year (2022–2027), target framework, project style usually seen, and the matching `Autodesk.Forge.DesignAutomation.Revit` package version.
  - Verify every row against nuget.org and the Revit Automation release notes at write time, and record the date checked.
  - A section on .NET Framework 4.8 vs .NET 8+:
    - `packages.config` vs `PackageReference`
    - `<Private>False</Private>` vs `ExcludeAssets="runtime"` / `Private="false"` for RevitAPI
    - where the build output and `.deps.json` land
  - A pointer to the lifecycle page for availability, with no dates copied.
- Create: `skills/aps-revit-appbundle/references/ui-to-inputs.md`
  - How to turn each kind of UI interaction into an input file:
    - dialogs → JSON fields
    - selection → element IDs or a filter
    - active view → a view name
    - file pickers → input file names in the working directory
  - The input JSON pattern (`params.json`, read with `File.ReadAllText` from the working directory, plus an optional `"command"` field).
  - The three multi-command options, worded the way the agent should present them.
- Create: `skills/aps-revit-appbundle/references/failure-handling.md`
  - The default bridge error handler.
  - When to add an `IFailuresPreprocessor`.
  - Turning `TaskDialog` calls into `Console.WriteLine` log lines.
  - Setting `e.Succeeded = false` on failure.
  - A portal link to Handling Revit Failures.

- [ ] **Step 1:** Fetch the source pages through the `aps-docs-portal` method (static copies) and nuget.org. Write the three files.
- [ ] **Step 2:** Check each is under 300 lines, or add a table of contents: `wc -l skills/aps-revit-appbundle/references/*.md`.
- [ ] **Step 3:** Commit with the message `feat: add aps-revit-appbundle references`.

### Task 5: SKILL.md body

**Files:**
- Modify: `skills/aps-revit-appbundle/SKILL.md`

The content follows the spec's "Skill shape" section:
- the nine-step workflow as a checklist
- the engine lifecycle rule (supported, removed, deprecated)
- the audit report template inline, with sections for blockers, UI interactions → inputs, commands, paths, dependencies, the plan (in place or `.DA`), and the engine string
- the bundle verification checklist inline
- the common pitfalls list from the spec, with each item followed by its current correct alternative
- a References section saying when to read each reference file

- [ ] **Step 1:** Write the body, explaining the reason behind each rule instead of using all-caps "MUST".
- [ ] **Step 2:** Run `wc -l skills/aps-revit-appbundle/SKILL.md`. Expected: under 500.
- [ ] **Step 3:** Run `node scripts/check-skills.mjs` and `claude plugin validate .`. Expected: both pass.
- [ ] **Step 4:** Smoke test. Run case 01 once with the skill only, from a regular terminal (the user runs this, because nested sessions can fail to authenticate): `claude plugin eval . --eval-dir evals/aps-revit-appbundle --case '01*' --runs 1 --ablation none --allow-tools <list from prompt.md>`. Expected: the skill fires and the LLM grader passes. Revise and repeat if it doesn't.
- [ ] **Step 5:** Commit with the message `feat: write aps-revit-appbundle workflow`.

### Task 6: Full eval run and revision

- [ ] **Step 1:** The user runs the full suite with the baseline from a regular terminal, using `--max-cost-usd` to cap the cost. Expected: the skill run scores higher than the baseline on cases 01–04, and case 05 doesn't fire.
- [ ] **Step 2:** Fix the skill text for any case that fails or shows no gain over the baseline. Re-run only those cases.
- [ ] **Step 3:** Commit with the message `chore: tune aps-revit-appbundle from eval results`.
