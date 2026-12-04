import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { message } from 'antd';
import OAuthCallbackPage from '@/pages/oauth/OAuthCallbackPage';

// 仅 mock API 层；路由用真实 MemoryRouter，query / navigate 行为更贴近真实 e2e
vi.mock('@/api/oauth', () => ({
  consumeOAuthPurpose: vi.fn(),
  handleOAuthCallback: vi.fn(),
}));
import { consumeOAuthPurpose, handleOAuthCallback } from '@/api/oauth';

const setToken = vi.fn();
const fetchProfile = vi.fn();
const clearAuth = vi.fn();
vi.mock('@/stores/authStore', () => ({
  useAuthStore: (selector: (state: unknown) => unknown) =>
    selector({ setToken, fetchProfile, clearAuth }),
}));

// 受控的 useParams（用于「缺 provider」分支的专项用例）
let mockProvider: string | undefined = 'LARK';
vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>();
  return {
    ...actual,
    useParams: () => ({ provider: mockProvider }),
  };
});

beforeEach(() => {
  mockProvider = 'LARK';
  vi.spyOn(message, 'success').mockImplementation(() => ({}) as never);
  vi.spyOn(message, 'error').mockImplementation(() => ({}) as never);
  vi.spyOn(message, 'warning').mockImplementation(() => ({}) as never);
  vi.mocked(consumeOAuthPurpose).mockReturnValue('bind');
  vi.mocked(handleOAuthCallback).mockReset();
  setToken.mockReset();
  fetchProfile.mockReset().mockResolvedValue(undefined);
  clearAuth.mockReset();
});

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/oauth/callback/:provider" element={<OAuthCallbackPage />} />
        <Route path="/profile/security" element={<div>SECURITY-PAGE</div>} />
        <Route path="/dashboard" element={<div>DASHBOARD-PAGE</div>} />
        <Route path="/login" element={<div>LOGIN-PAGE</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('OAuth 回调流程', () => {
  it('绑定成功（无 token / 无需绑定）时跳回账号安全页', async () => {
    vi.mocked(handleOAuthCallback).mockResolvedValue({
      accessToken: null,
      needBind: false,
      externalUserIdentity: null,
    });

    renderAt('/oauth/callback/LARK?code=abc&state=xyz');

    await waitFor(() =>
      expect(handleOAuthCallback).toHaveBeenCalledWith('LARK', { code: 'abc', state: 'xyz' }),
    );
    await waitFor(() => expect(screen.getByText('SECURITY-PAGE')).toBeInTheDocument());
    expect(message.success).toHaveBeenCalledWith('三方账号绑定成功');
  });

  it('已绑定账号登录成功时写入 token 并进入首页', async () => {
    vi.mocked(consumeOAuthPurpose).mockReturnValue('login');
    vi.mocked(handleOAuthCallback).mockResolvedValue({
      accessToken: 'jwt-token',
      needBind: false,
      externalUserIdentity: null,
    });

    renderAt('/oauth/callback/LARK?code=abc&state=xyz');

    await waitFor(() => expect(setToken).toHaveBeenCalledWith('jwt-token'));
    await waitFor(() => expect(screen.getByText('DASHBOARD-PAGE')).toBeInTheDocument());
    expect(fetchProfile).toHaveBeenCalled();
  });

  it('未绑定账号时引导回登录页', async () => {
    vi.mocked(consumeOAuthPurpose).mockReturnValue('login');
    vi.mocked(handleOAuthCallback).mockResolvedValue({
      accessToken: null,
      needBind: true,
      externalUserIdentity: '{"provider":"LARK"}',
    });

    renderAt('/oauth/callback/LARK?code=abc&state=xyz');

    await waitFor(() => expect(screen.getByText('LOGIN-PAGE')).toBeInTheDocument());
    expect(message.warning).toHaveBeenCalled();
  });

  it('厂商拒绝授权(error 参数)：透出真实错误并回登录页', async () => {
    vi.mocked(consumeOAuthPurpose).mockReturnValue('login');
    renderAt('/oauth/callback/LARK?error=access_denied&error_description=bad_redirect');

    await waitFor(() => expect(screen.getByText('LOGIN-PAGE')).toBeInTheDocument());
    expect(handleOAuthCallback).not.toHaveBeenCalled();
  });

  it('缺少 code/state 时提示错误并回登录页', async () => {
    vi.mocked(consumeOAuthPurpose).mockReturnValue('login');
    renderAt('/oauth/callback/LARK'); // 无 code / state

    await waitFor(() => expect(screen.getByText('LOGIN-PAGE')).toBeInTheDocument());
    expect(handleOAuthCallback).not.toHaveBeenCalled();
  });

  it('缺少 provider 时提示错误', async () => {
    mockProvider = undefined;
    vi.mocked(consumeOAuthPurpose).mockReturnValue('login');
    renderAt('/oauth/callback/LARK?code=abc&state=xyz');

    await waitFor(() => expect(screen.getByText('LOGIN-PAGE')).toBeInTheDocument());
    expect(handleOAuthCallback).not.toHaveBeenCalled();
  });
});
