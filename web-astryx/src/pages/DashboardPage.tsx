import { useEffect, useState } from 'react'
import { Button, Card, Heading, HStack, Spinner, Text, VStack } from '@astryxdesign/core'
import { Link } from 'react-router-dom'
import { getDashboardStats, type DashboardStats } from '@/api/dashboard'
import { PageHeader } from '@/components/PageHeader'
import { useAuthStore } from '@/stores/authStore'

const STAT_ITEMS: Array<{ key: keyof DashboardStats; label: string; hint: string; href: string }> = [
  { key: 'userCount', label: '用户总数', hint: '系统账号数量', href: '/system/users' },
  { key: 'roleCount', label: '角色总数', hint: '权限角色数量', href: '/system/roles' },
  { key: 'employeeCount', label: '员工总数', hint: '组织内员工数量', href: '/org/employees' },
  { key: 'orgUnitCount', label: '组织单元', hint: '公司 / 部门 / 团队', href: '/org/units' },
]

const QUICK_LINKS = [
  { href: '/system/users', label: '用户管理' },
  { href: '/system/roles', label: '角色权限' },
  { href: '/audit/logs', label: '审计日志' },
  { href: '/ops', label: '系统状态' },
]

export function DashboardPage() {
  const user = useAuthStore((state) => state.user)
  const roles = useAuthStore((state) => state.roles)
  const permissions = useAuthStore((state) => state.permissions)
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    getDashboardStats()
      .then((data) => {
        if (active) setStats(data)
      })
      .catch((err: Error) => {
        if (active) setError(err.message)
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  return (
    <VStack gap={6}>
      <PageHeader
        title="仪表盘"
        description="查看系统核心数据与当前登录账号信息。"
        actions={
          <Button label="刷新" variant="secondary" onClick={() => window.location.reload()} />
        }
      />

      {error ? <Text color="secondary">统计数据加载失败：{error}</Text> : null}

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: 16,
        }}
      >
        {STAT_ITEMS.map((item) => (
          <Card key={item.key} padding={5}>
            <VStack gap={1}>
              <Text type="supporting" color="secondary">
                {item.label}
              </Text>
              {isLoading ? (
                <Spinner label="加载中" />
              ) : (
                <Heading level={2}>{stats?.[item.key] ?? 0}</Heading>
              )}
              <Text type="supporting" color="secondary">
                {item.hint}
              </Text>
              <Link to={item.href}>
                <Text type="label" color="accent">
                  查看明细
                </Text>
              </Link>
            </VStack>
          </Card>
        ))}
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: 16,
        }}
      >
        <Card padding={5}>
          <VStack gap={3}>
            <Heading level={2}>当前账号</Heading>
            <VStack gap={1}>
              <Text type="label">{user?.nickname ?? user?.username ?? '—'}</Text>
              <Text type="supporting" color="secondary">
                用户名：{user?.username ?? '—'}
              </Text>
              <Text type="supporting" color="secondary">
                邮箱：{user?.email ?? '—'}
              </Text>
              <Text type="supporting" color="secondary">
                角色：{roles.length ? roles.join('、') : '未分配'}
              </Text>
              <Text type="supporting" color="secondary">
                权限点：{permissions.length}
              </Text>
            </VStack>
          </VStack>
        </Card>

        <Card padding={5}>
          <VStack gap={3}>
            <Heading level={2}>快捷入口</Heading>
            <HStack gap={4} wrap="wrap">
              {QUICK_LINKS.map((link) => (
                <Link key={link.href} to={link.href}>
                  <Text type="label" color="accent">
                    {link.label}
                  </Text>
                </Link>
              ))}
            </HStack>
            <Text type="supporting" color="secondary">
              该前端使用 Meta Astryx 设计系统独立实现，复用现有 Spring Boot 后端 API。
            </Text>
          </VStack>
        </Card>
      </div>
    </VStack>
  )
}
