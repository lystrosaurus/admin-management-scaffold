import { useState } from 'react'
import { Button, HStack, Selector, TextInput, useToast } from '@astryxdesign/core'
import { createConfig, deleteConfig, listConfig, updateConfig } from '@/api/config'
import type { ConfigItemCreateDTO, ConfigItemUpdateDTO, ConfigItemVO } from '@/types/config'
import { DataTable, type Column } from '@/components/DataTable'
import { PageHeader } from '@/components/PageHeader'
import { StatusBadge } from '@/components/StatusBadge'
import { FormDialog } from '@/components/FormDialog'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { usePagedList } from '@/hooks/useList'
import { fallback, formatDateTime } from '@/utils/format'

interface ConfigFormState {
  configKey: string
  configValue: string
  configType: string
  description: string
  status: string
}

const EMPTY_FORM: ConfigFormState = {
  configKey: '',
  configValue: '',
  configType: 'STRING',
  description: '',
  status: 'ACTIVE',
}

export function ConfigsPage() {
  const toast = useToast()
  const [keyFilter, setKeyFilter] = useState('')
  const [appliedKey, setAppliedKey] = useState('')

  const { rows, total, page, setPage, isLoading, error, refresh } = usePagedList(
    (currentPage, size) =>
      listConfig({ page: currentPage, size, configKey: appliedKey || undefined }),
    [appliedKey],
  )

  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editing, setEditing] = useState<ConfigItemVO | null>(null)
  const [form, setForm] = useState<ConfigFormState>(EMPTY_FORM)
  const [formError, setFormError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [deleting, setDeleting] = useState<ConfigItemVO | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  const openCreate = () => {
    setEditing(null)
    setForm(EMPTY_FORM)
    setFormError(null)
    setIsFormOpen(true)
  }

  const openEdit = (item: ConfigItemVO) => {
    setEditing(item)
    setForm({
      configKey: item.configKey,
      configValue: item.configValue,
      configType: item.configType,
      description: item.description ?? '',
      status: item.status,
    })
    setFormError(null)
    setIsFormOpen(true)
  }

  const handleSubmit = async () => {
    if (!form.configKey.trim() || !form.configValue.trim()) {
      setFormError('配置键与配置值不能为空')
      return
    }
    setIsSubmitting(true)
    setFormError(null)
    try {
      const base = {
        configKey: form.configKey.trim(),
        configValue: form.configValue,
        configType: form.configType || 'STRING',
        description: form.description || undefined,
        status: form.status,
      }
      if (editing) {
        await updateConfig(editing.id, base as ConfigItemUpdateDTO)
        toast({ type: 'info', body: '配置项已更新' })
      } else {
        await createConfig(base as ConfigItemCreateDTO)
        toast({ type: 'info', body: '配置项已创建' })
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
      await deleteConfig(deleting.id)
      toast({ type: 'info', body: '配置项已删除' })
      setDeleting(null)
      refresh()
    } catch (err) {
      toast({ type: 'error', body: (err as Error).message })
    } finally {
      setIsDeleting(false)
    }
  }

  const columns: Column<ConfigItemVO>[] = [
    { key: 'configKey', header: '配置键', render: (row) => row.configKey },
    { key: 'configValue', header: '配置值', render: (row) => row.configValue },
    { key: 'configType', header: '类型', render: (row) => row.configType },
    { key: 'description', header: '说明', render: (row) => fallback(row.description) },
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
        title="配置项"
        description="维护系统运行时配置，修改后请确认影响范围。"
        actions={<Button label="新增配置" variant="primary" onClick={openCreate} />}
      />

      <HStack gap={3} align="end" wrap="wrap" style={{ marginTop: 16 }}>
        <TextInput
          label="配置键"
          isLabelHidden
          placeholder="按配置键搜索"
          value={keyFilter}
          onChange={setKeyFilter}
        />
        <Button label="查询" variant="secondary" onClick={() => setAppliedKey(keyFilter)} />
        <Button
          label="重置"
          variant="ghost"
          onClick={() => {
            setKeyFilter('')
            setAppliedKey('')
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
          page={page}
          pageSize={10}
          total={total}
          onPageChange={setPage}
          emptyText="暂无配置项"
        />
      </div>

      <FormDialog
        isOpen={isFormOpen}
        title={editing ? '编辑配置项' : '新增配置项'}
        onOpenChange={setIsFormOpen}
        onSubmit={handleSubmit}
        isSubmitting={isSubmitting}
        error={formError}
      >
        <TextInput
          label="配置键"
          value={form.configKey}
          onChange={(value) => setForm({ ...form, configKey: value })}
          isRequired
        />
        <TextInput
          label="配置值"
          value={form.configValue}
          onChange={(value) => setForm({ ...form, configValue: value })}
          isRequired
        />
        <Selector
          label="配置类型"
          options={[
            { label: '字符串', value: 'STRING' },
            { label: '数字', value: 'NUMBER' },
            { label: '布尔', value: 'BOOLEAN' },
            { label: 'JSON', value: 'JSON' },
          ]}
          value={form.configType}
          onChange={(value) => setForm({ ...form, configType: value ?? 'STRING' })}
        />
        <TextInput
          label="说明"
          value={form.description}
          onChange={(value) => setForm({ ...form, description: value })}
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
        title="删除配置项"
        description={`确认删除配置「${deleting?.configKey ?? ''}」？该操作不可撤销。`}
        isSubmitting={isDeleting}
        onConfirm={handleDelete}
        onOpenChange={(open) => {
          if (!open) setDeleting(null)
        }}
      />
    </>
  )
}
