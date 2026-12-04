import { useState } from 'react'
import {
  Button,
  HStack,
  Selector,
  TextArea,
  TextInput,
  useToast,
} from '@astryxdesign/core'
import {
  createSource,
  deleteSource,
  listSources,
  updateSource,
} from '@/api/integration'
import type { SourceCreateRequest, SourceUpdateRequest, SourceVO } from '@/types/integration'
import { DataTable, type Column } from '@/components/DataTable'
import { PageHeader } from '@/components/PageHeader'
import { StatusBadge } from '@/components/StatusBadge'
import { FormDialog } from '@/components/FormDialog'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { useList } from '@/hooks/useList'
import { formatDateTime } from '@/utils/format'

interface SourceFormState {
  code: string
  name: string
  sourceType: string
  tenantKey: string
  priority: string
  status: string
  configJson: string
}

const EMPTY_FORM: SourceFormState = {
  code: '',
  name: '',
  sourceType: 'OAUTH',
  tenantKey: '',
  priority: '0',
  status: 'ACTIVE',
  configJson: '',
}

export function SourcesPage() {
  const toast = useToast()
  const { rows, isLoading, error, refresh } = useList(() => listSources())

  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editing, setEditing] = useState<SourceVO | null>(null)
  const [form, setForm] = useState<SourceFormState>(EMPTY_FORM)
  const [formError, setFormError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [deleting, setDeleting] = useState<SourceVO | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  const openCreate = () => {
    setEditing(null)
    setForm(EMPTY_FORM)
    setFormError(null)
    setIsFormOpen(true)
  }

  const openEdit = (source: SourceVO) => {
    setEditing(source)
    setForm({
      code: source.code,
      name: source.name,
      sourceType: source.sourceType,
      tenantKey: source.tenantKey,
      priority: String(source.priority),
      status: source.status,
      configJson: source.configJson ?? '',
    })
    setFormError(null)
    setIsFormOpen(true)
  }

  const handleSubmit = async () => {
    if (!form.code.trim() || !form.name.trim() || !form.tenantKey.trim()) {
      setFormError('编码、名称、租户标识为必填项')
      return
    }
    setIsSubmitting(true)
    setFormError(null)
    try {
      if (editing) {
        const payload: SourceUpdateRequest = {
          name: form.name.trim(),
          sourceType: form.sourceType,
          tenantKey: form.tenantKey.trim(),
          status: form.status,
          priority: Number(form.priority) || 0,
          configJson: form.configJson || undefined,
        }
        await updateSource(editing.id, payload)
        toast({ type: 'info', body: '身份源已更新' })
      } else {
        const payload: SourceCreateRequest = {
          code: form.code.trim(),
          name: form.name.trim(),
          sourceType: form.sourceType,
          tenantKey: form.tenantKey.trim(),
          priority: Number(form.priority) || 0,
          configJson: form.configJson || undefined,
        }
        await createSource(payload)
        toast({ type: 'info', body: '身份源已创建' })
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
      await deleteSource(deleting.id)
      toast({ type: 'info', body: '身份源已删除' })
      setDeleting(null)
      refresh()
    } catch (err) {
      toast({ type: 'error', body: (err as Error).message })
    } finally {
      setIsDeleting(false)
    }
  }

  const columns: Column<SourceVO>[] = [
    { key: 'code', header: '编码', render: (row) => row.code },
    { key: 'name', header: '名称', render: (row) => row.name },
    { key: 'sourceType', header: '类型', render: (row) => row.sourceType },
    { key: 'tenantKey', header: '租户标识', render: (row) => row.tenantKey },
    { key: 'priority', header: '优先级', render: (row) => row.priority },
    { key: 'status', header: '状态', render: (row) => <StatusBadge status={row.status} /> },
    { key: 'updatedAt', header: '更新时间', render: (row) => formatDateTime(row.updatedAt) },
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
        title="外部身份源"
        description="配置外部身份提供方及其租户信息。"
        actions={<Button label="新增身份源" variant="primary" onClick={openCreate} />}
      />

      <div style={{ marginTop: 16 }}>
        <DataTable
          columns={columns}
          rows={rows}
          rowKey={(row) => row.id}
          isLoading={isLoading}
          error={error}
          emptyText="暂无身份源"
        />
      </div>

      <FormDialog
        isOpen={isFormOpen}
        title={editing ? '编辑身份源' : '新增身份源'}
        onOpenChange={setIsFormOpen}
        onSubmit={handleSubmit}
        isSubmitting={isSubmitting}
        error={formError}
      >
        <TextInput
          label="编码"
          value={form.code}
          onChange={(value) => setForm({ ...form, code: value })}
          isRequired
          isDisabled={!!editing}
        />
        <TextInput
          label="名称"
          value={form.name}
          onChange={(value) => setForm({ ...form, name: value })}
          isRequired
        />
        <Selector
          label="身份源类型"
          options={[
            { label: 'OAuth', value: 'OAUTH' },
            { label: 'OIDC', value: 'OIDC' },
            { label: 'SAML', value: 'SAML' },
            { label: 'SCIM', value: 'SCIM' },
          ]}
          value={form.sourceType}
          onChange={(value) => setForm({ ...form, sourceType: value ?? 'OAUTH' })}
        />
        <TextInput
          label="租户标识"
          value={form.tenantKey}
          onChange={(value) => setForm({ ...form, tenantKey: value })}
          isRequired
        />
        <TextInput
          label="优先级"
          value={form.priority}
          onChange={(value) => setForm({ ...form, priority: value })}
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
        <TextArea
          label="配置 JSON"
          value={form.configJson}
          onChange={(value) => setForm({ ...form, configJson: value })}
          placeholder='{"clientId":"..."}'
        />
      </FormDialog>

      <ConfirmDialog
        isOpen={!!deleting}
        title="删除身份源"
        description={`确认删除身份源「${deleting?.name ?? ''}」？该操作不可撤销。`}
        isSubmitting={isDeleting}
        onConfirm={handleDelete}
        onOpenChange={(open) => {
          if (!open) setDeleting(null)
        }}
      />
    </>
  )
}
