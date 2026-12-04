import { Navigate, Route, Routes } from 'react-router-dom'
import { AppLayout } from '@/layouts/AppLayout'
import { AuthGuard } from '@/routes/AuthGuard'
import { LoginPage } from '@/pages/LoginPage'
import { OAuthCallbackPage } from '@/pages/OAuthCallbackPage'
import { DashboardPage } from '@/pages/DashboardPage'
import { UsersPage } from '@/pages/system/UsersPage'
import { RolesPage } from '@/pages/system/RolesPage'
import { MenusPage } from '@/pages/system/MenusPage'
import { DictsPage } from '@/pages/system/DictsPage'
import { ConfigsPage } from '@/pages/system/ConfigsPage'
import { OrgUnitsPage } from '@/pages/org/OrgUnitsPage'
import { EmployeesPage } from '@/pages/org/EmployeesPage'
import { SourcesPage } from '@/pages/integration/SourcesPage'
import { PrincipalsPage } from '@/pages/integration/PrincipalsPage'
import { LinkCandidatesPage } from '@/pages/integration/LinkCandidatesPage'
import { AuditLogsPage } from '@/pages/AuditLogsPage'
import { FilesPage } from '@/pages/FilesPage'
import { OpsPage } from '@/pages/OpsPage'
import { SecurityPage } from '@/pages/SecurityPage'
import { NotFoundPage } from '@/pages/NotFoundPage'

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/oauth/callback/:provider" element={<OAuthCallbackPage />} />
      <Route element={<AuthGuard />}>
        <Route element={<AppLayout />}>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/system/users" element={<UsersPage />} />
          <Route path="/system/roles" element={<RolesPage />} />
          <Route path="/system/menus" element={<MenusPage />} />
          <Route path="/system/dicts" element={<DictsPage />} />
          <Route path="/system/configs" element={<ConfigsPage />} />
          <Route path="/org/units" element={<OrgUnitsPage />} />
          <Route path="/org/employees" element={<EmployeesPage />} />
          <Route path="/integration/sources" element={<SourcesPage />} />
          <Route path="/integration/principals" element={<PrincipalsPage />} />
          <Route path="/integration/link-candidates" element={<LinkCandidatesPage />} />
          <Route path="/audit/logs" element={<AuditLogsPage />} />
          <Route path="/files" element={<FilesPage />} />
          <Route path="/ops" element={<OpsPage />} />
          <Route path="/profile/security" element={<SecurityPage />} />
        </Route>
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}
