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
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  poweredByHeader: false,
  devIndicators: false,
  outputFileTracingRoot: new URL("../..", import.meta.url).pathname,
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
