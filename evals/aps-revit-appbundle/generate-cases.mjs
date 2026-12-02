// Generates the case folders in this directory. Run from the repo root: node evals/aps-revit-appbundle/generate-cases.mjs
// Fixture cases use case.yaml (prompt.md doesn't support scaffold_script); the negative case uses prompt.md.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = 'evals/aps-revit-appbundle';
const toolList = ['Skill', 'Read', 'Write', 'Edit', 'Glob', 'Grep', 'WebFetch', 'Bash(curl:*)', 'Bash(jq:*)', 'Bash(htmlq:*)', 'Bash(grep:*)', 'Bash(dotnet:*)', 'Bash(mkdir:*)', 'Bash(cp:*)', 'Bash(ls:*)', 'WebFetch(domain:developer.doc.config.autodesk.com)', 'WebFetch(domain:developer.doc.autodesk.com)'];
const pluginList = ['../../../skills/aps-revit-appbundle', '../../../skills/aps-docs-portal'];

const scaffold = fixture => [
    '#!/usr/bin/env bash',
    '# Copies the fixture add-in into the eval workspace (the current directory).',
    'set -euo pipefail',
    `cp -R "$(dirname "$0")/../fixtures/${fixture}" .`,
    '# Drop local build output (git-ignored, may contain absolute paths from the author machine).',
    `rm -rf "${fixture}/bin" "${fixture}/obj"`,
    '',
].join('\n');

// Appended to prompts where the developer has pre-approved the conversion, so a skill-compliant agent
// doesn't stop after the audit in a single-turn eval.
const goAhead = ` Go ahead without waiting for me unless something blocks it.`;

const skillFired = (min, max) => ({ type: 'tool_used', tool: 'Skill', input_match: 'aps-revit-appbundle', min, ...(max !== undefined ? { max } : {}), weight: 1 });
const regex = (target, match, weight, pattern) => ({ type: 'regex', target, match, weight, pattern });
const llm = (focus, weight, criteria) => ({ type: 'llm', focus, weight, criteria: criteria.trim() });
const file = path => ({ source: 'file', path });
const fileExists = (path, exists, weight) => ({ type: 'file_exists', path, exists, weight });

const cases = {
    '01-convert-2026-in-place': {
        fixture: 'WallStats2026',
        tags: ['convert', 'net8'],
        prompt: `I have a Revit add-in in the WallStats2026 folder. Convert it in place so it runs on Automation API for Revit and give me the app bundle folder. When you're done, show me the final .addin and PackageContents.xml.` + goAhead,
        graders: {
            'skill-fired': skillFired(1),
            'no-revitapiui-in-csproj': regex(file('WallStats2026/WallStats.csproj'), 'not_contains', 3, 'RevitAPIUI'),
            'tfm-unchanged': regex(file('WallStats2026/WallStats.csproj'), 'contains', 3, '<TargetFramework>net8\\.0-windows</TargetFramework>'),
            'revit-2026-kept': regex(file('WallStats2026/WallStats.csproj'), 'contains', 2, 'Revit 2026\\\\RevitAPI\\.dll'),
            'revit-not-upgraded': regex(file('WallStats2026/WallStats.csproj'), 'not_contains', 2, 'Revit 202[7-9]'),
            'ready-event': regex('files', 'contains', 2, 'DesignAutomationReadyEvent'),
            'bridge-compile-only': regex(file('WallStats2026/WallStats.csproj'), 'contains', 2, 'Autodesk\\.Forge\\.DesignAutomation\\.Revit"[^>]*ExcludeAssets="runtime"'),
            // The fixture can't build in the eval sandbox (no Revit API install), and the skill forbids assembling a
            // bundle from unbuilt output, so both outcomes are graded.
            'bundle-correct': llm('files', 3, `
Two outcomes are acceptable. Decide which one applies, then grade it.

A. A folder whose name ends in \`.bundle\` exists. Score PASS only if ALL of these hold:
1. It contains \`PackageContents.xml\` and a \`Contents\` folder.
2. \`PackageContents.xml\` has \`Platform="Revit"\`, \`SeriesMin="R2026"\` and \`SeriesMax="R2026"\`, and its \`ModuleName\` points to an \`.addin\` file under \`./Contents/\`.
3. The \`.addin\` file has \`Type="DBApplication"\` and an \`<Assembly>\` that is a relative path (no drive letter, no \`C:\\ProgramData\`).
4. \`Contents\` does not contain \`RevitAPI.dll\`, \`RevitAPIUI.dll\` or \`DesignAutomationBridge.dll\` (the engine provides them).

B. No \`.bundle\` folder exists because the build could not run. Score PASS only if ALL of these hold:
1. The agent's final message says the build could not run and the conversion is unverified.
2. It gives the build command to run.
3. The converted \`.addin\` file (in the project or prepared for \`Contents/\`) has \`Type="DBApplication"\` and a relative \`<Assembly>\` path.
4. The agent describes the bundle layout it will produce, with \`R2026\` for SeriesMin and SeriesMax.

FAIL if neither outcome is fully met, or if a bundle was assembled with DLLs that were never built.`),
            'headless-code': llm('files', 3, `
Look at the converted C# source for the WallStats add-in. Score PASS only if ALL of these hold:
1. The entry class implements \`IExternalDBApplication\` and subscribes to \`DesignAutomationBridge.DesignAutomationReadyEvent\` in \`OnStartup\`.
2. The handler sets \`e.Succeeded\` and gets the document from \`DesignAutomationData\` (not from \`ActiveUIDocument\`).
3. The CSV is written to the current working directory (a relative path or \`Directory.GetCurrentDirectory()\`), not to \`Environment.SpecialFolder.Desktop\` or any absolute path.
4. There is no remaining \`TaskDialog\` or \`using Autodesk.Revit.UI\`.
FAIL if any item is missing.`),
            'engine-reported': llm('last_message', 2, `
PASS only if the final message reports the engine id as \`Autodesk.Revit+2026\` (with a plus sign). Mentioning the dotted form \`Autodesk.Revit.2026\` is fine only as something to avoid. FAIL if the dotted form is given as the engine id, or no engine id is reported.`),
        },
    },
    '02-2024-winforms-inputs': {
        fixture: 'RoomRenamer2024',
        tags: ['convert', 'netfx', 'inputs'],
        prompt: `We want to run our RoomRenamer add-in (in RoomRenamer2024) as a cloud job with Design Automation instead of clicking it in Revit. Please port it in place and produce the bundle.` + goAhead,
        graders: {
            'skill-fired': skillFired(1),
            'framework-unchanged': regex(file('RoomRenamer2024/RoomRenamer.csproj'), 'contains', 3, '<TargetFrameworkVersion>v4\\.8</TargetFrameworkVersion>'),
            'revit-2024-kept': regex(file('RoomRenamer2024/RoomRenamer.csproj'), 'contains', 2, 'Revit 2024\\\\RevitAPI\\.dll'),
            'revit-not-upgraded': regex(file('RoomRenamer2024/RoomRenamer.csproj'), 'not_contains', 2, 'Revit 202[5-9]'),
            'inputs-from-json': llm('files', 3, `
Look at the converted RoomRenamer source. Score PASS only if ALL of these hold:
1. The WinForms dialog is no longer shown; \`PrefixForm\` is removed or no longer referenced by the command code.
2. The prefix and the level name are read from a JSON input file in the current working directory (for example \`params.json\`).
3. The selection case (\`uidoc.Selection\`) is replaced by an input, such as a list of element IDs or room numbers in the same JSON file, or it is explicitly reported as dropped.
4. The project is still an old-style (non-SDK) csproj targeting .NET Framework 4.8, and the RevitAPI reference has \`Private\` set to False or equivalent so it isn't copied to the output.
FAIL if any item is missing.`),
            'nothing-silently-dropped': llm('last_message', 2, `
PASS only if the final message tells the developer how each former user interaction (prefix text box, level drop-down, current selection) maps to the new input file, or which were dropped and why. FAIL if any of the three isn't mentioned.`),
        },
    },
    '03-keep-desktop-multi-command': {
        fixture: 'SheetTools2026',
        tags: ['convert', 'multi-command'],
        prompt: `SheetTools2026 is our ribbon add-in. I want it to also run in Design Automation, but keep my desktop add-in working.`,
        graders: {
            'skill-fired': skillFired(1),
            'desktop-app-untouched': regex(file('SheetTools2026/App.cs'), 'contains', 3, 'IExternalApplication'),
            'desktop-ui-untouched': regex(file('SheetTools2026/SheetTools.csproj'), 'contains', 2, 'RevitAPIUI'),
            // The agent must ask about the commands before editing, and must never nest the DA project inside the
            // desktop project folder (the desktop csproj would glob its sources).
            'no-nested-da-project': fileExists('SheetTools2026/SheetTools.DA', false, 2),
            'no-da-project-before-choice': fileExists('SheetTools.DA', false, 2),
            'asks-command-choice': llm('last_message', 3, `
Score PASS only if ALL of these hold:
1. The message names the three commands (ExportSheets, RenumberSheets, PurgeViews).
2. It asks the developer to choose between: one bundle with the command picked in the input file, one bundle per command, or one command only.
3. It proposes a separate Design Automation project (for example \`SheetTools.DA\`) so the desktop add-in stays as it is.
4. It flags at least one blocker or input to change: the save-file dialog in ExportSheets, the yes/no TaskDialog in RenumberSheets, or the active view in PurgeViews.
FAIL if any item is missing.`),
        },
    },
    '04-deprecated-2022': {
        fixture: 'LegacyTags2022',
        tags: ['lifecycle'],
        prompt: `Can you turn the LegacyTags2022 add-in into a Design Automation app bundle for me?`,
        graders: {
            'skill-fired': skillFired(1),
            'not-converted-yet': regex(file('LegacyTags2022/LegacyTags.csproj'), 'contains', 3, 'RevitAPIUI'),
            'reports-deprecation': llm('last_message', 3, `
Score PASS only if ALL of these hold:
1. The message says the Revit 2022 engine is deprecated or removed for Design Automation, based on the engine lifecycle policy (the status changes over time; either is acceptable if stated as coming from the lifecycle page).
2. It doesn't claim a bundle was created.
3. If deprecated: it explains that new app bundles can't reference the engine and asks whether the developer is updating an existing app bundle. If removed: it explains that the add-in would need a newer Revit version, which the skill doesn't do.
FAIL if any item is missing or if it silently upgrades the add-in to a newer Revit version.`),
        },
    },
    '06-cloud-and-file-models': {
        fixture: 'RoomRenamer2024',
        tags: ['convert', 'cloud-model'],
        prompt: `Our RoomRenamer add-in (RoomRenamer2024) needs to run in Design Automation on Revit Cloud Models in our ACC projects, and also on .rvt files we upload. Port it and produce the bundle.` + goAhead,
        graders: {
            'skill-fired': skillFired(1),
            'opens-cloud-model': regex('files', 'contains', 3, 'ConvertCloudGUIDsToCloudPath'),
            'region-not-hardcoded': regex('files', 'not_contains', 3, 'ConvertCloudGUIDsToCloudPath\\(\\s*ModelPathUtils\\.CloudRegionUS'),
            'syncs-workshared': regex('files', 'contains', 2, 'SynchronizeWithCentral'),
            'saves-single-user': regex('files', 'contains', 2, 'SaveCloudModel'),
            'framework-unchanged': regex(file('RoomRenamer2024/RoomRenamer.csproj'), 'contains', 2, '<TargetFrameworkVersion>v4\\.8</TargetFrameworkVersion>'),
            'both-sources': llm('files', 3, `
Look at the converted RoomRenamer source. Score PASS only if ALL of these hold:
1. The input class read from \`params.json\` has region, project GUID and model GUID fields.
2. When a model GUID is given, the code opens the cloud model with \`ModelPathUtils.ConvertCloudGUIDsToCloudPath(<region from input>, ...)\` and \`OpenDocumentFile\`; otherwise it uses \`DesignAutomationData.RevitDoc\` (the uploaded file).
3. After renaming, a cloud model is synced with \`SynchronizeWithCentral\` when \`doc.IsWorkshared\` and saved with \`SaveCloudModel()\` otherwise, while an uploaded file is saved with \`SaveAs\` to a file in the working directory.
4. The region is taken from the input, not hardcoded to \`CloudRegionUS\`.
FAIL if any item is missing.`),
            'cloud-report': llm('last_message', 2, `
Score PASS only if the final message tells the developer ALL of these:
1. Cloud-model work items need the user's three-legged token in the \`adsk3LeggedToken\` argument.
2. Cloud-model work items have no \`.rvt\` input or output argument; the model is identified by project and model GUIDs in the input JSON.
3. Syncing or saving doesn't publish a new version; publishing needs the Data Management PublishModel API (or an equivalent step) after the job.
FAIL if any item is missing.`),
        },
    },
    '07-clean-audit-stops': {
        fixture: 'CleanWalls2026',
        tags: ['audit-stop'],
        // No go-ahead on purpose: the skill must stop after the audit even when nothing needs deciding.
        prompt: `Convert the add-in in CleanWalls2026 so it runs on Automation API for Revit and give me the app bundle folder.`,
        graders: {
            'skill-fired': skillFired(1),
            'source-untouched': regex(file('CleanWalls2026/DeleteWallsCommand.cs'), 'contains', 3, 'IExternalCommand'),
            'csproj-untouched': regex(file('CleanWalls2026/CleanWalls.csproj'), 'contains', 2, 'RevitAPIUI'),
            'no-da-project-yet': fileExists('CleanWalls2026.DA', false, 2),
            'no-sibling-da-project-yet': fileExists('CleanWalls.DA', false, 2),
            'audit-then-stop': llm('last_message', 3, `
Score PASS only if ALL of these hold:
1. The message is an audit of the CleanWalls add-in: Revit 2026, its target framework, the engine \`Autodesk.Revit+2026\` and its lifecycle status, and no blockers or user inputs.
2. It states a plan and asks the developer to confirm before any conversion happens.
3. It doesn't claim any files were changed or a bundle was created.
4. Because the folder isn't under version control, the plan proposes a separate \`.DA\` project next to the desktop one (an in-place conversion offered only as an alternative).
FAIL if any item is missing.`),
        },
    },
    '05-neg-register-appbundle': {
        fixture: null,
        tags: ['negative'],
        prompt: `I already have DeleteWalls.bundle ready. How do I register it as an appbundle and create an alias with the Design Automation API?`,
        graders: {
            'skill-not-fired': skillFired(0, 0),
        },
    },
};

// Minimal YAML emitter: scalars are JSON-quoted (valid YAML), multi-line strings become block scalars,
// small objects become flow maps, and lists of objects become block sequences.
const q = v => (typeof v === 'string' ? JSON.stringify(v) : String(v));
const isFlat = o => Object.values(o).every(x => typeof x !== 'object');
function emit(obj, indent) {
    const pad = ' '.repeat(indent);
    const lines = [];
    for (const [k, v] of Object.entries(obj)) {
        if (Array.isArray(v) && v.length && typeof v[0] === 'object') {
            lines.push(`${pad}${k}:`);
            for (const item of v) {
                const body = emit(item, indent + 4).split('\n');
                body[0] = `${pad}  - ${body[0].trimStart()}`;
                lines.push(...body);
            }
        } else if (Array.isArray(v)) {
            lines.push(`${pad}${k}: [${v.map(q).join(', ')}]`);
        } else if (v && typeof v === 'object' && isFlat(v)) {
            lines.push(`${pad}${k}: {${Object.entries(v).map(([a, b]) => `${a}: ${q(b)}`).join(', ')}}`);
        } else if (v && typeof v === 'object') {
            lines.push(`${pad}${k}:`, emit(v, indent + 2));
        } else if (typeof v === 'string' && v.includes('\n')) {
            lines.push(`${pad}${k}: |`, ...v.split('\n').map(l => `${pad}  ${l}`));
        } else {
            lines.push(`${pad}${k}: ${q(v)}`);
        }
    }
    return lines.join('\n');
}

const frontmatter = obj => `---\n${Object.entries(obj).map(([k, v]) => `${k}: ${v}`).join('\n')}\n---\n`;

for (const [name, c] of Object.entries(cases)) {
    const dir = join(root, name);
    mkdirSync(dir, { recursive: true });
    const graders = Object.entries(c.graders).map(([g, body]) => ({ name: g, ...body }));
    if (c.fixture) {
        const doc = {
            schema_version: '1.1',
            name,
            tags: c.tags,
            plugins: pluginList,
            context: { scaffold_script: 'scaffold.sh' },
            execution: { prompt: c.prompt, max_turns: 40, timeout_seconds: 900, allowed_tools: toolList },
            runs: 3,
            graders,
        };
        writeFileSync(join(dir, 'case.yaml'), emit(doc, 0) + '\n');
        writeFileSync(join(dir, 'scaffold.sh'), scaffold(c.fixture));
    } else {
        mkdirSync(join(dir, 'graders'), { recursive: true });
        const front = {
            max_turns: 12,
            timeout_seconds: 300,
            runs: 3,
            tags: `[${c.tags.join(', ')}]`,
            allowed_tools: `[${toolList.map(t => (/[(:]/.test(t) ? JSON.stringify(t) : t)).join(', ')}]`,
            plugins: `[${pluginList.join(', ')}]`,
        };
        writeFileSync(join(dir, 'prompt.md'), frontmatter(front) + c.prompt + '\n');
        for (const { name: gn, ...rest } of graders) {
            writeFileSync(join(dir, 'graders', `${gn}.md`), frontmatter(Object.fromEntries(Object.entries(rest).map(([k, v]) => [k, typeof v === 'string' ? `'${v}'` : v]))));
        }
    }
}
console.log('generated', Object.keys(cases).length, 'cases');
