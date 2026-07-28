import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // esbuild ships a native binary and is invoked at request time to bundle the
  // published player; it must stay outside the webpack graph.
  serverExternalPackages: ["esbuild"],
  // The player is bundled from source at publish time, so its sources have to
  // travel with the deployed server output.
  outputFileTracingIncludes: {
    "/api/courses/**": ["./src/**/*.ts", "./src/**/*.tsx"],
  },
};

export default nextConfig;
