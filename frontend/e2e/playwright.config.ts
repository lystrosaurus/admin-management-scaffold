import { defineConfig, devices } from '@playwright/test';

/**
 * Playwright 端到端配置。
 * 默认使用 3100 端口，避开本地 3000（常被其他服务占用）；可用 E2E_PORT 覆盖。
 * 后端需先在本机 8080 启动（local profile），OAuth 用例通过 page.route 拦截授权端点，不访问外网。
 */
const PORT = Number(process.env.E2E_PORT ?? 3100);
const BASE_URL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: '.',
  timeout: 30000,
  expect: { timeout: 10000 },
  use: {
    baseURL: BASE_URL,
    headless: true,
  },
  webServer: {
    command: `npm run dev -- --port ${PORT} --strictPort`,
    cwd: '..',
    url: BASE_URL,
    reuseExistingServer: true,
    timeout: 120000,
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
