# Revit add-in to app bundle skill

Convert an existing desktop Revit C# add-in so it runs headless on [Automation API for Revit](https://aps.autodesk.com/en/docs/design-automation/v3/developers_guide/overview/) (formerly Design Automation for Revit), and lay it out as an app bundle folder that's ready to upload.

The skill:

- Audits the add-in solution and reports what can't run in the cloud before it changes anything: dialogs, selection, the active view, absolute paths, network calls, and UI-only dependencies
- Checks that the add-in's Revit version is still available on the Automation service, using the [engine lifecycle policy](https://aps.autodesk.com/en/docs/design-automation/v3/developers_guide/engine-lifecycle/#revit-engine-versions)
- Keeps the add-in's Revit API version, target framework, and project style. It never upgrades them
- Converts the code to `IExternalDBApplication` with the Automation Service Bridge (`DesignAutomationReadyEvent`), and turns user input into an input JSON file
- Supports three model sources: uploaded `.rvt` files, Revit Cloud Models in Autodesk Forma (ACC, BIM 360), or both. For cloud models, it opens the model by GUID and syncs or saves it back
- Converts in place, or into a separate `<Name>.DA` project if you want to keep the desktop add-in
- Builds the project and assembles `<Name>.bundle/` with `PackageContents.xml` and `Contents/`

It stops at the bundle folder. It doesn't zip the bundle, register it, or create activities or work items. For those steps, follow Tasks 2–8 of the [Automation API for Revit tutorial](https://aps.autodesk.com/en/docs/design-automation/v3/tutorials/revit/about_this_tutorial/).

## Requirements

- A Revit C# add-in solution
- The .NET SDK or Visual Studio, plus the Revit API assemblies for the add-in's Revit year (from a local Revit install or NuGet), to build the converted project
- The [`aps-docs-portal`](../aps-docs-portal/) skill, which this skill uses to read the engine lifecycle page, plus `curl`

## Installation

Recommended (project-level):

```bash
npx skills add autodesk-platform-services/skills --project --skill aps-revit-appbundle --skill aps-docs-portal
```

Or install the whole `aps-skills` plugin, as described in the [main README](../../README.md).

## Example prompts

- "Convert the add-in in `src/WallStats` so it runs on Automation API for Revit and give me the app bundle folder."
- "We want to run RoomRenamer as a Design Automation job instead of clicking it in Revit. Port it and produce the bundle."
- "Make SheetTools work in Design Automation, but keep my desktop add-in working."
- "Our RoomRenamer add-in needs to run in Design Automation on Revit Cloud Models in ACC, and also on uploaded .rvt files."
