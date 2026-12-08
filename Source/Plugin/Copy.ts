/**
 * Plugin/Copy - tier-fallback copy helper shared by every CopyPlugin.
 *
 * Mirrors the pattern Sky's Step 1b used inline: try each candidate in order,
 * stop at the first one that exists. Returns the resolved source (or null if
 * none matched) so the caller can emit telemetry / warnings.
 */

import { constants } from "node:fs";
import { copyFile, cp, mkdir, stat, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

/**
 * Marker prefix used by `StubUnpublishedAddons` to inline a body into a
 * `From` slot instead of pointing at a file on disk. Duplicated here (and
 * not imported from the plugin) because `Copy.ts` sits at a lower layer
 * than the plugins themselves - the plugin depends on the helper, not the
 * other way round.
 */
const DataPrefix = "data:text/javascript,";

export interface CopyCandidate {
	readonly From: string;

	readonly To: string;

	readonly Recursive?: boolean;

	readonly Force?: boolean;
}

export interface CopyOutcome {
	readonly Resolved: CopyCandidate | null;

	readonly Error?: string;
}

const Exists = async (Path: string): Promise<boolean> => {
	try {
		await stat(Path);

		return true;
	} catch {
		return false;
	}
};

/**
 * Whether a destination needs the copy: different size, older, or absent.
 * Directories always need it so the walk descends into them. This is
 * `rsync --quick` semantics, not `--update` - sound for a tree whose mtimes
 * move forward when it is regenerated, and deliberately not a claim that
 * timestamp comparison is sufficient after a rollback. Content-addressed
 * realization replaces it when the artifact graph owns the decision.
 *
 * It is shaped as `fs.cp`'s `filter` predicate (true means copy) so a
 * consumer copying a tree outside the plugin path - Sky's built-in extension
 * step - passes it directly instead of keeping a second copy of the rule.
 */
export const NeedsCopy = async (
	Source: string,

	Destination: string,
): Promise<boolean> => {
	const SourceStat = await stat(Source);

	if (SourceStat.isDirectory()) return true;

	const DestinationStat = await stat(Destination).catch(() => null);

	if (DestinationStat === null) return true;

	return (
		DestinationStat.size !== SourceStat.size ||
		DestinationStat.mtimeMs < SourceStat.mtimeMs
	);
};

export const CopyFirstAvailable = async (
	Candidates: ReadonlyArray<CopyCandidate>,
): Promise<CopyOutcome> => {
	for (const Candidate of Candidates) {
		// Inline-body branch: `From` holds the literal file body prefixed
		// by `data:text/javascript,`. Used by StubUnpublishedAddons to
		// synthesise a module whose source tree does not yet exist on
		// disk (the upstream npm package is unpublished). Tested before
		// the filesystem existence check so the `Exists` call is
		// skipped.
		if (Candidate.From.startsWith(DataPrefix)) {
			try {
				await mkdir(dirname(Candidate.To), { recursive: true });

				await writeFile(
					Candidate.To,

					Candidate.From.slice(DataPrefix.length),

					"utf-8",
				);

				return { Resolved: Candidate };
			} catch (Error) {
				return {
					Resolved: null,

					Error:
						Error instanceof globalThis.Error
							? Error.message
							: String(Error),
				};
			}
		}

		if (!(await Exists(Candidate.From))) continue;

		try {
			// Ensure parent dir so `copyFile` doesn't fail on fresh trees.
			await mkdir(dirname(Candidate.To), { recursive: true });

			if (Candidate.Recursive) {
				// `fs.cp` has no "update" mode, so an unconditional recursive
				// copy re-writes every file on every build. For the VS Code
				// tree that is ~18,000 files, and on this volume it runs at
				// roughly 100 files/s - minutes per build, plus an FSEvents
				// storm. The filter keeps the copy incremental: a destination
				// that already matches the source by size and mtime is left
				// alone, a changed or missing one is copied as before.
				// Directories always pass so the walk continues into them.
				await cp(Candidate.From, Candidate.To, {
					recursive: true,
					force: Candidate.Force ?? true,
					filter: NeedsCopy,
					// Clone blocks instead of duplicating them (APFS copy-on-write
					// on macOS). The same VS Code tree is realized four times -
					// Output, Sky, Mountain's debug dir, the app bundle - and a
					// clone makes the extra realizations cost references rather
					// than bytes, while diverging on first write so a consumer
					// that transforms its tree still cannot corrupt the source.
					mode: constants.COPYFILE_FICLONE,
				});
			} else {
				await copyFile(Candidate.From, Candidate.To);
			}

			return { Resolved: Candidate };
		} catch (Error) {
			return {
				Resolved: null,

				Error:
					Error instanceof globalThis.Error
						? Error.message
						: String(Error),
			};
		}
	}

	return { Resolved: null };
};

export default CopyFirstAvailable;
