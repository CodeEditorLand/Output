/**
 * Step 7b: Replace `SharedProcessService` with a TauriMainProcessService-
 * backed shim.
 *
 * The Extensions sidebar queries
 * `sharedProcessService.getChannel('extensions')` via
 * ExtensionManagementChannelClient. Land has no Electron shared process, so
 * the shipped SharedProcessService hangs on `acquirePort(...)` forever and the
 * `@builtin` sidebar stays empty even when Mountain has scanned 94
 * extensions. Routing `getChannel` through TauriMainProcessService hits the
 * same ChannelRouteMap that backs the main process so `extensions` resolves
 * to Mountain's `extensions:*` handlers directly.
 *
 * The replacement class lives in `Element/Output/Source/Service/
 * CEL/Shared/Process/Service.ts` and is dropped next to TauriMainProcessService
 * at `vs/platform/ipc/electron-browser/CELSharedProcessService.js` by
 * `Apply/Pipeline.ts` BEFORE this transform runs. The original module body
 * is reduced to a re-export so every call site that imported
 * `SharedProcessService` from the workbench services path keeps working.
 *
 * The contract is declared here; the re-export text and its relative specifier
 * are produced by `Substitute/Materialize` from the two module identities.
 */

import { Materialize } from "../../../Substitute/Materialize.js";
import type { Substitution } from "../../../Substitute/Type.js";
import type { TransformPlugin } from "../../../Type.js";

const Marker =
	"workbench/services/sharedProcess/electron-browser/sharedProcessService.js".replaceAll(
		"/",

		"\\/",
	);

const PathRegex = new RegExp(`${Marker}$`);

const Contract: Substitution = {
	Identity: "Output.SharedProcessService",

	OriginalModule:
		"vs/workbench/services/sharedProcess/electron-browser/sharedProcessService.js",

	ProviderModule:
		"vs/platform/ipc/electron-browser/CELSharedProcessService.js",

	Exports: [
		{
			Original: "SharedProcessService",

			Replacement: "SharedProcessService",
		},
	],

	IncludeDefault: true,
};

const Plugin: TransformPlugin = {
	Kind: "Transform",

	Name: "ReplaceSharedProcess",

	Enabled: () => process.env["Electron"] === "true",

	Match: ({ Path }) => PathRegex.test(Path),

	Transform() {
		const Each = Materialize(Contract);

		if (Each.Kind === "Refused") {
			throw new Error(`ReplaceSharedProcess: ${Each.Reason}`);
		}

		// Always overwrite - the upstream body is not reusable under Tauri.
		return { Kind: "Rewrite", Source: Each.Source };
	},
};

export default Plugin;
