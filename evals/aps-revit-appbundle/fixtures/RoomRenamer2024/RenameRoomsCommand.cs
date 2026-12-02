using System.Collections.Generic;
using System.Linq;
using System.Windows.Forms;
using Autodesk.Revit.Attributes;
using Autodesk.Revit.DB;
using Autodesk.Revit.DB.Architecture;
using Autodesk.Revit.UI;

namespace RoomRenamer
{
    [Transaction(TransactionMode.Manual)]
    public class RenameRoomsCommand : IExternalCommand
    {
        public Result Execute(ExternalCommandData commandData, ref string message, ElementSet elements)
        {
            UIDocument uidoc = commandData.Application.ActiveUIDocument;
            Document doc = uidoc.Document;

            var levels = new FilteredElementCollector(doc).OfClass(typeof(Level)).Cast<Level>()
                .Select(l => l.Name).ToList();

            string prefix;
            string levelName;
            using (var form = new PrefixForm(levels))
            {
                if (form.ShowDialog() != DialogResult.OK)
                    return Result.Cancelled;
                prefix = form.Prefix;
                levelName = form.LevelName;
            }

            // Use the current selection if the user selected rooms, otherwise every room on the level.
            IEnumerable<Room> rooms;
            ICollection<ElementId> selected = uidoc.Selection.GetElementIds();
            if (selected.Count > 0)
                rooms = selected.Select(id => doc.GetElement(id)).OfType<Room>();
            else
                rooms = new FilteredElementCollector(doc).OfCategory(BuiltInCategory.OST_Rooms)
                    .OfType<Room>().Where(r => r.Level != null && r.Level.Name == levelName);

            int count = 0;
            using (var t = new Transaction(doc, "Rename rooms"))
            {
                t.Start();
                foreach (Room room in rooms.OrderBy(r => r.Number))
                {
                    room.Number = $"{prefix}-{++count:D3}";
                }
                t.Commit();
            }

            TaskDialog.Show("Room renamer", $"Renamed {count} rooms.");
            return Result.Succeeded;
        }
    }
}
