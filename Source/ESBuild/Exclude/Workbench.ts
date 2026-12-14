export default (Prefix: string) => [
	// Examples - KEEP core ones like files, preferences, output, terminal UI
	// `${Prefix}/workbench/contrib/chat`,

	// `${Prefix}/workbench/contrib/notebook`,

	// `${Prefix}/workbench/contrib/replNotebook`,

	// `${Prefix}/workbench/contrib/interactive`,

	// `${Prefix}/workbench/contrib/testing`,

	// `${Prefix}/workbench/contrib/timeline`,

	// `${Prefix}/workbench/contrib/comments`,

	// Keep if needed for basic diff view, remove if git ext handles all
	// `${Prefix}/workbench/contrib/scm`,

	// Keep common, maybe remove browser UI parts if needed
	// `${Prefix}/workbench/contrib/debug`,

	// `${Prefix}/workbench/contrib/callHierarchy`,

	// `${Prefix}/workbench/contrib/typeHierarchy`,

	// `${Prefix}/workbench/contrib/issue`,

	// `${Prefix}/workbench/contrib/surveys`,

	// `${Prefix}/workbench/contrib/tags`,

	// Keep if extensions might contribute/run tasks
	// `${Prefix}/workbench/contrib/tasks`,

	// `${Prefix}/workbench/contrib/remote`,

	// `${Prefix}/workbench/contrib/remoteTunnel`,

	// `${Prefix}/workbench/contrib/share`,

	// `${Prefix}/workbench/contrib/speech`,

	// Keep common services
	// `${Prefix}/workbench/contrib/userDataProfile/browser`,

	// Keep common services
	// `${Prefix}/workbench/contrib/userDataSync/browser`,

	// `${Prefix}/workbench/contrib/welcome*`,

	// The workbench pages are Sky's redundancy: Astro generates its own
	// index.html and the Tauri shell never loads VS Code's. A node-server
	// product is the opposite - `vs/server/node/server.main.js` serves exactly
	// this file as its web client, so excluding it answers 404 for every path
	// while the server sits there listening. The difference is the product,
	// not the file, so the product decides.
	...((
		globalThis as { process?: { env?: Record<string, string | undefined> } }
	).process?.env?.["Product"]?.toLowerCase() === "server"
		? []
		: [
				`${Prefix}/code/browser/workbench/callback.html`,

				`${Prefix}/code/browser/workbench/workbench-dev.html`,

				`${Prefix}/code/browser/workbench/workbench.html`,
			]),

	// `${Prefix}/workbench/contrib/webview/browser/pre/fake.html`,

	// `${Prefix}/workbench/contrib/webview/browser/pre/index-no-csp.html`,

	// `${Prefix}/workbench/contrib/webview/browser/pre/index.html`,

	`${Prefix}/workbench/contrib/terminalContrib/README.md`,
];
