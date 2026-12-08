/**
 * @module Plugin/Substitute/Fixture
 * @description
 * The two substitution contracts that exist today, written as data. They are
 * the materializer's first input and its witness: the expected text of each is
 * the text the current replacement plugins emit by hand.
 *
 * This is a fixture, not an inventory. The durable authority is Maintain's
 * derived knowledge; when that exists, this file is deleted rather than
 * extended.
 *
 * @category Substitution
 */

import type { Substitution } from "./Type.js";

/**
 * `ElectronIPCMainProcessService` replaced by the Tauri provider placed beside
 * it.
 */
export const ElectronIPC: Substitution = {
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

/**
 * `SharedProcessService` replaced by the CEL provider placed under the platform
 * ipc tree.
 */
export const SharedProcess: Substitution = {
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

/**
 * Every contract this fixture states.
 */
export const All: readonly Substitution[] = [ElectronIPC, SharedProcess];
