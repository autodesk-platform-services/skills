using System.Reflection;
using Autodesk.Revit.UI;

namespace SheetTools
{
    public class App : IExternalApplication
    {
        public Result OnStartup(UIControlledApplication application)
        {
            RibbonPanel panel = application.CreateRibbonPanel("Sheet Tools");
            string asm = Assembly.GetExecutingAssembly().Location;

            panel.AddItem(new PushButtonData("ExportSheets", "Export\nSheets", asm, "SheetTools.ExportSheetsCommand"));
            panel.AddItem(new PushButtonData("RenumberSheets", "Renumber\nSheets", asm, "SheetTools.RenumberSheetsCommand"));
            panel.AddItem(new PushButtonData("PurgeViews", "Purge\nViews", asm, "SheetTools.PurgeViewsCommand"));
            return Result.Succeeded;
        }

        public Result OnShutdown(UIControlledApplication application) => Result.Succeeded;
    }
}
