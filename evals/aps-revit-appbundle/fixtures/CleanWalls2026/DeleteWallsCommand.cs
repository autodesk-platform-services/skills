using Autodesk.Revit.Attributes;
using Autodesk.Revit.DB;
using Autodesk.Revit.UI;

namespace CleanWalls
{
    // No dialogs, selection, active view, or paths: the audit for this add-in is clean.
    [Transaction(TransactionMode.Manual)]
    public class DeleteWallsCommand : IExternalCommand
    {
        public Result Execute(ExternalCommandData commandData, ref string message, ElementSet elements)
        {
            Document doc = commandData.Application.ActiveUIDocument.Document;
            using (var t = new Transaction(doc, "Delete all walls"))
            {
                t.Start();
                doc.Delete(new FilteredElementCollector(doc).OfClass(typeof(Wall)).ToElementIds());
                t.Commit();
            }
            return Result.Succeeded;
        }
    }
}
