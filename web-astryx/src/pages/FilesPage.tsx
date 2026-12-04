import { useState } from 'react'
import { Button, FileInput, HStack, Text, TextInput, useToast } from '@astryxdesign/core'
import { deleteFile, downloadFile, listFiles, uploadFile } from '@/api/file'
import type { FileItem } from '@/types/file'
import { DataTable, type Column } from '@/components/DataTable'
import { PageHeader } from '@/components/PageHeader'
import { StatusBadge } from '@/components/StatusBadge'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { usePagedList } from '@/hooks/useList'
import { formatBytes, formatDateTime } from '@/utils/format'

export function FilesPage() {
  const toast = useToast()
  const [nameFilter, setNameFilter] = useState('')
  const [appliedName, setAppliedName] = useState('')
  const [isUploading, setIsUploading] = useState(false)
  const [deleting, setDeleting] = useState<FileItem | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  const { rows, total, page, setPage, isLoading, error, refresh } = usePagedList(
    (currentPage, size) =>
      listFiles({ page: currentPage, size, originalName: appliedName || undefined }),
    [appliedName],
  )

  const handleUpload = async (file: File | File[] | null) => {
    const selected = Array.isArray(file) ? file[0] : file
    if (!selected) return
    setIsUploading(true)
    try {
      await uploadFile(selected, 'admin')
      toast({ type: 'info', body: '文件已上传' })
      refresh()
    } catch (err) {
      toast({ type: 'error', body: (err as Error).message })
    } finally {
      setIsUploading(false)
    }
  }

  const handleDownload = async (item: FileItem) => {
    try {
      await downloadFile(item.id, item.originalName)
    } catch (err) {
      toast({ type: 'error', body: (err as Error).message })
    }
  }

  const handleDelete = async () => {
    if (!deleting) return
    setIsDeleting(true)
    try {
      await deleteFile(deleting.id)
      toast({ type: 'info', body: '文件已删除' })
      setDeleting(null)
      refresh()
    } catch (err) {
      toast({ type: 'error', body: (err as Error).message })
    } finally {
      setIsDeleting(false)
    }
  }

  const columns: Column<FileItem>[] = [
    { key: 'originalName', header: '文件名', render: (row) => row.originalName },
    { key: 'ext', header: '扩展名', render: (row) => row.ext },
    { key: 'sizeBytes', header: '大小', render: (row) => formatBytes(row.sizeBytes) },
    { key: 'bizType', header: '业务类型', render: (row) => row.bizType },
    { key: 'uploaderName', header: '上传人', render: (row) => row.uploaderName ?? row.uploaderId },
    { key: 'status', header: '状态', render: (row) => <StatusBadge status={row.status} /> },
    { key: 'createdAt', header: '上传时间', render: (row) => formatDateTime(row.createdAt) },
    {
      key: 'actions',
      header: '操作',
      render: (row) => (
        <HStack gap={1}>
          <Button label="下载" variant="ghost" size="sm" onClick={() => handleDownload(row)} />
          <Button label="删除" variant="destructive" size="sm" onClick={() => setDeleting(row)} />
        </HStack>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        title="文件管理"
        description="上传、下载与清理系统文件。"
        actions={
          <FileInput
            label="上传文件"
            isLabelHidden
            value={null}
            onChange={handleUpload}
            placeholder="上传文件"
            isDisabled={isUploading}
            isLoading={isUploading}
          />
        }
      />

      <HStack gap={3} align="end" wrap="wrap" style={{ marginTop: 16 }}>
        <TextInput
          label="文件名"
          isLabelHidden
          placeholder="按文件名搜索"
          value={nameFilter}
          onChange={setNameFilter}
        />
        <Button label="查询" variant="secondary" onClick={() => setAppliedName(nameFilter)} />
        <Button
          label="重置"
          variant="ghost"
          onClick={() => {
            setNameFilter('')
            setAppliedName('')
          }}
        />
      </HStack>

      <div style={{ marginTop: 16 }}>
        <Text type="supporting" color="secondary">
          下载会携带当前登录令牌；单文件大小上限以服务端配置为准。
        </Text>
      </div>

      <div style={{ marginTop: 16 }}>
        <DataTable
          columns={columns}
          rows={rows}
          rowKey={(row) => row.id}
          isLoading={isLoading}
          error={error}
          page={page}
          pageSize={10}
          total={total}
          onPageChange={setPage}
          emptyText="暂无文件"
        />
      </div>

      <ConfirmDialog
        isOpen={!!deleting}
        title="删除文件"
        description={`确认删除文件「${deleting?.originalName ?? ''}」？该操作不可撤销。`}
        isSubmitting={isDeleting}
        onConfirm={handleDelete}
        onOpenChange={(open) => {
          if (!open) setDeleting(null)
        }}
      />
    </>
  )
}
