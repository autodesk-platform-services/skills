# Turning user interaction into inputs

Read this when the add-in asks the user for anything, such as dialogs, selection, the active view, or file pickers, or when it has more than one command.

On the Automation service, nobody is there to click. Everything the user used to provide has to arrive as a file in the work item's working directory. The usual pattern is one JSON file, typically `params.json`, that a future activity passes in alongside the model.

The skill fails the developer if it deletes an interaction without replacing it. Each interaction in the desktop add-in should end up in one of two places: as a field in the input file, or in the report as dropped, with the reason.

## Mapping table

| Desktop interaction | Becomes | Notes |
| --- | --- | --- |
| WinForms/WPF dialog fields (text boxes, drop-downs, check boxes) | One JSON field per value, with the same defaults the dialog had | Keep the dialog's default values, so a missing field behaves like the user pressing OK without changes. |
| `TaskDialog` yes/no or OK/Cancel confirmation | A boolean field, or nothing if the answer is always "yes" when automated | Ask the developer which way it should go if it isn't obvious. |
| `TaskDialog.Show` for information | A `Console.WriteLine` log line | The log ends up in the work item report. |
| `uidoc.Selection.GetElementIds()` / `PickObject(s)` | A list of element `UniqueId`s, or a filter (category, level, parameter value) | Prefer `UniqueId` over `ElementId` when IDs come from another system: it's stable across versions of the model. |
| `uidoc.ActiveView` / `doc.ActiveView` | A view name (or `UniqueId`) field | There is no active view on the service, so the old code would get `null`. |
| `FileOpenDialog` / `OpenFileDialog` | An input file name, relative to the working directory | The activity will download the file there. |
| `FileSaveDialog` / `SaveFileDialog` / a hardcoded output path | A fixed output file name, relative to the working directory | Report it, because the activity needs it as an output argument. |
| `Environment.GetFolderPath(...)`, `%TEMP%`, `C:\...` paths | Paths under the working directory | Writes outside the working directory fail on the service. |
| Settings stored in the registry, `%APPDATA%` or `Properties.Settings` | JSON fields | No user profile carries over between jobs. |

## Input file pattern

Read the file from the working directory, using an input class with defaults:

```csharp
using System.Collections.Generic;
using System.IO;
using System.Text.Json; // .NET 8+; for .NET Framework 4.8 use Newtonsoft.Json (bundle its DLL in Contents/)

public class RenameRoomsInput
{
    public string Prefix { get; set; } = "RM";
    public string LevelName { get; set; }
    public List<string> RoomUniqueIds { get; set; } = new List<string>(); // replaces the current selection
}

static T ReadInput<T>(string fileName = "params.json") where T : new()
{
    string path = Path.Combine(Directory.GetCurrentDirectory(), fileName);
    if (!File.Exists(path))
    {
        Console.WriteLine($"{fileName} not found, using defaults.");
        return new T();
    }
    return JsonSerializer.Deserialize<T>(File.ReadAllText(path), new JsonSerializerOptions { PropertyNameCaseInsensitive = true });
}
```

- Don't add a JSON library to a .NET Framework 4.8 project if it already has one. Use the one that's there.
- In the report, write out an example `params.json` with every field, so the developer can test with the DA debug tool and later define the activity.

## Add-ins with several commands

An app bundle has one entry point: the `DesignAutomationReadyEvent` handler. When the add-in has several `IExternalCommand`s, as with a ribbon, list them in the audit and let the developer choose. Don't pick for them. Use this wording:

> This add-in has N commands: A, B, C. A Design Automation app bundle has a single entry point, so how should I handle them?
>
> 1. **One bundle, with the command chosen in the input file (recommended).** `params.json` gets a `"command": "A"` field and the handler runs the matching code. You upload one bundle and can create one activity per command later.
> 2. **One bundle per command.** Each bundle is simpler, but you have N bundles to upload and keep in sync.
> 3. **Only one command.** Tell me which one. The others won't be available in the cloud.

For option 1, dispatch on the field and report an unknown value as a failure:

```csharp
switch (input.Command)
{
    case "ExportSheets": ok = ExportSheets(doc, input); break;
    case "RenumberSheets": ok = RenumberSheets(doc, input); break;
    default:
        Console.WriteLine($"Unknown command '{input.Command}'.");
        ok = false;
        break;
}
e.Succeeded = ok;
```

Each command's own UI interactions still go through the mapping table, with all fields in the same input class (or one nested object per command).
