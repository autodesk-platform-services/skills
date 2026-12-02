# Revit versions, frameworks, and the bridge package

Read this to match the bridge package and project settings to the add-in's Revit year, and when the project is a .NET Framework 4.8 add-in.

Last checked against nuget.org on 2026-12-02. If a newer Revit year shows up in the project, check `https://api.nuget.org/v3-flatcontainer/autodesk.forge.designautomation.revit/index.json` for its bridge package before you continue.

## Year table

| Revit year | Add-in target framework | Bridge package `Autodesk.Forge.DesignAutomation.Revit` | Bridge DLL built for | Engine id | `R<year>` |
| --- | --- | --- | --- | --- | --- |
| 2022 | .NET Framework 4.8 | `2022.0.2` | `net48` | `Autodesk.Revit+2022` | `R2022` |
| 2023 | .NET Framework 4.8 | `2023.0.2` | `net48` | `Autodesk.Revit+2023` | `R2023` |
| 2024 | .NET Framework 4.8 | `2024.0.2` | `net48` | `Autodesk.Revit+2024` | `R2024` |
| 2025 | `net8.0-windows` | `2025.0.1` | `net8.0` | `Autodesk.Revit+2025` | `R2025` |
| 2026 | `net8.0-windows` | `2026.0.0` | `net8.0` | `Autodesk.Revit+2026` | `R2026` |
| 2027 | `net10.0-windows` | `2027.0.0` | `net8.0` (loads fine from `net10.0`) | `Autodesk.Revit+2027` | `R2027` |

- The package version's year must equal the add-in's Revit year. The bridge is a small DLL, but it binds to that year's `RevitAPI`.
- Pin the exact version shown above, not a floating version. Older years had beta packages (`2019.0.0-beta1` and so on) that a wildcard can pick up.
- Whether a year can still be used on the service is not in this table on purpose: it changes. Check the [engine lifecycle page](https://aps.autodesk.com/en/docs/design-automation/v3/developers_guide/engine-lifecycle/#revit-engine-versions) through `aps-docs-portal` every time.
- Years before 2022 have bridge packages on NuGet, but their engines have been removed from the service.

## Detecting the year

Check, in this order, and stop at the first clear answer:

1. `RevitAPI` package references: `Nice3point.Revit.Api.RevitAPI` `2026.*`, `Revit_All_Main_Versions_API_x64` `2024.*`, and similar. The major version is the year.
2. `RevitAPI.dll` `<HintPath>`: `...\Autodesk\Revit 2024\RevitAPI.dll`.
3. MSBuild properties that drive multi-targeting, such as `RevitVersion`, or `Configurations` like `Release R24`/`Release R25`.
4. The desktop `.addin` file's install path: `...\Addins\2026\...`.
5. As a last resort, the target framework (see the table). This can only narrow the year to a range. Ask the developer.

If several years are present (multi-targeting or one project per year), ask which years to convert. Then produce one bundle per year, each checked against the lifecycle table separately.

## .NET 8+ projects (Revit 2025 and later)

These are SDK-style projects (`<Project Sdk="Microsoft.NET.Sdk">`).

Add the bridge as a compile-only package reference. The engine provides `DesignAutomationBridge.dll`, so it must not be copied to the output or the bundle:

```xml
<PackageReference Include="Autodesk.Forge.DesignAutomation.Revit" Version="2026.0.0" ExcludeAssets="runtime" />
```

Keep `RevitAPI` out of the build output too:

```xml
<!-- HintPath reference -->
<Reference Include="RevitAPI">
  <HintPath>C:\Program Files\Autodesk\Revit 2026\RevitAPI.dll</HintPath>
  <Private>False</Private>
</Reference>

<!-- or, for a NuGet API package -->
<PackageReference Include="Nice3point.Revit.Api.RevitAPI" Version="2026.*" ExcludeAssets="runtime" />
```

Make the build output contain the third-party package DLLs the add-in needs at run time. SDK-style class libraries don't copy NuGet assemblies to `bin` by default:

```xml
<PropertyGroup>
  <CopyLocalLockFileAssemblies>true</CopyLocalLockFileAssemblies>
</PropertyGroup>
```

With this on, `ExcludeAssets="runtime"` on the Revit API and bridge packages matters even more, because otherwise they would land in `bin` too.

Other points:

- Remove `<UseWPF>true</UseWPF>` and `<UseWindowsForms>true</UseWindowsForms>` once no UI code is left. Keep the `-windows` target framework, because `RevitAPI` requires it.
- Build output goes to `bin\<Configuration>\<tfm>\`. Copy `<Name>.dll`, `<Name>.deps.json`, and any third-party DLLs into `Contents/`. Never copy `DesignAutomationBridge.dll` or `RevitAPI*.dll`, even if they show up in `bin`.
- To build: `dotnet build -c Release`.

## .NET Framework 4.8 projects (Revit 2024 and earlier)

These can be either old-style or SDK-style. Keep whatever the project already uses.

**Old-style csproj** (`ToolsVersion`, `<TargetFrameworkVersion>v4.8</TargetFrameworkVersion>`, explicit `<Compile Include>` items):

- **Packages.** If the project has a `packages.config`, add the bridge there:

  ```xml
  <package id="Autodesk.Forge.DesignAutomation.Revit" version="2024.0.2" targetFramework="net48" />
  ```

  Then add the matching reference to the csproj:

  ```xml
  <Reference Include="DesignAutomationBridge">
    <HintPath>..\packages\Autodesk.Forge.DesignAutomation.Revit.2024.0.2\lib\net48\DesignAutomationBridge.dll</HintPath>
    <Private>False</Private>
  </Reference>
  ```

  `Private=False` keeps the bridge DLL out of the output, because the engine provides it.

  If there's no `packages.config` and the project already uses `<PackageReference>`, add a `<PackageReference>` with `ExcludeAssets="runtime"` instead. If it uses neither, prefer `<PackageReference>`: it works in old-style projects with Visual Studio 2017 and later, and it doesn't need a `packages` folder. Say which one you picked in the report.
- **Revit references.** Set `<Private>False</Private>` on the `RevitAPI` reference. Remove the `RevitAPIUI`, `System.Windows.Forms`, `PresentationCore`, `PresentationFramework`, `WindowsBase`, and `System.Xaml` references once no code uses them.
- **Deleted files.** When you delete a UI file such as `PrefixForm.cs`, also remove its `<Compile Include>` item, and any `.resx` or `.Designer.cs` files that belong with it. Old-style projects don't pick files up from the folder automatically, so a stale item breaks the build.
- **Output and build.** Build output goes to `bin\<Configuration>\`, and there's no `.deps.json`. Build with `msbuild <Name>.csproj /p:Configuration=Release`, or with `dotnet build` if the SDK can handle the project.

**SDK-style `net48` projects:** follow the .NET 8+ steps above, but keep `<TargetFramework>net48</TargetFramework>`.

## Build environment problems

If the Revit API can't be found (no Revit install and no API package) or the build can't run on this machine:

- Don't assemble a bundle from output you haven't built.
- Report the converted source as unverified, and give the build command to run.
- Leave the bundle step for later.
