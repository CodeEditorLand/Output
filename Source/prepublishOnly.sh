#!/usr/bin/env bash

if [ -z "$Dependency" ]; then
	Dependency="Microsoft/VSCode"
fi

export Dependency

# shellcheck disable=SC2154
case "$Dependency" in
"Microsoft/VSCode")
	Build="out"
	;;

"CodeEditorLand/Editor")
	Build="Source"
	;;

*)
	exit 1
	;;
esac

Build "Source/**/*.{ts,json}" \
	--ESBuild Source/ESBuild/Output.ts

# The compile provider for the upstream tree. `Compiler=Rest` compiles the
# dependency's TypeScript from source straight into the served tree; the default
# copies the dependency's already-compiled output through esbuild.
#
# Two writers, one path mapping: Rest emits the JavaScript, esbuild copies the
# non-TypeScript half from the same `src`, so both describe one source and
# nothing here reads `out/`.
#
# No staging root, deliberately. A staging tree only pays off if it is scanned,
# and that scan drops `vs/server/` - "Simple includes match: .../vs/server/node/
# ... includes vs/server/" - which is the half this build exists to keep. One
# copy per half, both straight into Target/, and the exclusion families are left
# to the product decision they belong to.
#
# `RestBinary` overrides the executable; the default is the workspace build,
# because `Rest` is not installed on PATH.
case "${Compiler:-esbuild}" in
Rest)
	RestBinary="${RestBinary:-../../Target/debug/Rest}"

	if [ ! -x "$RestBinary" ]; then
		echo "Compiler=Rest but no executable at $RestBinary (cargo build -p Rest)" >&2

		exit 1
	fi

	# The product this branch builds: the node server serves VS Code's own
	# workbench pages, so the exclusion family that drops them for the Sky
	# shell must not apply here.
	export Product=Server

	# Assets first, then the compile.
	#
	# Order is load-bearing because `Clean` is the build tool's own switch: a
	# `Build` with `Clean=true` wipes its own `outdir`, which here is the tree
	# this branch writes. Running the asset `Build` first lets that wipe land
	# before anything is compiled into the tree; compiling first would have the
	# wipe delete the compile output. The tool owns the deletion, as it does
	# everywhere else - no shell `rm` belongs in this script.
	#
	# `js` and `txt` are in the list on purpose: `src` holds 38 vendored
	# JavaScript files (dompurify, marked) that no `.ts` sibling shadows -
	# measured, zero collisions - so the compiler never emits them, and
	# without them 74 relative imports resolve to nothing.
	Build "../../Dependency/Microsoft/Dependency/Editor/src/**/*.{css,fish,html,json,jsx,cjs,mjs,md,mp3,png,ps1,psm1,scm,scpt,sh,svg,ttf,zsh,js,txt}" \
		--ESBuild Configuration/ESBuild/"$Dependency".js

	"$RestBinary" compile \
		--input "../../Dependency/Microsoft/Dependency/Editor/src" \
		--output "Target/$Dependency/out" \
		--module esmodule \
		--target esnext \
		--Exclude "node_modules,.d.ts,/test/" \
		--Parallel

	# The server's layout - built-in extensions beside the compiler output, a
	# product descriptor at the root - is placed by Rest's `artifact` verb from
	# the declared set in Source/Artifact/Server.toml. No shell copy: the
	# placement is data and the mechanism is Rust, so the same script produces
	# the same tree on any host.
	"$RestBinary" artifact --config Source/Artifact/Server.json
	;;

*)
	Build "../../Dependency/Microsoft/Dependency/Editor/$Build/**/*.{css,fish,html,js,json,jsx,cjs,mjs,md,mp3,png,ps1,psm1,scm,scpt,sh,svg,ts,tsx,ttf,zsh}" \
		--ESBuild Configuration/ESBuild/"$Dependency".js
	;;
esac

# Apply transform plugins to Output's own Target so every consumer
# (Sky's /Static/Application copy AND Sky's bundled Vite walk) sees
# pre-shimmed VS Code files. Compiled `Configuration/Apply/Pipeline.js`
# is emitted by the first Build step above (Source/**/*.ts pass).
node Configuration/Apply/Pipeline.js
