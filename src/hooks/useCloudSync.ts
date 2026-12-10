import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import {
  clearSupabaseConfig,
  getSupabaseClient,
  getSupabaseConfig,
  saveSupabaseConfig,
  type SupabaseRuntimeConfig,
} from '../lib/supabase';
import type { FinanceState } from '../types/finance';
import { toFriendlyAuthError, toFriendlySyncError } from '../utils/security';
import { decideInitialSyncAction, statesHaveSameData } from '../utils/sync';
import { sanitizeLoadedState } from './useFinanceStore';

export type CloudSyncStatus =
  | 'unconfigured'
  | 'checking'
  | 'signed_out'
  | 'setup_required'
  | 'syncing'
  | 'synced'
  | 'conflict'
  | 'error';

interface UseCloudSyncOptions {
  state: FinanceState;
  localRevision: number;
  replaceStateFromCloud: (incoming: FinanceState) => void;
  clearLocalVaultData: () => void;
  onNotify: (msg: string) => void;
}

export function useCloudSync({
  state,
  localRevision,
  replaceStateFromCloud,
  clearLocalVaultData,
  onNotify,
}: UseCloudSyncOptions) {
  const [config, setConfig] = useState<SupabaseRuntimeConfig | null>(getSupabaseConfig);
  const [user, setUser] = useState<User | null>(null);
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [status, setStatus] = useState<CloudSyncStatus>(() =>
    getSupabaseConfig() ? 'checking' : 'unconfigured'
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [conflictCloudState, setConflictCloudState] = useState<FinanceState | null>(null);

  const stateRef = useRef(state);
  stateRef.current = state;

  const adminCacheRef = useRef<Map<string, boolean>>(new Map());
  const initialSyncedUserRef = useRef<string | null>(null);
  const skipNextUploadRef = useRef(false);

  const uploadState = useCallback(
    async (userId: string, payloadState: FinanceState) => {
      const client = getSupabaseClient();
      if (!client) return false;

      setStatus('syncing');
      setErrorMessage(null);

      const now = new Date().toISOString();
      const { error } = await client.from('axopay_user_state').upsert(
        {
          user_id: userId,
          state: { ...payloadState, updatedAtISO: payloadState.updatedAtISO ?? now },
          updated_at: now,
        },
        { onConflict: 'user_id' }
      );

      if (error) {
        setStatus('error');
        setErrorMessage(toFriendlySyncError());
        return false;
      }

      setStatus('synced');
      setLastSyncedAt(now);
      return true;
    },
    []
  );

  const performInitialSync = useCallback(
    async (userId: string) => {
      const client = getSupabaseClient();
      if (!client) return;

      setStatus('syncing');
      setErrorMessage(null);

      const { data, error } = await client
        .from('axopay_user_state')
        .select('state, updated_at')
        .eq('user_id', userId)
        .maybeSingle();

      if (error) {
        setStatus('error');
        setErrorMessage(toFriendlySyncError());
        return;
      }

      const cloudState = data?.state ? sanitizeLoadedState(data.state) : null;
      const localState = stateRef.current;
      const action = decideInitialSyncAction(localState, cloudState);

      if (action === 'upload_local') {
        const ok = await uploadState(userId, localState);
        if (ok) {
          onNotify('Datos respaldados en la bóveda');
        }
      } else if (action === 'download_cloud' && cloudState) {
        skipNextUploadRef.current = true;
        replaceStateFromCloud(cloudState);
        setStatus('synced');
        setLastSyncedAt(data?.updated_at ?? new Date().toISOString());
        onNotify('Bóveda sincronizada');
      } else if (action === 'conflict' && cloudState) {
        setConflictCloudState(cloudState);
        setStatus('conflict');
      } else {
        setStatus('synced');
        setLastSyncedAt(data?.updated_at ?? new Date().toISOString());
      }
    },
    [onNotify, replaceStateFromCloud, uploadState]
  );

  const verifyAdminAndSync = useCallback(
    async (sessionUser: User) => {
      const client = getSupabaseClient();
      if (!client) return;

      const cached = adminCacheRef.current.get(sessionUser.id);
      if (cached === true) {
        setIsAuthorized(true);
        if (initialSyncedUserRef.current !== sessionUser.id) {
          initialSyncedUserRef.current = sessionUser.id;
          await performInitialSync(sessionUser.id);
        }
        return;
      }

      setStatus('checking');
      const { data, error } = await client.rpc('es_admin');

      if (error) {
        const code = (error.code ?? '').toString();
        const msg = (error.message ?? '').toLowerCase();
        if (
          code === '42883' ||
          code === 'PGRST202' ||
          msg.includes('could not find the function') ||
          msg.includes('es_admin')
        ) {
          setIsAuthorized(false);
          setStatus('setup_required');
          setErrorMessage(
            'Falta aplicar el script de blindaje en Supabase para habilitar la validación de bóveda.'
          );
          return;
        }
        setIsAuthorized(false);
        setStatus('error');
        setErrorMessage('No se pudo validar tu acceso en el servidor.');
        return;
      }

      if (data !== true) {
        adminCacheRef.current.set(sessionUser.id, false);
        setIsAuthorized(false);
        initialSyncedUserRef.current = null;
        clearLocalVaultData();
        await client.auth.signOut().catch(() => {});
        setUser(null);
        setStatus('signed_out');
        setErrorMessage('Acceso no autorizado para esta cuenta.');
        return;
      }

      adminCacheRef.current.set(sessionUser.id, true);
      setIsAuthorized(true);
      setErrorMessage(null);
      if (initialSyncedUserRef.current !== sessionUser.id) {
        initialSyncedUserRef.current = sessionUser.id;
        await performInitialSync(sessionUser.id);
      }
    },
    [clearLocalVaultData, performInitialSync]
  );

  // Inicializar sesión y escuchar cambios de Auth (nunca await directo dentro de onAuthStateChange)
  useEffect(() => {
    const client = getSupabaseClient();
    if (!client) {
      setUser(null);
      setIsAuthorized(false);
      setStatus('unconfigured');
      return;
    }

    let mounted = true;

    client.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      const sessionUser = data.session?.user ?? null;
      setUser(sessionUser);
      if (sessionUser) {
        window.setTimeout(() => {
          if (mounted) verifyAdminAndSync(sessionUser);
        }, 0);
      } else {
        initialSyncedUserRef.current = null;
        setIsAuthorized(false);
        setStatus('signed_out');
      }
    });

    const { data: authSub } = client.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      const sessionUser = session?.user ?? null;
      setUser(sessionUser);
      if (sessionUser) {
        // Evita deadlock del lock interno de Auth en supabase-js v2
        window.setTimeout(() => {
          if (mounted) verifyAdminAndSync(sessionUser);
        }, 0);
      } else {
        initialSyncedUserRef.current = null;
        setIsAuthorized(false);
        setConflictCloudState(null);
        setStatus('signed_out');
      }
    });

    return () => {
      mounted = false;
      authSub.subscription.unsubscribe();
    };
  }, [config, verifyAdminAndSync]);

  // Realtime solo cuando está autorizado como admin
  useEffect(() => {
    const client = getSupabaseClient();
    if (!client || !user || !isAuthorized) return;

    const channel = client
      .channel(`axopay-sync-${user.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'axopay_user_state',
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          const record = payload.new as { state?: unknown; updated_at?: string } | undefined;
          if (!record?.state) return;
          const incoming = sanitizeLoadedState(record.state);
          if (statesHaveSameData(stateRef.current, incoming)) return;
          skipNextUploadRef.current = true;
          replaceStateFromCloud(incoming);
          setStatus('synced');
          setLastSyncedAt(record.updated_at ?? new Date().toISOString());
        }
      )
      .subscribe();

    return () => {
      client.removeChannel(channel);
    };
  }, [user, isAuthorized, replaceStateFromCloud]);

  // Subir cambios locales con debounce (800ms)
  useEffect(() => {
    if (!user || !isAuthorized || localRevision === 0) return;
    if (status === 'conflict' || status === 'setup_required') return;
    if (skipNextUploadRef.current) {
      skipNextUploadRef.current = false;
      return;
    }

    const timer = window.setTimeout(() => {
      uploadState(user.id, stateRef.current);
    }, 800);

    return () => window.clearTimeout(timer);
  }, [localRevision, user, isAuthorized, status, uploadState]);

  const configureSupabase = useCallback((url: string, anonKey: string): boolean => {
    const ok = saveSupabaseConfig(url, anonKey);
    if (!ok) {
      setErrorMessage('Ingresa una URL HTTPS válida y tu clave pública.');
      return false;
    }
    const updated = getSupabaseConfig();
    setConfig(updated);
    setErrorMessage(null);
    setStatus(updated ? 'signed_out' : 'unconfigured');
    return true;
  }, []);

  const disconnectConfig = useCallback(async () => {
    const client = getSupabaseClient();
    if (client) {
      await client.auth.signOut().catch(() => {});
    }
    clearSupabaseConfig();
    adminCacheRef.current.clear();
    initialSyncedUserRef.current = null;
    clearLocalVaultData();
    setUser(null);
    setIsAuthorized(false);
    setConflictCloudState(null);
    setConfig(getSupabaseConfig());
    setStatus(getSupabaseConfig() ? 'signed_out' : 'unconfigured');
  }, [clearLocalVaultData]);

  const signIn = useCallback(
    async (email: string, password: string): Promise<{ ok: boolean; error?: string }> => {
      const client = getSupabaseClient();
      if (!client) return { ok: false, error: 'Servicio no disponible.' };
      setErrorMessage(null);
      const { error } = await client.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) {
        const friendly = toFriendlyAuthError(error.message);
        setErrorMessage(friendly);
        return { ok: false, error: friendly };
      }
      return { ok: true };
    },
    []
  );

  const signOut = useCallback(async () => {
    const client = getSupabaseClient();
    if (client) {
      await client.auth.signOut().catch(() => {});
    }
    adminCacheRef.current.clear();
    initialSyncedUserRef.current = null;
    clearLocalVaultData();
    setUser(null);
    setIsAuthorized(false);
    setConflictCloudState(null);
    setErrorMessage(null);
    setStatus('signed_out');
    onNotify('Bóveda cerrada y caché local limpio');
  }, [clearLocalVaultData, onNotify]);

  const resolveConflict = useCallback(
    async (choice: 'local' | 'cloud') => {
      if (!user || !isAuthorized) return;
      if (choice === 'local') {
        setConflictCloudState(null);
        const ok = await uploadState(user.id, stateRef.current);
        if (ok) onNotify('Se mantuvieron y subieron los datos de este dispositivo');
      } else if (conflictCloudState) {
        skipNextUploadRef.current = true;
        replaceStateFromCloud(conflictCloudState);
        setConflictCloudState(null);
        setStatus('synced');
        setLastSyncedAt(new Date().toISOString());
        onNotify('Se descargaron los datos de la bóveda');
      }
    },
    [user, isAuthorized, conflictCloudState, uploadState, replaceStateFromCloud, onNotify]
  );

  const syncNow = useCallback(async () => {
    if (!user || !isAuthorized) return;
    const ok = await uploadState(user.id, stateRef.current);
    if (ok) onNotify('Sincronización completada');
  }, [user, isAuthorized, uploadState, onNotify]);

  const forcePullFromCloud = useCallback(async () => {
    const client = getSupabaseClient();
    if (!client || !user || !isAuthorized) return;
    setStatus('syncing');
    const { data, error } = await client
      .from('axopay_user_state')
      .select('state, updated_at')
      .eq('user_id', user.id)
      .maybeSingle();

    if (error) {
      setStatus('error');
      setErrorMessage(toFriendlySyncError());
      return;
    }
    if (!data?.state) {
      setStatus('synced');
      onNotify('Aún no hay datos guardados en la nube');
      return;
    }
    skipNextUploadRef.current = true;
    replaceStateFromCloud(sanitizeLoadedState(data.state));
    setStatus('synced');
    setLastSyncedAt(data.updated_at ?? new Date().toISOString());
    onNotify('Datos descargados desde la nube');
  }, [user, isAuthorized, replaceStateFromCloud, onNotify]);

  return {
    config,
    user,
    isAuthorized,
    status,
    errorMessage,
    lastSyncedAt,
    conflictCloudState,
    configureSupabase,
    disconnectConfig,
    signIn,
    signOut,
    resolveConflict,
    syncNow,
    forcePullFromCloud,
  };
}
