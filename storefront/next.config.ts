import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@ndooo/db", "@ndooo/core"],
  serverExternalPackages: ["@node-rs/argon2"],
  // admin/ and storefront/ each have their own nested .git — without this Turbopack/webpack
  // treats storefront/ as the project root and refuses to resolve the workspace packages in
  // ../packages/{db,core} that live outside it.
  turbopack: {
    root: path.join(__dirname, ".."),
  },
  outputFileTracingRoot: path.join(__dirname, ".."),
};

export default nextConfig;
