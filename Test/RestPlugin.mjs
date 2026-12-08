/**
 * RestPlugin harness.
 *
 * Drives the plugin's own logic - root detection, batch compile, output lookup,
 * refusal - through a fake esbuild build object, so nothing here depends on a
 * bundler. Run with:
 *
 *   node --experimental-strip-types Test/RestPlugin.mjs
 *
 * Two properties matter, and both have been wrong before:
 *
 * - a TypeScript file inside a project is served from Rest's compiled output;
 * - a TypeScript file **outside** any project returns null, so esbuild handles
 *   it rather than Rest compiling the wrong tree.
 *
 * A third, added after the previous plugin was found to fall back silently: a
 * missing module must throw, not return null.
 */

import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const Here = dirname(fileURLToPath(import.meta.url));

const Binary =
	process.env["REST_BINARY_PATH"] ||
	join(Here, "..", "..", "..", "Target", "debug", "Rest");

process.env["Compiler"] = "Rest";
process.env["REST_BINARY_PATH"] = Binary;

// The module reads `Compiler` at load time, so it is imported after the
// environment is set rather than at the top of the file.
const { createRestPluginIfEnabled } =
	await import("../Source/ESBuild/Rest/Plugin.ts");

/** A project with a tsconfig and one module. */
function Project() {
	const Root = mkdtempSync(join(tmpdir(), "rest-plugin-test-"));

	mkdirSync(join(Root, "src"));

	writeFileSync(
		join(Root, "tsconfig.json"),
		JSON.stringify({ compilerOptions: { target: "es2020" } }),
	);

	writeFileSync(
		join(Root, "src", "a.ts"),
		"export const Answer: number = 42;\n",
	);

	return Root;
}

/** A fake build that records the handlers the plugin registers. */
function Fake() {
	const Handlers = {};

	return {
		Handlers,

		Build: {
			initialOptions: {},

			onLoad: (_Options, Callback) => {
				Handlers.Load = Callback;
			},

			onEnd: (Callback) => {
				Handlers.End = Callback;
			},
		},
	};
}

function Assert(Condition, Message) {
	if (!Condition) {
		console.error("FAIL:", Message);

		process.exitCode = 1;

		return false;
	}

	return true;
}

const Plugin = createRestPluginIfEnabled();

if (Plugin === null) {
	console.error("FAIL: the plugin is null with Compiler=Rest");
	process.exit(1);
}

const { Handlers, Build } = Fake();

Plugin.setup(Build);

if (
	!Assert(
		typeof Handlers.Load === "function",
		"an onLoad handler is registered",
	)
) {
	process.exit(1);
}

// 1. Inside a project: served from Rest's output.
const Root = Project();

const Loaded = await Handlers.Load({ path: join(Root, "src", "a.ts") });

Assert(
	Loaded !== null && typeof Loaded.contents === "string",
	"a file inside the project is compiled",
);

Assert(
	typeof Loaded?.contents === "string" && Loaded.contents.includes("Answer"),
	"the served contents are the compiled module",
);

// 2. Outside any project: left to esbuild, deliberately.
const Loose = mkdtempSync(join(tmpdir(), "rest-plugin-loose-"));

writeFileSync(join(Loose, "b.ts"), "export const B = 1;\n");

const Outside = await Handlers.Load({ path: join(Loose, "b.ts") });

Assert(Outside === null, "a file outside any project is left to esbuild");

// 3. A missing module must throw rather than fall back.
process.env["Compiler"] = "Rest";

const Missing = await Handlers.Load({
	path: join(Root, "src", "does-not-exist.ts"),
})
	.then(() => null)
	.catch((Error) => Error);

Assert(
	Missing !== null,
	"a file Rest did not emit is an error, not a fallback",
);

if (process.exitCode === undefined) {
	console.log("ok: plugin harness passed");
}
