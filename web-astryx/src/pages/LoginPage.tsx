import { useState, type FormEvent } from 'react'
import { Banner, Button, Card, Center, Heading, Text, TextInput, VStack } from '@astryxdesign/core'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuthStore } from '@/stores/authStore'

interface LocationState {
  from?: string
}

const pageStyle = {
  minHeight: '100%',
  backgroundColor: 'var(--color-background-body)',
}

const contentStyle = {
  width: '100%',
  maxWidth: 400,
}

export function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const login = useAuthStore((state) => state.login)
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated)
  const isBusy = useAuthStore((state) => state.loading)

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (!username.trim() || !password) {
      setError('请输入用户名和密码')
      return
    }
    setError(null)
    try {
      await login(username.trim(), password)
      const state = location.state as LocationState | null
      navigate(state?.from ?? '/dashboard', { replace: true })
    } catch (err) {
      setError((err as Error).message || '登录失败')
    }
  }

  return (
    <Center axis="both" padding={6} style={pageStyle}>
      <VStack gap={4} hAlign="center" style={contentStyle}>
        <VStack gap={1} hAlign="center">
          <Text type="body" weight="bold" size="lg">
            Admin Scaffold
          </Text>
          <Text type="supporting" color="secondary">
            Astryx 设计系统版管理后台
          </Text>
        </VStack>

        <Card padding={8} width="100%">
          <form onSubmit={handleSubmit}>
            <VStack gap={4} hAlign="stretch">
              <VStack gap={1} hAlign="center">
                <Heading level={2}>登录</Heading>
                <Text type="body" color="secondary" size="sm">
                  请输入系统账号与密码继续
                </Text>
              </VStack>

              {error ? <Banner status="error" title={error} container="card" /> : null}

              <TextInput
                label="用户名"
                value={username}
                onChange={setUsername}
                placeholder="请输入用户名"
                isRequired
                autoComplete="username"
                size="lg"
              />
              <TextInput
                label="密码"
                type="password"
                value={password}
                onChange={setPassword}
                placeholder="请输入密码"
                isRequired
                autoComplete="current-password"
                size="lg"
              />
              <Button
                type="submit"
                label="登录"
                variant="primary"
                size="lg"
                width="100%"
                isLoading={isBusy}
              />
            </VStack>
          </form>
        </Card>

        <Text type="supporting" color="secondary">
          登录即代表你已阅读并同意系统使用规范
        </Text>
      </VStack>
    </Center>
  )
}
