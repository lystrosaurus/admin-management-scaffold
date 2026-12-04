import { useState } from 'react'
import { Button, HStack, Selector, TextInput, useToast } from '@astryxdesign/core'
import {
  createEmployee,
  deleteEmployee,
  listEmployees,
  updateEmployee,
} from '@/api/employee'
import { listOrgUnits } from '@/api/orgUnit'
import type { CreateEmployeeRequest, Employee, UpdateEmployeeRequest } from '@/types/employee'
import type { Status } from '@/types/api'
import { DataTable, type Column } from '@/components/DataTable'
import { PageHeader } from '@/components/PageHeader'
import { StatusBadge } from '@/components/StatusBadge'
import { FormDialog } from '@/components/FormDialog'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { useList, usePagedList } from '@/hooks/useList'
import { fallback, formatDateTime } from '@/utils/format'

interface EmployeeFormState {
  userId: string
  name: string
  employeeNo: string
  orgUnitId: string
  position: string
  email: string
  phone: string
  status: string
}

const EMPTY_FORM: EmployeeFormState = {
  userId: '',
  name: '',
  employeeNo: '',
  orgUnitId: '',
  position: '',
  email: '',
  phone: '',
  status: 'ACTIVE',
}

export function EmployeesPage() {
  const toast = useToast()
  const [keyword, setKeyword] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [applied, setApplied] = useState({ keyword: '', status: '' })

  const { rows, total, page, setPage, isLoading, error, refresh } = usePagedList(
    (currentPage, size) =>
      listEmployees({
        page: currentPage,
        size,
        keyword: applied.keyword || undefined,
        employmentStatus: (applied.status || undefined) as Status | undefined,
      }),
    [applied],
  )

  const orgUnits = useList(() => listOrgUnits())
  const orgOptions = flattenOrgUnits(orgUnits.rows).map((unit) => ({
    label: `${'　'.repeat(unit.depth)}${unit.name}`,
    value: String(unit.id),
  }))

  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editing, setEditing] = useState<Employee | null>(null)
  const [form, setForm] = useState<EmployeeFormState>(EMPTY_FORM)
  const [formError, setFormError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [deleting, setDeleting] = useState<Employee | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  const openCreate = () => {
    setEditing(null)
    setForm(EMPTY_FORM)
    setFormError(null)
    setIsFormOpen(true)
  }

  const openEdit = (employee: Employee) => {
    setEditing(employee)
    setForm({
      userId: String(employee.userId),
      name: employee.name,
      employeeNo: employee.employeeNo,
      orgUnitId: employee.orgUnitId ? String(employee.orgUnitId) : '',
      position: employee.position ?? '',
      email: employee.email ?? '',
      phone: employee.phone ?? '',
      status: employee.status,
    })
    setFormError(null)
    setIsFormOpen(true)
  }

  const handleSubmit = async () => {
    if (!editing && (!form.userId || !form.name.trim() || !form.employeeNo.trim())) {
      setFormError('关联用户 ID、姓名、工号为必填项')
      return
    }
    setIsSubmitting(true)
    setFormError(null)
    try {
      const base = {
        name: form.name.trim(),
        employeeNo: form.employeeNo.trim(),
        orgUnitId: form.orgUnitId ? Number(form.orgUnitId) : undefined,
        position: form.position || undefined,
        email: form.email || undefined,
        phone: form.phone || undefined,
        status: form.status as Status,
      }
      if (editing) {
        await updateEmployee(editing.id, base as UpdateEmployeeRequest)
        toast({ type: 'info', body: '员工信息已更新' })
      } else {
        await createEmployee({ ...base, userId: Number(form.userId) } as CreateEmployeeRequest)
        toast({ type: 'info', body: '员工已创建' })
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
      await deleteEmployee(deleting.id)
      toast({ type: 'info', body: '员工已删除' })
      setDeleting(null)
      refresh()
    } catch (err) {
      toast({ type: 'error', body: (err as Error).message })
    } finally {
      setIsDeleting(false)
    }
  }

  const columns: Column<Employee>[] = [
    { key: 'employeeNo', header: '工号', render: (row) => row.employeeNo },
    { key: 'name', header: '姓名', render: (row) => row.name },
    { key: 'username', header: '关联账号', render: (row) => fallback(row.username) },
    { key: 'orgUnitName', header: '组织', render: (row) => fallback(row.orgUnitName) },
    { key: 'position', header: '职位', render: (row) => fallback(row.position) },
    { key: 'email', header: '邮箱', render: (row) => fallback(row.email) },
    { key: 'status', header: '状态', render: (row) => <StatusBadge status={row.status} /> },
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
        title="员工管理"
        description="维护员工档案、组织归属与联系方式。"
        actions={<Button label="新增员工" variant="primary" onClick={openCreate} />}
      />

      <HStack gap={3} align="end" wrap="wrap" style={{ marginTop: 16 }}>
        <TextInput
          label="关键词"
          isLabelHidden
          placeholder="姓名 / 工号 / 手机号"
          value={keyword}
          onChange={setKeyword}
        />
        <Selector
          label="在职状态"
          isLabelHidden
          placeholder="全部状态"
          options={[
            { label: '在职', value: 'ACTIVE' },
            { label: '离职', value: 'INACTIVE' },
          ]}
          value={statusFilter}
          onChange={(value) => setStatusFilter(value ?? '')}
        />
        <Button
          label="查询"
          variant="secondary"
          onClick={() => setApplied({ keyword, status: statusFilter })}
        />
        <Button
          label="重置"
          variant="ghost"
          onClick={() => {
            setKeyword('')
            setStatusFilter('')
            setApplied({ keyword: '', status: '' })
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
          emptyText="暂无员工"
        />
      </div>

      <FormDialog
        isOpen={isFormOpen}
        title={editing ? '编辑员工' : '新增员工'}
        onOpenChange={setIsFormOpen}
        onSubmit={handleSubmit}
        isSubmitting={isSubmitting}
        error={formError}
      >
        {!editing ? (
          <TextInput
            label="关联用户 ID"
            value={form.userId}
            onChange={(value) => setForm({ ...form, userId: value })}
            isRequired
          />
        ) : null}
        <TextInput
          label="姓名"
          value={form.name}
          onChange={(value) => setForm({ ...form, name: value })}
          isRequired
        />
        <TextInput
          label="工号"
          value={form.employeeNo}
          onChange={(value) => setForm({ ...form, employeeNo: value })}
          isRequired
        />
        <Selector
          label="所属组织"
          options={orgOptions}
          value={form.orgUnitId}
          onChange={(value) => setForm({ ...form, orgUnitId: value ?? '' })}
          placeholder="选择组织"
        />
        <TextInput
          label="职位"
          value={form.position}
          onChange={(value) => setForm({ ...form, position: value })}
        />
        <TextInput
          label="邮箱"
          type="email"
          value={form.email}
          onChange={(value) => setForm({ ...form, email: value })}
        />
        <TextInput
          label="手机号"
          value={form.phone}
          onChange={(value) => setForm({ ...form, phone: value })}
        />
        <Selector
          label="在职状态"
          options={[
            { label: '在职', value: 'ACTIVE' },
            { label: '离职', value: 'INACTIVE' },
          ]}
          value={form.status}
          onChange={(value) => setForm({ ...form, status: value ?? 'ACTIVE' })}
        />
      </FormDialog>

      <ConfirmDialog
        isOpen={!!deleting}
        title="删除员工"
        description={`确认删除员工「${deleting?.name ?? ''}」？该操作不可撤销。`}
        isSubmitting={isDeleting}
        onConfirm={handleDelete}
        onOpenChange={(open) => {
          if (!open) setDeleting(null)
        }}
      />
    </>
  )
}

function flattenOrgUnits(
  units: Array<{ id: number; name: string; children?: unknown[] }>,
  depth = 0,
): Array<{ id: number; name: string; depth: number }> {
  return units.flatMap((unit) => [
    { id: unit.id, name: unit.name, depth },
    ...flattenOrgUnits(
      (unit.children ?? []) as Array<{ id: number; name: string; children?: unknown[] }>,
      depth + 1,
    ),
  ])
}
