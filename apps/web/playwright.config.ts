import { defineConfig, devices } from "@playwright/test";

const FAKE_MEDIA_ARGS = [
  "--use-fake-device-for-media-stream",
  "--use-fake-ui-for-media-permissions",
];

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  retries: 1,
  timeout: 45_000,
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium-fake-media",
      use: {
        ...devices["Desktop Chrome"],
        channel: "chromium",
        launchOptions: { args: FAKE_MEDIA_ARGS },
      },
    },
  ],
});
