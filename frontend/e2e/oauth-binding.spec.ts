import { test, expect } from '@playwright/test';

/**
 * OAuth 绑定 e2e（飞书为例，前端链路验证）。
 *
 * 前置：
 *  1) 后端已在 8080 运行，前端 dev 由 playwright.config.ts 自动拉起（默认 3100，可用 E2E_PORT 覆盖）。
 *  2) 本地种子账号 admin / Admin@12345（仅 local profile 的 V900 迁移写入）。
 *
 * 说明：真实 code→token 联调依赖已登记的飞书回调域名，当前环境不具备，决定挂起（部署后补）。
 * 本用例因此同时打桩授权端点与后端回调接口，只验证前端「申请授权 → 回跳解析 → 绑定成功落地」链路，
 * 不访问外网，也不依赖 auth_provider 的真实凭证。
 */
const ADMIN_USERNAME = 'admin';
const ADMIN_PASSWORD = 'Admin@12345';
const MOCK_STATE = 'mock-state';

test('飞书绑定：点击绑定 → 授权回调 → 绑定成功（不跳首页）', async ({ page }) => {

  // 打桩后端授权接口，返回可被下面路由拦截的飞书授权地址
  await page.route('**/api/public/oauth/LARK/authorize**', (route) => {
    const redirect = `${new URL(page.url()).origin}/oauth/callback/LARK`;
    void route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        code: 200,
        message: 'success',
        data: {
          url: `https://open.feishu.cn/open-apis/authen/v1/index?redirect_uri=${encodeURIComponent(redirect)}&state=${MOCK_STATE}`,
          state: MOCK_STATE,
        },
      }),
    });
  });

  // 拦截飞书授权端点，模拟用户授权后带着 code+state 回跳前端回调页
  await page.route('**/open.feishu.cn/**', (route) => {
    const url = new URL(route.request().url());
    const redirect = url.searchParams.get('redirect_uri');
    const state = url.searchParams.get('state') ?? MOCK_STATE;
    void route.fulfill({
      status: 302,
      headers: {
        location: `${redirect}?code=MOCK_CODE&state=${encodeURIComponent(state)}`,
      },
    });
  });

  // 打桩后端回调接口：绑定流程完成（accessToken=null、needBind=false）
  await page.route('**/api/public/oauth/LARK/callback**', (route) => {
    void route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        code: 200,
        message: 'success',
        data: {
          accessToken: null,
          needBind: false,
          externalUserIdentity: 'mock-open-id',
        },
      }),
    });
  });

  // 登录（用 placeholder 定位，避免依赖 antd 生成的 input id）
  await page.goto('/login');
  await page.getByPlaceholder('用户名').fill(ADMIN_USERNAME);
  await page.getByPlaceholder('密码').fill(ADMIN_PASSWORD);
  // antd 会在两个中文字符间插入空格，渲染为「登 录」
  await page.getByRole('button', { name: /登\s*录/ }).click();
  await page.waitForURL('**/dashboard**');

  // 进入账号安全页并点击飞书绑定
  await page.goto('/profile/security');
  await page
    .getByRole('listitem')
    .filter({ hasText: '飞书' })
    .getByRole('button', { name: '绑定' })
    .click();

  // 先确认已落到回调页（点击后当前页仍是账号安全页，不能直接等它）
  await page.waitForURL('**/oauth/callback/LARK**');
  // 再确认回调处理完成后回到账号安全页并提示绑定成功（而非静默跳回首页）
  await page.waitForURL('**/profile/security**');
  await expect(page.getByText('三方账号绑定成功')).toBeVisible();
});
