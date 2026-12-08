/**
 * Step 7: Replace `ElectronIPCMainProcessService` with a TauriMainProcess-
 * backed re-export when the Electron tier is active.
 *
 * The compiled service module from Output is copied in-place next to the VS
 * Code source, then `mainProcessService.js` is reduced to a one-line ESM
 * re-export. This avoids inlining esbuild helpers (`__defProp` / `__name`)
 * or regex-stripping imports - the compiled TauriMainProcessService already
 * carries its own helpers.
 *
 * The contract is declared here; the re-export text and its relative specifier
 * are produced by `Substitute/Materialize` from the two module identities, so
 * the path cannot drift from the placement.
 *
 * Unlike the inline Sky version, the source file lookup (Output first, Wind
 * fallback) happens **outside** the transform. The caller (Sky's config)
 * does the lookup once, copies the service, then runs this transform.
 */

import { Materialize } from "../../../../Substitute/Materialize.js";
import type { Substitution } from "../../../../Substitute/Type.js";
import type { TransformPlugin } from "../../../../Type.js";

const Marker = "platform/ipc/electron-browser/mainProcessService.js".replaceAll(
	"/",

	"\\/",
);

const PathRegex = new RegExp(`${Marker}$`);

const Contract: Substitution = {
	Identity: "Output.ElectronIPCMainProcessService",

	OriginalModule: "vs/platform/ipc/electron-browser/mainProcessService.js",

	ProviderModule:
		"vs/platform/ipc/electron-browser/TauriMainProcessService.js",

	Exports: [
		{
			Original: "ElectronIPCMainProcessService",

			Replacement: "TauriMainProcessService",
		},
	],

	IncludeDefault: false,
};

const Plugin: TransformPlugin = {
	Kind: "Transform",

	Name: "ReplaceElectronIPCService",

	Enabled: () => process.env["Electron"] === "true",

	Match: ({ Path }) => PathRegex.test(Path),

	Transform() {
		const Each = Materialize(Contract);

		if (Each.Kind === "Refused") {
			throw new Error(`ReplaceElectronIPCService: ${Each.Reason}`);
		}

		// Always overwrite - the upstream body is not reusable under Tauri.
		return { Kind: "Rewrite", Source: Each.Source };
	},
};

export default Plugin;
