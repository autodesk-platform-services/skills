---
name: aps-revit-appbundle
description: >
  Convert an existing desktop Revit C# add-in into an Automation API for Revit (formerly
  Design Automation for Revit, Forge) compatible add-in and lay it out as an app bundle folder.
  Use when porting IExternalCommand/IExternalApplication add-ins to IExternalDBApplication,
  removing RevitAPIUI, adding the DesignAutomationBridge, or building PackageContents.xml for Revit,
  including add-ins that must open and sync Revit Cloud Models in Autodesk Forma (ACC, BIM 360).
  Not for registering app bundles, activities, or work items; not for AutoCAD (use acad-dotnet).
metadata:
  products: "Revit, Design Automation"
  industries: "AEC"
  technologies: ".NET, C#"
  requires: aps-docs-portal
---

# Revit add-in to app bundle

## When to use this skill

Use this skill when a developer has a working desktop Revit add-in in C# and wants it to run unattended on Automation API for Revit. The skill audits the solution, converts the add-in so it runs headless, builds it, and lays it out as a `<Name>.bundle/` folder.

It stops at the folder. Zipping, registering the app bundle, aliases, activities, work items, and access tokens are out of scope. Point the developer to Tasks 2–8 of the [Revit tutorial](https://aps.autodesk.com/en/docs/design-automation/v3/tutorials/revit/about_this_tutorial/) for those steps.

## Key concepts

- **Headless engine.** The service runs Revit with no UI. `RevitAPIUI`, `UIApplication`, `UIDocument`, `ActiveView`, `TaskDialog`, WPF, and WinForms are all unavailable. Code that touches them fails at run time, not at build time. That's why the audit comes first.
- **Entry point.** The add-in implements `IExternalDBApplication`. `OnStartup` subscribes to `DesignAutomationBridge.DesignAutomationReadyEvent`, and the handler does the work. `DesignAutomationData` provides `RevitApp`, `RevitDoc` (the input model, already open), and `FilePath`. The handler must set `e.Succeeded`, because the service uses it to report the result of the work item.
- **Automation Service Bridge.** This is the `Autodesk.Forge.DesignAutomation.Revit` NuGet package (`DesignAutomationFramework` namespace). Its version year must match the add-in's Revit year.
- **Working-directory sandbox.** The add-in may only read and write files in the current working directory and its children, and it has no network access. Inputs arrive as files (the model, usually `params.json`), and outputs are files the add-in writes there.
- **Model source.** A job gets its model in one of two ways:
  - **Uploaded file.** The work item downloads an `.rvt`, the engine opens it as `data.RevitDoc`, and results are saved as files.
  - **Revit Cloud Model in Autodesk Forma.** Nothing is downloaded. The add-in opens the model by region, project GUID, and model GUID, then syncs or saves it back. This needs the user's three-legged token on the work item.

  The add-in can support either source, or both. The developer chooses in the audit.
- **Version lock.** Keep the add-in's Revit year, target framework, and project style exactly as they are. Developers ship the same add-in to desktop users and test it against one Revit version. Changing those is a migration, not a conversion, and isn't this skill's job.
- **Engine lifecycle.** Each Revit year's engine is supported, deprecated (existing bundles still run, but new bundles can't reference it), or removed. This changes over time, so check it on every run. Never rely on memory or a copied table.
- **Bundle anatomy.**

  ```
  <Name>.bundle/
    PackageContents.xml          # RuntimeRequirements Platform="Revit" SeriesMin/SeriesMax="R<year>", ComponentEntry -> ./Contents/<Name>.addin
    Contents/
      <Name>.addin               # Type="DBApplication", relative <Assembly>
      <Name>.dll
      <third-party dependencies>.dll   # never RevitAPI*.dll or DesignAutomationBridge.dll: the engine provides them
  ```

## Workflow

Copy this checklist into your task list and work through it in order:

- [ ] 1. Locate and detect
- [ ] 2. Check engine availability
- [ ] 3. Audit, then **stop** and wait for the developer's go-ahead
- [ ] 4. Convert the project file
- [ ] 5. Convert the code
- [ ] 6. Update the `.addin`
- [ ] 7. Build
- [ ] 8. Assemble the bundle folder
- [ ] 9. Verify and report

### 1. Locate and detect

- **Find the projects.** Locate the solution, the add-in project or projects, and the desktop `.addin` file. The project that owns the `.addin` file, or the class that implements `IExternalCommand` or `IExternalApplication`, becomes the bundle. Referenced class libraries go into `Contents/` with it.
- **Detect the setup.** Work out the Revit year, the target framework, and the project style (SDK-style or old-style). See `references/revit-versions.md` for how to detect each.
- **Several Revit years.** If more than one year is targeted, ask which ones to convert. Then make one bundle per year.
- **Version control.** Check whether the solution folder is under version control, for example with `git rev-parse --is-inside-work-tree`. This decides the default plan in step 3.

### 2. Check engine availability

Use the `aps-docs-portal` skill to read the Revit table on the [engine lifecycle page](https://aps.autodesk.com/en/docs/design-automation/v3/developers_guide/engine-lifecycle/#revit-engine-versions). That page is part of a JavaScript app, so don't fetch the URL directly: `aps-docs-portal` reads the static copy. Compare today's date with the deprecation and removal dates for the add-in's year:

- **Supported:** continue.
- **Deprecated:** stop before editing anything. Explain that new app bundles can't reference this engine. Continue only if the developer says they're adding a version to an app bundle that already exists.
- **Removed:** stop. The engine no longer exists. The add-in would first need to move to a newer Revit year, which this skill doesn't do.
- **Not listed:** stop and say so. Don't guess.

### 3. Audit and confirm

Read the code before you change it, and report what you found using the template below. Then **end your turn and wait for the developer's go-ahead**. Don't create, copy or edit any file until they reply.

Stop even when the audit is clean: no blockers, no inputs, one command. The audit is where the developer checks your reading of the add-in before anything changes: the Revit year, the plan (in place or `<Name>.DA`), the inputs and outputs, and the engine. A request like "convert this add-in" is not a go-ahead for the plan, because the developer hasn't seen the plan yet.

The only exception is a request that already contains an explicit go-ahead to skip the review, such as "go ahead without waiting for me". In that case, post the audit and continue. Stop and ask anyway in these cases:
- the audit found blockers
- the add-in has more than one command
- an interaction has no obvious input mapping
- the model source isn't stated and the request mentions Autodesk Forma, ACC, BIM 360, or cloud models

Look for:

- UI types (`Autodesk.Revit.UI`, `TaskDialog`, `UIDocument`, `Selection`, `ActiveView`, `PickObject`)
- WPF and WinForms
- file dialogs
- absolute or user-profile paths
- network calls (`HttpClient`, `WebClient`, sockets)
- `Process.Start`
- registry access
- Navisworks export
- Desktop Connector paths
- dependencies that pull in UI frameworks or need an installer

Map each user interaction to an input using `references/ui-to-inputs.md`. If there's more than one command, present the three options from that reference and let the developer choose.

Settle the model source:
- **Default:** uploaded files.
- **Cloud mentioned:** if the developer mentions cloud models, Autodesk Forma, ACC, or BIM 360, or the add-in already works with cloud paths, present the three options from `references/cloud-models.md`: uploaded files, Revit Cloud Models, or both.

```markdown
## Audit: <Name> (Revit <year>, <target framework>, <SDK-style | old-style> project)

Engine: Autodesk.Revit+<year>: <supported | deprecated | removed> as of <date> (engine lifecycle page)

### Blockers
- <thing that can't run on the service, and why> (or "None")

### User interaction → input
| Desktop | Becomes | Field in params.json |
| --- | --- | --- |

### Commands
<one command: its name> | <several: list them and ask the 3-option question>

### Model source
<uploaded file | Revit Cloud Model | both>. For cloud models, the work item needs `adsk3LeggedToken` (scope `code:all`)

### Files
- Inputs: <model, params.json, other files>
- Outputs: <file names written to the working directory>

### Dependencies
- <dependency>: <bundle it | unsupported (UI) | native, unverified | needs installer: blocker>

### Plan
Converting **in place**. Say if you want to keep the desktop add-in, and I'll create a separate `<Name>.DA` project instead.

Reply to go ahead, or tell me what to change.
```

Choose the plan line:

- **The developer said to keep the desktop version:** write "Creating `<Name>.DA` next to the desktop project".
- **The folder isn't under version control** (no `.git`, or the equivalent for another system): default to the separate project. An in-place conversion would leave nothing to compare against or roll back to. Write "No version control found, so I'll create `<Name>.DA` next to the desktop project and leave it untouched. Say if you'd rather convert in place."

**Separate DA project.** Copy the add-in project to a `<Name>.DA/` folder that is a sibling of the desktop project folder, never inside it. SDK-style projects compile every `.cs` file under their folder, so a nested copy breaks the desktop build. Add it to the solution if there is one. If there's no `.sln`, create the project only. Convert only the copy. Shared libraries stay shared, but a library that contains UI code is flagged and only changed if the developer agrees, because other products may depend on it.

### 4. Convert the project file

Keep the target framework, Revit year, and project style. Then:

- Add the bridge package for that year, in the project's existing package format, from `references/revit-versions.md`. Reference it for compiling only (`ExcludeAssets="runtime"` or `Private=False`). The engine provides `DesignAutomationBridge.dll`, so it must not end up in the bundle.
- Remove `RevitAPIUI` and the WPF and WinForms references once no code needs them.
- Keep `RevitAPI` at the same version, with `Private=False` or `ExcludeAssets="runtime"`, so it isn't copied into the bundle. The engine provides it.
- In .NET 8+ SDK-style projects, add `<CopyLocalLockFileAssemblies>true</CopyLocalLockFileAssemblies>`. Class libraries don't copy NuGet DLLs to the build output by default, so without this, third-party package dependencies are missing from `bin`. This is a build setting, not a framework change. Because it copies every package that isn't excluded, the `ExcludeAssets="runtime"` on the Revit API and bridge packages is what keeps them out.
- In old-style projects, remove the `<Compile Include>` items for any files you delete.

### 5. Convert the code

Shape of the converted entry class. Startup and the ready-event handler are the same for every model source. Only `Run` changes:

```csharp
using System;
using Autodesk.Revit.ApplicationServices;
using Autodesk.Revit.DB;
using DesignAutomationFramework;

public class WallStatsApp : IExternalDBApplication
{
    public ExternalDBApplicationResult OnStartup(ControlledApplication app)
    {
        DesignAutomationBridge.DesignAutomationReadyEvent += HandleDesignAutomationReadyEvent;
        return ExternalDBApplicationResult.Succeeded;
    }

    public ExternalDBApplicationResult OnShutdown(ControlledApplication app) => ExternalDBApplicationResult.Succeeded;

    public void HandleDesignAutomationReadyEvent(object sender, DesignAutomationReadyEventArgs e)
    {
        try
        {
            e.Succeeded = Run(e.DesignAutomationData);
        }
        catch (Exception ex)
        {
            Console.WriteLine(ex.ToString());
            e.Succeeded = false;
        }
    }

    // Run(...): one of the three versions below, matching the model source agreed in the audit.
}
```

In the samples below:
- `DoWork(doc, input)` is the add-in's existing logic, moved out of `Execute`.
- `RunInput` is the input class read from `params.json` with `ReadInput<T>()` (see `references/ui-to-inputs.md`).
- `ModifiesModel` stands for whether the add-in changes the model. Read-only add-ins, such as exports and reports, skip the save.

**Uploaded file.** The work item downloaded the `.rvt`, and the engine has already opened it as `data.RevitDoc`:

```csharp
private static bool Run(DesignAutomationData data)
{
    Document doc = data.RevitDoc ?? throw new InvalidOperationException("Could not open the input model.");
    RunInput input = ReadInput<RunInput>();

    bool ok = DoWork(doc, input);

    if (ok && ModifiesModel)
        doc.SaveAs(ModelPathUtils.ConvertUserVisiblePathToModelPath("result.rvt"), new SaveAsOptions { OverwriteExistingFile = true });
    return ok;
}
```

**Revit Cloud Model.** Nothing is downloaded. The add-in opens the model in Autodesk Forma by its GUIDs, and syncs or saves it back:

```csharp
public class RunInput
{
    public string Region { get; set; } = ModelPathUtils.CloudRegionUS; // or ModelPathUtils.CloudRegionEMEA
    public Guid ProjectGuid { get; set; }
    public Guid ModelGuid { get; set; }
    // ... the add-in's own inputs
}

private static bool Run(DesignAutomationData data)
{
    RunInput input = ReadInput<RunInput>();
    // Register custom failure handling here, before opening, if the add-in needs it.
    ModelPath path = ModelPathUtils.ConvertCloudGUIDsToCloudPath(input.Region, input.ProjectGuid, input.ModelGuid);
    Document doc = data.RevitApp.OpenDocumentFile(path, new OpenOptions())
        ?? throw new InvalidOperationException("Could not open the Revit Cloud Model.");

    bool ok = DoWork(doc, input);

    if (ok && ModifiesModel)
        SaveCloudModel(doc);
    return ok;
}

private static void SaveCloudModel(Document doc)
{
    if (doc.IsWorkshared)
    {
        var sync = new SynchronizeWithCentralOptions();
        sync.SetRelinquishOptions(new RelinquishOptions(true)); // release everything the job borrowed
        doc.SynchronizeWithCentral(new TransactWithCentralOptions(), sync);
    }
    else
    {
        doc.SaveCloudModel();
    }
}
```

**Both.** One bundle handles both kinds of job. It uses the cloud model when `params.json` has a `modelGuid`, and the uploaded file otherwise. `RunInput` and `SaveCloudModel` are the same as above:

```csharp
private static bool Run(DesignAutomationData data)
{
    RunInput input = ReadInput<RunInput>();
    bool isCloud = input.ModelGuid != Guid.Empty;
    Document doc = isCloud
        ? data.RevitApp.OpenDocumentFile(
              ModelPathUtils.ConvertCloudGUIDsToCloudPath(input.Region, input.ProjectGuid, input.ModelGuid), new OpenOptions())
        : data.RevitDoc;
    if (doc == null)
        throw new InvalidOperationException("No input model: send an .rvt file or a modelGuid.");

    bool ok = DoWork(doc, input);

    if (ok && ModifiesModel)
    {
        if (isCloud) SaveCloudModel(doc);
        else doc.SaveAs(ModelPathUtils.ConvertUserVisiblePathToModelPath("result.rvt"), new SaveAsOptions { OverwriteExistingFile = true });
    }
    return ok;
}
```

- **Move the logic.** Move the body of `Execute` into `DoWork`, then delete `Execute` and the `IExternalCommand` or `IExternalApplication` class. Ribbon setup code goes too.
- **Replace UI access.** Replace `commandData.Application.ActiveUIDocument.Document` with the `doc` that `Run` passes in. Replace every interaction with the inputs agreed in the audit, using `references/ui-to-inputs.md`.
- **Fix file paths.** Change every output path to a file name in the working directory (`Path.Combine(Directory.GetCurrentDirectory(), "<name>")`).
- **Cloud models.** For a Revit Cloud Model source, or for both, also read `references/cloud-models.md`. It covers:
  - where the project and model GUIDs come from
  - region values
  - the checked-out elements warning
  - what the work item needs
- **Saving the model.** For uploaded files, report `result.rvt` as an output. For cloud models, there's no output file: the model is synced or saved in place.
- **Replace dialogs.** Replace `TaskDialog.Show` with `Console.WriteLine`. If the add-in relies on the user to resolve warnings, or has its own failure handling, read `references/failure-handling.md`.
- **Keep the rest.** Keep transactions, element logic, and naming exactly as they were. The goal is the same behavior, minus the UI.

### 6. Update the `.addin`

Build `Contents/<Name>.addin` from `assets/addin.xml`:

- `Type="DBApplication"`
- `<Assembly>.\<Name>.dll</Assembly>`, a path relative to the `.addin` file
- `FullClassName` set to the `IExternalDBApplication` class
- the original `AddInId` and `VendorId`

For a separate DA project, leave the desktop `.addin` as it is.

### 7. Build

Build in Release mode (see the build commands in `references/revit-versions.md`). Fix compile errors caused by the conversion, and read the build output.

If the add-in's Revit year isn't installed on this machine, don't stop yet. The project can build against that year's API reference assemblies from NuGet, without the package being added to the project. Ask before downloading, because it's an extra package. Then follow "No Revit install for the year" in `references/revit-versions.md`.

If the build still can't run (the developer declines the download, there's no SDK, or the machine isn't Windows), stop here. Report the converted source as unverified and give the build command to run. Don't assemble a bundle from output that doesn't exist.

### 8. Assemble the bundle folder

Create `<Name>.bundle/` next to the project, or where the developer asked:

- `PackageContents.xml` from `assets/PackageContents.xml`, with `SeriesMin` and `SeriesMax` both `R<year>`, and `ModuleName="./Contents/<Name>.addin"`
- `Contents/` containing the `.addin`, the add-in DLL, its `.deps.json` (.NET 8+), and every third-party DLL from the build output
- no `DesignAutomationBridge.dll`, `RevitAPI.dll`, `RevitAPIUI.dll`, `AdWindows.dll`, or other assemblies the engine already provides. Remove them if they're in the build output anyway

Don't zip the folder.

### 9. Verify and report

Check the bundle against this list and fix anything that fails:

- [ ] The folder name ends in `.bundle`, and `PackageContents.xml` is at its root
- [ ] `Platform="Revit"`, with `SeriesMin` and `SeriesMax` equal to `R<year>` for the add-in's year
- [ ] `ModuleName` points to an `.addin` file that exists under `./Contents/`
- [ ] The `.addin` has `Type="DBApplication"`, a relative `<Assembly>` path, and a `FullClassName` that exists in the DLL
- [ ] Contents doesn't include `DesignAutomationBridge.dll` or any Revit-provided DLLs
- [ ] No source file still references `Autodesk.Revit.UI`, `System.Windows`, or `System.Windows.Forms`
- [ ] No `ActiveView`, `ActiveUIDocument`, or `Selection` usage is left. `doc.ActiveView` compiles without the UI namespace, but it's `null` on the service
- [ ] No absolute or user-profile paths remain in the code
- [ ] The project's target framework and Revit references are unchanged

Then report back to the developer:

- the bundle path
- the engine id, written as **`Autodesk.Revit+<year>`**
- an example `params.json`
- the input and output file names that a future activity will need
- for cloud models: that the work item needs `adsk3LeggedToken` and no `.rvt` arguments, where the project and model GUIDs come from, that syncing doesn't publish a new version (`PublishModel`), and the checked-out elements warning
- anything that was dropped or flagged
- whether the build was verified

Mention that they can test locally with Autodesk's [local debug tool](https://github.com/autodesk-platform-services/aps-automation-csharp-revit.local.debug.tool) before uploading.

## Common pitfalls

- **Following the tutorial's versions.** The official tutorial was written for Revit 2018–2024 and Visual Studio 2017/2019. Revit 2025–2026 add-ins are `net8.0-windows`, and 2027 add-ins are `net10.0-windows`. Use the add-in's own framework and the bridge version for its year.
- **The wrong engine format.** The lifecycle table writes engines as `Autodesk.Revit.2024`, but the Design Automation API expects `Autodesk.Revit+2024`. Always report the `+` form.
- **Leaving `Type="Command"` or `Type="Application"` in the `.addin`.** The engine doesn't load those. Use `DBApplication`.
- **Keeping the desktop install path in `<Assembly>`.** `C:\ProgramData\Autodesk\Revit\Addins\...` doesn't exist on the service. Use a relative path.
- **Copying `RevitAPI.dll` or `DesignAutomationBridge.dll` into `Contents/` with Copy Local.** The engine ships both, and a second copy in the bundle can conflict with the engine's own. Set `Private=False` or `ExcludeAssets="runtime"` on both references.
- **Missing dependency DLLs.** Anything the add-in loads at run time has to be in `Contents/`. Check the build output folder, not just the project's references.
- **Leaving `ActiveView` or `ActiveUIDocument` usage.** These are `null` or unavailable on the service. Replace them with an input.
- **Silently deleting dialogs.** The add-in still builds, but it no longer does what users expect. Every interaction becomes an input or is reported as dropped.
- **Writing to the desktop, `%TEMP%`, or `%APPDATA%`.** Writes outside the working directory fail. Use working-directory paths.
- **Leaving `Execute` or the old command class behind.** Dead UI entry points keep `RevitAPIUI` in the build. Delete them.
- **Forgetting `e.Succeeded`.** Without it, the work item reports failure even when the work succeeded. Set it explicitly, and set it to `false` on errors.
- **Hardcoding `ModelPathUtils.CloudRegionUS`.** The official cloud model sample does this, so it breaks EMEA projects. Take the region from the input.
- **Expecting `data.RevitDoc` to be the cloud model.** For cloud jobs nothing is downloaded. Open the model yourself, and don't `SaveAs("result.rvt")`. Sync or save it back instead.
- **Upgrading to make the conversion easier.** Never change the Revit year or the target framework. If the engine for that year is gone, report it and stop.

## References

- `references/revit-versions.md`: read in step 1, to detect the year, and in step 4, for the bridge package version and the project-file changes, including the .NET Framework 4.8 path.
- `references/ui-to-inputs.md`: read in step 3 whenever the add-in collects user input or has more than one command.
- `references/cloud-models.md`: read in step 3 when the developer mentions cloud models, Autodesk Forma, ACC, or BIM 360, and in step 5 when the source is Revit Cloud Models or both.
- `references/failure-handling.md`: read in step 5 if the add-in shows `TaskDialog`s, relies on the user to resolve warnings, or has its own failure processor.
- `assets/PackageContents.xml` and `assets/addin.xml`: templates for step 6 and step 8.
- Portal docs (fetch them through `aps-docs-portal`):
  - [Task 1: convert a Revit add-in](https://aps.autodesk.com/en/docs/design-automation/v3/tutorials/revit/step1-convert-addin/)
  - [Task 4: upload an app bundle](https://aps.autodesk.com/en/docs/design-automation/v3/tutorials/revit/step4-publish-appbundle/), which covers the bundle structure
  - [Restrictions](https://aps.autodesk.com/en/docs/design-automation/v3/developers_guide/restrictions/)
  - [Handling Revit failures](https://aps.autodesk.com/en/docs/design-automation/v3/developers_guide/revit_specific/handling-failures/)
  - [Engine lifecycle](https://aps.autodesk.com/en/docs/design-automation/v3/developers_guide/engine-lifecycle/#revit-engine-versions)
