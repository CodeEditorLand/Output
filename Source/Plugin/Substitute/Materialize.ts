/**
 * @module Plugin/Substitute/Materialize
 * @description
 * Turns one selected substitution into the re-export module that replaces the
 * upstream file. The relative specifier is computed from the two module
 * identities, so it cannot drift from the placement.
 *
 * Determinism: the same substitution produces the same bytes. No timestamp, no
 * environment, no directory listing.
 *
 * @category Substitution
 */

import type { Materialization, Substitution } from "./Type.js";

/**
 * Split a module identity into path segments.
 */
const Segments = (Module: string): string[] =>
	Module.replaceAll("\\", "/")
		.split("/")
		.filter((Each) => Each.length > 0 && Each !== ".");

/**
 * The relative ESM specifier from the original module to the provider module.
 *
 * Returns `null` when the provider is not reachable from the original module
 * without leaving the module root, which is a placement error rather than a
 * path to render.
 */
export const Specifier = (
	OriginalModule: string,

	ProviderModule: string,
): string | null => {
	const From = Segments(OriginalModule).slice(0, -1);

	const To = Segments(ProviderModule);

	if (From.length === 0 || To.length === 0) return null;

	let Shared = 0;

	while (
		Shared < From.length &&
		Shared < To.length - 1 &&
		From[Shared] === To[Shared]
	) {
		Shared += 1;
	}

	const Up = From.length - Shared;

	// Leaving the root means the placement is outside the module tree.
	if (Up > From.length - 1) return null;

	const Down = To.slice(Shared);

	const Relative = [...Array<string>(Up).fill(".."), ...Down].join("/");

	return Relative.startsWith(".") ? Relative : `./${Relative}`;
};

/**
 * The ESM text that replaces one upstream module.
 */
export const Source = (Each: Substitution, Specifier: string): string => {
	const Lines = Each.Exports.map(({ Original, Replacement }) =>
		Replacement === Original
			? `\t${Original},`
			: `\t${Replacement} as ${Original},`,
	);

	let Text = "";

	if (Lines.length > 0) {
		Text += `export {\n${Lines.join("\n")}\n} from "${Specifier}";\n`;
	}

	if (Each.IncludeDefault) {
		Text += `export { default } from "${Specifier}";\n`;
	}

	return Text;
};

/**
 * Materialise one substitution, or refuse it with the reason.
 */
export const Materialize = (Each: Substitution): Materialization => {
	if (Each.OriginalModule.length === 0 || Each.ProviderModule.length === 0) {
		return {
			Kind: "Refused",

			Reason: "a substitution needs both an original module and a provider",
		};
	}

	if (Each.Exports.length === 0 && !Each.IncludeDefault) {
		return {
			Kind: "Refused",

			Reason: "a substitution with no exports would erase the module",
		};
	}

	const Relative = Specifier(Each.OriginalModule, Each.ProviderModule);

	if (Relative === null) {
		return {
			Kind: "Refused",

			Reason: "the provider is not reachable from the original module's root",
		};
	}

	return {
		Kind: "Ok",

		Specifier: Relative,

		Source: Source(Each, Relative),
	};
};
