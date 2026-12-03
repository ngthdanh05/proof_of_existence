import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  timeout: 30_000,
  expect: { timeout: 10_000 },
  use: { baseURL: "http://127.0.0.1:3100", trace: "retain-on-failure" },
  webServer: {
    command:
      "npm run build && npm run start -- --port 3100 --hostname 127.0.0.1",
    timeout: 120_000,
    url: "http://127.0.0.1:3100",
    reuseExistingServer: false,
    env: {
      NEXT_PUBLIC_SUI_NETWORK: "testnet",
      NEXT_PUBLIC_SUI_GRPC_URL: "https://fullnode.testnet.sui.io:443",
      NEXT_PUBLIC_PACKAGE_ID:
        "0x56a51cb422b069f443ff2e5157584f3235e3ad6f2018b051183c0d2c7c542a9e",
      NEXT_PUBLIC_PACKAGE_ORIGINAL_ID:
        "0x56a51cb422b069f443ff2e5157584f3235e3ad6f2018b051183c0d2c7c542a9e",
      NEXT_PUBLIC_REGISTRY_ID:
        "0x68e1db437480f79f88f1883750fef0eca4983c9bf736af84ec57b3e4e08f4dfc",
      NEXT_PUBLIC_WALRUS_PUBLISHER_URL:
        "https://publisher.walrus-testnet.walrus.space",
      NEXT_PUBLIC_WALRUS_AGGREGATOR_URL:
        "https://aggregator.walrus-testnet.walrus.space",
    },
  },
  projects: [
    { name: "chromium", use: { browserName: "chromium" } },
    { name: "firefox", use: { browserName: "firefox" } },
    {
      name: "webkit",
      use: {
        browserName: "webkit",
        launchOptions: {
          executablePath: process.env.PLAYWRIGHT_WEBKIT_EXECUTABLE_PATH,
        },
      },
    },
  ],
});
