import { useState } from 'react'
import { Button, HStack, Selector, TextInput, useToast } from '@astryxdesign/core'
import { createDict, deleteDict, listDict, updateDict } from '@/api/dict'
import type { DictCreateDTO, DictUpdateDTO, DictVO } from '@/types/dict'
import { DataTable, type Column } from '@/components/DataTable'
import { PageHeader } from '@/components/PageHeader'
import { StatusBadge } from '@/components/StatusBadge'
import { FormDialog } from '@/components/FormDialog'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { usePagedList } from '@/hooks/useList'
import { fallback } from '@/utils/format'

interface DictFormState {
  dictType: string
  dictLabel: string
  dictValue: string
  sortOrder: string
  status: string
  remark: string
}

const EMPTY_FORM: DictFormState = {
  dictType: '',
  dictLabel: '',
  dictValue: '',
  sortOrder: '0',
  status: 'ACTIVE',
  remark: '',
}

export function DictsPage() {
  const toast = useToast()
  const [dictTypeFilter, setDictTypeFilter] = useState('')
  const [appliedType, setAppliedType] = useState('')

  const { rows, total, page, setPage, isLoading, error, refresh } = usePagedList(
    (currentPage, size) =>
      listDict({ page: currentPage, size, dictType: appliedType || undefined }),
    [appliedType],
  )

  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editing, setEditing] = useState<DictVO | null>(null)
  const [form, setForm] = useState<DictFormState>(EMPTY_FORM)
  const [formError, setFormError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [deleting, setDeleting] = useState<DictVO | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  const openCreate = () => {
    setEditing(null)
    setForm(EMPTY_FORM)
    setFormError(null)
    setIsFormOpen(true)
  }

  const openEdit = (dict: DictVO) => {
    setEditing(dict)
    setForm({
      dictType: dict.dictType,
      dictLabel: dict.dictLabel,
      dictValue: dict.dictValue,
      sortOrder: String(dict.sortOrder),
      status: dict.status,
      remark: dict.remark ?? '',
    })
    setFormError(null)
    setIsFormOpen(true)
  }

  const handleSubmit = async () => {
    if (!form.dictType.trim() || !form.dictLabel.trim() || !form.dictValue.trim()) {
      setFormError('字典类型、标签、值均为必填项')
      return
    }
    setIsSubmitting(true)
    setFormError(null)
    try {
      const base = {
        dictType: form.dictType.trim(),
        dictLabel: form.dictLabel.trim(),
        dictValue: form.dictValue.trim(),
        sortOrder: Number(form.sortOrder) || 0,
        status: form.status,
        remark: form.remark || undefined,
      }
      if (editing) {
        await updateDict(editing.id, base as DictUpdateDTO)
        toast({ type: 'info', body: '字典项已更新' })
      } else {
        await createDict(base as DictCreateDTO)
        toast({ type: 'info', body: '字典项已创建' })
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
      await deleteDict(deleting.id)
      toast({ type: 'info', body: '字典项已删除' })
      setDeleting(null)
      refresh()
    } catch (err) {
      toast({ type: 'error', body: (err as Error).message })
    } finally {
      setIsDeleting(false)
    }
  }

  const columns: Column<DictVO>[] = [
    { key: 'dictType', header: '字典类型', render: (row) => row.dictType },
    { key: 'dictLabel', header: '标签', render: (row) => row.dictLabel },
    { key: 'dictValue', header: '值', render: (row) => row.dictValue },
    { key: 'sortOrder', header: '排序', render: (row) => row.sortOrder },
    { key: 'status', header: '状态', render: (row) => <StatusBadge status={row.status} /> },
    { key: 'remark', header: '备注', render: (row) => fallback(row.remark) },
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
        title="数据字典"
        description="维护业务字典项，供各模块统一取值。"
        actions={<Button label="新增字典项" variant="primary" onClick={openCreate} />}
      />

      <HStack gap={3} align="end" wrap="wrap" style={{ marginTop: 16 }}>
        <TextInput
          label="字典类型"
          isLabelHidden
          placeholder="按字典类型搜索"
          value={dictTypeFilter}
          onChange={setDictTypeFilter}
        />
        <Button
          label="查询"
          variant="secondary"
          onClick={() => setAppliedType(dictTypeFilter)}
        />
        <Button
          label="重置"
          variant="ghost"
          onClick={() => {
            setDictTypeFilter('')
            setAppliedType('')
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
          emptyText="暂无字典项"
        />
      </div>

      <FormDialog
        isOpen={isFormOpen}
        title={editing ? '编辑字典项' : '新增字典项'}
        onOpenChange={setIsFormOpen}
        onSubmit={handleSubmit}
        isSubmitting={isSubmitting}
        error={formError}
      >
        <TextInput
          label="字典类型"
          value={form.dictType}
          onChange={(value) => setForm({ ...form, dictType: value })}
          isRequired
        />
        <TextInput
          label="标签"
          value={form.dictLabel}
          onChange={(value) => setForm({ ...form, dictLabel: value })}
          isRequired
        />
        <TextInput
          label="值"
          value={form.dictValue}
          onChange={(value) => setForm({ ...form, dictValue: value })}
          isRequired
        />
        <TextInput
          label="排序"
          value={form.sortOrder}
          onChange={(value) => setForm({ ...form, sortOrder: value })}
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
        <TextInput
          label="备注"
          value={form.remark}
          onChange={(value) => setForm({ ...form, remark: value })}
        />
      </FormDialog>

      <ConfirmDialog
        isOpen={!!deleting}
        title="删除字典项"
        description={`确认删除「${deleting?.dictLabel ?? ''}」？该操作不可撤销。`}
        isSubmitting={isDeleting}
        onConfirm={handleDelete}
        onOpenChange={(open) => {
          if (!open) setDeleting(null)
        }}
      />
    </>
  )
}
