import { useEffect, useState } from 'react'
import { Button, Card, Heading, Spinner, Text, VStack } from '@astryxdesign/core'
import { getAppInfo } from '@/api/ops'
import type { AppInfo } from '@/types/ops'
import { PageHeader } from '@/components/PageHeader'
import { formatDateTime } from '@/utils/format'

interface InfoRow {
  label: string
  value: string
}

export function OpsPage() {
  const [info, setInfo] = useState<AppInfo | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = () => {
    setIsLoading(true)
    setError(null)
    getAppInfo()
      .then(setInfo)
      .catch((err: Error) => setError(err.message))
      .finally(() => setIsLoading(false))
  }

  useEffect(() => {
    load()
  }, [])

  const rows: InfoRow[] = info
    ? [
        { label: '应用名称', value: info.name },
        { label: '版本', value: info.version },
        { label: '运行状态', value: info.status },
        { label: 'Java 版本', value: info.javaVersion },
        { label: '操作系统', value: info.osName ?? '—' },
        { label: '系统架构', value: info.osArch ?? '—' },
        { label: '运行 Profile', value: info.profile ?? '—' },
        { label: '启动时间', value: formatDateTime(info.startTime) },
      ]
    : []

  const isUp = info?.status?.toUpperCase() === 'UP'

  return (
    <>
      <PageHeader
        title="系统状态"
        description="查看后端应用运行时信息与健康状态。"
        actions={<Button label="刷新" variant="secondary" onClick={load} isLoading={isLoading} />}
      />

      <div style={{ marginTop: 16 }}>
        {isLoading ? (
          <Card padding={6}>
            <Spinner label="加载系统信息" />
          </Card>
        ) : error ? (
          <Card padding={6}>
            <VStack gap={2}>
              <Heading level={2}>无法获取系统信息</Heading>
              <Text>{error}</Text>
              <Text type="supporting" color="secondary">
                请确认后端服务已启动且当前账号具备运维接口权限。
              </Text>
            </VStack>
          </Card>
        ) : (
          <Card padding={6}>
            <VStack gap={4}>
              <VStack gap={1}>
                <Heading level={2}>运行概况</Heading>
                <Text color={isUp ? 'accent' : 'secondary'}>
                  {isUp ? '服务运行正常' : `当前状态：${info?.status ?? '未知'}`}
                </Text>
              </VStack>
              <VStack gap={0}>
                {rows.map((row, index) => (
                  <div
                    key={row.label}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      padding: '12px 0',
                      borderTop: index === 0 ? 'none' : '1px solid var(--color-border-subtle)',
                    }}
                  >
                    <Text type="supporting" color="secondary">
                      {row.label}
                    </Text>
                    <Text>{row.value}</Text>
                  </div>
                ))}
              </VStack>
            </VStack>
          </Card>
        )}
      </div>
    </>
  )
}
