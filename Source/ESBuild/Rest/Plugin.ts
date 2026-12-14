/**
 * RestPlugin.ts - esbuild plugin that invokes the Rest compiler
 *
 * Compiles a TypeScript project **once per root** and serves each module from
 * the resulting tree, instead of spawning Rest once per file into two temporary
 * directories.
 *
 * Why: Rest compiles one file in ~0.6 ms and takes ~8 ms to start, so a
 * per-module spawn makes the process the cost rather than the compiler. The
 * whole editor compiles in 5.9 s in one invocation and would take ~99 s one
 * process at a time.
 *
 * Two rules, both learned from the previous version:
 *
 * - **No silent fallback.** A Rest failure fails the build. Falling back to
 *   esbuild's loader produced artifacts the selected compiler never compiled,
 *   and said nothing about it.
 * - **One cache per project root**, a root being the nearest ancestor with a
 *   `tsconfig.json`. A file outside any root is left to esbuild, explicitly.
 *
 * Environment Variables:
 *   Compiler         - set to "Rest" to enable this plugin
 *   REST_BINARY_PATH - override the path to the Rest binary
 *   REST_OPTIONS     - additional command-line options for Rest
 *   REST_VERBOSE     - log the invocations
 *
 * @module ESBuild/Rest/Plugin
 */

import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

import type { OnLoadResult, Plugin } from "esbuild";

const __dirname = dirname(fileURLToPath(import.meta.url));

// Enable verbose logging if REST_VERBOSE is set
const REST_VERBOSE = process.env["REST_VERBOSE"] === "true";

// Check if Rest compiler should be used
const USE_REST_COMPILER = process.env["Compiler"]?.toLowerCase() === "rest";

// Rest binary path resolution: env override, then the known build locations.
const REST_BINARY_PATH =
	process.env["REST_BINARY_PATH"] ||
	(() => {
		const Candidates = [
			join(
				__dirname,

				"..",

				"..",

				"..",

				"Rest",

				"Target",

				"debug",

				"Rest",
			),

			join(
				__dirname,

				"..",

				"..",

				"..",

				"Rest",

				"Target",

				"release",

				"Rest",
			),

			join(__dirname, "..", "..", "..", "Rest", "bin", "Rest"),

			join(
				__dirname,

				"..",

				"..",

				"node_modules",

				"@codeeditorland",

				"rest",

				"bin",

				"rest",
			),

			// Global installation
			"rest",
		];

		for (const Each of Candidates) {
			if (existsSync(Each)) {
				if (REST_VERBOSE) {
					console.log("[Rest] Found binary at:", Each);
				}

				return Each;
			}
		}

		if (REST_VERBOSE) {
			console.log("[Rest] Falling back to 'rest' from PATH");
		}

		return "rest";
	})();

// Rest compiler options
const REST_OPTIONS = (process.env["REST_OPTIONS"] || "")
	.split(" ")
	.filter((Each) => Each.length > 0);

/** One compiled project root. */
interface Compiled {
	/** The directory the tree was compiled into. */
	Directory: string;

	/** Resolves when the compile finished, rejects when it failed. */
	Ready: Promise<void>;
}

/** The nearest ancestor of `File` that carries a `tsconfig.json`. */
function ProjectRoot(File: string): string | null {
	let Current = dirname(File);

	for (;;) {
		if (existsSync(join(Current, "tsconfig.json"))) {
			return Current;
		}

		const Parent = dirname(Current);

		if (Parent === Current) {
			return null;
		}

		Current = Parent;
	}
}

/** Compile one project root into a fresh temporary directory. */
function Compile(Root: string): Compiled {
	const Directory = mkdtempSync(join(tmpdir(), "rest-batch-"));

	const Args: string[] = [
		"compile",

		"--input",

		Root,

		"--output",

		Directory,

		// The whole tree in one invocation, compiled concurrently.
		"--Parallel",

		...REST_OPTIONS,
	];

	if (REST_VERBOSE) {
		console.log("[Rest] Executing:", REST_BINARY_PATH, Args.join(" "));
	}

	const Result = spawnSync(REST_BINARY_PATH, Args, {
		encoding: "utf8",

		stdio: ["pipe", "pipe", "pipe"],

		env: { ...process.env },
	});

	if (Result.error) {
		throw new Error(
			`[Rest] Could not run ${REST_BINARY_PATH}: ${Result.error.message}`,
		);
	}

	if (Result.status !== 0) {
		throw new Error(
			`[Rest] Compilation of ${Root} failed (exit code ${Result.status}):\n` +
				`${Result.stdout || ""}\n${Result.stderr || ""}`,
		);
	}

	if (REST_VERBOSE) {
		console.log("[Rest] Compiled:", Root, "->", Directory);
	}

	return { Directory, Ready: Promise.resolve() };
}

/**
 * Creates the Rest esbuild plugin
 *
 * @returns {Plugin} The esbuild plugin configuration
 */
export default function RestPlugin(): Plugin {
	const Compiled: Map<string, Compiled> = new Map();

	return {
		name: "rest",

		setup(Build) {
			// Only enable if Compiler=Rest is set
			if (!USE_REST_COMPILER) {
				return;
			}

			if (REST_VERBOSE) {
				console.log(
					"[Rest] Plugin activated - Binary path:",

					REST_BINARY_PATH,
				);
			}

			Build.onEnd(() => {
				// The compiled trees are scratch: a rebuild recreates them.
				for (const Each of Compiled.values()) {
					try {
						rmSync(Each.Directory, {
							recursive: true,
							force: true,
						});
					} catch {
						// A directory that will not remove is not a build failure.
					}
				}

				Compiled.clear();
			});

			// Intercept TypeScript files
			Build.onLoad(
				{ filter: /\.tsx?$/, namespace: "file" },

				async ({ path: File }): Promise<OnLoadResult | null> => {
					const Root = ProjectRoot(File);

					// Outside any project: not ours to compile, and saying so is
					// better than compiling the wrong tree.
					if (Root === null) {
						return null;
					}

					let Each = Compiled.get(Root);

					if (Each === undefined) {
						Each = Compile(Root);

						Compiled.set(Root, Each);
					}

					await Each.Ready;

					const Relative = relative(Root, File).split(sep).join("/");

					const Emitted = join(
						Each.Directory,

						Relative.replace(/\.tsx?$/, ".js"),
					);

					if (!existsSync(Emitted)) {
						// Rest reported success but produced no module for this
						// file: an incomplete artifact set, not a reason to fall
						// back to another compiler.
						throw new Error(
							`[Rest] No emitted module for ${File} at ${Emitted}.`,
						);
					}

					return {
						contents: readFileSync(Emitted, "utf8"),

						loader: "js",

						watchFiles: [File],
					};
				},
			);
		},
	};
}

/**
 * Check if Rest compiler is available and configured
 *
 * @returns {boolean} True if Rest compiler is enabled
 */
export function isRestEnabled(): boolean {
	return USE_REST_COMPILER;
}

/**
 * Get the Rest binary path
 *
 * @returns {string} The resolved binary path
 */
export function getRestBinaryPath(): string {
	return REST_BINARY_PATH;
}

/**
 * Create Rest plugin conditionally based on COMPILER environment variable
 *
 * @returns {Plugin | null} Rest plugin if enabled, null otherwise
 */
export function createRestPluginIfEnabled(): Plugin | null {
	return USE_REST_COMPILER ? RestPlugin() : null;
}
