/**
 * Output-side transform runner.
 *
 * Runs at the tail of `Source/prepublishOnly.sh`, AFTER `Build` has
 * populated `Target/Microsoft/VSCode/` from the upstream VS Code
 * source. Applies the transform plugins from `Plugin/Index.ts` to
 * Output's own Target so every consumer (Sky's `/Static/Application/`
 * copy AND Sky's bundled Vite walk) sees pre-transformed files.
 *
 * Why here and not in Sky's `astro:build:done`:
 *   • Sky's bundled tree (Vite) walks `@codeeditorland/output/Target/...`
 *     BEFORE astro:build:done fires. Running transforms in Sky leaves
 *     the bundled output un-shimmed.
 *   • Putting transforms here means Output ships a single canonical
 *     pre-transformed tree. Both consumers benefit, no duplication.
 *
 * Only TRANSFORM plugins run here - copy plugins (CopyVSOutput,
 * CopyWorker, etc.) belong in Sky because they target Sky's output
 * dir, not Output's. The Mountain-coupled inline patches (workbench.js
 * error surfacing, desktop.main.js perf marks, built-in extension
 * copy + npm install) stay in Sky for the same reason.
 *
 * Idempotent: every transform's `Match` filter narrows to specific
 * paths and most check for a marker before patching, so re-running
 * the script (or re-running Sky's pipeline on top of these changes)
 * is safe.
 */

import { copyFile, mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";

import ApplyPlugins from "../Plugin/Apply.js";
import type { Plugin } from "../Plugin/Type.js";

const Configuration = await import("../Plugin/Index.js");

// -----------------------------------------------------------------------------
// Disable master gate (mirrors Plugin/Index.ts's LandDisableAll)
// -----------------------------------------------------------------------------
// `Disable=true` means "vanilla VS Code": every transform in this pass is
// skipped, so Output's tree stays exactly what the compiler emitted. It is the
// same switch Sky's pipeline honours, and it is read from the environment
// because `.env.Land` is sourced with `set -a` - a shell export is overridden
// by that file, so the file is the only place the value can be relied on.
//
// Nothing is removed: the pipeline literal below is intact, and flipping the
// value back to false re-enables every stage in one rebuild.
const LandDisableAll =
	(
		(
			globalThis as {
				process?: { env?: Record<string, string | undefined> };
			}
		).process?.env?.["Disable"] ?? ""
	).toLowerCase() === "true";

// -----------------------------------------------------------------------------
// DisableUIFixes detection (mirrors Plugin/Index.ts's LandDisableUIFixes)
// -----------------------------------------------------------------------------
const LandDisableUIFixes =
	(
		(
			globalThis as {
				process?: { env?: Record<string, string | undefined> };
			}
		).process?.env?.["DisableUIFixes"] ?? ""
	).toLowerCase() === "true";

if (LandDisableUIFixes) {
	console.log(
		"[Output/Pipeline] DisableUIFixes=true - skipping InjectPartZIndexCSS (the `.monaco-workbench .part { isolation: isolate }` rule has been observed to hide the in-window menubar). InjectMacTitlebarOffsetCSS remains active - it is a structural fix that reserves macOS traffic-light cluster width and does not affect part stacking contexts.",
	);
}

// -----------------------------------------------------------------------------
// COPY STEP: TauriMainProcessService.js into Target tree
// -----------------------------------------------------------------------------
// `Rest::Substitute::Contract::ElectronIPCMainProcessService` names
// `vs/platform/ipc/electron-browser/mainProcessService.js` as the module it
// replaces with `TauriMainProcessService.js`. Sky's astro:build:done
// pipeline copies files into Sky/Target/Static/Application/ AFTER
// Vite has finished walking modules - so the bundled tree (Vite) would find
// the substituted import but no sibling file, and fail with
// `Could not resolve "./TauriMainProcessService.js"`.
//
// Fix: copy the compiled service into Output's own Target as the
// canonical source, BEFORE the transform pass. Both Sky paths (the
// `/Static/Application/` copy and the bundled Vite walk) consume
// Output's Target, so the file is available everywhere.
// Each entry copies one compiled service module from `Configuration/Service/`
// into the in-place VS Code tree at the location its contract names as the
// provider. The entries below are processed serially before the transform
// pipeline runs so every provider module is on disk before anything
// references it - by a surviving transform here or by Rest's contract.
const ServiceCopies: ReadonlyArray<{
	From: string;

	To: string;

	Why: string;
}> = [
	{
		From: "Configuration/Service/Tauri/Main/Process/Service.js",

		To: "Target/Microsoft/VSCode/vs/platform/ipc/electron-browser/TauriMainProcessService.js",

		Why: "Source authored at Source/Service/Tauri/Main/Process/Service.ts (split reverse-hierarchically: every leaf is a single word). ReplaceElectronIPCService rewrites VS Code's mainProcessService.js to `import './TauriMainProcessService.js'` so the destination filename keeps the legacy compound name the workbench expects.",
	},

	{
		From: "Configuration/Service/CEL/Expose/Accessor.js",

		To: "Target/Microsoft/VSCode/vs/workbench/browser/CELExposeAccessor.js",

		Why: "ExposeWorkbenchAccessor injects `import './CELExposeAccessor.js'` into web.main.js + web.factory.js (and `'../browser/CELExposeAccessor.js'` into desktop.main.js). Source split into CEL/Expose/Accessor.ts; destination filename retains the compound to match the runtime import strings.",
	},

	{
		From: "Configuration/Service/CEL/Shared/Process/Service.js",

		To: "Target/Microsoft/VSCode/vs/platform/ipc/electron-browser/CELSharedProcessService.js",

		Why: "ReplaceSharedProcess reduces sharedProcessService.js to a one-line re-export pointing at this canonical sibling of TauriMainProcessService. Drop colocated so the `import './TauriMainProcessService.js'` inside the shim resolves directly.",
	},

	{
		From: "Configuration/Service/CEL/Extensions/Scanner/Service.js",

		To: "Target/Microsoft/VSCode/vs/workbench/services/extensions/common/CELExtensionsScannerService.js",

		Why: "ExtensionScannerIPC reduces both electron-browser/ and browser/ variants of extensionsScannerService.js to one-line re-exports pointing at this `common/` sibling. Single canonical drop avoids divergence between the two variants.",
	},

	{
		From: "Configuration/Service/CEL/Search/Service.js",

		To: "Target/Microsoft/VSCode/vs/workbench/services/search/common/CELSearchService.js",

		Why: "ReplaceSearchService reduces both electron-browser/ and browser/ variants of searchService.js to one-line re-exports pointing at this `common/` sibling so the Mountain-IPC-backed RemoteSearchService is a single source of truth.",
	},

	{
		From: "Configuration/Service/CEL/Null/Telemetry/Service.js",

		To: "Target/Microsoft/VSCode/vs/platform/telemetry/common/CELNullTelemetryService.js",

		Why: "ReplaceTelemetryService reduces telemetryService.js to a one-line re-export pointing at this no-op sibling. Telemetry is neutralised in three layers (consent off + service no-op + appender absent); this is the second layer.",
	},

	{
		From: "Configuration/Service/CEL/Null/Update/Service.js",

		To: "Target/Microsoft/VSCode/vs/platform/update/common/CELNullUpdateService.js",

		Why: "ReplaceUpdateService reduces both abstractUpdateService.js and updateService.js to one-line re-exports pointing at this never-update stub. Auto-update goes through Air's signed-binary path, not update.code.visualstudio.com.",
	},

	{
		From: "Configuration/Service/CEL/Null/Extension/Gallery/Service.js",

		To: "Target/Microsoft/VSCode/vs/platform/extensionManagement/common/CELNullExtensionGalleryService.js",

		Why: "ReplaceExtensionGalleryService reduces extensionGalleryService.js to one-line re-export pointing at this no-op stub. User extensions are sideloaded from ~/.fiddee/extensions/ - no marketplace traffic.",
	},
];

for (const Entry of ServiceCopies) {
	const From = resolve(process.cwd(), Entry.From);

	const To = resolve(process.cwd(), Entry.To);

	await mkdir(dirname(To), { recursive: true });

	await copyFile(From, To);

	console.log(`[Output/Pipeline] Copied ${Entry.From} -> ${To}`);
}

// `StaticToDynamicImport` and `StripCSSImport` / `InlineCSSImport` were
// never part of this Output-side pipeline. They rewrote static
// `import "./foo.{js,css}"` statements into runtime forms (`await import(...)`
// for JS, `_LOAD_CSS_WORKER(...)` for CSS), which suits the unbundled
// `/Static/Application/` path but defeats the bundled tree: Vite walks
// Output's Target and needs the static graph to extract CSS and emit one
// hashed chunk (`cssCodeSplit: false` in `astro.config.ts`).
//
// All three now live in Rest (`Sequential`, `Strip::Css`, `Strip::CssInline`)
// and are selected per product there, so the two output trees still diverge
// on purpose - by Rest's selection rather than by an omission here.
// Transform stages that moved to `Element/Rest` are gone from this list:
// the six service substitutions + extension scanner (`Rest::Substitute`),
// `DisableUnusedServices` (`Rest::Disable`), `RewriteNodeModulesPath`
// (`Rest::Replace::NodeModules`), `RewriteWorkerURLs` / `RewriteWorkbenchBaseURL`
// / `RewriteIconsStyleSheetURLs` (`Rest::Rewrite`), `RewriteStaticBlockSelfRef`
// (`Rest::StaticBlock`), `HoistFunctionDeclarations` (`Rest::Hoist`),
// `StripDanglingSourceMap` (`Rest::Strip::SourceMap`),
// `CatchOutputFolderRejection` (`Rest::Rewrite::OutputFolder`).
// Nothing here re-implements them; `Rest::Apply` owns them once the build
// invokes it.
const Pipeline: Array<Plugin> = [
	Configuration.InjectNameShim,

	Configuration.InjectWorkerBootstrapShim,

	Configuration.RewriteNestedWorkerBootstrap,

	Configuration.RewritePerfBaselineWorker,

	Configuration.InjectWebViewPolyfills,

	Configuration.StripWebviewIframeSandbox,

	// Default `disableServiceWorker = true` in the webview iframe shell
	// so the bootstrap `await workerReady` resolves immediately on
	// WKWebView - SW registration on the `vscode-webview://` custom
	// protocol rejects, and the iframe's `content` handler bails on the
	// rejection without rendering. Without this every extension webview
	// hangs at the empty pre/index.html chrome.
	Configuration.PatchWebviewIframeServiceWorker,

	Configuration.ExposeWorkbenchAccessor,

	Configuration.InstrumentVscodeGit,

	Configuration.PatchLocalTerminalBackend,

	// `globalThis.__CEL_OVERRIDE_CONFIG__` consult before upstream's
	// default→user→workspace→folder→override chain. Opt-in; empty bag
	// preserves upstream behaviour.
	Configuration.InjectConfigurationOverlay,

	// `globalThis.__CEL_OVERRIDE_STORAGE__` consult on every typed
	// read of `AbstractStorageService`. Composite key `<scope>:<key>`.
	Configuration.InjectStorageOverlay,

	// Reserve the macOS traffic-light cluster width on the titlebar's
	// left edge so the in-window menubar (`File / Edit / View / ...`)
	// and the command-center quick-pick stop colliding with the
	// OS-painted close / minimize / maximize buttons. Includes a
	// fullscreen detector (window resize + matchMedia +
	// fullscreenchange) that toggles `body.land-fullscreen`, reclaiming
	// the 80px reservation while the traffic lights are hidden (macOS
	// native fullscreen). Right side gets `padding-right: 0` asserted
	// explicitly - traffic lights only sit on the left on macOS.
	// Applies a prepended stylesheet via `.toString()` on the polyfill.
	// Idempotent; marker `__LAND_MAC_TITLEBAR_OFFSET__`.
	// Always active - structural fix, not a perf optimisation.
	Configuration.InjectMacTitlebarOffsetCSS,

	// Stamp `data-tauri-drag-region` on the workbench titlebar drag
	// regions so Tauri 2's window-drag hit-test picks them up. Stock
	// VS Code uses Chromium's `-webkit-app-region: drag`; Tauri's
	// overlay-titlebar ignores that property and looks at the
	// `data-tauri-drag-region` HTML attribute instead. Interactive
	// children (menubar, command-center, window-controls) get the
	// negative form (`data-tauri-drag-region="false"`) so click events
	// still land. Observes `<body>` for late-mounted drag regions.
	// Idempotent; marker `__LAND_TAURI_DRAG_REGION__`.
	// Always active - drag wiring is needed on every OS, not a perf
	// optimisation.
	Configuration.InjectTauriDragRegion,

	// Establish a deterministic z-index hierarchy across workbench
	// parts. Injects CSS rules that include: (1) `isolation: isolate`
	// per-part (2) explicit z-index ladder for editor/sidebar/statusbar
	// and floating UI (3) `.context-view` pinned at 2600 so menubar
	// dropdowns and right-click context menus render above the editor.
	// Idempotent; marker `__LAND_PART_ZINDEX__`.
	// Gated behind `DisableUIFixes`: the per-part `isolation: isolate`
	// rule has been observed to hide the in-window menubar under
	// specific configurations. Skipping returns parts to stock CSS
	// stacking-context behaviour - useful when diagnosing dropdown /
	// menubar clipping.
	...(LandDisableUIFixes ? [] : [Configuration.InjectPartZIndexCSS]),
];

const Target = resolve(process.cwd(), "Target/Microsoft/VSCode");

const Outcome = await ApplyPlugins({
	Plugins: LandDisableAll ? [] : Pipeline,

	Roots: [{ Path: Target, Role: "app" }],

	Log: (Message) => console.log(`[Output/Pipeline] ${Message}`),
});

if (LandDisableAll) {
	console.log(
		"[Output/Pipeline] Disable=true - every transform skipped. Output's tree is what the compiler emitted (vanilla VS Code).",
	);
}

const RewrittenTotal = Outcome.Transform.reduce(
	(Sum, Item) => Sum + Item.Rewritten,

	0,
);

console.log(
	`[Output/Pipeline] Done: ${Outcome.Transform.length} transforms, ${RewrittenTotal} files rewritten.`,
);

export default {} as const;
