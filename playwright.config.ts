import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "e2e",
  timeout: 60000,
  use: {
    baseURL: "http://localhost:3000",
    channel: process.env.PW_CHANNEL,
    viewport: { width: 1536, height: 800 },
  },
  webServer: {
    env: { CREATE_LIMIT: "12" },
    command:
      "node apps/server/node_modules/tsx/dist/cli.mjs apps/server/src/index.ts",
    url: "http://localhost:3000/health",
    reuseExistingServer: !process.env.CI,
  },
});
