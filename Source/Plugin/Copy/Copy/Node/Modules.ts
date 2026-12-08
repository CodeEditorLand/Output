/**
 * Step 11: Copy the VS Code runtime `node_modules` dependencies the browser
 * workbench loads at `/Static/Application/node_modules/<pkg>/…`:
 *
 *   @xterm/xterm, @xterm/addon-clipboard, @xterm/addon-image,
 *   @xterm/addon-ligatures, @xterm/addon-search, @xterm/addon-serialize,
 *   @xterm/addon-unicode11, @xterm/addon-webgl,
 *   @vscode/vscode-languagedetection, vscode-textmate, vscode-oniguruma
 *
 * Each package is tried in order: local `node_modules` first, Dependency
 * `node_modules` fallback. This mirrors Sky's Step 11.
 */

import { join } from "node:path";

import type { CopyPlugin } from "../../../Type.js";

export interface CopyNodeModulesInput {
	readonly LocalRoot: string;

	readonly DependencyRoot: string;

	readonly Destination: string;

	readonly Packages?: ReadonlyArray<string>;
}

export const DefaultPackages = [
	"@xterm/xterm",

	"@xterm/addon-clipboard",

	"@xterm/addon-image",

	"@xterm/addon-ligatures",

	"@xterm/addon-search",

	"@xterm/addon-serialize",

	"@xterm/addon-unicode11",

	"@xterm/addon-webgl",

	"@vscode/vscode-languagedetection",

	"vscode-textmate",

	"vscode-oniguruma",
] as const;

export const CopyNodeModules = ({
	LocalRoot,
	DependencyRoot,
	Destination,
	Packages = DefaultPackages,
}: CopyNodeModulesInput): CopyPlugin => ({
	Kind: "Copy",

	Name: "CopyNodeModules",

	Entries: Packages.map((Package) => ({
		From: [join(LocalRoot, Package), join(DependencyRoot, Package)],
		To: join(Destination, Package),
		Recursive: true,
		Force: true,
	})),

	// Every package listed here is required by the workbench at runtime. The
	// `From` candidate list resolves to whichever directory happens to exist,
	// which is the existence-based selection D79 forbids - the real fix is a
	// resolved package identity from the lockfile. Until then, a package that
	// resolves nowhere must fail the build rather than ship a workbench whose
	// terminal, syntax highlighting or language detection is silently absent.
	Required: true,
});

export default CopyNodeModules;
