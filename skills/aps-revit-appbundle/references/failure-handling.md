# Failure handling

Read this when the add-in shows `TaskDialog`s, relies on the user to resolve Revit warnings or errors, or has its own `IFailuresPreprocessor`.

On the desktop, Revit shows warnings and errors to the user at `Transaction.Commit()`. On the Automation service there's no UI, so something else has to decide. See [Handling Revit failures](https://aps.autodesk.com/en/docs/design-automation/v3/developers_guide/revit_specific/handling-failures/), and fetch it through `aps-docs-portal` if you need more detail.

## Default: do nothing

The bridge registers a default failure handler:

- Warnings are suppressed.
- Errors are resolved with their default resolution, and the transaction commits.
- If the default resolution would **delete elements**, the handler doesn't delete them. It rolls the transaction back instead.

For most add-ins this is enough. Start with it, and say in the report that the default handler is in use.

## When to add a custom handler

Add one when:

- the add-in already has an `IFailuresPreprocessor` or a `FailuresProcessing` handler with business logic. Keep it, and make sure it doesn't return `WaitForUserInput` or show UI.
- an operation is expected to delete elements as part of resolving an error (joins, overlaps, room separation). The default handler would roll it back silently.
- the add-in must fail loudly on specific errors instead of resolving them.

To register a handler for the whole job, do it from the ready-event handler:

```csharp
public void HandleDesignAutomationReadyEvent(object sender, DesignAutomationReadyEventArgs e)
{
    e.DesignAutomationData.RevitApp.FailuresProcessing += OnFailuresProcessing;
    e.Succeeded = Run(e.DesignAutomationData);
}

private void OnFailuresProcessing(object sender, FailuresProcessingEventArgs e)
{
    FailuresAccessor fa = e.GetFailuresAccessor();
    fa.DeleteAllWarnings();
    var resolvable = fa.GetFailureMessages().Where(f => f.HasResolutions()).ToList();
    if (resolvable.Count > 0)
    {
        fa.ResolveFailures(resolvable);
        e.SetProcessingResult(FailureProcessingResult.ProceedWithCommit);
    }
}
```

For a single transaction, attach an `IFailuresPreprocessor` through `FailureHandlingOptions` instead.

## Reporting success and failure

- Set `e.Succeeded = false` when the add-in's own work failed, for example when a required input is missing, no elements match, or the save fails. The work item then reports `failedInstructions` instead of a misleading success.
- Catch exceptions in the handler, log them with `Console.WriteLine(ex.ToString())`, and set `e.Succeeded = false`. An unhandled exception gives a much less useful report.
- Replace every `TaskDialog.Show(title, text)` with `Console.WriteLine($"{title}: {text}")`. The output ends up in the work item report.
