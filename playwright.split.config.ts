import { defineConfig } from "@playwright/test";
import base from "./playwright.config";

const frontend = "http://localhost:5173";
const backend = "http://localhost:3100";

export default defineConfig({
  ...base,
  use: { ...base.use, baseURL: frontend },
  webServer: [
    {
      command: "node apps/server/node_modules/tsx/dist/cli.mjs apps/server/src/index.ts",
      env: { PORT: "3100", ORIGINS:frontend },
      url: backend + "/health",
    },
    {
      command: "node apps/web/node_modules/vite/bin/vite.js preview apps/web --port 5173 --strictPort --outDir dist-split",
      url: frontend,
    },
  ],
});
