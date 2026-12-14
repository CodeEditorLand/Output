import type { BuildOptions } from "esbuild";

export const On = (await import("../../ESBuild.js")).On;

// When compiling from source, output goes directly to Target/Microsoft/VSCode/vs
// No intermediate "out" or "out-build" directory
// Prefix "vs" matches the VSCode source root directory structure
export const Prefix = "vs";

export const Dependency = (await import("../../ESBuild.js")).Dependency;

/**
 * The tree the asset entries come from.
 *
 * It must be the tree the `Build` glob names, because `outbase` is what strips
 * the prefix: `src/vs/base/common/x.css` lands at `vs/base/common/x.css`. It
 * used to name `out/` while the glob named `src/`, which leaves every entry
 * outside the base - the 19 missing CSS files under `vs/base/browser/ui/` and
 * the stale-generation mismatch came from exactly that.
 *
 * `Rest compile` writes its JavaScript straight into `Target/${Dependency}`, so
 * there is no staging root: one copy per half, both from `src`.
 */
export const Source = "../../Dependency/Microsoft/Dependency/Editor/src";

/**
 * @module ESBuild
 *
 */
export default async (Current: BuildOptions): Promise<BuildOptions> =>
	(await import("deepmerge-ts")).deepmerge<[BuildOptions, BuildOptions]>(
		(await import("../../ESBuild.js")).default,

		{
			outdir: `Target/${Dependency}/out`,

			// Strip the source prefix so vs/base/common/uri.js lands at
			// Target/Microsoft/VSCode/vs/base/common/uri.js (not at the
			// full Dependency/... path that esbuild's LCA algorithm picks).
			outbase: Source,

			tsconfig: `tsconfig/${Dependency}.json`,

			drop: On ? [] : ["debugger", "console"],

			define: {
				__DEV__: On ? "true" : "false",

				__INCREMENT__: `"${`${On ? "DEVELOPMENT" : "PRODUCTION"}-${(await import("ulid")).ulid()}`}"`,
			},

			treeShaking: !On,

			// Force readable identifiers + verbatim source for VS Code's
			// `out/` tree.
			//
			// VS Code's gulp pipeline already emits browser-ready ESM into
			// `out/` (modern syntax, original identifiers, proper formatting).
			// Running it through esbuild's default production minify would
			// re-rename every top-level binding (`baseUrl` → `t`,
			// `fileUriFromPath` → `g`, `safeProcess` → `p`, …), strip
			// whitespace, and collapse if/else into ternaries.
			//
			// Output's transform plugins (`Source/Plugin/Transform/*.ts`)
			// are all keyed on the un-minified identifier names emitted by
			// `tsc`, so a minified pass-through would silently no-op every
			// pattern - producing crashes like `SyntaxError: Unexpected
			// token '<'` from the unrewritten workbench bootstrap, the
			// `vs/../../node_modules` 404 chain, and the `__name`/`$4e`
			// worker-bootstrap mangling class.
			//
			// `loader: "copy"` makes esbuild byte-copy `.js`/`.cjs`/`.mjs`
			// files from `out/` to `Target/Microsoft/VSCode/` without
			// parsing or rewriting. Sky's downstream Vite/Rollup pass
			// re-mangles for the bundled-electron production profile;
			// the unbundled `Static/Application/` profile ships the
			// unmangled bytes (gzip-friendly, debuggable, a few hundred KB
			// larger transferred). `minify: false` is belt-and-suspenders
			// for any future JS file that is NOT served through `copy`.
			//
			// `.css` is also copy-mode. esbuild's default `"css"` loader
			// parses every CSS file, normalises whitespace + quote style,
			// and re-emits. With `minify: false` the round-trip is mostly
			// idempotent BUT a single un-recognised CSS feature (modern
			// custom-property syntax, `@property`, container queries,
			// nested selectors) silently drops the offending block. The
			// downstream Vite CSS pipeline then folds the truncated
			// stylesheet into the bundled `style.<hash>.css` and the
			// affected workbench parts render unstyled. Byte-copying the
			// CSS skips esbuild entirely; PostCSS in Vite handles the
			// parse + emit once, with full feature support.
			loader: {
				".js": "copy",
				".cjs": "copy",
				".mjs": "copy",
				".css": "copy",

				// Every non-code type the tree carries needs a `copy` loader
				// or esbuild has no way to emit it: an extension without one
				// is an error for the entry, and the file simply never
				// reaches the tree. Measured before this: `json` 1 of 170,
				// `html` 7 of 72, `txt` 2 of 56 - including
				// `vs/code/browser/workbench/workbench.html`, which the node
				// server resolves as its web client, so the server answered
				// 404 for every path.
				".html": "copy",
				".json": "copy",
				".md": "copy",
				".png": "copy",
				".svg": "copy",
				".txt": "copy",
				".mp3": "copy",
				".woff": "copy",
				".woff2": "copy",
				".ttf": "copy",
			},

			minify: false,

			keepNames: false,

			target: ((Browser: string[]) => {
				const Target = new Set<string>();

				const Supported = new Set([
					"chrome",

					"edge",

					"firefox",

					"ios",

					"safari",

					"opera",
				]);

				const _Map: Record<string, string> = {
					ios_saf: "ios",
				};

				for (const _Browser of Browser) {
					const Part = _Browser.split(" ");

					if (Part.length !== 2) {
						continue;
					}

					let [Name, Version] = Part;

					Name = Name?.toLowerCase();

					const NameMap = (_Map[Name ?? 0] || Name) ?? "";

					if (!Supported.has(NameMap)) {
						continue;
					}

					if (Version?.includes("-")) {
						Version = Version.split("-")[0];
					}

					if (Version?.includes(".")) {
						Version = Version.split(".")[0];
					}

					if (!/^\d+$/.test(Version ?? "")) {
						continue;
					}

					Target.add(`${NameMap}${Version}`);
				}

				return Array.from(Target).sort();
			})((await import("browserslist")).default("defaults")),

			entryPoints: (
				await import("@playform/build/Target/Function/Entry.js")
			).default(
				Current,

				[
					...(await import("../Exclude/Test.js")).default(Prefix),

					...(await import("../Exclude/Electron.js")).default(Prefix),

					...(await import("../Exclude/Server.js")).default(Prefix),

					...(await import("../Exclude/Web/Worker.js")).default(
						Prefix,
					),

					...(await import("../Exclude/Standalone.js")).default(
						Prefix,
					),

					...(await import("../Exclude/Workbench.js")).default(
						Prefix,
					),

					...(await import("../Exclude/Built/In.js")).default(Prefix),

					...(await import("../Exclude/NLS.js")).default(Prefix),

					...(await import("../Exclude/Potential.js")).default(
						Prefix,
					),

					...(await import("../Exclude/Types.js")).default(),

					...(await import("../Exclude/Bootstrap.js")).default(
						Prefix,
					),

					...(await import("../Exclude/Node.js")).default(Prefix),

					// LAND-EXCLUDE: telemetry / external-network /
					// Chromium IPC dead-code strips ARE INTENTIONALLY
					// COMMENTED OUT.
					//
					// Excluding the files at the entry-point planner
					// stage drops them from `Output/Target/` entirely,
					// but the gulp-only consumers (`workbench.desktop.
					// main.js`, `workbench.web.main.js`, `workbench.
					// common.main.js`) carry STATIC `import './X'`
					// references to the excluded paths. Rollup follows
					// these imports during the bundled-Vite walk and
					// fails to resolve, blocking every `*-bundled`
					// profile; the runtime, non-bundled path 404s on
					// the same imports.
					//
					// Behaviour stripping happens through Rest's
					// `Substitute::Contract` (six service contracts)
					// and `Disable` (`DisableUnusedServices`), which
					// replace the file BODIES with no-op shims so the
					// IMPORT continues to resolve while the runtime
					// effect is neutralised. Vite/Rollup tree-shakes any
					// reachable-but-unused exports from the final
					// bundled chunk; the unbundled runtime path serves
					// the no-op'd files from `Static/Application/`.
					//
					// Re-enable a list ONLY if you also add the
					// matching contract or disable selection in Rest
					// AND patch every consumer that statically imports
					// a path inside it. The previous "exclude +
					// tree-shake" shortcut is incompatible with the
					// bundled-workbench static-import chain.
					//
					// ...(await import("../Exclude/Telemetry.js"))
					//     .default(Prefix),
					// ...(await import("../Exclude/Network.js"))
					//     .default(Prefix),
					// ...(await import("../Exclude/Chromium/IPC.js"))
					//     .default(Prefix),

					"tsec.exemptions.json",

					"cgmanifest.json",
				],
			),

			platform: "browser",

			plugins: [
				{
					name: "Declaration",
					setup({ onEnd }) {
						switch (true) {
							case On === true:
								onEnd(async () => {
									await (
										await import("@playform/build/Target/Function/Exec.js")
									).default(
										`Build '../../Dependency/Microsoft/Dependency/Editor/src/**/*.d.ts' \
											--ESBuild Configuration/ESBuild/${Dependency}/Declaration.js \
											--TypeScript Configuration/tsconfig/${Dependency}/tsconfig.Declaration.json`,
									);
								});

								break;

							default:
								break;
						}
					},
				},

				// Rest compiles the TypeScript tree once per project root and
				// serves every module from that tree, instead of esbuild
				// compiling each file through its own loader. `Compiler=Rest`
				// enables it - the build sets that by default - and a Rest
				// failure fails the build rather than silently falling back to
				// a compiler the artifact was not built with.
				...((Rest) => (Rest === null ? [] : [Rest]))(
					(
						// This config compiles to
						// Configuration/ESBuild/Microsoft/<Name>.js and the
						// plugin to Configuration/ESBuild/Rest/Plugin.js, so
						// the import is one level UP and then into Rest.
						// Getting this wrong is not cosmetic: a failed
						// dynamic import throws, the whole asset Build dies,
						// and the script still exits 0 with a tree that has
						// no CSS at all.
						await import("../Rest/Plugin.js")
					).createRestPluginIfEnabled(),
				),
			],
		},
	);
