import { useState } from 'react'
import {
  Button,
  HStack,
  Selector,
  TextInput,
  useToast,
} from '@astryxdesign/core'
import { createMenu, deleteMenu, listMenus, updateMenu } from '@/api/menu'
import type { CreateMenuRequest, Menu, MenuType, UpdateMenuRequest } from '@/types/menu'
import type { Status } from '@/types/api'
import { DataTable, type Column } from '@/components/DataTable'
import { PageHeader } from '@/components/PageHeader'
import { StatusBadge } from '@/components/StatusBadge'
import { FormDialog } from '@/components/FormDialog'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { useList } from '@/hooks/useList'
import { fallback } from '@/utils/format'

interface MenuRow extends Menu {
  depth: number
}

interface MenuFormState {
  parentId: string
  name: string
  type: MenuType
  path: string
  component: string
  icon: string
  permission: string
  sort: string
  status: string
}

const EMPTY_FORM: MenuFormState = {
  parentId: '',
  name: '',
  type: 'MENU',
  path: '',
  component: '',
  icon: '',
  permission: '',
  sort: '0',
  status: 'ACTIVE',
}

const TYPE_LABEL: Record<MenuType, string> = {
  DIRECTORY: '目录',
  MENU: '菜单',
  BUTTON: '按钮',
}

const flattenMenus = (menus: Menu[], depth = 0): MenuRow[] =>
  menus.flatMap((menu) => [
    { ...menu, depth },
    ...flattenMenus(menu.children ?? [], depth + 1),
  ])

export function MenusPage() {
  const toast = useToast()
  const { rows: tree, isLoading, error, refresh } = useList(() => listMenus())
  const [nameFilter, setNameFilter] = useState('')
  const [typeFilter, setTypeFilter] = useState('')
  const [applied, setApplied] = useState({ name: '', type: '' })

  const flatMenus = flattenMenus(tree)
  const rows = flatMenus.filter((menu) => {
    const matchesName = !applied.name || menu.name.includes(applied.name)
    const matchesType = !applied.type || menu.type === applied.type
    return matchesName && matchesType
  })

  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editing, setEditing] = useState<Menu | null>(null)
  const [form, setForm] = useState<MenuFormState>(EMPTY_FORM)
  const [formError, setFormError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [deleting, setDeleting] = useState<Menu | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  const parentOptions = [
    { label: '顶级菜单', value: '' },
    ...flatMenus
      .filter((menu) => menu.type !== 'BUTTON' && menu.id !== editing?.id)
      .map((menu) => ({ label: `${'　'.repeat(menu.depth)}${menu.name}`, value: String(menu.id) })),
  ]

  const openCreate = () => {
    setEditing(null)
    setForm(EMPTY_FORM)
    setFormError(null)
    setIsFormOpen(true)
  }

  const openEdit = (menu: Menu) => {
    setEditing(menu)
    setForm({
      parentId: menu.parentId ? String(menu.parentId) : '',
      name: menu.name,
      type: menu.type,
      path: menu.path ?? '',
      component: menu.component ?? '',
      icon: menu.icon ?? '',
      permission: menu.permission ?? '',
      sort: String(menu.sort),
      status: menu.status,
    })
    setFormError(null)
    setIsFormOpen(true)
  }

  const handleSubmit = async () => {
    if (!form.name.trim()) {
      setFormError('菜单名称不能为空')
      return
    }
    setIsSubmitting(true)
    setFormError(null)
    try {
      const base = {
        parentId: form.parentId ? Number(form.parentId) : undefined,
        name: form.name.trim(),
        path: form.path || undefined,
        component: form.component || undefined,
        icon: form.icon || undefined,
        permission: form.permission || undefined,
        sort: Number(form.sort) || 0,
        status: form.status as Status,
      }
      if (editing) {
        const payload: UpdateMenuRequest = base
        await updateMenu(editing.id, payload)
        toast({ type: 'info', body: '菜单已更新' })
      } else {
        const payload: CreateMenuRequest = { ...base, type: form.type }
        await createMenu(payload)
        toast({ type: 'info', body: '菜单已创建' })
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
      await deleteMenu(deleting.id)
      toast({ type: 'info', body: '菜单已删除' })
      setDeleting(null)
      refresh()
    } catch (err) {
      toast({ type: 'error', body: (err as Error).message })
    } finally {
      setIsDeleting(false)
    }
  }

  const columns: Column<MenuRow>[] = [
    {
      key: 'name',
      header: '菜单名称',
      render: (row) => (
        <span style={{ paddingLeft: row.depth * 20 }}>{row.name}</span>
      ),
    },
    { key: 'type', header: '类型', render: (row) => TYPE_LABEL[row.type] },
    { key: 'path', header: '路由路径', render: (row) => fallback(row.path) },
    { key: 'component', header: '组件', render: (row) => fallback(row.component) },
    { key: 'permission', header: '权限码', render: (row) => fallback(row.permission) },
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
        title="菜单管理"
        description="维护后台导航菜单、路由与权限码。"
        actions={<Button label="新增菜单" variant="primary" onClick={openCreate} />}
      />

      <HStack gap={3} align="end" wrap="wrap" style={{ marginTop: 16 }}>
        <TextInput
          label="菜单名称"
          isLabelHidden
          placeholder="按名称搜索"
          value={nameFilter}
          onChange={setNameFilter}
        />
        <Selector
          label="类型"
          isLabelHidden
          placeholder="全部类型"
          options={[
            { label: '目录', value: 'DIRECTORY' },
            { label: '菜单', value: 'MENU' },
            { label: '按钮', value: 'BUTTON' },
          ]}
          value={typeFilter}
          onChange={(value) => setTypeFilter(value ?? '')}
        />
        <Button
          label="查询"
          variant="secondary"
          onClick={() => setApplied({ name: nameFilter, type: typeFilter })}
        />
        <Button
          label="重置"
          variant="ghost"
          onClick={() => {
            setNameFilter('')
            setTypeFilter('')
            setApplied({ name: '', type: '' })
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
          emptyText="暂无菜单"
        />
      </div>

      <FormDialog
        isOpen={isFormOpen}
        title={editing ? '编辑菜单' : '新增菜单'}
        onOpenChange={setIsFormOpen}
        onSubmit={handleSubmit}
        isSubmitting={isSubmitting}
        error={formError}
      >
        <Selector
          label="上级菜单"
          options={parentOptions}
          value={form.parentId}
          onChange={(value) => setForm({ ...form, parentId: value ?? '' })}
        />
        <TextInput
          label="菜单名称"
          value={form.name}
          onChange={(value) => setForm({ ...form, name: value })}
          isRequired
        />
        <Selector
          label="菜单类型"
          options={[
            { label: '目录', value: 'DIRECTORY' },
            { label: '菜单', value: 'MENU' },
            { label: '按钮', value: 'BUTTON' },
          ]}
          value={form.type}
          onChange={(value) => setForm({ ...form, type: (value as MenuType) ?? 'MENU' })}
          isDisabled={!!editing}
        />
        <TextInput
          label="路由路径"
          value={form.path}
          onChange={(value) => setForm({ ...form, path: value })}
        />
        <TextInput
          label="组件"
          value={form.component}
          onChange={(value) => setForm({ ...form, component: value })}
        />
        <TextInput
          label="图标"
          value={form.icon}
          onChange={(value) => setForm({ ...form, icon: value })}
        />
        <TextInput
          label="权限码"
          value={form.permission}
          onChange={(value) => setForm({ ...form, permission: value })}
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
        title="删除菜单"
        description={`确认删除菜单「${deleting?.name ?? ''}」？该操作不可撤销。`}
        isSubmitting={isDeleting}
        onConfirm={handleDelete}
        onOpenChange={(open) => {
          if (!open) setDeleting(null)
        }}
      />
    </>
  )
}
