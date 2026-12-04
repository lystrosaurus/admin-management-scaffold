import { useEffect, useState } from 'react'
import { Center, Spinner } from '@astryxdesign/core'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuthStore } from '@/stores/authStore'

export function AuthGuard() {
  const location = useLocation()
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated)
  const profile = useAuthStore((state) => state.profile)
  const fetchProfile = useAuthStore((state) => state.fetchProfile)
  const clearAuth = useAuthStore((state) => state.clearAuth)
  const [hasError, setHasError] = useState(false)

  useEffect(() => {
    if (!isAuthenticated || profile) return
    fetchProfile().catch(() => {
      clearAuth()
      setHasError(true)
    })
  }, [isAuthenticated, profile, fetchProfile, clearAuth])

  if (!isAuthenticated || hasError) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />
  }

  if (!profile) {
    return (
      <Center height="100vh">
        <Spinner size="lg" label="正在加载用户信息" />
      </Center>
    )
  }

  return <Outlet />
}
