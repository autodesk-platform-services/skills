# Revit Cloud Models

Read this in step 3 when the developer wants the add-in to work on Revit Cloud Models stored in Autodesk Forma (ACC or BIM 360), either only or as well as uploaded files. Then read it again in step 5.

Sources:
- [Revit Cloud Model integration](https://aps.autodesk.com/en/docs/design-automation/v3/developers_guide/revit_specific/revit-cloud-model-integration/), fetched through `aps-docs-portal`
- the official sample [aps-revit-rcw-parameters-exchange](https://github.com/autodesk-platform-services/aps-revit-rcw-parameters-exchange), last checked 2026-12-02

## The three model sources

Ask the developer in the audit which one they need:

> Where will this add-in get its models on Design Automation?
>
> 1. **Uploaded files (default).** Each job downloads an `.rvt` into the working directory, and the add-in saves its result as a file.
> 2. **Revit Cloud Models.** The add-in opens the model in Autodesk Forma by its project and model GUIDs, and saves or syncs it back there. Jobs need the user's three-legged token.
> 3. **Both.** The add-in opens a cloud model when `params.json` has a `modelGuid`, and uses the uploaded file otherwise. You get one bundle for both kinds of job, at the cost of a little more code.

If the developer has already said which source, don't ask again.

## How file and cloud jobs differ

| | Uploaded file | Revit Cloud Model |
| --- | --- | --- |
| How the model arrives | The work item downloads it. The engine opens it, and `data.RevitDoc` is that model. | Nothing is downloaded. The add-in opens the model itself, and `data.RevitDoc` isn't the model. |
| Inputs | `.rvt` file, plus `params.json` | `params.json` with `region`, `projectGuid`, `modelGuid` |
| Saving changes | `doc.SaveAs("result.rvt")`, uploaded as an output | `SynchronizeWithCentral` if the model is workshared, otherwise `SaveCloudModel()` |
| Work item auth | 2-legged token is enough | The user's three-legged token in the `adsk3LeggedToken` argument, with scope `code:all` |
| New viewable version | Not applicable | Call Data Management [`PublishModel`](https://aps.autodesk.com/en/docs/data/v2/reference/http/PublishModel/) after the job, for example from `onComplete`. The Revit API can sync but not publish. |

## Opening a cloud model

```csharp
public class ModelInput
{
    public string Region { get; set; } = ModelPathUtils.CloudRegionUS; // or ModelPathUtils.CloudRegionEMEA
    public Guid ProjectGuid { get; set; }
    public Guid ModelGuid { get; set; }
}

static Document OpenCloudModel(Application app, ModelInput input)
{
    ModelPath path = ModelPathUtils.ConvertCloudGUIDsToCloudPath(input.Region, input.ProjectGuid, input.ModelGuid);
    Document doc = app.OpenDocumentFile(path, new OpenOptions());
    return doc ?? throw new InvalidOperationException("Could not open the Revit Cloud Model.");
}
```

- Use the region from the input. The official sample reads `Region` but then passes `ModelPathUtils.CloudRegionUS`, so it only works for US projects. Don't copy that.
- The GUIDs are the Revit project and model GUIDs, not the Data Management item ids. The calling app gets them from the version's `attributes.extension.data` (`projectGuid`, `modelGuid`). For cloud models, the item's `attributes.extension.type` is `items:autodesk.bim360:C4RModel`. Say so in the report, because the developer's server has to send them.
- Register any custom failure handling (`app.FailuresProcessing += ...`) **before** `OpenDocumentFile`, so it applies while the model opens.

## Saving a cloud model

```csharp
static void SaveCloudModel(Document doc)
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

Read-only add-ins (exports and reports) don't save or sync. They write their outputs to the working directory as usual.

## "Both" mode

Keep one entry point and choose by input:

```csharp
bool isCloud = input.ModelGuid != Guid.Empty;
Document doc = isCloud ? OpenCloudModel(data.RevitApp, input) : data.RevitDoc
    ?? throw new InvalidOperationException("No input model: send an .rvt file or a modelGuid.");

// ... the add-in's existing logic ...

if (modifiesModel)
{
    if (isCloud) SaveCloudModel(doc);
    else doc.SaveAs(ModelPathUtils.ConvertUserVisiblePathToModelPath("result.rvt"), new SaveAsOptions { OverwriteExistingFile = true });
}
```

In the report, describe both work item shapes: one with the `.rvt` input and output, and one with `adsk3LeggedToken` and no `.rvt` arguments.

## Checked-out elements

When the service opens a cloud model, it checks whether the token's user already has elements checked out. If they do, Revit posts the warning `BuiltInFailures.OpeningFailures.ModelAlreadyCheckedOutByUser`, and **by default the job stops**. That protects the user's work in progress.

A custom failures processor can ignore the warning, but syncing may then invalidate the user's uncommitted changes. Keep the default. Mention the warning in the report, and only bypass it if the developer explicitly asks, with that risk stated.

## Revit versions

The docs page says cloud model support is "available for Revit 2022, Revit 2023, and Revit 2024". The official sample targets Revit 2026 (`net8.0`, `SeriesMin="R2025"`, `SeriesMax="R2026"`), so the page is out of date. Don't add a year restriction on top of the engine lifecycle check. If a cloud job fails to open the model on a specific year, mention this discrepancy when you report it.
