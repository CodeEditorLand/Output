#!/usr/bin/env bash

# The whole build, in one verb.
#
# Everything this script used to sequence now happens inside `Rest server`:
# compile the dependency's TypeScript from source, carry the non-TypeScript
# half from the same `src` (stylesheets, media, the vendored `.js` that no `.ts`
# sibling shadows), strip the CSS imports the bundle replaces, generate
# `nls.messages.js` and the single stylesheet bundle, derive
# `extensions.manifest.json`, and place the server's layout (built-in
# extensions beside the compiler output, product descriptor at the root,
# `serve.js`).
#
# So the steps that left are not lost, they moved:
#
#   Build "Source/**"            -> Output's own configuration compile, which
#                                   existed to emit Configuration/Apply/Pipeline.js;
#                                   nothing reads it now.
#   Build <assets>               -> Rest's `Carry`, over the same `src`, with the
#                                   same exclusion families.
#   Rest compile --input/--output-> Rest's own `Root` constant; the flags are
#                                   defaults in Rust, not arguments here.
#   Rest artifact --config       -> the placement mutation in Rust. A JSON file
#                                   describing a tree Rest already knows how to
#                                   build was a second authority over the layout.
#   node Apply/Pipeline.js       -> the transform mechanisms (`Inject`, `Patch`,
#                                   `Replace`, `Rewrite`, `Strip`), selected per
#                                   product in Rest. Under `Disable=true` this
#                                   call was already a no-op.
#
# `RestBinary` overrides the executable; the default is the workspace build,
# because `Rest` is not installed on PATH.

set -eu

RestBinary="${RestBinary:-../../Target/debug/Rest}"

if [ ! -x "$RestBinary" ]; then
	echo "No executable at $RestBinary (cargo build -p Rest)" >&2

	exit 1
fi

# The product this builds: a tree a node process serves, so the exclusion
# family that drops VS Code's own workbench pages (for the Sky shell) must not
# apply here.
export Product=Server

exec "$RestBinary" server
