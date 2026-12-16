/**
 * @module Output Exclude Rules Tests
 * @description
 * Pins the esbuild exclusion lists the Output build hands to the bundler:
 * NLS stays, node-only trees go, the native common surface stays, and the
 * test/fixture trees are excluded.
 */

import { describe, expect, it } from "vitest";

import NLS from "../Source/ESBuild/Exclude/NLS.js";
import NodeExclude from "../Source/ESBuild/Exclude/Node.js";
import TestExclude from "../Source/ESBuild/Exclude/Test.js";
import Workbench from "../Source/ESBuild/Exclude/Workbench.js";

const Prefix = "vs";

describe("Output exclude rules", () => {
	it("keeps NLS files by default", () => {
		expect(NLS(Prefix)).toEqual([]);
	});

	it("excludes node-only directories but keeps native common", () => {
		const Rules = NodeExclude(Prefix);

		expect(Rules).toContain(`${Prefix}/base/node/*`);

		expect(Rules).toContain(`${Prefix}/platform/native/electron-main/*`);

		expect(Rules).toContain(`${Prefix}/platform/native/node/*`);

		expect(
			Rules.some((Each) => Each.includes("platform/native/common")),
		).toBe(false);
	});

	it("excludes test trees and fixtures", () => {
		const Rules = TestExclude(Prefix);

		expect(Rules).toContain(`${Prefix}/base/test`);

		expect(Rules).toContain(`${Prefix}/base/test/**`);

		expect(Rules).toContain("**/test/**");

		expect(Rules).toContain("**/fixtures/**");

		expect(Rules).toContain("**/examples/**");
	});

	it("keeps workbench contributions except the terminal readme", () => {
		const Rules = Workbench(Prefix);

		expect(Rules).toContain(
			`${Prefix}/workbench/contrib/terminalContrib/README.md`,
		);

		expect(Rules).toContain(
			`${Prefix}/code/browser/workbench/workbench.html`,
		);
	});
});
