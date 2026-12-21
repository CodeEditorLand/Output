import type { BuildOptions } from "esbuild";

export const Dependency = (await import("../../Output.js")).Dependency;

export const Merge = (await import("deepmerge-ts")).deepmergeCustom({
	mergeArrays: false,
});

/**
 * @module ESBuild
 *
 */
export default async (Current: BuildOptions): Promise<BuildOptions> =>
	Merge<[BuildOptions, BuildOptions]>(
		await (await import("../VSCode.js")).default(Current),

		{
			allowOverwrite: true,

			bundle: false,

			entryPoints: Current.entryPoints ?? [],

			loader: {
				".d.ts": "copy",
			},

			outbase: "../../Dependency/Microsoft/Dependency/Editor/src",

			plugins: [],

			tsconfig: `Configuration/tsconfig/${Dependency}/tsconfig.Declaration.json`,
		},
	);
