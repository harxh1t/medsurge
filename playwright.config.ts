import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.spec.ts",
  timeout: 30000,
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL || "http://localhost:3005",
    headless: true,
  },
  webServer: process.env.PLAYWRIGHT_BASE_URL
    ? undefined
    : {
        command: "npx next start -p 3005",
        url: "http://localhost:3005/api/health",
        reuseExistingServer: !process.env.CI,
        timeout: 60000,
        env: {
          MEDSURGE_SESSION_SECRET:
            process.env.MEDSURGE_SESSION_SECRET ||
            "ci-ephemeral-demo-session-secret-minimum-32-chars",
        },
      },
});
