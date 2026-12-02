import { defineConfig } from '@playwright/test';

// E2E_PREBUILT=1 serves the dist/ already there instead of rebuilding: CI assembles the production copy (draft
// guard included), runs these tests against that exact dist/, then deploys it. E2E_PORT picks another port.
const PORT = Number(process.env.E2E_PORT || 4321);

export default defineConfig({
  testDir: 'tests/e2e',
  testIgnore: ['**/deploy.spec.ts'],
  webServer: {
    command: `${process.env.E2E_PREBUILT ? '' : 'npm run build && '}node scripts/serve-dist.mjs ${PORT}`,
    port: PORT,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
  use: { baseURL: `http://localhost:${PORT}` },
});
