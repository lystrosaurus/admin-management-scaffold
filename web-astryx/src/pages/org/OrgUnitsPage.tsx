import { useState } from 'react'
import { Button, HStack, Selector, TextInput, useToast } from '@astryxdesign/core'
import {
  createOrgUnit,
  deleteOrgUnit,
  listOrgUnits,
  updateOrgUnit,
} from '@/api/orgUnit'
import type { CreateOrgUnitRequest, OrgUnit, OrgUnitType, UpdateOrgUnitRequest } from '@/types/orgUnit'
import type { Status } from '@/types/api'
import { DataTable, type Column } from '@/components/DataTable'
import { PageHeader } from '@/components/PageHeader'
import { StatusBadge } from '@/components/StatusBadge'
import { FormDialog } from '@/components/FormDialog'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { useList } from '@/hooks/useList'
import { fallback } from '@/utils/format'

interface OrgRow extends OrgUnit {
  depth: number
}

interface OrgFormState {
  parentId: string
  name: string
  code: string
  type: OrgUnitType
  leaderId: string
  sort: string
  status: string
}

const EMPTY_FORM: OrgFormState = {
  parentId: '',
  name: '',
  code: '',
  type: 'DEPARTMENT',
  leaderId: '',
  sort: '0',
  status: 'ACTIVE',
}

const TYPE_LABEL: Record<OrgUnitType, string> = {
  COMPANY: '公司',
  DEPARTMENT: '部门',
  TEAM: '团队',
}

const flatten = (items: OrgUnit[], depth = 0): OrgRow[] =>
  items.flatMap((item) => [{ ...item, depth }, ...flatten(item.children ?? [], depth + 1)])

export function OrgUnitsPage() {
  const toast = useToast()
  const { rows: tree, isLoading, error, refresh } = useList(() => listOrgUnits())
  const flat = flatten(tree)

  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editing, setEditing] = useState<OrgUnit | null>(null)
  const [form, setForm] = useState<OrgFormState>(EMPTY_FORM)
  const [formError, setFormError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [deleting, setDeleting] = useState<OrgUnit | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  const parentOptions = [
    { label: '无上级（顶级组织）', value: '' },
    ...flat
      .filter((item) => item.id !== editing?.id)
      .map((item) => ({
        label: `${'　'.repeat(item.depth)}${item.name}`,
        value: String(item.id),
      })),
  ]

  const openCreate = () => {
    setEditing(null)
    setForm(EMPTY_FORM)
    setFormError(null)
    setIsFormOpen(true)
  }

  const openEdit = (item: OrgUnit) => {
    setEditing(item)
    setForm({
      parentId: item.parentId ? String(item.parentId) : '',
      name: item.name,
      code: item.code,
      type: item.type,
      leaderId: item.leaderId ? String(item.leaderId) : '',
      sort: String(item.sort),
      status: item.status,
    })
    setFormError(null)
    setIsFormOpen(true)
  }

  const handleSubmit = async () => {
    if (!form.name.trim() || !form.code.trim()) {
      setFormError('组织名称与编码不能为空')
      return
    }
    setIsSubmitting(true)
    setFormError(null)
    try {
      const base = {
        parentId: form.parentId ? Number(form.parentId) : undefined,
        name: form.name.trim(),
        code: form.code.trim(),
        type: form.type,
        leaderId: form.leaderId ? Number(form.leaderId) : undefined,
        sort: Number(form.sort) || 0,
        status: form.status as Status,
      }
      if (editing) {
        await updateOrgUnit(editing.id, base as UpdateOrgUnitRequest)
        toast({ type: 'info', body: '组织单元已更新' })
      } else {
        await createOrgUnit(base as CreateOrgUnitRequest)
        toast({ type: 'info', body: '组织单元已创建' })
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
      await deleteOrgUnit(deleting.id)
      toast({ type: 'info', body: '组织单元已删除' })
      setDeleting(null)
      refresh()
    } catch (err) {
      toast({ type: 'error', body: (err as Error).message })
    } finally {
      setIsDeleting(false)
    }
  }

  const columns: Column<OrgRow>[] = [
    {
      key: 'name',
      header: '组织名称',
      render: (row) => <span style={{ paddingLeft: row.depth * 20 }}>{row.name}</span>,
    },
    { key: 'code', header: '组织编码', render: (row) => row.code },
    { key: 'type', header: '类型', render: (row) => TYPE_LABEL[row.type] },
    { key: 'leaderName', header: '负责人', render: (row) => fallback(row.leaderName) },
    { key: 'sort', header: '排序', render: (row) => row.sort },
    { key: 'status', header: '状态', render: (row) => <StatusBadge status={row.status} /> },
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
        title="组织单元"
        description="维护公司、部门与团队层级结构。"
        actions={<Button label="新增组织" variant="primary" onClick={openCreate} />}
      />

      <div style={{ marginTop: 16 }}>
        <DataTable
          columns={columns}
          rows={flat}
          rowKey={(row) => row.id}
          isLoading={isLoading}
          error={error}
          emptyText="暂无组织单元"
        />
      </div>

      <FormDialog
        isOpen={isFormOpen}
        title={editing ? '编辑组织单元' : '新增组织单元'}
        onOpenChange={setIsFormOpen}
        onSubmit={handleSubmit}
        isSubmitting={isSubmitting}
        error={formError}
      >
        <Selector
          label="上级组织"
          options={parentOptions}
          value={form.parentId}
          onChange={(value) => setForm({ ...form, parentId: value ?? '' })}
        />
        <TextInput
          label="组织名称"
          value={form.name}
          onChange={(value) => setForm({ ...form, name: value })}
          isRequired
        />
        <TextInput
          label="组织编码"
          value={form.code}
          onChange={(value) => setForm({ ...form, code: value })}
          isRequired
          isDisabled={!!editing}
        />
        <Selector
          label="组织类型"
          options={[
            { label: '公司', value: 'COMPANY' },
            { label: '部门', value: 'DEPARTMENT' },
            { label: '团队', value: 'TEAM' },
          ]}
          value={form.type}
          onChange={(value) => setForm({ ...form, type: (value as OrgUnitType) ?? 'DEPARTMENT' })}
        />
        <TextInput
          label="负责人员工 ID"
          value={form.leaderId}
          onChange={(value) => setForm({ ...form, leaderId: value })}
        />
        <TextInput
          label="排序"
          value={form.sort}
          onChange={(value) => setForm({ ...form, sort: value })}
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
        title="删除组织单元"
        description={`确认删除「${deleting?.name ?? ''}」？该操作不可撤销。`}
        isSubmitting={isDeleting}
        onConfirm={handleDelete}
        onOpenChange={(open) => {
          if (!open) setDeleting(null)
        }}
      />
    </>
  )
}
