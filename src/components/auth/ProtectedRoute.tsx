import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { useTenant } from '../../contexts/TenantContext'
import { LoadingState } from '../ui/LoadingState'
import { ConfigurationRequired } from '../shared/ConfigurationRequired'

export function ProtectedRoute({ permission }: { permission?: string }) {
  const { user, loading, configured } = useAuth()
  const { hasPermission, loading: tenantLoading } = useTenant()
  const location = useLocation()

  if (loading || tenantLoading) return <LoadingState label="A validar a sessão…" />
  if (!configured) return <ConfigurationRequired />
  if (!user) return <Navigate to="/entrar" replace state={{ from: location.pathname }} />
  if (permission && !hasPermission(permission)) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-amber-200 bg-amber-50 p-8 text-center dark:border-amber-900 dark:bg-amber-950/40">
        <h1 className="text-xl font-bold text-amber-950 dark:text-amber-100">Acesso não autorizado</h1>
        <p className="mt-2 text-sm text-amber-800 dark:text-amber-200">
          O seu perfil não possui a permissão necessária para abrir esta área.
        </p>
      </div>
    )
  }

  return <Outlet />
}
