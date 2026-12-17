import { defineConfig, devices } from "@playwright/test";

// Tests de bout en bout : l'app est construite et lancée en mode local, sans
// backend (NEXT_PUBLIC_E2E=1 désactive Supabase), sur un iPhone simulé.
const PORT = 3100;

export default defineConfig({
  testDir: "e2e",
  outputDir: "node_modules/.cache/playwright", // hors du dépôt (déjà ignoré)
  timeout: 30_000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: { baseURL: `http://localhost:${PORT}`, ...devices["iPhone 13"], browserName: "chromium", locale: "fr-FR", serviceWorkers: "block" },
  webServer: {
    command: `npm run build && npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}/mentions-legales`,
    timeout: 240_000,
    reuseExistingServer: false,
    env: { NEXT_PUBLIC_E2E: "1" },
  },
});
