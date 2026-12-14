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
# dependency's TypeScript from source; the default copies the dependency's
# already-compiled output through esbuild.
#
# Rest emits JavaScript only, so the asset half of the tree - CSS, HTML, JSON,
# media, fonts - still comes from the compiled `$Build` directory in both
# branches. That asymmetry is why this is a branch and not a flag on one call.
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

	"$RestBinary" compile \
		--input "../../Dependency/Microsoft/Dependency/Editor/src" \
		--output "Target/Microsoft/VSCode" \
		--module esmodule \
		--target esnext \
		--Parallel

	# Assets come from `src`, not from `$Build`: the point of this branch is
	# that the dependency does not have to be compiled at all, so nothing here
	# may read `out/`. Rest emits JavaScript from the same tree these are
	# copied from, so the two halves describe one source.
	# `js` and `txt` are in the list on purpose: `src` holds 38 vendored
	# JavaScript files (dompurify, marked) that no `.ts` sibling shadows -
	# measured, zero collisions - so the compiler never emits them, and
	# without them 74 relative imports resolve to nothing.
	Build "../../Dependency/Microsoft/Dependency/Editor/src/**/*.{css,fish,html,json,jsx,cjs,mjs,md,mp3,png,ps1,psm1,scm,scpt,sh,svg,ttf,zsh,js,txt}" \
		--ESBuild Configuration/ESBuild/"$Dependency".js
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
