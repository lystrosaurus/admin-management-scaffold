import { useState } from 'react'
import {
  Banner,
  Button,
  HStack,
  MultiSelector,
  Selector,
  TextInput,
  useToast,
} from '@astryxdesign/core'
import { createUser, deleteUser, listUsers, updateUser } from '@/api/user'
import { listRoles } from '@/api/role'
import type { CreateUserRequest, UpdateUserRequest, User } from '@/types/user'
import type { Status } from '@/types/api'
import { DataTable, type Column } from '@/components/DataTable'
import { PageHeader } from '@/components/PageHeader'
import { StatusBadge } from '@/components/StatusBadge'
import { FormDialog } from '@/components/FormDialog'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { useList, usePagedList } from '@/hooks/useList'
import { formatDateTime, fallback } from '@/utils/format'

interface UserFilters {
  username: string
  nickname: string
  status: string
}

interface UserFormState {
  username: string
  nickname: string
  password: string
  email: string
  phone: string
  status: string
  roleIds: string[]
}

const EMPTY_FORM: UserFormState = {
  username: '',
  nickname: '',
  password: '',
  email: '',
  phone: '',
  status: 'ACTIVE',
  roleIds: [],
}

export function UsersPage() {
  const toast = useToast()
  const [filters, setFilters] = useState<UserFilters>({ username: '', nickname: '', status: '' })
  const [appliedFilters, setAppliedFilters] = useState<UserFilters>(filters)

  const { rows, total, page, setPage, isLoading, error, refresh } = usePagedList(
    (currentPage, size) =>
      listUsers({
        page: currentPage,
        size,
        username: appliedFilters.username || undefined,
        nickname: appliedFilters.nickname || undefined,
        status: (appliedFilters.status || undefined) as Status | undefined,
      }),
    [appliedFilters],
  )

  const roles = useList(() => listRoles({ page: 1, size: 100 }))
  const roleOptions = roles.rows.map((role) => ({ label: role.name, value: String(role.id) }))

  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editing, setEditing] = useState<User | null>(null)
  const [form, setForm] = useState<UserFormState>(EMPTY_FORM)
  const [formError, setFormError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [deleting, setDeleting] = useState<User | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  const openCreate = () => {
    setEditing(null)
    setForm(EMPTY_FORM)
    setFormError(null)
    setIsFormOpen(true)
  }

  const openEdit = (user: User) => {
    setEditing(user)
    setForm({
      username: user.username,
      nickname: user.nickname,
      password: '',
      email: user.email ?? '',
      phone: user.phone ?? '',
      status: user.status,
      roleIds: [],
    })
    setFormError(null)
    setIsFormOpen(true)
  }

  const handleSubmit = async () => {
    if (!editing && (!form.username.trim() || !form.nickname.trim() || !form.password)) {
      setFormError('用户名、昵称、密码为必填项')
      return
    }
    setIsSubmitting(true)
    setFormError(null)
    try {
      if (editing) {
        const payload: UpdateUserRequest = {
          nickname: form.nickname,
          email: form.email || undefined,
          phone: form.phone || undefined,
          status: form.status as Status,
          roleIds: form.roleIds.map(Number),
        }
        await updateUser(editing.id, payload)
        toast({ type: 'info', body: '用户已更新' })
      } else {
        const payload: CreateUserRequest = {
          username: form.username.trim(),
          nickname: form.nickname.trim(),
          password: form.password,
          email: form.email || undefined,
          phone: form.phone || undefined,
          status: form.status as Status,
          roleIds: form.roleIds.map(Number),
        }
        await createUser(payload)
        toast({ type: 'info', body: '用户已创建' })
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
      await deleteUser(deleting.id)
      toast({ type: 'info', body: '用户已删除' })
      setDeleting(null)
      refresh()
    } catch (err) {
      toast({ type: 'error', body: (err as Error).message })
    } finally {
      setIsDeleting(false)
    }
  }

  const columns: Column<User>[] = [
    { key: 'username', header: '用户名', render: (row) => row.username },
    { key: 'nickname', header: '昵称', render: (row) => row.nickname },
    { key: 'email', header: '邮箱', render: (row) => fallback(row.email) },
    { key: 'phone', header: '手机号', render: (row) => fallback(row.phone) },
    { key: 'status', header: '状态', render: (row) => <StatusBadge status={row.status} /> },
    { key: 'lastLoginAt', header: '最近登录', render: (row) => formatDateTime(row.lastLoginAt) },
    { key: 'createdAt', header: '创建时间', render: (row) => formatDateTime(row.createdAt) },
    {
      key: 'actions',
      header: '操作',
      render: (row) => (
        <HStack gap={1}>
          <Button label="编辑" variant="ghost" size="sm" onClick={() => openEdit(row)} />
          <Button
            label="删除"
            variant="destructive"
            size="sm"
            onClick={() => setDeleting(row)}
          />
        </HStack>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        title="用户管理"
        description="维护系统账号、联系方式与状态。"
        actions={<Button label="新增用户" variant="primary" onClick={openCreate} />}
      />

      <HStack gap={3} align="end" wrap="wrap" style={{ marginTop: 16 }}>
        <TextInput
          label="用户名"
          isLabelHidden
          placeholder="按用户名搜索"
          value={filters.username}
          onChange={(value) => setFilters({ ...filters, username: value })}
        />
        <TextInput
          label="昵称"
          isLabelHidden
          placeholder="按昵称搜索"
          value={filters.nickname}
          onChange={(value) => setFilters({ ...filters, nickname: value })}
        />
        <Selector
          label="状态"
          isLabelHidden
          placeholder="全部状态"
          options={[
            { label: '启用', value: 'ACTIVE' },
            { label: '停用', value: 'INACTIVE' },
          ]}
          value={filters.status}
          onChange={(value) => setFilters({ ...filters, status: value ?? '' })}
        />
        <Button label="查询" variant="secondary" onClick={() => setAppliedFilters(filters)} />
        <Button
          label="重置"
          variant="ghost"
          onClick={() => {
            const empty = { username: '', nickname: '', status: '' }
            setFilters(empty)
            setAppliedFilters(empty)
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
          emptyText="暂无用户"
        />
      </div>

      <FormDialog
        isOpen={isFormOpen}
        title={editing ? '编辑用户' : '新增用户'}
        onOpenChange={setIsFormOpen}
        onSubmit={handleSubmit}
        isSubmitting={isSubmitting}
        error={formError}
      >
        {formError ? null : <Banner status="info" title="带 * 的字段为必填项" />}
        <TextInput
          label="用户名"
          value={form.username}
          onChange={(value) => setForm({ ...form, username: value })}
          isRequired
          isDisabled={!!editing}
        />
        <TextInput
          label="昵称"
          value={form.nickname}
          onChange={(value) => setForm({ ...form, nickname: value })}
          isRequired
        />
        {!editing ? (
          <TextInput
            label="初始密码"
            type="password"
            value={form.password}
            onChange={(value) => setForm({ ...form, password: value })}
            isRequired
          />
        ) : null}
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
          label="状态"
          options={[
            { label: '启用', value: 'ACTIVE' },
            { label: '停用', value: 'INACTIVE' },
          ]}
          value={form.status}
          onChange={(value) => setForm({ ...form, status: value ?? 'ACTIVE' })}
        />
        <MultiSelector
          label="角色"
          options={roleOptions}
          value={form.roleIds}
          onChange={(values) => setForm({ ...form, roleIds: values })}
          placeholder="选择角色"
        />
      </FormDialog>

      <ConfirmDialog
        isOpen={!!deleting}
        title="删除用户"
        description={`确认删除用户「${deleting?.username ?? ''}」？该操作不可撤销。`}
        isSubmitting={isDeleting}
        onConfirm={handleDelete}
        onOpenChange={(open) => {
          if (!open) setDeleting(null)
        }}
      />
    </>
  )
}
