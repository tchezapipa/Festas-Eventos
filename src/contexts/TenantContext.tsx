import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { requireSupabase, supabase } from '../lib/supabase'
import type { Tenant, TenantMember } from '../types/database'
import { useAuth } from './AuthContext'

type TenantContextValue = {
  tenants: Tenant[]
  activeTenant: Tenant | null
  activeMembership: TenantMember | null
  permissions: string[]
  loading: boolean
  error: string | null
  switchTenant: (tenantId: string) => void
  refresh: () => Promise<void>
  hasPermission: (permission: string) => boolean
  hasAnyPermission: (...permissions: string[]) => boolean
}

const TenantContext = createContext<TenantContextValue | null>(null)
const ACTIVE_TENANT_KEY = 'eventos-hub.active-tenant'

export function TenantProvider({ children }: { children: ReactNode }) {
  const { user, profile } = useAuth()
  const [tenants, setTenants] = useState<Tenant[]>([])
  const [activeTenantId, setActiveTenantId] = useState<string | null>(
    () => localStorage.getItem(ACTIVE_TENANT_KEY),
  )
  const [activeMembership, setActiveMembership] = useState<TenantMember | null>(null)
  const [permissions, setPermissions] = useState<string[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    if (!user || !supabase) {
      setTenants([])
      setActiveMembership(null)
      setPermissions([])
      return
    }

    setLoading(true)
    setError(null)

    try {
      const client = requireSupabase()
      const { data: membershipData, error: membershipError } = await client
        .from('tenant_members')
        .select('*')
        .eq('user_id', user.id)
        .eq('status', 'active')
        .order('created_at', { ascending: true })

      if (membershipError) throw membershipError
      const memberships = (membershipData ?? []) as TenantMember[]

      if (memberships.length === 0) {
        setTenants([])
        setActiveMembership(null)
        setPermissions([])
        return
      }

      const tenantIds = memberships.map((membership) => membership.tenant_id)
      const { data: tenantData, error: tenantError } = await client
        .from('tenants')
        .select('*')
        .in('id', tenantIds)
        .neq('status', 'cancelled')

      if (tenantError) throw tenantError
      const availableTenants = (tenantData ?? []) as Tenant[]
      setTenants(availableTenants)

      const requestedId = activeTenantId
      const selected = availableTenants.find((tenant) => tenant.id === requestedId) ?? availableTenants[0] ?? null
      const selectedMembership = memberships.find((membership) => membership.tenant_id === selected?.id) ?? null

      setActiveTenantId(selected?.id ?? null)
      setActiveMembership(selectedMembership)

      if (selected?.id) {
        localStorage.setItem(ACTIVE_TENANT_KEY, selected.id)
        // Garante que o servidor conhece o tenant ativo (RLS).
        void client.rpc('fn_set_active_tenant', { p_tenant_id: selected.id })
      } else {
        localStorage.removeItem(ACTIVE_TENANT_KEY)
      }

      if (selectedMembership) {
        const { data: permissionData, error: permissionError } = await client
          .from('role_permissions')
          .select('permissions(key)')
          .eq('role_id', selectedMembership.role_id)

        if (permissionError) throw permissionError
        const keys = (permissionData ?? [])
          .map((row) => (row as { permissions?: { key?: string } | null }).permissions?.key)
          .filter((key): key is string => Boolean(key))
        setPermissions(keys)
      } else {
        setPermissions([])
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Não foi possível carregar os tenants.')
    } finally {
      setLoading(false)
    }
  }, [user, activeTenantId])

  useEffect(() => {
    if (!user) {
      setTenants([])
      setActiveTenantId(null)
      setActiveMembership(null)
      setPermissions([])
      return
    }
    void refresh()
  }, [user, profile?.is_platform_admin, activeTenantId])

  const switchTenant = useCallback((tenantId: string) => {
    if (localStorage.getItem(ACTIVE_TENANT_KEY) === tenantId) return
    localStorage.setItem(ACTIVE_TENANT_KEY, tenantId)
    setActiveTenantId(tenantId)
    if (supabase) {
      void requireSupabase().rpc('fn_set_active_tenant', { p_tenant_id: tenantId })
    }
  }, [])

  const hasPermission = useCallback(
    (permission: string) => profile?.is_platform_admin === true || permissions.includes(permission),
    [permissions, profile?.is_platform_admin],
  )

  const hasAnyPermission = useCallback(
    (...requested: string[]) => profile?.is_platform_admin === true || requested.some(hasPermission),
    [hasPermission, profile?.is_platform_admin],
  )

  const activeTenant = useMemo(
    () => tenants.find((tenant) => tenant.id === activeTenantId) ?? null,
    [tenants, activeTenantId],
  )

  const value = useMemo<TenantContextValue>(
    () => ({
      tenants,
      activeTenant,
      activeMembership,
      permissions,
      loading,
      error,
      switchTenant,
      refresh,
      hasPermission,
      hasAnyPermission,
    }),
    [
      tenants,
      activeTenant,
      activeMembership,
      permissions,
      loading,
      error,
      switchTenant,
      refresh,
      hasPermission,
      hasAnyPermission,
    ],
  )

  return <TenantContext.Provider value={value}>{children}</TenantContext.Provider>
}

export function useTenant() {
  const context = useContext(TenantContext)
  if (!context) throw new Error('useTenant deve ser usado dentro de TenantProvider')
  return context
}
