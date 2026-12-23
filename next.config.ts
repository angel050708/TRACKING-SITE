import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Strict-Transport-Security", value: "max-age=31536000" }, // browsers ignore it over plain http
  { key: "Permissions-Policy", value: "geolocation=(self), camera=(), microphone=()" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Only the Docker build opts in: `next start` rejects standalone output.
  output: process.env.NEXT_STANDALONE === "1" ? "standalone" : undefined,
  experimental: { cpus: Number(process.env.NEXT_BUILD_CPUS) || undefined },
  headers: async () => [{ source: "/:path*", headers: securityHeaders }],
};

export default nextConfig;
