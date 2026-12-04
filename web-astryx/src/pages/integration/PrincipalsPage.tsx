import { useState } from 'react'
import { Button, HStack, Selector, TextInput, useToast } from '@astryxdesign/core'
import {
  createPrincipal,
  deletePrincipal,
  listPrincipals,
  listSources,
  updatePrincipal,
} from '@/api/integration'
import type {
  PrincipalCreateRequest,
  PrincipalUpdateRequest,
  PrincipalVO,
} from '@/types/integration'
import { DataTable, type Column } from '@/components/DataTable'
import { PageHeader } from '@/components/PageHeader'
import { StatusBadge } from '@/components/StatusBadge'
import { FormDialog } from '@/components/FormDialog'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { useList } from '@/hooks/useList'
import { fallback, formatDateTime } from '@/utils/format'

interface PrincipalFormState {
  sourceId: string
  principalType: string
  externalKey: string
  displayName: string
  status: string
  linkStatus: string
}

const EMPTY_FORM: PrincipalFormState = {
  sourceId: '',
  principalType: 'USER',
  externalKey: '',
  displayName: '',
  status: 'ACTIVE',
  linkStatus: '',
}

export function PrincipalsPage() {
  const toast = useToast()
  const [sourceFilter, setSourceFilter] = useState('')
  const [linkFilter, setLinkFilter] = useState('')
  const [applied, setApplied] = useState({ sourceId: '', linkStatus: '' })

  const sources = useList(() => listSources())
  const { rows, isLoading, error, refresh } = useList(
    () =>
      listPrincipals({
        sourceId: applied.sourceId ? Number(applied.sourceId) : undefined,
        linkStatus: applied.linkStatus || undefined,
      }),
    [applied],
  )

  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editing, setEditing] = useState<PrincipalVO | null>(null)
  const [form, setForm] = useState<PrincipalFormState>(EMPTY_FORM)
  const [formError, setFormError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [deleting, setDeleting] = useState<PrincipalVO | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  const sourceOptions = sources.rows.map((source) => ({
    label: source.name,
    value: String(source.id),
  }))

  const openCreate = () => {
    setEditing(null)
    setForm(EMPTY_FORM)
    setFormError(null)
    setIsFormOpen(true)
  }

  const openEdit = (principal: PrincipalVO) => {
    setEditing(principal)
    setForm({
      sourceId: String(principal.sourceId),
      principalType: principal.principalType,
      externalKey: principal.externalKey,
      displayName: principal.displayName,
      status: principal.status,
      linkStatus: principal.linkStatus ?? '',
    })
    setFormError(null)
    setIsFormOpen(true)
  }

  const handleSubmit = async () => {
    if (!editing && (!form.sourceId || !form.externalKey.trim() || !form.displayName.trim())) {
      setFormError('身份源、外部标识、显示名称为必填项')
      return
    }
    setIsSubmitting(true)
    setFormError(null)
    try {
      if (editing) {
        const payload: PrincipalUpdateRequest = {
          displayName: form.displayName.trim(),
          status: form.status,
          linkStatus: form.linkStatus || undefined,
        }
        await updatePrincipal(editing.id, payload)
        toast({ type: 'info', body: '外部主体已更新' })
      } else {
        const payload: PrincipalCreateRequest = {
          sourceId: Number(form.sourceId),
          principalType: form.principalType,
          externalKey: form.externalKey.trim(),
          displayName: form.displayName.trim(),
        }
        await createPrincipal(payload)
        toast({ type: 'info', body: '外部主体已创建' })
      }
      setIsFormOpen(false)
      refresh()
    } catch (err) {
      setFormError((err as Error).message)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleDelete = async () => {
    if (!deleting) return
    setIsDeleting(true)
    try {
      await deletePrincipal(deleting.id)
      toast({ type: 'info', body: '外部主体已删除' })
      setDeleting(null)
      refresh()
    } catch (err) {
      toast({ type: 'error', body: (err as Error).message })
    } finally {
      setIsDeleting(false)
    }
  }

  const columns: Column<PrincipalVO>[] = [
    { key: 'externalKey', header: '外部标识', render: (row) => row.externalKey },
    { key: 'displayName', header: '显示名称', render: (row) => row.displayName },
    { key: 'sourceName', header: '身份源', render: (row) => fallback(row.sourceName) },
    { key: 'principalType', header: '主体类型', render: (row) => row.principalType },
    { key: 'linkStatus', header: '绑定状态', render: (row) => <StatusBadge status={row.linkStatus} /> },
    { key: 'lastSyncAt', header: '最近同步', render: (row) => formatDateTime(row.lastSyncAt) },
    { key: 'createdAt', header: '创建时间', render: (row) => formatDateTime(row.createdAt) },
    {
      key: 'actions',
      header: '操作',
      render: (row) => (
        <HStack gap={1}>
          <Button label="编辑" variant="ghost" size="sm" onClick={() => openEdit(row)} />
          <Button label="删除" variant="destructive" size="sm" onClick={() => setDeleting(row)} />
        </HStack>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        title="外部主体"
        description="查看来自外部身份源的主体，并维护绑定状态。"
        actions={<Button label="新增主体" variant="primary" onClick={openCreate} />}
      />

      <HStack gap={3} align="end" wrap="wrap" style={{ marginTop: 16 }}>
        <Selector
          label="身份源"
          isLabelHidden
          placeholder="全部身份源"
          options={sourceOptions}
          value={sourceFilter}
          onChange={(value) => setSourceFilter(value ?? '')}
        />
        <Selector
          label="绑定状态"
          isLabelHidden
          placeholder="全部状态"
          options={[
            { label: '已绑定', value: 'LINKED' },
            { label: '未绑定', value: 'UNLINKED' },
          ]}
          value={linkFilter}
          onChange={(value) => setLinkFilter(value ?? '')}
        />
        <Button
          label="查询"
          variant="secondary"
          onClick={() => setApplied({ sourceId: sourceFilter, linkStatus: linkFilter })}
        />
        <Button
          label="重置"
          variant="ghost"
          onClick={() => {
            setSourceFilter('')
            setLinkFilter('')
            setApplied({ sourceId: '', linkStatus: '' })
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
          emptyText="暂无外部主体"
        />
      </div>

      <FormDialog
        isOpen={isFormOpen}
        title={editing ? '编辑外部主体' : '新增外部主体'}
        onOpenChange={setIsFormOpen}
        onSubmit={handleSubmit}
        isSubmitting={isSubmitting}
        error={formError}
      >
        <Selector
          label="身份源"
          options={sourceOptions}
          value={form.sourceId}
          onChange={(value) => setForm({ ...form, sourceId: value ?? '' })}
          isDisabled={!!editing}
          placeholder="选择身份源"
        />
        <Selector
          label="主体类型"
          options={[
            { label: '用户', value: 'USER' },
            { label: '部门', value: 'DEPARTMENT' },
          ]}
          value={form.principalType}
          onChange={(value) => setForm({ ...form, principalType: value ?? 'USER' })}
          isDisabled={!!editing}
        />
        <TextInput
          label="外部标识"
          value={form.externalKey}
          onChange={(value) => setForm({ ...form, externalKey: value })}
          isRequired
          isDisabled={!!editing}
        />
        <TextInput
          label="显示名称"
          value={form.displayName}
          onChange={(value) => setForm({ ...form, displayName: value })}
          isRequired
        />
        <Selector
          label="绑定状态"
          options={[
            { label: '已绑定', value: 'LINKED' },
            { label: '未绑定', value: 'UNLINKED' },
          ]}
          value={form.linkStatus}
          onChange={(value) => setForm({ ...form, linkStatus: value ?? '' })}
          placeholder="不修改"
        />
        <Selector
          label="状态"
          options={[
            { label: '启用', value: 'ACTIVE' },
            { label: '停用', value: 'INACTIVE' },
          ]}
          value={form.status}
          onChange={(value) => setForm({ ...form, status: value ?? 'ACTIVE' })}
        />
      </FormDialog>

      <ConfirmDialog
        isOpen={!!deleting}
        title="删除外部主体"
        description={`确认删除「${deleting?.displayName ?? ''}」？该操作不可撤销。`}
        isSubmitting={isDeleting}
        onConfirm={handleDelete}
        onOpenChange={(open) => {
          if (!open) setDeleting(null)
        }}
      />
    </>
  )
}
