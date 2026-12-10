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
import { decideInitialSyncAction, statesHaveSameData } from '../utils/sync';
import { sanitizeLoadedState } from './useFinanceStore';

export type CloudSyncStatus =
  | 'unconfigured'
  | 'signed_out'
  | 'syncing'
  | 'synced'
  | 'conflict'
  | 'error';

interface UseCloudSyncOptions {
  state: FinanceState;
  localRevision: number;
  replaceStateFromCloud: (incoming: FinanceState) => void;
  onNotify: (msg: string) => void;
}

export function useCloudSync({
  state,
  localRevision,
  replaceStateFromCloud,
  onNotify,
}: UseCloudSyncOptions) {
  const [config, setConfig] = useState<SupabaseRuntimeConfig | null>(getSupabaseConfig);
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<CloudSyncStatus>(() =>
    getSupabaseConfig() ? 'signed_out' : 'unconfigured'
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [conflictCloudState, setConflictCloudState] = useState<FinanceState | null>(null);

  const stateRef = useRef(state);
  stateRef.current = state;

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
        setErrorMessage(error.message);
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
        setErrorMessage(error.message);
        return;
      }

      const cloudState = data?.state ? sanitizeLoadedState(data.state) : null;
      const localState = stateRef.current;
      const action = decideInitialSyncAction(localState, cloudState);

      if (action === 'upload_local') {
        const ok = await uploadState(userId, localState);
        if (ok) {
          onNotify('Datos de este dispositivo respaldados en la nube');
        }
      } else if (action === 'download_cloud' && cloudState) {
        skipNextUploadRef.current = true;
        replaceStateFromCloud(cloudState);
        setStatus('synced');
        setLastSyncedAt(data?.updated_at ?? new Date().toISOString());
        onNotify('Datos sincronizados desde la nube');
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

  // Inicializar sesión y escuchar cambios de Auth + Realtime
  useEffect(() => {
    const client = getSupabaseClient();
    if (!client) {
      setUser(null);
      setStatus('unconfigured');
      return;
    }

    let mounted = true;

    client.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      const sessionUser = data.session?.user ?? null;
      setUser(sessionUser);
      if (sessionUser) {
        if (initialSyncedUserRef.current !== sessionUser.id) {
          initialSyncedUserRef.current = sessionUser.id;
          performInitialSync(sessionUser.id);
        }
      } else {
        initialSyncedUserRef.current = null;
        setStatus('signed_out');
      }
    });

    const { data: authSub } = client.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      const sessionUser = session?.user ?? null;
      setUser(sessionUser);
      if (sessionUser) {
        if (initialSyncedUserRef.current !== sessionUser.id) {
          initialSyncedUserRef.current = sessionUser.id;
          performInitialSync(sessionUser.id);
        }
      } else {
        initialSyncedUserRef.current = null;
        setConflictCloudState(null);
        setStatus('signed_out');
      }
    });

    return () => {
      mounted = false;
      authSub.subscription.unsubscribe();
    };
  }, [config, performInitialSync]);

  // Escuchar cambios en tiempo real desde otro dispositivo (iPhone <-> PC)
  useEffect(() => {
    const client = getSupabaseClient();
    if (!client || !user) return;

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
  }, [user, replaceStateFromCloud]);

  // Subir cambios locales con debounce (800ms)
  useEffect(() => {
    if (!user || localRevision === 0) return;
    if (status === 'conflict') return;
    if (skipNextUploadRef.current) {
      skipNextUploadRef.current = false;
      return;
    }

    const timer = window.setTimeout(() => {
      uploadState(user.id, stateRef.current);
    }, 800);

    return () => window.clearTimeout(timer);
  }, [localRevision, user, status, uploadState]);

  const configureSupabase = useCallback((url: string, anonKey: string) => {
    saveSupabaseConfig(url, anonKey);
    const updated = getSupabaseConfig();
    setConfig(updated);
    setErrorMessage(null);
    setStatus(updated ? 'signed_out' : 'unconfigured');
  }, []);

  const disconnectConfig = useCallback(async () => {
    const client = getSupabaseClient();
    if (client) {
      await client.auth.signOut().catch(() => {});
    }
    clearSupabaseConfig();
    initialSyncedUserRef.current = null;
    setUser(null);
    setConflictCloudState(null);
    setConfig(getSupabaseConfig());
    setStatus(getSupabaseConfig() ? 'signed_out' : 'unconfigured');
  }, []);

  const signIn = useCallback(
    async (email: string, password: string): Promise<{ ok: boolean; error?: string }> => {
      const client = getSupabaseClient();
      if (!client) return { ok: false, error: 'Primero conecta tu proyecto Supabase.' };
      setErrorMessage(null);
      const { error } = await client.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) {
        setErrorMessage(error.message);
        return { ok: false, error: error.message };
      }
      return { ok: true };
    },
    []
  );

  const signUp = useCallback(
    async (
      email: string,
      password: string
    ): Promise<{ ok: boolean; needsConfirmation?: boolean; error?: string }> => {
      const client = getSupabaseClient();
      if (!client) return { ok: false, error: 'Primero conecta tu proyecto Supabase.' };
      setErrorMessage(null);
      const { data, error } = await client.auth.signUp({
        email: email.trim(),
        password,
      });
      if (error) {
        setErrorMessage(error.message);
        return { ok: false, error: error.message };
      }
      const needsConfirmation = !data.session;
      return { ok: true, needsConfirmation };
    },
    []
  );

  const signOut = useCallback(async () => {
    const client = getSupabaseClient();
    if (!client) return;
    await client.auth.signOut();
    initialSyncedUserRef.current = null;
    setUser(null);
    setConflictCloudState(null);
    setStatus('signed_out');
    onNotify('Sesión cerrada (tus datos locales siguen aquí)');
  }, [onNotify]);

  const resolveConflict = useCallback(
    async (choice: 'local' | 'cloud') => {
      if (!user) return;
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
        onNotify('Se descargaron los datos de la nube');
      }
    },
    [user, conflictCloudState, uploadState, replaceStateFromCloud, onNotify]
  );

  const syncNow = useCallback(async () => {
    if (!user) return;
    await uploadState(user.id, stateRef.current);
    onNotify('Sincronización completada');
  }, [user, uploadState, onNotify]);

  const forcePullFromCloud = useCallback(async () => {
    const client = getSupabaseClient();
    if (!client || !user) return;
    setStatus('syncing');
    const { data, error } = await client
      .from('axopay_user_state')
      .select('state, updated_at')
      .eq('user_id', user.id)
      .maybeSingle();

    if (error) {
      setStatus('error');
      setErrorMessage(error.message);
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
  }, [user, replaceStateFromCloud, onNotify]);

  return {
    config,
    user,
    status,
    errorMessage,
    lastSyncedAt,
    conflictCloudState,
    configureSupabase,
    disconnectConfig,
    signIn,
    signUp,
    signOut,
    resolveConflict,
    syncNow,
    forcePullFromCloud,
  };
}
