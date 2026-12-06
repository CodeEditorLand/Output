// RestPlugin is loaded lazily only when Compiler=Rest is set.
// The dynamic import must be inside the conditional body - not a ternary -
// so ESM module evaluation does not resolve the specifier when Compiler != Rest.
let RestPlugin = null;
if (process.env["Compiler"]?.toLowerCase() === "rest") {
    try {
        const { createRestPluginIfEnabled } = await import("./Rest/Plugin.js");
        RestPlugin = createRestPluginIfEnabled();
    }
    catch {
        console.warn("[Output] RestPlugin.js not found - falling back to esbuild TS loader");
    }
}
export const Clean = process.env["Clean"] === "true";
export const Meta = process.env["Meta"] === "true";
export const On = process.env["NODE_ENV"] === "development" ||
    process.env["TAURI_ENV_DEBUG"] === "true";
/**
 * @module ESBuild
 *
 */
export default {
    color: true,
    format: "esm",
    logLevel: On ? "debug" : "silent",
    metafile: Meta,
    minify: !On,
    outdir: "Configuration",
    outbase: "Source",
    platform: "node",
    target: "esnext",
    tsconfig: "tsconfig.json",
    write: true,
    legalComments: On ? "inline" : "none",
    bundle: false,
    assetNames: "Asset/[name]-[hash]",
    sourcemap: On,
    drop: On ? [] : ["debugger"],
    ignoreAnnotations: !On,
    keepNames: On,
    plugins: [
        {
            name: "Target",
            // @ts-ignore
            setup({ onStart, initialOptions: { outdir } }) {
                switch (true) {
                    case Clean === true:
                        onStart(async () => {
                            try {
                                outdir
                                    ? await (await import("node:fs/promises")).rm(outdir, {
                                        recursive: true,
                                    })
                                    : {};
                            }
                            catch (_Error) {
                                console.log(_Error);
                            }
                        });
                        break;
                    default:
                        break;
                }
            },
        },
        // RestPlugin activated only when Compiler=Rest env var is set.
        ...(RestPlugin ? [RestPlugin] : []),
        // PostHog build telemetry - debug only, skipped in production and
        // when `Capture=false` (master telemetry kill switch shared with
        // Mountain / Cocoon / Sky / Build.sh).
        ...(process.env["NODE_ENV"] !== "production" &&
            process.env["Capture"] !== "false" &&
            process.env["Report"] !== "false"
            ? [
                {
                    name: "PostHogBuildTelemetry",
                    setup({ onEnd, }) {
                        const StartTime = performance.now();
                        onEnd(async (Result) => {
                            const DurationMs = Math.round(performance.now() - StartTime);
                            try {
                                const { request } = await import("node:https");
                                const Body = JSON.stringify({
                                    api_key: process.env["Authorize"] || "",
                                    event: "land:output:build:complete",
                                    properties: {
                                        distinct_id: `land-dev-${process.env["USER"] || "unknown"}`,
                                        $app: "fiddee",
                                        $component: "output",
                                        $tier: "output",
                                        $build_mode: On
                                            ? "development"
                                            : "production",
                                        duration_ms: DurationMs,
                                        errors: Result.errors.length,
                                        warnings: Result.warnings.length,
                                        compiler: process.env["Compiler"] ||
                                            "esbuild",
                                    },
                                    timestamp: new Date().toISOString(),
                                });
                                const ParsedURL = new URL(`${process.env["Beam"] ?? "https://eu.i.posthog.com"}/capture/`);
                                const IncomingRequest = request({
                                    hostname: ParsedURL.hostname,
                                    port: Number(ParsedURL.port) || 443,
                                    path: ParsedURL.pathname,
                                    method: "POST",
                                    headers: {
                                        "Content-Type": "application/json",
                                        "Content-Length": Buffer.byteLength(Body),
                                    },
                                });
                                IncomingRequest.on("error", () => { });
                                IncomingRequest.write(Body);
                                IncomingRequest.end();
                            }
                            catch { }
                        });
                    },
                },
            ]
            : []),
    ].filter(Boolean),
    loader: {
        ".json": "copy",
        ".sh": "copy",
    },
};
export const { sep, posix } = await import("node:path");
