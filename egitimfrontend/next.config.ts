import type { NextConfig } from "next";

const backend = process.env.BACKEND_URL ?? "http://127.0.0.1:8000";

const nextConfig: NextConfig = {
  // The browser only talks to this site, so the sign-in cookie works without any CORS setup.
  rewrites: async () => [{ source: "/api/:path*", destination: `${backend}/api/:path*` }],
  // Answers that need several agents can take longer than the default 30 seconds.
  // agentUpgrade and agentRules: Next.js must not write its own AGENTS.md into the project.
  experimental: { proxyTimeout: 180_000, agentUpgrade: false },
  agentRules: false,
};

export default nextConfig;
