import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { LoadingState } from '../../components/ui/LoadingState'
import { useAuth } from '../../contexts/AuthContext'

/**
 * Página de retorno do link de confirmação de email do Supabase Auth.
 * O AuthProvider deteta a sessão na URL (`detectSessionInUrl`); esta página
 * apenas espera e encaminha o utilizador para o painel ou onboarding.
 */
export function AuthCallbackPage() {
  const { user, loading } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    if (!loading) navigate(user ? '/app' : '/entrar', { replace: true })
  }, [user, loading, navigate])

  return <LoadingState label="A confirmar a sua sessão…" />
}
