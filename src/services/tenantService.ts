import { requireSupabase } from '../lib/supabase'
import { slugify } from '../lib/slug'
import type { Tenant } from '../types/database'

export type CreateTenantInput = {
  name: string
  slug?: string
  planKey?: string
}

/**
 * Provisiona uma nova organização (tenant) para o utilizador autenticado.
 * A função `fn_create_tenant` cria o tenant, as definições iniciais, a
 * subscrição de teste e a associação do utilizador como administrador.
 */
export async function createTenant(input: CreateTenantInput): Promise<Tenant> {
  const name = input.name.trim()
  if (name.length < 2) throw new Error('Indique um nome com pelo menos 2 caracteres.')

  const slug = (input.slug?.trim() || slugify(name)).toLowerCase()
  if (!slug) throw new Error('Não foi possível gerar o identificador da organização. Edite o slug.')

  const client = requireSupabase()
  const { data, error } = await client.rpc('fn_create_tenant', {
    p_name: name,
    p_slug: slug,
    p_plan_key: input.planKey || 'starter',
  })

  if (error) throw new Error(error.message)

  const tenantId = typeof data === 'string' ? data : null
  if (!tenantId) throw new Error('A organização foi criada mas não foi possível obter o identificador.')

  const { data: tenant, error: tenantError } = await client
    .from('tenants')
    .select('*')
    .eq('id', tenantId)
    .single()

  if (tenantError) throw tenantError
  return tenant as Tenant
}
