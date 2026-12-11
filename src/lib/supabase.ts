import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export interface SupabaseRuntimeConfig {
  url: string;
  anonKey: string;
  source: 'env' | 'local';
}

const CONFIG_STORAGE_KEY = 'axopay_supabase_config_v1';
const SESSION_STARTED_KEY = 'axopay_session_started_at';

let cachedKey = '';
let cachedClient: SupabaseClient | null = null;

export function clearLegacyLocalAuthTokens(): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const toRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith('sb-') && k.includes('-auth-token')) {
        toRemove.push(k);
      }
    }
    toRemove.forEach((k) => window.localStorage.removeItem(k));
  } catch {
    // Silencioso si localStorage está restringido
  }
}

export function markSessionStarted(): void {
  try {
    window.sessionStorage.setItem(SESSION_STARTED_KEY, String(Date.now()));
  } catch {
    // Silencioso
  }
}

export function getSessionStartedAt(): number | null {
  try {
    const raw = window.sessionStorage.getItem(SESSION_STARTED_KEY);
    if (!raw) return null;
    const ms = Number(raw);
    return Number.isFinite(ms) ? ms : null;
  } catch {
    return null;
  }
}

export function clearSessionStarted(): void {
  try {
    window.sessionStorage.removeItem(SESSION_STARTED_KEY);
  } catch {
    // Silencioso
  }
}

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
  clearLegacyLocalAuthTokens();
  cachedKey = key;
  cachedClient = createClient(cfg.url, cfg.anonKey, {
    auth: {
      storage: typeof window !== 'undefined' ? window.sessionStorage : undefined,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
  return cachedClient;
}
