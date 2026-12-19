import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const kokoroNodeEntry = fileURLToPath(import.meta.resolve("kokoro-js"));
const transformersNodeEntry = createRequire(kokoroNodeEntry).resolve("@huggingface/transformers");
const onnxWebNodeEntry = createRequire(transformersNodeEntry).resolve("onnxruntime-web");
const onnxWebDist = dirname(onnxWebNodeEntry);
const staticExport = process.env.NEXT_OUTPUT === "export";
const configuredBasePath = process.env.NEXT_PUBLIC_LYCIUM_BASE_PATH ?? "/Lycium";
const basePath = configuredBasePath === "/" ? "" : configuredBasePath.replace(/\/$/, "");
const prefixedPath = (path) => `${basePath}${path}`;

/** @type {import('next').NextConfig} */
const nextConfig = {
  basePath,
  output: staticExport ? "export" : undefined,
  trailingSlash: staticExport ? true : undefined,
  // Keep the long-running development server's manifests and chunks isolated
  // from production builds, which also write to .next by default. A build
  // during dev used to leave pages referring to chunks that had been replaced.
  distDir: process.env.LYCIUM_NEXT_DIST_DIR ?? (process.env.NODE_ENV === "development" ? ".next-dev" : ".next"),
  typedRoutes: false,
  reactStrictMode: true,
  transpilePackages: ["@electric-sql/pglite"],
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  poweredByHeader: false,
  devIndicators: false,
  outputFileTracingRoot: new URL("../..", import.meta.url).pathname,
  webpack(config, { isServer, webpack }) {
    config.module.rules.push({ test: /stylus-renderer\.min\.js$/, resourceQuery: /stylus-raw/, type: "asset/source" });
    config.module.rules.push({ test: /\.csl$/, resourceQuery: /raw/, type: "asset/source" });
    // PGlite's generated WASM glue contains a Node-only dynamic import guarded
    // by a runtime environment check. Webpack still resolves the import in
    // browser workers, so rewrite it to the package's browser-false mapping.
    if (!isServer) {
      config.resolve.fallback = { ...config.resolve.fallback, fs: false };
      config.plugins.push(new webpack.NormalModuleReplacementPlugin(/^node:module$/, "module"));
    }
    // These packages publish explicit browser entry points alongside Node
    // entries. Force browser variants so Next's worker and server renderer do
    // not traverse native onnxruntime-node binaries.
    config.resolve.alias = {
      ...config.resolve.alias,
      "kokoro-js$": kokoroNodeEntry.replace(/kokoro\.js$/, "kokoro.web.js"),
      "@huggingface/transformers$": transformersNodeEntry.replace(/transformers\.node\.(?:mjs|cjs)$/, "transformers.web.js"),
      // kokoro-js 1.2.1's bundled ONNX runtime resolves these by bare asset
      // name. Point Webpack at the matching artifacts shipped by its pinned
      // Transformers.js dependency so the worker and WASM stay same-version.
      "ort.bundle.min.mjs$": join(onnxWebDist, "ort.bundle.min.mjs"),
      "ort-wasm-simd-threaded.jsep.mjs$": join(onnxWebDist, "ort-wasm-simd-threaded.jsep.mjs"),
      "ort-wasm-simd-threaded.jsep.wasm$": join(onnxWebDist, "ort-wasm-simd-threaded.jsep.wasm"),
    };
    return config;
  },
  images: {
    unoptimized: true,
  },
  ...(!staticExport ? { async redirects() {
    return [
      ...(basePath
        ? [
            {
              source: "/",
              destination: prefixedPath("/"),
              permanent: false,
              basePath: false,
            },
          ]
        : []),
      {
        source: "/catalog",
        destination: prefixedPath("/catalog"),
        permanent: false,
        basePath: false,
      },
      {
        source: "/settings",
        destination: prefixedPath("/settings"),
        permanent: false,
        basePath: false,
      },
      {
        source: "/courses/:path*",
        destination: prefixedPath("/courses/:path*"),
        permanent: false,
        basePath: false,
      },
    ];
  } } : {}),
};

export default nextConfig;
