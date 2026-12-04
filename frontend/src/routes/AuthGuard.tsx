import { useEffect, useState } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { Spin } from 'antd';
import { useAuthStore } from '@/stores/authStore';
import { getToken } from '@/utils/token';

/**
 * 路由守卫组件
 *
 * <p>启动/刷新时若只有 token 而没有 profile（角色、权限、菜单），先补拉 profile 再渲染子路由；
 * 拉取失败说明会话已失效，清理本地状态并重定向到 /login，避免带着空权限上下文进入内页。
 */
const AuthGuard = () => {
  const token = getToken();
  const profile = useAuthStore((s) => s.profile);
  const fetchProfile = useAuthStore((s) => s.fetchProfile);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!token || profile || failed) {
      return;
    }
    let cancelled = false;
    fetchProfile().catch(() => {
      if (cancelled) {
        return;
      }
      useAuthStore.getState().clearAuth();
      setFailed(true);
    });
    return () => {
      cancelled = true;
    };
  }, [token, profile, failed, fetchProfile]);

  if (!token || failed) {
    return <Navigate to="/login" replace />;
  }

  if (!profile) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', paddingTop: 120 }}>
        <Spin size="large" />
      </div>
    );
  }

  return <Outlet />;
};

export default AuthGuard;
