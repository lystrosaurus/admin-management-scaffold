import { useState } from 'react'
import { Button, HStack, TextInput, useToast } from '@astryxdesign/core'
import {
  confirmLinkCandidate,
  listLinkCandidatesByPrincipal,
  listPendingLinkCandidates,
  rejectLinkCandidate,
} from '@/api/integration'
import type { LinkCandidateVO } from '@/types/integration'
import { DataTable, type Column } from '@/components/DataTable'
import { PageHeader } from '@/components/PageHeader'
import { StatusBadge } from '@/components/StatusBadge'
import { useList } from '@/hooks/useList'
import { fallback, formatDateTime } from '@/utils/format'

export function LinkCandidatesPage() {
  const toast = useToast()
  const [principalId, setPrincipalId] = useState('')
  const [queryPrincipalId, setQueryPrincipalId] = useState<number | null>(null)
  const [isActing, setIsActing] = useState<number | null>(null)

  const { rows, isLoading, error, refresh } = useList<LinkCandidateVO>(
    () =>
      queryPrincipalId
        ? listLinkCandidatesByPrincipal(queryPrincipalId)
        : listPendingLinkCandidates(),
    [queryPrincipalId],
  )

  const handleConfirm = async (candidate: LinkCandidateVO) => {
    setIsActing(candidate.id)
    try {
      await confirmLinkCandidate(candidate.id)
      toast({ type: 'info', body: '候选身份已确认' })
      refresh()
    } catch (err) {
      toast({ type: 'error', body: (err as Error).message })
    } finally {
      setIsActing(null)
    }
  }

  const handleReject = async (candidate: LinkCandidateVO) => {
    setIsActing(candidate.id)
    try {
      await rejectLinkCandidate(candidate.id)
      toast({ type: 'info', body: '候选身份已拒绝' })
      refresh()
    } catch (err) {
      toast({ type: 'error', body: (err as Error).message })
    } finally {
      setIsActing(null)
    }
  }

  const columns: Column<LinkCandidateVO>[] = [
    { key: 'sourcePrincipalId', header: '外部主体 ID', render: (row) => row.sourcePrincipalId },
    { key: 'candidateType', header: '候选类型', render: (row) => row.candidateType },
    { key: 'candidateId', header: '候选 ID', render: (row) => row.candidateId },
    { key: 'score', header: '匹配分数', render: (row) => (row.score == null ? '—' : row.score.toFixed(2)) },
    { key: 'reason', header: '匹配原因', render: (row) => fallback(row.reason) },
    { key: 'status', header: '状态', render: (row) => <StatusBadge status={row.status} /> },
    { key: 'createdAt', header: '创建时间', render: (row) => formatDateTime(row.createdAt) },
    {
      key: 'actions',
      header: '操作',
      render: (row) => (
        <HStack gap={1}>
          <Button
            label="确认"
            variant="primary"
            size="sm"
            isLoading={isActing === row.id}
            onClick={() => handleConfirm(row)}
          />
          <Button
            label="拒绝"
            variant="destructive"
            size="sm"
            isDisabled={isActing === row.id}
            onClick={() => handleReject(row)}
          />
        </HStack>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        title="身份匹配"
        description="处理待确认的身份关联候选，确认后将外部主体绑定到系统账号。"
        actions={<Button label="刷新" variant="secondary" onClick={refresh} />}
      />

      <HStack gap={3} align="end" wrap="wrap" style={{ marginTop: 16 }}>
        <TextInput
          label="外部主体 ID"
          isLabelHidden
          placeholder="按外部主体 ID 查询"
          value={principalId}
          onChange={setPrincipalId}
        />
        <Button
          label="查询"
          variant="secondary"
          onClick={() => setQueryPrincipalId(principalId ? Number(principalId) : null)}
        />
        <Button
          label="查看全部待处理"
          variant="ghost"
          onClick={() => {
            setPrincipalId('')
            setQueryPrincipalId(null)
          }}
        />
      </HStack>

      <div style={{ marginTop: 16 }}>
        <DataTable
          columns={columns}
          rows={rows}
          rowKey={(row) => row.id}
          isLoading={isLoading}
          error={error}
          emptyText="暂无待处理候选"
        />
      </div>
    </>
  )
}
