import { defineConfig, devices } from "@playwright/test";

// The tests create applicants and upload files, so they never use the normal database.
const databaseUrl = process.env.E2E_DATABASE_URL;
if (!databaseUrl) {
  throw new Error("Set E2E_DATABASE_URL to a separate, migrated test database (see README.md)");
}

const baseURL = "http://localhost:3200";

export default defineConfig({
  testDir: "./src/tests/e2e",
  fullyParallel: true,
  reporter: "html",
  use: {
    baseURL,
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "webkit",
      use: { ...devices["Desktop Safari"] },
    },
  ],
  webServer: {
    command: "npm run start -- -H localhost -p 3200",
    url: baseURL,
    env: { DATABASE_URL: databaseUrl, UPLOAD_ROOT: "./test-results/uploads" },
  },
});
