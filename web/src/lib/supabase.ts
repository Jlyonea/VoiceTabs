import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = (import.meta.env.VITE_SUPABASE_URL ?? '').trim();
const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim();

export const supabase: SupabaseClient | null = url && anonKey ? createClient(url, anonKey) : null;

/** Without Supabase the site runs in demo mode with the local catalog. */
export const isDemoMode = supabase === null;

export const NOT_CONFIGURED_MESSAGE =
  'Supabase não configurado: defina VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY no arquivo web/.env.local.';

export function requireSupabase(): SupabaseClient {
  if (!supabase) {
    throw new Error(NOT_CONFIGURED_MESSAGE);
  }
  return supabase;
}
