using System;
using System.IO;
using System.Linq;
using System.Text;
using Autodesk.Revit.Attributes;
using Autodesk.Revit.DB;
using Autodesk.Revit.UI;

namespace WallStats
{
    [Transaction(TransactionMode.ReadOnly)]
    public class WallStatsCommand : IExternalCommand
    {
        public Result Execute(ExternalCommandData commandData, ref string message, ElementSet elements)
        {
            Document doc = commandData.Application.ActiveUIDocument.Document;

            var walls = new FilteredElementCollector(doc)
                .OfClass(typeof(Wall))
                .Cast<Wall>()
                .ToList();

            var csv = new StringBuilder("WallType,Count,TotalLengthFt\n");
            foreach (var group in walls.GroupBy(w => w.WallType.Name))
            {
                double length = group.Sum(w => w.get_Parameter(BuiltInParameter.CURVE_ELEM_LENGTH)?.AsDouble() ?? 0);
                csv.AppendLine($"{group.Key},{group.Count()},{length:F2}");
            }

            string desktop = Environment.GetFolderPath(Environment.SpecialFolder.Desktop);
            string outPath = Path.Combine(desktop, $"{doc.Title}-walls.csv");
            File.WriteAllText(outPath, csv.ToString());

            TaskDialog.Show("Wall stats", $"{walls.Count} walls exported to {outPath}");
            return Result.Succeeded;
        }
    }
}
