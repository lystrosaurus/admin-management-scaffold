import { useState } from 'react'
import {
  AppShell,
  Avatar,
  Button,
  HStack,
  Icon,
  SideNav,
  SideNavHeading,
  SideNavItem,
  SideNavSection,
  Text,
  TopNav,
  TopNavHeading,
  VStack,
} from '@astryxdesign/core'
import {
  Activity,
  BookOpen,
  Building2,
  Fingerprint,
  FolderOpen,
  KeyRound,
  LayoutDashboard,
  Link2,
  Menu as MenuIcon,
  Network,
  ScrollText,
  Settings,
  Shield,
  Users,
} from 'lucide-react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { RouterLink } from '@/components/RouterLink'
import { useAuthStore } from '@/stores/authStore'

const NAV_SECTIONS = [
  {
    label: '概览',
    items: [{ href: '/dashboard', label: '仪表盘', icon: LayoutDashboard }],
  },
  {
    label: '系统管理',
    items: [
      { href: '/system/users', label: '用户管理', icon: Users },
      { href: '/system/roles', label: '角色管理', icon: Shield },
      { href: '/system/menus', label: '菜单管理', icon: MenuIcon },
      { href: '/system/dicts', label: '数据字典', icon: BookOpen },
      { href: '/system/configs', label: '配置项', icon: Settings },
    ],
  },
  {
    label: '组织架构',
    items: [
      { href: '/org/units', label: '组织单元', icon: Network },
      { href: '/org/employees', label: '员工管理', icon: Building2 },
    ],
  },
  {
    label: '外部集成',
    items: [
      { href: '/integration/sources', label: '身份源', icon: Link2 },
      { href: '/integration/principals', label: '外部主体', icon: Fingerprint },
      { href: '/integration/link-candidates', label: '身份匹配', icon: Users },
    ],
  },
  {
    label: '运维与安全',
    items: [
      { href: '/audit/logs', label: '审计日志', icon: ScrollText },
      { href: '/files', label: '文件管理', icon: FolderOpen },
      { href: '/ops', label: '系统状态', icon: Activity },
      { href: '/profile/security', label: '账号安全', icon: KeyRound },
    ],
  },
]

export function AppLayout() {
  const location = useLocation()
  const navigate = useNavigate()
  const user = useAuthStore((state) => state.user)
  const logout = useAuthStore((state) => state.logout)
  const [isSigningOut, setIsSigningOut] = useState(false)

  const handleLogout = async () => {
    setIsSigningOut(true)
    try {
      await logout()
      navigate('/login', { replace: true })
    } finally {
      setIsSigningOut(false)
    }
  }

  return (
    <AppShell
      contentPadding={4}
      topNav={
        <TopNav
          heading={
            <TopNavHeading
              as={RouterLink}
              heading="Admin Scaffold"
              headingHref="/dashboard"
              subheading="Astryx 版"
            />
          }
          endContent={
            <HStack gap={3} align="center">
              <HStack gap={2} align="center">
                <Avatar name={user?.nickname ?? user?.username ?? '未登录'} size="sm" />
                <VStack gap={0.5}>
                  <Text type="label" size="sm">
                    {user?.nickname ?? user?.username ?? '—'}
                  </Text>
                  <Text type="supporting" color="secondary">
                    {user?.username ?? ''}
                  </Text>
                </VStack>
              </HStack>
              <Button
                label="退出登录"
                variant="ghost"
                size="sm"
                isLoading={isSigningOut}
                onClick={handleLogout}
              />
            </HStack>
          }
        />
      }
      sideNav={
        <SideNav header={<SideNavHeading heading="控制台" subheading="管理后台" />} aria-label="主导航">
          {NAV_SECTIONS.map((section) => (
            <SideNavSection key={section.label} title={section.label}>
              {section.items.map((item) => (
                <SideNavItem
                  key={item.href}
                  as={RouterLink}
                  href={item.href}
                  label={item.label}
                  icon={<Icon icon={item.icon} />}
                  isSelected={location.pathname === item.href}
                />
              ))}
            </SideNavSection>
          ))}
        </SideNav>
      }
    >
      <Outlet />
    </AppShell>
  )
}
