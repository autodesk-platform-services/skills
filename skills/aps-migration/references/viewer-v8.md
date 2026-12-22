
# APS Viewer v7 → v8 migration

Port an existing APS Viewer v7 app to v8. v8 removes three.js from the public API, replaces
overlays and SceneBuilder with the Scene API, renders with WebGPU, always streams models (Large
Model Experience), requires a secure context and ES6-class extensions, and removes APIs that were
deprecated in v7.

Conventions in this file and the `viewer-v8/` references: `av = Autodesk.Viewing`,
`avs = Autodesk.Viewing.Scene`, `avm = Autodesk.Viewing.Math`.

## Ground rules

- **Default: port against v7 first, then switch the script URL.** Most v8 code in these references also
  runs on v7 with the Scene API enabled. Making the app work on v7 + Scene API first keeps a
  working baseline and separates renderer/loading issues from API issues. v7 + Scene API is a
  stand-in, not the v8 runtime: math types, loading, and renderer behavior differ, so verify on v8
  too. Several replacements (`getRenderLayers()`, `getPreferences()`, the Initializer promise, the
  `Camera` class) first shipped in v7.131.0, so apps pinned to an older version (for example
  `/viewers/7.89/`, `6.*`, or the `viewingservice/v1/...?v=` form) must move to `7.*` (or 7.131 or
  later) first; see the legacy baseline table in `P01-script-urls-and-baselines.md`.
- **Alternative: go straight to v8.** Offer this in the plan when the user doesn't need the app to
  keep running on v7, or when v7 + Scene API behaves differently from v8 for the code being ported.
  Switch the URLs first (step 6), then port and verify on v8 only.
- **Use only documented APIs.** Only write code that uses members listed in the
  [v8 reference](https://aps.autodesk.com/en/docs/viewer/v8/reference/) or shown in the v8
  developer's guide (docs source ID `viewer_v8` in the `aps-reference` skill). In v8, `viewer.impl`, `Autodesk.Viewing.Private`, and
  other internals can change without notice. When unsure whether a member exists or what its
  signature is, look it up instead of guessing. `viewer.navigation` and `model.getInstances()` are
  used throughout the v8 guides but aren't listed on the `Viewer3D`/`Model` reference pages (the
  `Navigation` and `InstanceCollection3D` classes are); treat them as documented.
- **Say which claim you're making.** "Removed", "renamed" (the old call is unsupported, but an
  equivalent exists elsewhere), "undocumented or private", and "not checked" are different
  statements. Back a removal or rename claim for a specific member with a v8 reference or
  changelog entry that names that member. A pattern file, a namespace-wide assumption, or the
  existence of a documented alternative isn't enough: an alternative alone doesn't show the old
  member was renamed. A runtime check only
  describes the build you inspected: a member that is present can still be unsupported, and a
  member that is missing doesn't show it was removed in other versions. Guard the check so it
  can't throw, for example `typeof globalThis.Autodesk?.Viewing?.Private?.formatValueWithUnits`.
  If a private member works at runtime, that isn't permission to keep it: replace it with a documented API or
  report the gap, and never drop its behavior silently.
- **The v8 reference and changelog win.** When a blog post, a sample, or a v8 guide page disagrees
  with the v8 reference or the `v8:` entries in the v7 changelog (7.131.0 and later), follow the
  reference and the changelog.
- **Report gaps, don't invent workarounds.** Some v7 capabilities have no v8 equivalent (custom
  shaders, WebXR, arbitrary-ray intersection, gradient heatmaps). List them in the gaps section of
  the report (see `references/viewer-v8/gaps.md`). Never reach back into internals or write a fake shader
  workaround to close a gap.
- **Every v7-deprecated API is a required change.** `getInstanceTree`, the sync property methods,
  `viewer.overlays`/`viewer.layers`/`OverlayManager`, `viewer.impl.scene`/`sceneAfter`,
  and `viewer.prefs` are removed or renamed in v8. Existing calls break; treat them as errors, not
  warnings. `Autodesk.Viewing.Private` is different: `breaking-changes.md` (B10) names specific
  members (`Prefs*`, `Preferences`, `PropDbLoader`, `PropertyDatabase`, `VIEW_TYPES`,
  `FPS_TARGET_MODES`) as removed or renamed for internal use. For any other `Private.*` member, a
  documented alternative doesn't show it was renamed. Treat it as undocumented and unsupported
  unless the reference or changelog says otherwise for that member, which is a separate claim
  from "removed".

## Workflow

Copy this checklist into your response and tick it off as you go:

- [ ] 1. Audit: run `scripts/viewer-v8-audit.mjs` and group findings by pattern
- [ ] 2. Plan: map each finding to a pattern, list gaps, pick the v7-first or v8-only path, and
  confirm with the user
- [ ] 3. Prepare v7: enable the Scene API flag and fix initialization (v8-only: fix initialization)
- [ ] 4. Port: apply patterns file by file, staying on v7 (v8-only: do step 6 first)
- [ ] 5. Verify on v7: user runs the app, pastes console output (v8-only: skip)
- [ ] 6. Switch to v8: change the script/stylesheet URL
- [ ] 7. Verify on v8: user runs the app, pastes console output; fix and repeat

### 1. Audit

Run the audit script from the skill folder against the user's source (not `node_modules`):

```bash
node <skill-root>/scripts/viewer-v8-audit.mjs <path-to-app-source>
```

It prints Markdown findings grouped by pattern ID with `file:line`, and classifies `THREE.*` hits
as math, geometry, material, object, camera, raycasting, or renderer. Use `--json` if you want to
post-process the output. The regexes are broad on purpose: read every hit in context and discard
false positives (for example, `.project(` on an unrelated object, or an `http://` URL that is not
the viewer's host).

It also reports:

- `three`, `@types/three`, `forge-viewer`, and `@types/forge-viewer` dependencies in `package.json`
  and `/// <reference types="forge-viewer" />` lines,
  code that subclasses three.js types, and libraries that need a global `THREE` (P5).
- Initializer calls that pass a callback, files that call the Initializer more than once, and the
  legacy `env: 'AutodeskProduction'` (P18). Calls spread across files aren't flagged, because
  separate pages may each call it once; check that each page runs it once.
- Scripts loaded from non-APS hosts that may touch `Autodesk.Viewing` (third-party or
  closed-source extensions, utility libraries, vendored gizmos). The audit can't read their code;
  list each one in the plan and verify v8 compatibility with its owner (see step 2).
- Folders it skipped (`vendor`, `dist`, `build`, …) that contain scripts, and minified or
  oversized files. If app code lives there (a vendored gizmo, a copied helper), scan it explicitly.

Most regexes work line by line and match common names, so aliased objects (`const nav =
viewer.navigation`) and constructors split across lines can slip through. Skim the entry point and
every extension file yourself, and grep for any internal name you see in one file across the rest.

### 2. Plan

For each finding, open the reference file the audit points to and decide the target pattern. Then
present a plan to the user before editing:

```markdown
## Viewer v8 migration plan

| Pattern | Files | Change | Effort |
| --- | --- | --- | --- |
| P2 overlays → render layer | markers.js | 3 overlay scenes → 3 layers | S |
| ... | ... | ... | ... |

Path: v7 first (default) / v8 only

### Gaps (no documented v8 equivalent)
- <feature>: <what it does today>, <closest documented option, if any>

### Removed with no replacement
- <undocumented extension / internal API>: recommend removing <feature>
```

Include a short "Scripts to verify with their owners" list for every non-APS script that touches
`Autodesk.Viewing` (for example a vendored `TransformControls.js` or Potree, a company-hosted
`...Extension.js`, a `forge-viewer-utils` helper). You can't port code you can't read; say so.

Wait for the user to confirm the plan, especially the gaps, before you change code.

### 3. Prepare v7

- Keep the viewer script and stylesheet URLs in a single config constant, so switching to the v8
  preview, and later to the `8.*` GA path, is one edit.
Skip the Scene API flag on the v8-only path; do the rest.

- If any code touches loaded models through the Scene API (patterns P7–P9), enable
  `av.PublicFeatureFlags.SceneAPI` on v7 **before** calling the Initializer. Remove the flag again
  when you switch to v8; it doesn't exist there.
- Make sure `av.Initializer` runs once per page, is awaited (the callback form is deprecated), and
  that every viewer is created after it resolves (P18). v7 tolerated skipping it; v8 throws.
- Convert ES5-style extensions and viewer subclasses to ES6 classes (P20). Both forms run on v7.

### 4. Port

Apply the patterns. Each pattern has its own file; read only the ones the audit findings point to:

| Read | When the audit reports |
| --- | --- |
| `references/viewer-v8/patterns/P01-script-urls-and-baselines.md` | P1 script/stylesheet URLs, legacy baselines (`viewers/6.*`, `viewingservice`), feature flags |
| `references/viewer-v8/patterns/_shared-scene-api-primer.md` | Before P2–P4: Scene API concepts and which target to choose |
| `references/viewer-v8/patterns/P02-overlays-to-render-layers.md` | P2 `viewer.overlays`, `viewer.layers`, `OverlayManager` |
| `references/viewer-v8/patterns/P03-impl-scene-to-main-pass-layer.md` | P3 `viewer.impl.scene`/`sceneAfter` |
| `references/viewer-v8/patterns/P04-scenebuilder-to-dynamic-model.md` | P4 `SceneBuilder` |
| `references/viewer-v8/patterns/P05-three-types-to-scene-api.md` | P5 `THREE.*` types, `three` dependencies, v7 typings |
| `references/viewer-v8/patterns/P05-math-method-renames.md` | P5 math types (`avm.*`) and r71 → current method renames |
| `references/viewer-v8/patterns/P06-custom-materials-and-shaders.md` | P6 custom materials/shaders, color and vector arguments to viewer methods |
| `references/viewer-v8/patterns/P07-recolor-loaded-elements.md` | P7 recoloring or re-materialing loaded elements |
| `references/viewer-v8/patterns/P08-move-or-animate-loaded-parts.md` | P8 moving/animating loaded parts (fragment proxies) |
| `references/viewer-v8/patterns/P09-fragment-visibility.md` | P9 fragment-level visibility |
| `references/viewer-v8/patterns/P10-camera.md` | P10 camera, `autocam`/`utilities`, navigation leftovers |
| `references/viewer-v8/patterns/P11-raycasting-and-picking.md` | P11 raycasting, multi-hit picking, projection, plane picking (`intersectGround`) |
| `references/viewer-v8/patterns/P11-transform-controls-gizmos.md` | P11 `TransformControls` gizmos |
| `references/viewer-v8/patterns/P12-datavisualization.md` | P12 `Autodesk.DataVisualization` |
| `references/viewer-v8/patterns/P13-streaming-lme.md` | P13 streaming/LME, `MemoryLimited` |
| `references/viewer-v8/patterns/P14-webgl-specific-code.md` | P14 WebGL-specific code |
| `references/viewer-v8/patterns/P15-secure-context-and-hosting.md` | P15 non-secure origins, embedded hosts |
| `references/viewer-v8/patterns/P16-retired-extensions.md` | P16 retired and unverified built-in extensions |
| `references/viewer-v8/patterns/P17-internal-and-removed-apis.md` | P17 internal/removed API hits; routes to P17a–P17e (properties and object tree, `viewer.impl`, preferences and `Private`, model internals and mesh read-back, selection and behavior changes) |
| `references/viewer-v8/patterns/P18-initializer-and-viewer-creation.md` | P18 Initializer (options, regions, tokens) and viewer construction |
| `references/viewer-v8/patterns/P19-bounding-boxes.md` | P19 bounding boxes from fragment lists |
| `references/viewer-v8/patterns/P20-es6-class-extensions.md` | P20 ES5-style extensions and viewer subclasses |
| `references/viewer-v8/patterns/P21-legacy-loading-and-injected-scripts.md` | P21 `ViewingApplication`, load options, injected viewer scripts |
| `references/viewer-v8/patterns/P22-ui-subclasses-and-dom-coupling.md` | P22 property panel/UI subclasses, viewer DOM coupling |
| `references/viewer-v8/breaking-changes.md` | You need the full list of v8 breaking changes, or the user asks "what changed" |
| `references/viewer-v8/gaps.md` | A feature has no documented v8 equivalent |

Port one file or feature at a time, so each step stays reviewable.

**Replacing a helper: compare behavior, not just "no errors".** When you replace a removed or
undocumented helper (a formatter, converter, or wrapper) with your own code, a clean console
doesn't show the output is the same.

- Read the helper's call sites and note the inputs they pass (values, units, options).
- Compare representative outputs from the baseline (the v7 run, or output the user gives you)
  with the new code, for the units, conversions, rounding or precision, and locale the app uses.
  Check the converted number, not just the unit label.
- If you can't obtain baseline output, ask for it or give a concrete check plan, and mark
  equivalence unverified. Don't state expected outputs you haven't observed.
- Explain every intentional difference, and list the cases you didn't test.

### 5–7. Verify and switch

If your environment lets you run the app in a browser (headless or otherwise), do so, check the
console for errors, and say what you ran. If you can't, ask the user to run it, open the
developer console, and paste warnings and errors back. Fix the issues, then repeat. After v7
works, switch the URLs:

```html
<script src="https://developer.api.autodesk.com/modelderivative/v2/viewers/7.*/viewer3D-v8.min.js"></script>
<link href="https://developer.api.autodesk.com/modelderivative/v2/viewers/7.*/style-v8.min.css" rel="stylesheet">
```

When v8 reaches general availability, it moves to `/viewers/8.*/viewer3D.min.js` (the v8
getting-started guide already shows that path); check the current URL with the `aps-reference`
skill. Confirm the loaded version with `LMV_VIEWER_VERSION` in the console.

### Verification report

End the migration with a report that keeps these apart:

- **Loaded Viewer version:** the value observed (`LMV_VIEWER_VERSION`) or supplied by the user.
  Write "not captured" if you don't have one. An intended script URL isn't proof of the loaded
  version; list it separately if useful.
- **Agent-executed:** each check you ran (tests, HTTP requests, browser steps) and its result.
- **User-confirmed:** checks the user said they ran, in their words.
- **Needs user verification:** custom or app-specific code you changed that loading the app and
  checking the console can't exercise. For each, name the code and tell the user what to do to
  test it (for example, which screen to open and which action to take).
- **Untested or blocked:** behavior nobody checked, and why.

Rules:

- An HTTP 200 shows a file was served, not that the viewer initialized, loaded a model, or
  rendered. Label it an HTTP check.
- An empty console doesn't prove all functionality works.
- Don't list user-confirmed checks as agent-executed.
- A warning or problem that also appears on the v7 baseline isn't new to v8, but compare its
  severity and behavior before dismissing it. Call something a migration regression when the
  baseline behaves as expected and v8 shows demonstrated degradation: a failure, wrong output, or
  worse behavior (for example slower, missing features, or changed values). Don't limit the term
  to total failures. Limit conclusions to the baseline and v8 configurations you actually
  compared.

## Gotchas

- **Every Scene API mutation needs a refresh**; nothing redraws on its own. Use
  `viewer.refresh(true)` for main-scene and main-pass changes, `viewer.refresh(false)` when only
  overlay-layer content changed.
- **Loaded models optimize after every change.** Their default `UsageHint` is `Static`, so added or
  moved instances appear only after re-optimization. Call
  `instances.setUsageHint(avs.UsageHint.Dynamic)` before animating.
- **Render layers draw everything every frame.** Large custom content belongs in the main scene as
  a dynamic model (P4), not in an overlay layer (P2).
- **`viewer.showModel(model)` must come before** touching a dynamic model's instances.
- **Geometries and materials belong to one model.** Clone them before reusing across models.
  Materials read from a loaded model are opaque `InternalMaterial`s: reusable within that model
  only, not editable, not cloneable into another model.
- **`StandardMaterial` needs normals.** Geometry without normals renders incorrectly; use
  `UnlitMaterial` or compute normals.
- **Don't read typed arrays back after `instances.add()`.** Use `getVertexCount()` and
  `getPosition(i, target)`.
- **`avm` math types use current three.js method names**, not those of r71 (the version bundled
  with v7). For example, `avm.Box3` has `getCenter`, `getSize`, and `intersectsBox`, not `center`,
  `size`, and `isIntersectionBox`. Some r71 names still work but log deprecation warnings. Renaming
  the namespace isn't enough; apply the renames in `P05-math-method-renames.md`.
- **Initialize before touching `Autodesk`.** When the app injects the viewer script itself, wait for
  its `load` event first (`P21-legacy-loading-and-injected-scripts.md`). Read `window.Autodesk` only after that.
- **Colors: pass hex numbers** (`0xff5522`) in material options and `setColor`. The reference
  documents `new avs.Color(colorOrRed, green, blue)`, but a migration reported
  `undefined is not a constructor` at runtime; `avm.Color` doesn't exist. Use `avs.Color` only if
  `typeof avs.Color === 'function'` in the loaded build.
- **Camera properties are read-only in v8.** Writes go through `viewer.navigation` or
  `viewer.setFOV`.
- **Models stream in.** Don't rely on a fixed fragment/instance order or on
  `GEOMETRY_LOADED_EVENT` timing; apply object-level state by `dbId` and await
  `model.getObjectTreeAsync()`.
- **`setThemingColor` survives.** For "tint by status/value", prefer it over material changes.
- **WebGL fallback is automatic.** Forcing it with the Initializer option `renderer: 'webgl'` is a
  deprecated escape hatch, never a fix. If you use it, label it as such and leave a TODO.
- **Secure-context availability depends on the host.** LAN IPs over plain HTTP
  (`http://192.168.x.x`) are not secure contexts; top-level `file://` may be treated as trustworthy.
  Check `window.isSecureContext` and whether `navigator.gpu` is available in the actual host, and
  assess Viewer local-model-loading support separately. `http://localhost` is a secure context.
- **Docs inconsistencies:**
  - `viewer.navigation` and `model.getInstances()` appear in the v8 guides but not on the
    `Viewer3D`/`Model` reference pages. Use them, and mention the gap when reporting to Autodesk.
  - The Scene API blog post uses `viewer.layers.create(...)`. `viewer.layers` is removed in v8; use
    `viewer.getRenderLayers()`.
  - The v8 getting-started page still says "the Viewer has a hard dependency on three.js R71". v8 exposes
    no three.js types in its public API, so treat this as a leftover. Don't add a `three`
    dependency.
  - The v8 "Hello Triangle" guide calls `viewer.getCamera().setView(...)` on the active camera. The
    `Camera` reference says to prefer `viewer.navigation.setView(...)`; use that.
  - The getting-started page says to "verify that WebGL support is available" via `viewer.start()`.
    The return-code check still applies; the renderer is WebGPU with a WebGL fallback.

## Out of scope

- Undocumented extensions (Beeline, CAM360, DataPersistence, DOF, Fusion360.Simulation, MSDF, OMV,
  PropertyQuery, PropertySearch, Scalaris, ScalarisSimulation, ReCap, MemoryLimitedDebug) are
  retired with no replacement. Report them and recommend removal.
- AR/VR/WebXR integrations have no v8 equivalent. Report them as unsupported.
