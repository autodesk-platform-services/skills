# Design: `aps-revit-appbundle` skill

Status: draft for approval. Date: 2026-12-02.

## Intent

Developers who already have a working desktop Revit add-in written in C# want to run it as an unattended cloud automation on Automation API for Revit (formerly Design Automation for Revit). This skill takes their existing add-in solution and turns it into an add-in that runs headless on the Automation service, laid out as an app bundle folder that's ready to upload.

The value is in what desktop developers and agents get wrong. The official tutorial ([Task 1 – Convert Revit add-in](https://aps.autodesk.com/en/docs/design-automation/v3/tutorials/revit/step1-convert-addin/) and [Task 4 – Upload an AppBundle](https://aps.autodesk.com/en/docs/design-automation/v3/tutorials/revit/step4-publish-appbundle/)) stops at Revit 2024 and Visual Studio 2017/2019. The service now runs Revit 2025–2027 (.NET) as well as 2024 (.NET Framework 4.8), and older engines are deprecated or removed per the [engine lifecycle policy](https://aps.autodesk.com/en/docs/design-automation/v3/developers_guide/engine-lifecycle/#revit-engine-versions).

## Goals

- Audit an existing Revit add-in solution and report what can't run headless **before** changing anything.
- Convert the add-in in place (default) or, if the developer asks to keep the desktop version, into a separate `<Name>.DA` project in the same solution.
- Keep the add-in's existing Revit API version and target framework. No upgrades.
- Produce a `<Name>.bundle/` folder with `PackageContents.xml` and `Contents/` (the `.addin`, the add-in DLL, and its dependencies).
- Build the converted project and check the bundle folder against a checklist.

## Non-goals

- Zipping the bundle.
- Registering the app bundle, creating aliases or versions, publishing activities, or submitting work items. A future Design Automation skill will cover these. Until then, the skill's README points to tutorial Tasks 2–8.
- Authentication or access tokens.
- Upgrading the Revit version, target framework, or unrelated dependencies.
- Other Design Automation engines (AutoCAD is covered by `acad-dotnet`; Inventor and 3ds Max are out of scope).
- Writing a generic Revit add-in from scratch.

## Anti-goals (failure even if it technically works)

- Silently deleting UI code, so the add-in "builds" but no longer does what the desktop version did. Every removed user interaction must map to an input or be reported as dropped.
- Upgrading the Revit API version or target framework to make the conversion easier.
- Producing a bundle with a wrong `SeriesMin`/`SeriesMax`, an `.addin` with `Type="Command"`, or an absolute `Assembly` path.
- Leaving code that writes outside the working directory or calls the network, which fails only at run time in the cloud.

## Constraints

- **Repo conventions** (`CONTRIBUTING.md`, `scripts/check-skills.mjs`): folder `skills/aps-revit-appbundle/`, frontmatter `name` matching it, `metadata.products/industries/technologies`, skill `README.md`, a row in the root README "Available Skills" table, `SKILL.md` under 500 lines.
- **Team skill guidelines (proposal, shared in this conversation, not yet in the repo)**:
  - The skill sits in the *domain* layer (one product area). It references lower layers such as `aps-docs-portal` instead of repeating them.
  - Its dependencies go in `metadata.requires`, as a comma-separated list of exact skill names.
  - The description says what the skill is for, when to use it, and which neighboring skills to use instead.
  - `SKILL.md` uses the template sections: When to use this skill, Key concepts, Workflow, Common pitfalls, References.
  - Reference files over about 300 lines get a table of contents.
  - Scripts need a justification, either from eval results or a clear need for deterministic output.
  - Evals have 3–5 realistic cases, including negative ones, and are run with and without the skill.
- **Version lock**: the skill detects the Revit year and target framework from the existing project and derives everything else from them:
  - the `Autodesk.Forge.DesignAutomation.Revit` package version that matches that Revit year
  - `SeriesMin`/`SeriesMax` = `R<year>`
  - engine `Autodesk.Revit+<year>`, reported for whoever registers the bundle later
- **Engine availability check (user decision)**: on every run, the skill reads the Revit table on the engine lifecycle page, using `aps-docs-portal` to fetch it, because the portal is a JavaScript app. The dates move, so the skill never hardcodes them.
  - **Supported**: proceed.
  - **Removed**: stop and tell the developer that the engine no longer exists and that the add-in would need a version upgrade, which this skill doesn't do.
  - **Deprecated**: new bundles can't reference it. Stop and explain, and continue only if the developer says they're adding a version to a bundle that already exists.
  - As of 2026-12-02: 2019–2021 are removed, 2022–2023 deprecated, 2024 supported until March 2027, and 2025–2027 supported.
- **Headless rules** from the docs: no `RevitAPIUI`, no WPF or WinForms; `IExternalDBApplication` with `DesignAutomationReadyEvent` as the entry point; an `.addin` with `Type="DBApplication"` and a relative `Assembly` path; file I/O only in the current working directory and its children; no network access.

## Approaches

1. **Written guidance plus file templates (chosen).** `SKILL.md` drives the workflow, `assets/` holds `PackageContents.xml` and `.addin` templates, and `references/` holds detail loaded on demand. The work is code edits in the developer's own solution, which agents do well, and the guidelines make scripts the exception. Bundle layout correctness relies on a final checklist step.
2. **Guidance plus a PowerShell bundle-assembly script.** Deterministic folder output, but it adds a Windows-only script to maintain and isn't yet justified by evals. Revisit if evals show the agent getting the bundle folder wrong.
3. Dropped: a Roslyn-based code rewriter (heavy and brittle on real code), and extending `acad-dotnet` (different product and API).

The user handed over the how; option 1 is Claude's pick.

## Decided by the user

- Output stops at the `.bundle` folder: no zip, no registration, no activity, no work item.
- The add-in keeps its Revit API version; no upgrade.
- Engine availability is checked against the engine lifecycle page.
- **Add-ins with several commands: the developer decides at run time.** During the audit, the skill lists the commands it found and offers:
  - (a) one bundle, with the command chosen by a `"command"` field in the input JSON (recommended)
  - (b) one bundle per command
  - (c) one command only; the others are listed as dropped

- **Model source (added 2026-12-02): the developer decides during the audit.** The options are:
  - uploaded files (default)
  - Revit Cloud Models in Autodesk Forma, opened with `ConvertCloudGUIDsToCloudPath` and `OpenDocumentFile`, and saved back with `SynchronizeWithCentral` or `SaveCloudModel`; the work item needs `adsk3LeggedToken`
  - both, chosen per job by whether `params.json` has a `modelGuid`

  Details are in `references/cloud-models.md`, based on the Revit Cloud Model integration page and the `aps-revit-rcw-parameters-exchange` sample.
- **Never bundle `DesignAutomationBridge.dll`** (added 2026-12-02).

- **Always stop after the audit (added 2026-12-02, after the DeleteWalls manual test).** This holds even when the audit is clean. The only exception is an explicit go-ahead in the request to skip the review.

## Claude's calls (check these)

- **No version control means a separate `.DA` project by default** (added after the manual test). An in-place conversion stays available on request.
- **Old-style projects reference the bridge twice:** a `PackageReference` with `ExcludeAssets="runtime"` plus an explicit `HintPath` reference with `Private=False`. That's because `dotnet build` doesn't resolve `PackageReference` in old-style projects.
- **No Revit install for the year:** after asking, build against `Nice3point.Revit.Api.RevitAPI <year>` reference assemblies through a `RevitInstallDir` property override, without adding the package to the project.

- **In place by default.** The audit report says "converting in place; say if you want to keep the desktop version". The developer's confirmation of the audit covers this, so there's no extra question. A prompt that already says to keep the desktop version goes straight to `<Name>.DA`.
- **Both framework paths are in scope**, because 2024 is still supported: the .NET Framework 4.8 path (often old-style csproj with `packages.config` or `<Reference>` items) and the .NET 8+ SDK-style path. Each project keeps its existing project style and package format.
- **Multiple Revit years in one solution** (multi-targeting, or one project per year): the skill asks which years to convert and produces one bundle folder per year. Each is checked against the lifecycle table on its own.
- **Multiple projects**: the project that owns the `.addin` (or the `IExternal*` entry class) becomes the bundle. Referenced libraries go into `Contents/`. If a shared library contains UI code, the audit reports it, and the skill only changes it if the developer agrees, since other products may depend on it.
- **Dependencies**: any reference that pulls in WPF, WinForms, or `RevitAPIUI`, directly or through a NuGet package (UI toolkits, `Revit.Async`, and so on), gets flagged as unsupported. Native DLLs are copied into `Contents/` and flagged as unverified. Dependencies that need an installer or machine-wide state are flagged as blockers.
- **Copy Local**: `RevitAPI.dll`, `DesignAutomationBridge.dll`, and the other assemblies the engine provides are never copied into `Contents/` (user decision, 2026-12-02).
- **Build failure**: if the project can't build (no Revit API or SDK available, or not on Windows), the skill doesn't assemble a bundle from guessed output. It reports the converted source as unverified and lists the build command to run.
- **Verification**: building and checking the bundle structure are required. A local run with Autodesk's DA debug tool is optional and only mentioned.

## Skill shape

```
skills/aps-revit-appbundle/
  SKILL.md
  README.md
  assets/
    PackageContents.xml        # template with R<year> placeholders
    addin.xml                  # DBApplication .addin template
  references/
    ui-to-inputs.md            # read when the add-in collects user input (dialogs, selection, active view) or has several commands
    revit-versions.md          # read to map Revit year to target framework and bridge package, and for .NET Framework vs .NET project differences
    failure-handling.md        # read when the add-in shows TaskDialogs or relies on user-resolved warnings
```

Frontmatter (sketch):

```yaml
name: aps-revit-appbundle
description: >
  Convert an existing desktop Revit C# add-in into an Automation API for Revit (formerly
  Design Automation for Revit, Forge) compatible add-in and lay it out as an app bundle folder.
  Use when porting IExternalCommand/IExternalApplication add-ins to IExternalDBApplication,
  removing RevitAPIUI, adding the DesignAutomationBridge, or building PackageContents.xml for Revit.
  Not for registering app bundles, activities, or work items; not for AutoCAD (use acad-dotnet).
metadata:
  products: "Revit, Design Automation"
  industries: "AEC"
  technologies: ".NET, C#"
  requires: aps-docs-portal
```

`SKILL.md` sections, following the team template:

- **When to use this skill**
- **Key concepts**: the headless engine, `DesignAutomationReadyEvent`, the working-directory sandbox, bundle anatomy, the version lock, and the engine lifecycle.
- **Workflow** (checklist):
  1. Locate the solution and add-in project(s). Detect the Revit year(s), target framework, and project style.
  2. Check each year against the engine lifecycle table (via `aps-docs-portal`). Stop or ask according to the rule above.
  3. Audit: list UI dependencies, user inputs, commands, file paths, network calls, unsupported APIs, and flagged dependencies. Report to the developer, including the in-place default and, if there are several commands, the (a)/(b)/(c) choice. Wait for confirmation before editing.
  4. Convert the project: remove `RevitAPIUI` and UI libraries, add the bridge package for that year in the project's existing package format, and keep `RevitAPI` at the same version without copying it locally.
  5. Convert the code:
     - Implement `IExternalDBApplication`, with `OnStartup` subscribing to `DesignAutomationReadyEvent`.
     - Set `e.Succeeded`, and use `DesignAutomationData` for the app, the document, and the file path.
     - Turn user inputs into a JSON input file read from the working directory, with command dispatch if (a) was chosen.
     - Redirect output paths to the working directory.
     - Remove `Execute` and other UI entry points.
  6. Update the `.addin` to `DBApplication` with a relative assembly path.
  7. Build. If the build fails or can't run, stop and report.
  8. Assemble each `<Name>.bundle/` from the build output and the templates.
  9. Verify against the bundle checklist. Report the engine string, the bundle path(s), and the input and output files that a future activity will need.
- **Common pitfalls**:
  - the outdated versions in the tutorial
  - writing the engine as `Autodesk.Revit.2024` (the lifecycle table's format) instead of `Autodesk.Revit+2024` (what the API expects)
  - an `.addin` with `Type="Command"`, or an absolute assembly path
  - a wrong `R<year>`
  - `RevitAPI.dll` copied into the bundle through Copy Local
  - missing dependency DLLs
  - failure dialogs that nothing handles
  - leftover `UIApplication`/`ActiveUIDocument` usage
  - `Execute` left behind
- **References**: the three files above, plus portal links to tutorial Tasks 1 and 4, Handling Revit failures, the PackageContents.xml reference, the restrictions page, the engine lifecycle page, and the DA debug tool on GitHub.

## Evals

Under `evals/aps-revit-appbundle/`, with `runs: 3` and a `tool_used: Skill` grader on each case. Fixture solutions live in the eval folder, not in the skill folder. Source-level regex and LLM graders don't depend on a successful build in the sandbox.

1. **Small 2026 `IExternalCommand` add-in, converted in place.**
   - Regex graders: no `RevitAPIUI`, `DBApplication`, and `DesignAutomationReadyEvent` present.
   - Target framework and Revit version unchanged, and `R2026`.
   - LLM grader on the bundle folder.
2. **2024 (.NET Framework 4.8) add-in with a WinForms input dialog.** LLM grader: inputs became a JSON file, nothing was silently dropped, and the project style stayed the same.
3. **Add-in with three ribbon commands.** The agent presents the (a)/(b)/(c) choice before editing.
4. **2022 add-in.** The agent reports that the engine is deprecated and doesn't produce a new bundle without confirmation.
5. **Negative.** "Register my app bundle and create an activity" doesn't trigger the skill.

## Left to the builder

- Exact wording and order inside `SKILL.md`, within the 500-line limit.
- The Revit year → target framework → bridge package version table in `references/revit-versions.md`, verified against NuGet and the release notes at build time.
- The input JSON shape in `references/ui-to-inputs.md`.
- Fixture add-in contents for the evals.
- Skill and root README text.
