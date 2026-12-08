/**
 * @module Plugin/Substitute/Type
 * @description
 * The shape one module substitution has: the original module identity, the
 * provider that replaces it, the export bindings between them, and whether the
 * default export is forwarded.
 *
 * The relative specifier is deliberately absent. It is a consequence of the two
 * module locations, and declaring it here as well would be the duplication this
 * contract exists to remove.
 *
 * @category Substitution
 */

/**
 * One exported name, before and after the substitution.
 */
export type ExportBinding = Readonly<{
	/** The name the upstream module exports. */
	Original: string;

	/** The name the provider module exports. */
	Replacement: string;
}>;

/**
 * One selected module substitution.
 */
export type Substitution = Readonly<{
	/** The substitution's identity, for a receipt. */
	Identity: string;

	/** The upstream module being replaced, as a path inside the module root. */
	OriginalModule: string;

	/** The provider module, as a path inside the module root. */
	ProviderModule: string;

	/** The exports the original module must keep. */
	Exports: readonly ExportBinding[];

	/** Whether `default` is forwarded as well. */
	IncludeDefault: boolean;
}>;

/**
 * The result of materialising one substitution.
 */
export type Materialization =
	| Readonly<{
			/** The module was produced. */
			Kind: "Ok";

			/** The relative specifier the module imports from. */
			Specifier: string;

			/** The deterministic ESM text. */
			Source: string;
	  }>
	| Readonly<{
			/** The module was refused. */
			Kind: "Refused";

			/** Why, in the contract's own vocabulary. */
			Reason: string;
	  }>;
