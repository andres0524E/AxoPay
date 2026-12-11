import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import {
  clearLegacyLocalAuthTokens,
  clearSessionStarted,
  clearSupabaseConfig,
  getSessionStartedAt,
  getSupabaseClient,
  getSupabaseConfig,
  markSessionStarted,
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
  | 'mfa_required'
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
  const [mfaEnabled, setMfaEnabled] = useState(false);
  const [mfaFactorId, setMfaFactorId] = useState<string | null>(null);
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

      if (!getSessionStartedAt()) {
        markSessionStarted();
      }

      setStatus('checking');

      // 1. Verificar MFA (aal2 requerido si el usuario ya tiene 2FA TOTP activado)
      const [aalRes, factorsRes] = await Promise.all([
        client.auth.mfa.getAuthenticatorAssuranceLevel(),
        client.auth.mfa.listFactors(),
      ]);

      const verifiedTotp =
        factorsRes.data?.totp?.find((f) => f.status === 'verified') ?? null;
      setMfaEnabled(Boolean(verifiedTotp));
      setMfaFactorId(verifiedTotp?.id ?? null);

      const aal = aalRes.data;
      if (
        verifiedTotp &&
        aal?.nextLevel === 'aal2' &&
        aal.currentLevel !== 'aal2'
      ) {
        setIsAuthorized(false);
        setStatus('mfa_required');
        setErrorMessage(null);
        return;
      }

      const cached = adminCacheRef.current.get(sessionUser.id);
      if (cached === true) {
        setIsAuthorized(true);
        if (initialSyncedUserRef.current !== sessionUser.id) {
          initialSyncedUserRef.current = sessionUser.id;
          await performInitialSync(sessionUser.id);
        } else {
          setStatus('synced');
        }
        return;
      }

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
            'Falta aplicar el script de seguridad en Supabase para habilitar la validación de acceso.'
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
        clearSessionStarted();
        clearLegacyLocalAuthTokens();
        clearLocalVaultData();
        await client.auth.signOut().catch(() => {});
        setUser(null);
        setMfaEnabled(false);
        setMfaFactorId(null);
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
      } else {
        setStatus('synced');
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
    clearSessionStarted();
    clearLegacyLocalAuthTokens();
    adminCacheRef.current.clear();
    initialSyncedUserRef.current = null;
    clearLocalVaultData();
    setUser(null);
    setIsAuthorized(false);
    setMfaEnabled(false);
    setMfaFactorId(null);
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
      markSessionStarted();
      return { ok: true };
    },
    []
  );

  const verifyMfaCode = useCallback(
    async (code: string): Promise<{ ok: boolean; error?: string }> => {
      const client = getSupabaseClient();
      if (!client) return { ok: false, error: 'Servicio no disponible.' };
      const cleanCode = code.replace(/\D/g, '').slice(0, 6);
      if (cleanCode.length !== 6) {
        return { ok: false, error: 'Ingresa el código de 6 dígitos de tu app autenticadora.' };
      }
      let targetFactorId = mfaFactorId;
      if (!targetFactorId) {
        const { data: factorsData } = await client.auth.mfa.listFactors();
        targetFactorId =
          factorsData?.totp?.find((f) => f.status === 'verified')?.id ?? null;
      }
      if (!targetFactorId) {
        return { ok: false, error: 'No se encontró un factor 2FA activo.' };
      }
      const { error } = await client.auth.mfa.challengeAndVerify({
        factorId: targetFactorId,
        code: cleanCode,
      });
      if (error) {
        return { ok: false, error: 'Código 2FA inválido o expirado.' };
      }
      const { data: userRes } = await client.auth.getUser();
      if (userRes.user) {
        await verifyAdminAndSync(userRes.user);
      }
      return { ok: true };
    },
    [mfaFactorId, verifyAdminAndSync]
  );

  const startMfaEnroll = useCallback(async (): Promise<{
    ok: boolean;
    factorId?: string;
    qrCode?: string;
    secret?: string;
    error?: string;
  }> => {
    const client = getSupabaseClient();
    if (!client) return { ok: false, error: 'Servicio no disponible.' };

    // Limpiar factores TOTP pendientes (unverified) para evitar duplicados
    const { data: listData } = await client.auth.mfa.listFactors();
    const unverified = (listData?.all ?? []).filter(
      (f) => f.factor_type === 'totp' && f.status === 'unverified'
    );
    for (const stale of unverified) {
      await client.auth.mfa.unenroll({ factorId: stale.id }).catch(() => {});
    }

    const { data, error } = await client.auth.mfa.enroll({
      factorType: 'totp',
      friendlyName: 'AxoPay Authenticator',
    });
    if (error || !data) {
      return { ok: false, error: 'No se pudo iniciar la configuración 2FA.' };
    }
    return {
      ok: true,
      factorId: data.id,
      qrCode: data.totp.qr_code,
      secret: data.totp.secret,
    };
  }, []);

  const confirmMfaEnroll = useCallback(
    async (factorId: string, code: string): Promise<{ ok: boolean; error?: string }> => {
      const client = getSupabaseClient();
      if (!client) return { ok: false, error: 'Servicio no disponible.' };
      const cleanCode = code.replace(/\D/g, '').slice(0, 6);
      if (cleanCode.length !== 6) {
        return { ok: false, error: 'Ingresa el código de 6 dígitos.' };
      }
      const { error } = await client.auth.mfa.challengeAndVerify({
        factorId,
        code: cleanCode,
      });
      if (error) {
        return { ok: false, error: 'Código inválido. Verifica la hora de tu dispositivo e inténtalo de nuevo.' };
      }
      setMfaEnabled(true);
      setMfaFactorId(factorId);
      onNotify('Autenticación 2FA activada correctamente');
      return { ok: true };
    },
    [onNotify]
  );

  const disableMfa = useCallback(async (): Promise<{ ok: boolean; error?: string }> => {
    const client = getSupabaseClient();
    if (!client) return { ok: false, error: 'Servicio no disponible.' };
    let targetFactorId = mfaFactorId;
    if (!targetFactorId) {
      const { data: listData } = await client.auth.mfa.listFactors();
      targetFactorId = listData?.totp?.find((f) => f.status === 'verified')?.id ?? null;
    }
    if (!targetFactorId) {
      setMfaEnabled(false);
      return { ok: true };
    }
    const { error } = await client.auth.mfa.unenroll({ factorId: targetFactorId });
    if (error) {
      return {
        ok: false,
        error: 'No se pudo desactivar 2FA. Cierra sesión, vuelve a entrar con tu código y reintenta.',
      };
    }
    setMfaEnabled(false);
    setMfaFactorId(null);
    onNotify('Autenticación 2FA desactivada');
    return { ok: true };
  }, [mfaFactorId, onNotify]);

  const updatePassword = useCallback(
    async (newPassword: string): Promise<{ ok: boolean; error?: string }> => {
      const client = getSupabaseClient();
      if (!client) return { ok: false, error: 'Servicio no disponible.' };
      if (newPassword.length < 12) {
        return { ok: false, error: 'La contraseña debe tener al menos 12 caracteres.' };
      }
      const { error } = await client.auth.updateUser({ password: newPassword });
      if (error) {
        return { ok: false, error: 'No se pudo actualizar la contraseña. Vuelve a iniciar sesión e inténtalo.' };
      }
      onNotify('Contraseña actualizada');
      return { ok: true };
    },
    [onNotify]
  );

  const signOut = useCallback(
    async (reason?: string) => {
      const client = getSupabaseClient();
      if (client) {
        await client.auth.signOut().catch(() => {});
      }
      clearSessionStarted();
      clearLegacyLocalAuthTokens();
      adminCacheRef.current.clear();
      initialSyncedUserRef.current = null;
      clearLocalVaultData();
      setUser(null);
      setIsAuthorized(false);
      setMfaEnabled(false);
      setMfaFactorId(null);
      setConflictCloudState(null);
      setErrorMessage(null);
      setStatus('signed_out');
      onNotify(reason ?? 'Sesión cerrada y memoria local limpia');
    },
    [clearLocalVaultData, onNotify]
  );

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
    mfaEnabled,
    status,
    errorMessage,
    lastSyncedAt,
    conflictCloudState,
    configureSupabase,
    disconnectConfig,
    signIn,
    verifyMfaCode,
    startMfaEnroll,
    confirmMfaEnroll,
    disableMfa,
    updatePassword,
    signOut,
    resolveConflict,
    syncNow,
    forcePullFromCloud,
  };
}
