import { useEffect, useState } from 'react'
import {
  Banner,
  Button,
  Card,
  Heading,
  HStack,
  Text,
  TextInput,
  useToast,
  VStack,
} from '@astryxdesign/core'
import { changePassword } from '@/api/auth'
import { getAuthorizeUrl, listBoundAccounts, unbindAccount } from '@/api/oauth'
import type { OAuthAccount } from '@/types/auth'
import { PageHeader } from '@/components/PageHeader'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { StatusBadge } from '@/components/StatusBadge'
import { DataTable, type Column } from '@/components/DataTable'
import { formatDateTime } from '@/utils/format'

const PROVIDERS = [
  { code: 'LARK', name: '飞书' },
  { code: 'WECOM', name: '企业微信' },
  { code: 'WECHAT', name: '微信' },
]

interface PasswordFormState {
  oldPassword: string
  newPassword: string
  confirmPassword: string
}

const EMPTY_PASSWORD_FORM: PasswordFormState = {
  oldPassword: '',
  newPassword: '',
  confirmPassword: '',
}

export function SecurityPage() {
  const toast = useToast()
  const [accounts, setAccounts] = useState<OAuthAccount[]>([])
  const [isLoadingAccounts, setIsLoadingAccounts] = useState(true)
  const [passwordForm, setPasswordForm] = useState<PasswordFormState>(EMPTY_PASSWORD_FORM)
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const [isChangingPassword, setIsChangingPassword] = useState(false)
  const [unbinding, setUnbinding] = useState<OAuthAccount | null>(null)
  const [isUnbinding, setIsUnbinding] = useState(false)
  const [bindingProvider, setBindingProvider] = useState<string | null>(null)

  const loadAccounts = () => {
    setIsLoadingAccounts(true)
    listBoundAccounts()
      .then(setAccounts)
      .catch((err: Error) => toast({ type: 'error', body: err.message }))
      .finally(() => setIsLoadingAccounts(false))
  }

  useEffect(() => {
    loadAccounts()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleChangePassword = async () => {
    if (!passwordForm.oldPassword || !passwordForm.newPassword) {
      setPasswordError('请填写旧密码与新密码')
      return
    }
    if (passwordForm.newPassword.length < 8) {
      setPasswordError('新密码长度至少 8 位')
      return
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordError('两次输入的新密码不一致')
      return
    }
    setIsChangingPassword(true)
    setPasswordError(null)
    try {
      await changePassword({
        oldPassword: passwordForm.oldPassword,
        newPassword: passwordForm.newPassword,
      })
      toast({ type: 'info', body: '密码已更新' })
      setPasswordForm(EMPTY_PASSWORD_FORM)
    } catch (err) {
      setPasswordError((err as Error).message)
    } finally {
      setIsChangingPassword(false)
    }
  }

  const handleBind = async (provider: string) => {
    setBindingProvider(provider)
    try {
      const { url } = await getAuthorizeUrl(provider)
      window.location.href = url
    } catch (err) {
      toast({ type: 'error', body: (err as Error).message })
      setBindingProvider(null)
    }
  }

  const handleUnbind = async () => {
    if (!unbinding) return
    setIsUnbinding(true)
    try {
      await unbindAccount(unbinding.providerCode, unbinding.id)
      toast({ type: 'info', body: '账号已解绑' })
      setUnbinding(null)
      loadAccounts()
    } catch (err) {
      toast({ type: 'error', body: (err as Error).message })
    } finally {
      setIsUnbinding(false)
    }
  }

  const columns: Column<OAuthAccount>[] = [
    { key: 'providerCode', header: '提供商', render: (row) => row.providerCode },
    { key: 'nickname', header: '昵称', render: (row) => row.nickname ?? '—' },
    { key: 'providerUserId', header: '外部账号', render: (row) => row.providerUserId },
    { key: 'bindStatus', header: '绑定状态', render: (row) => <StatusBadge status={row.bindStatus} /> },
    { key: 'lastLoginAt', header: '最近登录', render: (row) => formatDateTime(row.lastLoginAt) },
    { key: 'createdAt', header: '绑定时间', render: (row) => formatDateTime(row.createdAt) },
    {
      key: 'actions',
      header: '操作',
      render: (row) => (
        <Button label="解绑" variant="destructive" size="sm" onClick={() => setUnbinding(row)} />
      ),
    },
  ]

  return (
    <>
      <PageHeader title="账号安全" description="修改登录密码，并管理第三方账号绑定。" />

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
          gap: 16,
          marginTop: 16,
        }}
      >
        <Card padding={6}>
          <VStack gap={4}>
            <Heading level={2}>修改密码</Heading>
            {passwordError ? <Banner status="error" title={passwordError} /> : null}
            <TextInput
              label="当前密码"
              type="password"
              value={passwordForm.oldPassword}
              onChange={(value) => setPasswordForm({ ...passwordForm, oldPassword: value })}
            />
            <TextInput
              label="新密码"
              type="password"
              value={passwordForm.newPassword}
              onChange={(value) => setPasswordForm({ ...passwordForm, newPassword: value })}
              description="至少 8 位，建议包含大小写字母、数字与符号"
            />
            <TextInput
              label="确认新密码"
              type="password"
              value={passwordForm.confirmPassword}
              onChange={(value) => setPasswordForm({ ...passwordForm, confirmPassword: value })}
            />
            <HStack justify="start">
              <Button
                label="更新密码"
                variant="primary"
                isLoading={isChangingPassword}
                onClick={handleChangePassword}
              />
            </HStack>
          </VStack>
        </Card>

        <Card padding={6}>
          <VStack gap={4}>
            <Heading level={2}>第三方账号绑定</Heading>
            <Text type="supporting" color="secondary">
              绑定后可使用对应平台账号快捷登录。
            </Text>
            <HStack gap={2} wrap="wrap">
              {PROVIDERS.filter(
                (provider) =>
                  !accounts.some(
                    (account) => account.providerCode === provider.code && account.bindStatus === 'LINKED',
                  ),
              ).map((provider) => (
                <Button
                  key={provider.code}
                  label={`绑定${provider.name}`}
                  variant="secondary"
                  isLoading={bindingProvider === provider.code}
                  onClick={() => handleBind(provider.code)}
                />
              ))}
            </HStack>
            <Text type="supporting" color="secondary">
              已绑定账号可在右侧列表解绑，解绑后需重新授权。
            </Text>
          </VStack>
        </Card>
      </div>

      <div style={{ marginTop: 16 }}>
        <Heading level={2}>已绑定账号</Heading>
        <div style={{ marginTop: 12 }}>
          <DataTable
            columns={columns}
            rows={accounts}
            rowKey={(row) => row.id}
            isLoading={isLoadingAccounts}
            emptyText="暂无绑定账号"
          />
        </div>
      </div>

      <ConfirmDialog
        isOpen={!!unbinding}
        title="解绑三方账号"
        description={`确认解绑「${unbinding?.providerCode ?? ''}」账号？解绑后需重新授权。`}
        confirmLabel="确认解绑"
        isSubmitting={isUnbinding}
        onConfirm={handleUnbind}
        onOpenChange={(open) => {
          if (!open) setUnbinding(null)
        }}
      />
    </>
  )
}
