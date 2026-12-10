import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export interface SupabaseRuntimeConfig {
  url: string;
  anonKey: string;
  source: 'env' | 'local';
}

const CONFIG_STORAGE_KEY = 'axopay_supabase_config_v1';

let cachedKey = '';
let cachedClient: SupabaseClient | null = null;

export function isEnvSupabaseLocked(): boolean {
  const envUrl = (import.meta.env.VITE_SUPABASE_URL ?? '').trim();
  const envKey = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim();
  return Boolean(envUrl && envKey);
}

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
    const parsedUrl = new URL(url);
    if (parsedUrl.protocol !== 'https:') return null;
    return { url: parsedUrl.origin, anonKey, source: 'local' };
  } catch {
    return null;
  }
}

export function saveSupabaseConfig(url: string, anonKey: string): boolean {
  if (isEnvSupabaseLocked()) return false;
  try {
    const parsedUrl = new URL(url.trim());
    if (parsedUrl.protocol !== 'https:') return false;
    const cleanKey = anonKey.trim();
    if (!cleanKey) return false;
    window.localStorage.setItem(
      CONFIG_STORAGE_KEY,
      JSON.stringify({ url: parsedUrl.origin, anonKey: cleanKey })
    );
    cachedKey = '';
    cachedClient = null;
    return true;
  } catch {
    return false;
  }
}

export function clearSupabaseConfig(): void {
  if (isEnvSupabaseLocked()) return;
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
