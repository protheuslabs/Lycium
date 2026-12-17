import { defineConfig, devices } from "@playwright/test";

const e2ePort = Number(process.env.LYCIUM_E2E_PORT ?? 5001);
const e2eReadyPath = process.env.LYCIUM_E2E_READY_PATH ?? "/Lycium/catalog";

export default defineConfig({
  testDir: "./e2e",
  timeout: 30_000,
  workers: 1,
  expect: {
    timeout: 8_000,
  },
  use: {
    baseURL: `http://localhost:${e2ePort}`,
    trace: "retain-on-failure",
  },
  webServer: {
    command: `node scripts/prepare-ocr-assets.mjs && node scripts/prepare-code-studio-types.mjs && NEXT_PUBLIC_LYCIUM_BASE_PATH=/Lycium LYCIUM_NEXT_DIST_DIR=.next-e2e-${e2ePort} corepack pnpm exec next dev --webpack --hostname 127.0.0.1 --port ${e2ePort}`,
    url: `http://localhost:${e2ePort}${e2eReadyPath}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "mobile-chrome",
      use: { ...devices["Pixel 7"] },
    },
    {
      name: "chromium-audio-capture",
      use: {
        ...devices["Desktop Chrome"],
        permissions: ["microphone"],
        launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] },
      },
    },
  ],
});
