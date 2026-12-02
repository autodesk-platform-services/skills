using System.Linq;
using Autodesk.Revit.Attributes;
using Autodesk.Revit.DB;
using Autodesk.Revit.UI;

namespace LegacyTags
{
    [Transaction(TransactionMode.Manual)]
    public class TagDoorsCommand : IExternalCommand
    {
        public Result Execute(ExternalCommandData commandData, ref string message, ElementSet elements)
        {
            UIDocument uidoc = commandData.Application.ActiveUIDocument;
            Document doc = uidoc.Document;
            View view = uidoc.ActiveView;

            var doors = new FilteredElementCollector(doc, view.Id)
                .OfCategory(BuiltInCategory.OST_Doors).WhereElementIsNotElementType().ToElements();

            using (var t = new Transaction(doc, "Tag doors"))
            {
                t.Start();
                foreach (Element door in doors)
                {
                    var location = (door.Location as LocationPoint)?.Point;
                    if (location == null) continue;
                    IndependentTag.Create(doc, view.Id, new Reference(door), false,
                        TagMode.TM_ADDBY_CATEGORY, TagOrientation.Horizontal, location);
                }
                t.Commit();
            }
            return Result.Succeeded;
        }
    }
}
