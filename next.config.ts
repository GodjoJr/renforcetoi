import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Désactivés : ces fonctionnalités expérimentales de Next.js 16 provoquaient
  // des erreurs d'hydratation et de "instant navigation" avec nos pages
  // client (état Zustand persistant + dates dynamiques).
  cacheComponents: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
