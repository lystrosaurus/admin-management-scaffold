import { useState } from 'react'
import {
  Button,
  HStack,
  MultiSelector,
  Selector,
  Spinner,
  Text,
  TextInput,
  useToast,
} from '@astryxdesign/core'
import {
  assignPermissions,
  createRole,
  deleteRole,
  listRoles,
  updateRole,
} from '@/api/role'
import { getPermissionsByRoleId, listPermissions } from '@/api/permission'
import type { CreateRoleRequest, Role, UpdateRoleRequest } from '@/types/role'
import type { Status } from '@/types/api'
import { DataTable, type Column } from '@/components/DataTable'
import { PageHeader } from '@/components/PageHeader'
import { StatusBadge } from '@/components/StatusBadge'
import { FormDialog } from '@/components/FormDialog'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { useList } from '@/hooks/useList'
import { formatDateTime, fallback } from '@/utils/format'

interface RoleFormState {
  code: string
  name: string
  description: string
  status: string
}

const EMPTY_FORM: RoleFormState = { code: '', name: '', description: '', status: 'ACTIVE' }

export function RolesPage() {
  const toast = useToast()
  const { rows, isLoading, error, refresh } = useList(() => listRoles({ page: 1, size: 100 }))
  const permissions = useList(() => listPermissions())

  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editing, setEditing] = useState<Role | null>(null)
  const [form, setForm] = useState<RoleFormState>(EMPTY_FORM)
  const [formError, setFormError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const [permissionRole, setPermissionRole] = useState<Role | null>(null)
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([])
  const [isPermissionLoading, setIsPermissionLoading] = useState(false)
  const [isSavingPermissions, setIsSavingPermissions] = useState(false)

  const [deleting, setDeleting] = useState<Role | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  const openCreate = () => {
    setEditing(null)
    setForm(EMPTY_FORM)
    setFormError(null)
    setIsFormOpen(true)
  }

  const openEdit = (role: Role) => {
    setEditing(role)
    setForm({
      code: role.code,
      name: role.name,
      description: role.description ?? '',
      status: role.status,
    })
    setFormError(null)
    setIsFormOpen(true)
  }

  const handleSubmit = async () => {
    if (!editing && (!form.code.trim() || !form.name.trim())) {
      setFormError('角色编码与名称为必填项')
      return
    }
    setIsSubmitting(true)
    setFormError(null)
    try {
      if (editing) {
        const payload: UpdateRoleRequest = {
          name: form.name,
          description: form.description || undefined,
          status: form.status as Status,
        }
        await updateRole(editing.id, payload)
        toast({ type: 'info', body: '角色已更新' })
      } else {
        const payload: CreateRoleRequest = {
          code: form.code.trim(),
          name: form.name.trim(),
          description: form.description || undefined,
          status: form.status as Status,
        }
        await createRole(payload)
        toast({ type: 'info', body: '角色已创建' })
      }
      setIsFormOpen(false)
      refresh()
    } catch (err) {
      setFormError((err as Error).message)
    } finally {
      setIsSubmitting(false)
    }
  }

  const openPermissions = async (role: Role) => {
    setPermissionRole(role)
    setSelectedPermissions([])
    setIsPermissionLoading(true)
    try {
      const granted = await getPermissionsByRoleId(role.id)
      setSelectedPermissions(granted.map((permission) => String(permission.id)))
    } catch (err) {
      toast({ type: 'error', body: (err as Error).message })
    } finally {
      setIsPermissionLoading(false)
    }
  }

  const handleSavePermissions = async () => {
    if (!permissionRole) return
    setIsSavingPermissions(true)
    try {
      await assignPermissions(permissionRole.id, selectedPermissions.map(Number))
      toast({ type: 'info', body: '权限已保存' })
      setPermissionRole(null)
    } catch (err) {
      toast({ type: 'error', body: (err as Error).message })
    } finally {
      setIsSavingPermissions(false)
    }
  }

  const handleDelete = async () => {
    if (!deleting) return
    setIsDeleting(true)
    try {
      await deleteRole(deleting.id)
      toast({ type: 'info', body: '角色已删除' })
      setDeleting(null)
      refresh()
    } catch (err) {
      toast({ type: 'error', body: (err as Error).message })
    } finally {
      setIsDeleting(false)
    }
  }

  const columns: Column<Role>[] = [
    { key: 'code', header: '角色编码', render: (row) => row.code },
    { key: 'name', header: '角色名称', render: (row) => row.name },
    { key: 'description', header: '描述', render: (row) => fallback(row.description) },
    { key: 'status', header: '状态', render: (row) => <StatusBadge status={row.status} /> },
    { key: 'createdAt', header: '创建时间', render: (row) => formatDateTime(row.createdAt) },
    {
      key: 'actions',
      header: '操作',
      render: (row) => (
        <HStack gap={1}>
          <Button label="编辑" variant="ghost" size="sm" onClick={() => openEdit(row)} />
          <Button
            label="分配权限"
            variant="ghost"
            size="sm"
            onClick={() => openPermissions(row)}
          />
          <Button label="删除" variant="destructive" size="sm" onClick={() => setDeleting(row)} />
        </HStack>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        title="角色管理"
        description="维护角色基础信息，并为角色分配权限点。"
        actions={<Button label="新增角色" variant="primary" onClick={openCreate} />}
      />

      <div style={{ marginTop: 16 }}>
        <DataTable
          columns={columns}
          rows={rows}
          rowKey={(row) => row.id}
          isLoading={isLoading}
          error={error}
          emptyText="暂无角色"
        />
      </div>

      <FormDialog
        isOpen={isFormOpen}
        title={editing ? '编辑角色' : '新增角色'}
        onOpenChange={setIsFormOpen}
        onSubmit={handleSubmit}
        isSubmitting={isSubmitting}
        error={formError}
      >
        <TextInput
          label="角色编码"
          value={form.code}
          onChange={(value) => setForm({ ...form, code: value })}
          isRequired
          isDisabled={!!editing}
        />
        <TextInput
          label="角色名称"
          value={form.name}
          onChange={(value) => setForm({ ...form, name: value })}
          isRequired
        />
        <TextInput
          label="描述"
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

      <FormDialog
        isOpen={!!permissionRole}
        title={`分配权限 · ${permissionRole?.name ?? ''}`}
        onOpenChange={(open) => {
          if (!open) setPermissionRole(null)
        }}
        onSubmit={handleSavePermissions}
        isSubmitting={isSavingPermissions}
        submitLabel="保存权限"
      >
        {isPermissionLoading ? (
          <Spinner label="加载权限" />
        ) : (
          <>
            <Text type="supporting" color="secondary">
              共 {permissions.rows.length} 个权限点，已选择 {selectedPermissions.length} 个。
            </Text>
            <MultiSelector
              label="权限点"
              options={permissions.rows.map((permission) => ({
                label: `${permission.name}（${permission.code}）`,
                value: String(permission.id),
              }))}
              value={selectedPermissions}
              onChange={setSelectedPermissions}
              placeholder="选择权限"
            />
          </>
        )}
      </FormDialog>

      <ConfirmDialog
        isOpen={!!deleting}
        title="删除角色"
        description={`确认删除角色「${deleting?.name ?? ''}」？该操作不可撤销。`}
        isSubmitting={isDeleting}
        onConfirm={handleDelete}
        onOpenChange={(open) => {
          if (!open) setDeleting(null)
        }}
      />
    </>
  )
}
