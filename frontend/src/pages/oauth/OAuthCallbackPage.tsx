import { useEffect, useRef, useState } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import { Spin, Typography, Button, message, Result } from 'antd';
import { consumeOAuthPurpose, handleOAuthCallback } from '@/api/oauth';
import { useAuthStore } from '@/stores/authStore';

const { Text } = Typography;

/**
 * OAuth 回调页
 *
 * <p>三方登录/绑定流程中，授权提供商（飞书/企业微信）在用户授权后，将浏览器重定向到
 * <前端源>/oauth/callback/{provider}?code=xxx&state=yyy。
 *
 * <p>本页调用后端完成「登录或绑定」：已绑定账号直接登录并进入首页；未绑定账号引导用户先用
 * 账号密码登录，再前往账号安全页绑定；绑定流程完成后返回账号安全页。
 */
const OAuthCallbackPage = () => {
  const { provider } = useParams<{ provider: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const setToken = useAuthStore((s) => s.setToken);
  const fetchProfile = useAuthStore((s) => s.fetchProfile);
  const clearAuth = useAuthStore((s) => s.clearAuth);

  const [error, setError] = useState<string | null>(null);
  // 防止 React StrictMode 双重执行导致 state 被消费两次（后端 state 一次性）
  const startedRef = useRef(false);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;

    const purpose = consumeOAuthPurpose();

    const code = searchParams.get('code');
    const state = searchParams.get('state');
    const vendorError = searchParams.get('error');
    const errorDescription = searchParams.get('error_description');

    /**
     * 失败落地：绑定流程回账号安全页，登录流程回登录页。
     *
     * <p>注意：不要用 useEffect cleanup 的 cancelled 标志拦截回调。React StrictMode 会在开发环境
     * 立即执行一次 cleanup，而 startedRef 又会跳过第二次 effect，导致唯一一次回调结果被丢弃
     * （表现为页面一直停留在“认证完成后将自动跳转”）。
     */
    const fail = (msg: string) => {
      setError(msg);
      navigate(purpose === 'bind' ? '/profile/security' : '/login', { replace: true });
    };

    if (!provider) {
      fail('回调参数缺失（缺少 provider）');
      return;
    }
    // 厂商侧拒绝授权或出错（如 redirect_uri 未登记）：把真实错误透出，而不是静默回首页
    if (vendorError) {
      fail(`授权失败：${vendorError}${errorDescription ? ` - ${errorDescription}` : ''}`);
      return;
    }
    if (!code || !state) {
      fail('回调参数缺失（缺少 code 或 state），无法完成认证');
      return;
    }

    handleOAuthCallback(provider, { code, state })
      .then(async (result) => {
        // 已绑定账号：登录成功，写入 token 并拉取资料
        if (result.accessToken) {
          setToken(result.accessToken);
          try {
            await fetchProfile();
            message.success('登录成功');
            navigate('/dashboard', { replace: true });
          } catch {
            // profile 拉取失败则回滚会话，避免半登录态
            clearAuth();
            fail('登录状态校验失败，请重新登录');
          }
          return;
        }
        // 未绑定账号：引导先登录再绑定
        if (result.needBind) {
          message.warning('该三方账号尚未绑定系统账号，请先使用账号密码登录，再到「账号安全」中绑定');
          navigate('/login', { replace: true });
          return;
        }
        // 绑定流程完成
        message.success('三方账号绑定成功');
        navigate('/profile/security', { replace: true });
      })
      .catch((err: unknown) => {
        fail((err as Error).message || '三方认证失败');
      });
  }, [provider, searchParams, navigate, setToken, fetchProfile, clearAuth]);

  if (error) {
    return (
      <Result
        status="error"
        title="三方认证失败"
        subTitle={error}
        extra={
          <Button type="primary" onClick={() => navigate('/login', { replace: true })}>
            返回登录
          </Button>
        }
      />
    );
  }

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: 'center',
        height: '60vh',
        gap: 16,
      }}
    >
      <Spin size="large" />
      <Text type="secondary">认证完成后将自动跳转</Text>
    </div>
  );
};

export default OAuthCallbackPage;
