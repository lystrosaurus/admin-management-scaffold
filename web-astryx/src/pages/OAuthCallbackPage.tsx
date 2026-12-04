import { useEffect, useState } from 'react'
import { Banner, Center, Spinner, Text, VStack } from '@astryxdesign/core'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { bindAccount } from '@/api/oauth'

export function OAuthCallbackPage() {
  const { provider } = useParams<{ provider: string }>()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const code = searchParams.get('code')
    const state = searchParams.get('state')
    const vendorError = searchParams.get('error')
    const errorDescription = searchParams.get('error_description')

    if (!provider) {
      setError('回调参数缺失（缺少 provider）')
      return
    }
    if (vendorError) {
      setError(`授权失败：${vendorError}${errorDescription ? ` - ${errorDescription}` : ''}`)
      return
    }
    if (!code || !state) {
      setError('回调参数缺失（缺少 code 或 state），无法完成绑定')
      return
    }

    let active = true
    bindAccount(provider, { code, state })
      .then(() => {
        if (active) navigate('/profile/security', { replace: true })
      })
      .catch((err: Error) => {
        if (active) setError(err.message || '三方账号绑定失败')
      })
    return () => {
      active = false
    }
  }, [provider, searchParams, navigate])

  return (
    <Center height="100vh">
      <VStack gap={4} align="center">
        {error ? (
          <>
            <Banner status="error" title="账号绑定失败" description={error} />
            <Text type="supporting" color="secondary">
              请返回账号安全页重试。
            </Text>
          </>
        ) : (
          <>
            <Spinner size="lg" label="正在完成账号绑定" />
            <Text type="supporting" color="secondary">
              绑定完成后将自动返回账号安全页
            </Text>
          </>
        )}
      </VStack>
    </Center>
  )
}
