import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export interface SupabaseRuntimeConfig {
  url: string;
  anonKey: string;
  source: 'env' | 'local';
}

const CONFIG_STORAGE_KEY = 'axopay_supabase_config_v1';

export const SQL_SCHEMA_SNIPPET = `create table if not exists public.axopay_user_state (
  user_id uuid primary key references auth.users (id) on delete cascade,
  state jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.axopay_user_state enable row level security;

drop policy if exists "Leer estado propio" on public.axopay_user_state;
create policy "Leer estado propio" on public.axopay_user_state
  for select using (auth.uid() = user_id);

drop policy if exists "Insertar estado propio" on public.axopay_user_state;
create policy "Insertar estado propio" on public.axopay_user_state
  for insert with check (auth.uid() = user_id);

drop policy if exists "Actualizar estado propio" on public.axopay_user_state;
create policy "Actualizar estado propio" on public.axopay_user_state
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

alter publication supabase_realtime add table public.axopay_user_state;`;

let cachedKey = '';
let cachedClient: SupabaseClient | null = null;

export function getSupabaseConfig(): SupabaseRuntimeConfig | null {
  const envUrl = (import.meta.env.VITE_SUPABASE_URL ?? '').trim();
  const envKey = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim();
  if (envUrl && envKey) {
    return { url: envUrl, anonKey: envKey, source: 'env' };
  }

  try {
    const raw = window.localStorage.getItem(CONFIG_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { url?: string; anonKey?: string };
    const url = (parsed.url ?? '').trim();
    const anonKey = (parsed.anonKey ?? '').trim();
    if (!url || !anonKey) return null;
    return { url, anonKey, source: 'local' };
  } catch {
    return null;
  }
}

export function saveSupabaseConfig(url: string, anonKey: string): void {
  const cleanUrl = url.trim().replace(/\/+$/, '');
  const cleanKey = anonKey.trim();
  window.localStorage.setItem(
    CONFIG_STORAGE_KEY,
    JSON.stringify({ url: cleanUrl, anonKey: cleanKey })
  );
  cachedKey = '';
  cachedClient = null;
}

export function clearSupabaseConfig(): void {
  window.localStorage.removeItem(CONFIG_STORAGE_KEY);
  cachedKey = '';
  cachedClient = null;
}

export function getSupabaseClient(): SupabaseClient | null {
  const cfg = getSupabaseConfig();
  if (!cfg) return null;
  const key = `${cfg.url}::${cfg.anonKey}`;
  if (cachedClient && cachedKey === key) {
    return cachedClient;
  }
  cachedKey = key;
  cachedClient = createClient(cfg.url, cfg.anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
  return cachedClient;
}
