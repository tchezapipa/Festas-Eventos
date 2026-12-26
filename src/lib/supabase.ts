import { createClient } from '@supabase/supabase-js'
import { env, isSupabaseConfigured } from './env'
import type { Database } from '../types/database'

export const supabase = isSupabaseConfigured
  ? createClient<Database>(env.supabaseUrl, env.supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
      global: {
        headers: {
          'X-Client-Info': 'eventos-hub-web/0.1.0',
        },
      },
    })
  : null

export function requireSupabase() {
  if (!supabase) {
    throw new Error('Supabase não está configurado. Configure VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY.')
  }

  return supabase
}
