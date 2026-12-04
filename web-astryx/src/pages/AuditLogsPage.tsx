import { useState } from 'react'
import { Button, HStack, TextInput } from '@astryxdesign/core'
import { getLoginLogs, getOperationLogs } from '@/api/auditLog'
import type { LoginLog, OperationLog } from '@/types/auditLog'
import { DataTable, type Column } from '@/components/DataTable'
import { PageHeader } from '@/components/PageHeader'
import { usePagedList } from '@/hooks/useList'
import { formatDateTime } from '@/utils/format'

type TabKey = 'login' | 'operation'

export function AuditLogsPage() {
  const [tab, setTab] = useState<TabKey>('login')
  const [username, setUsername] = useState('')
  const [appliedUsername, setAppliedUsername] = useState('')

  const loginLogs = usePagedList(
    (page, size) =>
      getLoginLogs({ page, size, username: appliedUsername || undefined }),
    [appliedUsername],
  )
  const operationLogs = usePagedList(
    (page, size) =>
      getOperationLogs({ page, size, username: appliedUsername || undefined }),
    [appliedUsername],
  )

  const loginColumns: Column<LoginLog>[] = [
    { key: 'username', header: '用户名', render: (row) => row.username },
    {
      key: 'success',
      header: '结果',
      render: (row) => (row.success ? '成功' : '失败'),
    },
    { key: 'ip', header: 'IP', render: (row) => row.ip },
    { key: 'loginAt', header: '登录时间', render: (row) => formatDateTime(row.loginAt) },
    { key: 'userAgent', header: 'User-Agent', render: (row) => row.userAgent },
  ]

  const operationColumns: Column<OperationLog>[] = [
    { key: 'username', header: '用户名', render: (row) => row.username },
    { key: 'module', header: '模块', render: (row) => row.module },
    { key: 'action', header: '动作', render: (row) => row.action },
    { key: 'bizId', header: '业务 ID', render: (row) => row.bizId },
    { key: 'ip', header: 'IP', render: (row) => row.ip },
    { key: 'opAt', header: '操作时间', render: (row) => formatDateTime(row.opAt) },
  ]

  const reloadCurrent = () => {
    if (tab === 'login') loginLogs.refresh()
    else operationLogs.refresh()
  }

  return (
    <>
      <PageHeader
        title="审计日志"
        description="查询登录与操作日志，用于安全审计与问题追踪。"
        actions={<Button label="刷新" variant="secondary" onClick={reloadCurrent} />}
      />

      <HStack gap={2} style={{ marginTop: 16 }}>
        <Button
          label="登录日志"
          variant={tab === 'login' ? 'primary' : 'secondary'}
          onClick={() => setTab('login')}
        />
        <Button
          label="操作日志"
          variant={tab === 'operation' ? 'primary' : 'secondary'}
          onClick={() => setTab('operation')}
        />
      </HStack>

      <HStack gap={3} align="end" wrap="wrap" style={{ marginTop: 16 }}>
        <TextInput
          label="用户名"
          isLabelHidden
          placeholder="按用户名搜索"
          value={username}
          onChange={setUsername}
        />
        <Button
          label="查询"
          variant="secondary"
          onClick={() => setAppliedUsername(username)}
        />
        <Button
          label="重置"
          variant="ghost"
          onClick={() => {
            setUsername('')
            setAppliedUsername('')
          }}
        />
      </HStack>

      <div style={{ marginTop: 16 }}>
        {tab === 'login' ? (
          <DataTable
            columns={loginColumns}
            rows={loginLogs.rows}
            rowKey={(row) => row.id}
            isLoading={loginLogs.isLoading}
            error={loginLogs.error}
            page={loginLogs.page}
            pageSize={10}
            total={loginLogs.total}
            onPageChange={loginLogs.setPage}
            emptyText="暂无登录日志"
          />
        ) : (
          <DataTable
            columns={operationColumns}
            rows={operationLogs.rows}
            rowKey={(row) => row.id}
            isLoading={operationLogs.isLoading}
            error={operationLogs.error}
            page={operationLogs.page}
            pageSize={10}
            total={operationLogs.total}
            onPageChange={operationLogs.setPage}
            emptyText="暂无操作日志"
          />
        )}
      </div>
    </>
  )
}
