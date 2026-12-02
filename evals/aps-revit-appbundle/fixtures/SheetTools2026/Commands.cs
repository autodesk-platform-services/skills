using System.Collections.Generic;
using System.IO;
using System.Linq;
using Autodesk.Revit.Attributes;
using Autodesk.Revit.DB;
using Autodesk.Revit.UI;

namespace SheetTools
{
    [Transaction(TransactionMode.ReadOnly)]
    public class ExportSheetsCommand : IExternalCommand
    {
        public Result Execute(ExternalCommandData commandData, ref string message, ElementSet elements)
        {
            Document doc = commandData.Application.ActiveUIDocument.Document;
            var dialog = new FileSaveDialog("PDF files (*.pdf)|*.pdf");
            if (dialog.Show() != ItemSelectionDialogResult.Confirmed)
                return Result.Cancelled;
            string folder = Path.GetDirectoryName(ModelPathUtils.ConvertModelPathToUserVisiblePath(dialog.GetSelectedModelPath()));

            var sheetIds = new FilteredElementCollector(doc).OfClass(typeof(ViewSheet))
                .Cast<ViewSheet>().Where(s => !s.IsPlaceholder).Select(s => s.Id).ToList();

            var options = new PDFExportOptions { Combine = false, FileName = doc.Title };
            doc.Export(folder, sheetIds, options);
            TaskDialog.Show("Sheet Tools", $"Exported {sheetIds.Count} sheets to {folder}");
            return Result.Succeeded;
        }
    }

    [Transaction(TransactionMode.Manual)]
    public class RenumberSheetsCommand : IExternalCommand
    {
        public Result Execute(ExternalCommandData commandData, ref string message, ElementSet elements)
        {
            Document doc = commandData.Application.ActiveUIDocument.Document;
            var td = new TaskDialog("Renumber sheets")
            {
                MainInstruction = "Renumber all sheets with the A- prefix?",
                CommonButtons = TaskDialogCommonButtons.Yes | TaskDialogCommonButtons.No
            };
            if (td.Show() != TaskDialogResult.Yes)
                return Result.Cancelled;

            var sheets = new FilteredElementCollector(doc).OfClass(typeof(ViewSheet))
                .Cast<ViewSheet>().OrderBy(s => s.SheetNumber).ToList();
            using (var t = new Transaction(doc, "Renumber sheets"))
            {
                t.Start();
                int i = 100;
                foreach (ViewSheet sheet in sheets)
                    sheet.SheetNumber = $"A-{i++}";
                t.Commit();
            }
            return Result.Succeeded;
        }
    }

    [Transaction(TransactionMode.Manual)]
    public class PurgeViewsCommand : IExternalCommand
    {
        public Result Execute(ExternalCommandData commandData, ref string message, ElementSet elements)
        {
            UIDocument uidoc = commandData.Application.ActiveUIDocument;
            Document doc = uidoc.Document;
            ElementId active = uidoc.ActiveView.Id;

            var onSheets = new HashSet<ElementId>(new FilteredElementCollector(doc).OfClass(typeof(Viewport))
                .Cast<Viewport>().Select(vp => vp.ViewId));
            var unused = new FilteredElementCollector(doc).OfClass(typeof(View)).Cast<View>()
                .Where(v => !v.IsTemplate && v.CanBePrinted && !(v is ViewSheet) && !onSheets.Contains(v.Id) && v.Id != active)
                .Select(v => v.Id).ToList();

            using (var t = new Transaction(doc, "Purge views"))
            {
                t.Start();
                doc.Delete(unused);
                t.Commit();
            }
            TaskDialog.Show("Sheet Tools", $"Deleted {unused.Count} views not placed on sheets.");
            return Result.Succeeded;
        }
    }
}
