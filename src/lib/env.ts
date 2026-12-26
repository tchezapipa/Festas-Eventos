const supabaseUrlRaw = import.meta.env.VITE_SUPABASE_URL?.trim() ?? ''
const supabaseAnonKeyRaw = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ?? ''

// Detecta valores de placeholder para evitar falhas silenciosas em produção
const isPlaceholder = (value: string) =>
  !value ||
  value.includes('your-project') ||
  value.includes('your-anon-key') ||
  value.includes('example.supabase.co') ||
  value.includes('localhost')

export const env = {
  supabaseUrl: supabaseUrlRaw,
  supabaseAnonKey: supabaseAnonKeyRaw,
  appUrl: import.meta.env.VITE_APP_URL?.trim() || 'http://localhost:5173',
  appName: import.meta.env.VITE_APP_NAME?.trim() || 'EVENTOS HUB',
}

export const isSupabaseConfigured = Boolean(
  supabaseUrlRaw &&
    supabaseAnonKeyRaw &&
    !isPlaceholder(supabaseUrlRaw) &&
    !isPlaceholder(supabaseAnonKeyRaw) &&
    supabaseUrlRaw.startsWith('https://')
)
