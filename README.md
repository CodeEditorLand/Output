# Output

<table>
	<tr>
		<td>
			<a href="https://GitHub.Com/CodeEditorLand/Output" target="_blank">
				<picture>
					<source media="(prefers-color-scheme: dark)" srcset="https://img.shields.io/github/last-commit/CodeEditorLand/Output?label=Update&color=black&labelColor=black&logoColor=white&logoWidth=0" />
					<source media="(prefers-color-scheme: light)" srcset="https://img.shields.io/github/last-commit/CodeEditorLand/Output?label=Update&color=white&labelColor=white&logoColor=black&logoWidth=0" />
					<img src="https://img.shields.io/github/last-commit/CodeEditorLand/Output?label=Update&color=black&labelColor=black&logoColor=white&logoWidth=0" alt="Update" title="Update" />
				</picture>
			</a>
			<br />
			<a href="https://GitHub.Com/CodeEditorLand/Output" target="_blank">
				<picture>
					<source media="(prefers-color-scheme: dark)" srcset="https://img.shields.io/github/issues/CodeEditorLand/Output?label=Issue&color=black&labelColor=black&logoColor=white&logoWidth=0" />
					<source media="(prefers-color-scheme: light)" srcset="https://img.shields.io/github/issues/CodeEditorLand/Output?label=Issue&color=white&labelColor=white&logoColor=black&logoWidth=0" />
					<img src="https://img.shields.io/github/issues/CodeEditorLand/Output?label=Issue&color=black&labelColor=black&logoColor=white&logoWidth=0" alt="Issue" title="Issue" />
				</picture>
			</a>
		</td>
		<td>
			<a href="https://github.com/CodeEditorLand/Output" target="_blank">
				<picture>
					<source media="(prefers-color-scheme: dark)" srcset="https://img.shields.io/github/stars/CodeEditorLand/Output?style=flat&label=Star&logo=github&color=black&labelColor=black&logoColor=white&logoWidth=0" />
					<source media="(prefers-color-scheme: light)" srcset="https://img.shields.io/github/stars/CodeEditorLand/Output?style=flat&label=Star&logo=github&color=white&labelColor=white&logoColor=black&logoWidth=0" />
					<img src="https://img.shields.io/github/stars/CodeEditorLand/Output?style=flat&label=Star&logo=github&color=black&labelColor=black&logoColor=white&logoWidth=0" alt="Star" title="Star" />
				</picture>
			</a>
			<br />
			<a href="https://GitHub.Com/CodeEditorLand/Output" target="_blank">
				<picture>
					<source media="(prefers-color-scheme: dark)" srcset="https://img.shields.io/github/downloads/CodeEditorLand/Output/total?label=Download&color=black&labelColor=black&logoColor=white&logoWidth=0" />
					<source media="(prefers-color-scheme: light)" srcset="https://img.shields.io/github/downloads/CodeEditorLand/Output/total?label=Download&color=white&labelColor=white&logoColor=black&logoWidth=0" />
					<img src="https://img.shields.io/github/downloads/CodeEditorLand/Output/total?label=Download&color=black&labelColor=black&logoColor=white&logoWidth=0" alt="Download" title="Download" />
				</picture>
			</a>
		</td>
	</tr>
</table>

The build entry point for Land - one script, one verb.

> `Output` used to be the build system. It is now a driver: it declares which
> product is being built and hands the work to `Rest`, which owns every
> derivation. What remains here is the invocation, not the pipeline.

_«Compile once, ship anywhere. The build is part of the source, not the
environment.»_

[![License: CC0-1.0](https://img.shields.io/badge/License-CC0_1.0-lightgrey.svg)](https://github.com/CodeEditorLand/Output/tree/Current/LICENSE)
[![NPM Version](https://img.shields.io/npm/v/@codeeditorland/output.svg)](https://www.npmjs.com/package/@codeeditorland/output)
[![Rest Compiler](https://img.shields.io/badge/Rest-OXC-orange.svg)](https://oxc.rs/)

**[`Output` NPM Package](https://www.npmjs.com/package/@codeeditorland/output)**

---

## Overview 📋

**Output** is the build entry point for the **Land** editor. It declares which
product is being built and hands the work to **Rest** 🌊. One command produces
the compiled `VS Code` workbench and extension host tree that **Sky** and
**Mountain** ship.

That tree is what users run: the workbench UI, built-in extensions, product
metadata and stylesheets. Every consumer reads the same tree, so the editor and
its extensions come from one declared pipeline.

```sh
sh Source/prepublishOnly.sh
```

That is the whole build. The script reads `RestBinary` and `Product`, checks the
binary exists, and execs `Rest server`. Everything the build does happens inside
that verb:

- compile the dependency's `TypeScript` from source (`OXC`)
- carry the non-`TypeScript` half from the same `src` - stylesheets, media, the
  vendored `.js` that no `.ts` sibling shadows
- strip the CSS imports the stylesheet bundle replaces
- generate `nls.messages.js` and the single stylesheet bundle
- derive `extensions.manifest.json`
- place the product layout - built-in extensions, product descriptor, `serve.js`

`Source/prepublishOnly.sh` carries the full accounting of what it sequences and
what each retired step became. This README does not restate it: a second
description of one pipeline is how the two drift apart.

```mermaid
graph LR
    classDef driver fill:#2c2c2c,stroke:#888,stroke-width:2px,color:#f0f0f0;
    classDef deriver fill:#ffeecc,stroke:#e67e22,stroke-width:2px,color:#4a2000;
    classDef consumer fill:#f0d0ff,stroke:#9b59b6,stroke-width:1px,color:#2c0050;

    DRV["Output/Source/prepublishOnly.sh<br/>sets Product, execs Rest"]:::driver
    REST["Rest server<br/>compile · carry · strip · generate · place"]:::deriver
    TREE["Rest/Target/Microsoft/VSCode<br/>the product tree"]:::deriver
    SKY["Sky<br/>reads the tree through the package"]:::consumer
    MTN["Mountain<br/>maps the tree into app resources"]:::consumer

    DRV --> REST
    REST --> TREE
    TREE --> SKY
    TREE --> MTN
```

---

## What is here 🧩

| Path                       | What it is                                                       |
| -------------------------- | ---------------------------------------------------------------- |
| `Source/prepublishOnly.sh` | The driver. Reads `RestBinary` and `Product`; nothing else.      |
| `package.json`             | One script, `prepublishOnly`; depends on `@codeeditorland/rest`. |

`Source/` holds that one file. There is no `Configuration/`, `Plugin/`,
`ESBuild/`, `Apply/`, `Service/`, `Asset/`, or `tsconfig/` - all retired, and
the table below says where each part went.

```text
Output/
+-- Source/
|   `-- prepublishOnly.sh       # The driver: Product + exec Rest server.
+-- Target/                     # Left from retired runs; not read.
+-- CHANGELOG.md                # Release history.
`-- package.json
```

---

## The tree 🏗️

`Rest server` writes `../Rest/Target/Microsoft/VSCode` - the product path, kept
inside `Rest`'s package. Consumers resolve it through `@codeeditorland/rest`;
nothing reads a path under `Output/Target`.

The one-way rule governs what `Rest` may read - only the pinned upstream source
(`Dependency/Microsoft/Dependency/Editor`) and the workspace `node_modules`,
never a sibling Element's state - not where the derived tree physically sits.

---

## Where the retired parts went 🔌

Each part has an owner, and none of them is this directory.

| Was                                         | Is                                                                                                                                                            |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Plugin/Transform/*` (26 stages)            | `Rest`'s mechanisms - `Inject`, `Patch`, `Replace`, `Rewrite`, `Strip`, `Expose`, `Configure`, `Disable`, `Hoist`, `Sequential`, `StaticBlock`, `Substitute`  |
| `Plugin/Copy/*`, `Apply/*`                  | `Rest server`'s own sequencing                                                                                                                                |
| `ESBuild/*`, `Source/Run.sh`                | Nothing. The esbuild dev runner is retired; `Rest watch` is the dev loop                                                                                      |
| `Source/Polyfill/*` (renderer shims)        | `Sky/Source/Function/Polyfill/` - the page `Sky` builds executes them                                                                                         |
| `Source/Service/Tauri/*`                    | `Wind/Source/Service/` - `TauriMainProcessService`, `MistWebSocketTransport`                                                                                  |
| `Source/Service/CEL/*` (shim tier)          | Unported. The only copy is history: `git show f11b361ab^:<path>` in this repo, 20 files                                                                       |
| `Plugin/Transform/Instrument/VSCode/Git.ts` | Deleted. A replacement is a `Rest` mutation anchoring on AST nodes (`function activate`, the call to `createModel`), not on verbatim lines of a compiled emit |
| `Source/Asset/Style/*/GPU/Layer.css`        | Deleted. Content, not mechanism - a `Rest` injection body if the GPU layers are ever wanted                                                                   |
| `Source/tsconfig/*`                         | Deleted. `Rest` derives the compile configuration it needs from the source it reads                                                                           |

---

## Configuration ⚙️

| Variable     | Default                   | Description                                                                |
| ------------ | ------------------------- | -------------------------------------------------------------------------- |
| `RestBinary` | `../../Target/debug/Rest` | The executable to run; `Rest` is not installed on `PATH`.                  |
| `Product`    | `Server`                  | Which product to derive. `Server` (node serves the tree), `Static`, `IPC`. |

The script refuses to run without an executable and names the command that
produces one (`cargo build -p Rest`).

---

## Getting Started 🚀

### Prerequisites 📦

- **Rust** toolchain, for `cargo build -p Rest`
- **pnpm**, for the workspace

### Build 📦

```sh
# from Element/Output
cargo build -p Rest
sh Source/prepublishOnly.sh
```

Or through the package script:

```sh
npm run prepublishOnly
```

### Troubleshooting 🔬

**No executable at the configured path:**

```sh
cargo build -p Rest
```

or point the driver at one you have:

```sh
RestBinary=/usr/local/bin/Rest sh Source/prepublishOnly.sh
```

---

## Security 🛡️

| Layer                     | Mechanism                                                                                                                      |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| **Deterministic Outputs** | The tree is a function of declared inputs - same inputs, same bytes                                                            |
| **One Deriver**           | One component reads the source and writes the tree, so "why is the tree like this" has one answer                              |
| **One-Way Reads**         | `Rest` reads the pinned upstream source and the workspace `node_modules`; never a sibling Element's state                      |
| **No Post-Processing**    | Nothing is emitted and then removed. A file is absent because no product entry reaches it, not because a later step deleted it |

---

## Compatibility 🔌

| Target     | Integration                                                                                                    |
| ---------- | -------------------------------------------------------------------------------------------------------------- |
| `Rest`     | The deriver. `Output` invokes `Rest server`.                                                                   |
| `Sky`      | Reads the tree through `@codeeditorland/rest`; bundles its own shell.                                          |
| `Mountain` | Maps the tree into app resources at package time.                                                              |
| `Wind`     | Still imports `VS Code` types from `@codeeditorland/output`; those imports retire with `Wind`'s own reduction. |

---

## License 📖

This project is released into the public domain under the Creative Commons CC0
Universal license. You are free to:

- use this work
- modify this work
- distribute this work
- build upon this work for any purpose, without any restrictions

For the full legal text, see the
[`LICENSE`](https://github.com/CodeEditorLand/Output/tree/Current/LICENSE) file.

---

## Changelog 📖

Stay updated with our progress. See
[`CHANGELOG.md`](https://github.com/CodeEditorLand/Output/tree/Current/CHANGELOG.md)
for a history of changes.

---

## Funding & Acknowledgements 📖

`Land` is proud to be an open-source endeavor. Our journey is significantly
supported by the organizations and projects that believe in the future of
open-source software.

This project is funded through
[NGI0 Commons Fund](https://NLnet.NL/commonsfund), a fund established by
[NLnet](https://NLnet.NL) with financial support from the European Commission's
[Next Generation Internet](https://ngi.eu) program. Learn more at the
[NLnet project page](https://NLnet.NL/project/Land).

<table>
	<thead>
		<tr>
			<th align="left">
				<strong>
					Land
				</strong>
			</th>
			<th align="left">
				<strong>
					PlayForm
				</strong>
			</th>
			<th align="left">
				<strong>
					NLnet
				</strong>
			</th>
			<th align="left">
				<strong>
					NGI0 Commons Fund
				</strong>
			</th>
		</tr>
	</thead>
	<tbody>
		<tr>
			<td align="left" valign="middle">
				<a href="https://editor.land">
					<img width="60" src="https://raw.githubusercontent.com/CodeEditorLand/Asset/refs/heads/Current/Logo/Land.svg" alt="Land" />
				</a>
			</td>
			<td align="left" valign="middle">
				<a href="https://PlayForm.Cloud">
					<img width="76" src="https://raw.githubusercontent.com/PlayForm/Asset/refs/heads/Current/Logo/PlayForm.svg" alt="PlayForm" />
				</a>
			</td>
			<td align="left" valign="middle">
				<a href="https://NLnet.NL">
					<img width="240" src="https://NLnet.NL/logo/banner.svg" alt="NLnet" />
				</a>
			</td>
			<td align="left" valign="middle">
				<a href="https://NLnet.NL/commonsfund">
					<img width="240" src="https://NLnet.NL/image/logos/NGI0CommonsFund_tag_black_mono.svg" alt="NGI0 Commons Fund" />
				</a>
			</td>
		</tr>
	</tbody>
</table>

---

## Related Documentation 📖

- [Architecture Overview](https://Editor.Land/Doc/architecture) - `Land` system
  architecture
- [Rest](https://github.com/CodeEditorLand/Rest) - `Rust`/`OXC` compiler and the
  deriver of the product tree
- [Cocoon](https://github.com/CodeEditorLand/Cocoon) - `Node.js` extension host
- [Sky](https://github.com/CodeEditorLand/Sky) - Workbench shell
- [Wind](https://github.com/CodeEditorLand/Wind) - Build tooling and utilities
- [CHANGELOG.md](https://github.com/CodeEditorLand/Output/tree/Current/CHANGELOG.md) -
  Release history for `Output`

---

**Project Maintainers:** Source Open
([Source/Open@Editor.Land](mailto:Source/Open@Editor.Land)) |
[GitHub Repository](https://github.com/CodeEditorLand/Output) |
[Report an Issue](https://github.com/CodeEditorLand/Output/issues)
