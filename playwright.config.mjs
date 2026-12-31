import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./playwright-tests",
  use: {
    baseURL: "http://127.0.0.1:4173",
  },
  webServer: {
    command: "npx --yes http-server . -p 4173 -a 127.0.0.1 --silent -c-1",
    url: "http://127.0.0.1:4173/index.html",
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  },
  projects: [
    { name: "chromium", use: { browserName: "chromium" } },
  ],
});