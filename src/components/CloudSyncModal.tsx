import { useState } from 'react';
import {
  Cloud,
  CloudOff,
  Download,
  LogOut,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import type { CloudSyncStatus } from '../hooks/useCloudSync';
import type { SupabaseRuntimeConfig } from '../lib/supabase';
import type { FinanceState } from '../types/finance';
import { calculateFinanceSummary } from '../utils/calculations';
import { formatMXN } from '../utils/dates';
import { Modal } from './Modal';

interface CloudSyncModalProps {
  open: boolean;
  onClose: () => void;
  config: SupabaseRuntimeConfig | null;
  userEmail?: string;
  status: CloudSyncStatus;
  errorMessage: string | null;
  lastSyncedAt: string | null;
  localState: FinanceState;
  conflictCloudState: FinanceState | null;
  onConfigure: (url: string, anonKey: string) => boolean;
  onDisconnectConfig: () => void;
  onSignIn: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  onSignOut: () => Promise<void>;
  onResolveConflict: (choice: 'local' | 'cloud') => Promise<void>;
  onSyncNow: () => Promise<void>;
  onForcePull: () => Promise<void>;
  onNotify: (msg: string) => void;
}

export function CloudSyncModal({
  open,
  onClose,
  config,
  userEmail,
  status,
  errorMessage,
  lastSyncedAt,
  localState,
  conflictCloudState,
  onConfigure,
  onDisconnectConfig,
  onSignIn,
  onSignOut,
  onResolveConflict,
  onSyncNow,
  onForcePull,
  onNotify,
}: CloudSyncModalProps) {
  const [urlInput, setUrlInput] = useState(config?.url ?? '');
  const [keyInput, setKeyInput] = useState(config?.anonKey ?? '');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authFeedback, setAuthFeedback] = useState<string | null>(null);

  const handleSaveConfig = (e: React.FormEvent) => {
    e.preventDefault();
    if (!urlInput.trim() || !keyInput.trim()) return;
    const ok = onConfigure(urlInput, keyInput);
    if (ok) {
      onNotify('Conexión segura configurada');
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthFeedback(null);

    const res = await onSignIn(email, password);
    if (!res.ok) {
      setAuthFeedback(res.error ?? 'Credenciales inválidas o acceso no autorizado.');
    } else {
      onNotify('Sesión iniciada');
    }
    setAuthLoading(false);
  };

  const localSummary = calculateFinanceSummary(localState);
  const cloudSummary = conflictCloudState
    ? calculateFinanceSummary(conflictCloudState)
    : null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Bóveda en la nube"
      subtitle="Sincronización cifrada entre tus dispositivos. El registro público está cerrado."
      maxWidthClass="max-w-xl"
    >
      <div className="space-y-5">
        {!config ? (
          <form onSubmit={handleSaveConfig} className="space-y-3">
            <div className="rounded-xl border border-[var(--line)] bg-[var(--bg)] p-3.5 text-xs text-[var(--ink-2)]">
              Conecta la URL HTTPS y la clave pública de tu proyecto Supabase para desbloquear la sincronización.
            </div>
            <div>
              <label htmlFor="sb-url" className="mb-1 block text-xs font-medium text-[var(--ink-2)]">
                Project URL (HTTPS)
              </label>
              <input
                id="sb-url"
                type="url"
                className="input-ledger font-mono-num text-sm"
                placeholder="https://xxxxx.supabase.co"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                required
              />
            </div>
            <div>
              <label htmlFor="sb-key" className="mb-1 block text-xs font-medium text-[var(--ink-2)]">
                Publishable / Anon Key
              </label>
              <input
                id="sb-key"
                className="input-ledger font-mono-num text-sm"
                placeholder="sb_publishable_..."
                value={keyInput}
                onChange={(e) => setKeyInput(e.target.value)}
                required
              />
            </div>
            {errorMessage && (
              <p className="text-xs font-medium text-[var(--signal-alert)]">{errorMessage}</p>
            )}
            <button
              type="submit"
              className="btn-primary min-h-[44px] w-full rounded-full text-sm font-medium"
            >
              Conectar bóveda
            </button>
          </form>
        ) : !userEmail ? (
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-xl border border-[var(--signal-safe)]/30 bg-[var(--signal-safe-soft)] p-3.5 text-xs">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--signal-safe)]" />
              <div className="text-[var(--ink)]">
                Inicia sesión con tu cuenta autorizada para sincronizar tu iPhone y PC en tiempo real.
              </div>
            </div>

            <form onSubmit={handleAuthSubmit} className="space-y-3">
              <div>
                <label htmlFor="auth-email" className="mb-1 block text-xs font-medium text-[var(--ink-2)]">
                  Correo electrónico
                </label>
                <input
                  id="auth-email"
                  type="email"
                  className="input-ledger"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="tucorreo@ejemplo.com"
                  required
                />
              </div>
              <div>
                <label htmlFor="auth-pass" className="mb-1 block text-xs font-medium text-[var(--ink-2)]">
                  Contraseña
                </label>
                <input
                  id="auth-pass"
                  type="password"
                  minLength={6}
                  className="input-ledger"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>

              {(authFeedback || errorMessage) && (
                <p className="text-xs font-medium text-[var(--signal-alert)]">
                  {authFeedback ?? errorMessage}
                </p>
              )}

              <button
                type="submit"
                disabled={authLoading}
                className="btn-primary min-h-[44px] w-full rounded-full text-sm font-medium disabled:opacity-50"
              >
                {authLoading ? 'Verificando...' : 'Entrar y sincronizar'}
              </button>
            </form>

            {config.source === 'local' && (
              <div className="hairline-t pt-3 text-center">
                <button
                  type="button"
                  onClick={onDisconnectConfig}
                  className="text-xs text-[var(--ink-3)] hover:text-[var(--ink)]"
                >
                  Cambiar URL / clave
                </button>
              </div>
            )}
          </div>
        ) : status === 'conflict' && conflictCloudState && cloudSummary ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-[var(--signal-msi)]/40 bg-[var(--signal-msi-soft)] p-3.5 text-xs text-[var(--ink)]">
              Encontramos cambios distintos en <strong>este dispositivo</strong> y en <strong>la nube</strong>. Elige cuál versión conservar:
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-[var(--line)] bg-[var(--bg)] p-4 text-xs">
                <div className="font-semibold text-[var(--ink)]">Este dispositivo</div>
                <div className="mt-2 space-y-1 font-mono-num text-[var(--ink-2)]">
                  <div>Deuda neta: {formatMXN(localSummary.netDebtToCover)}</div>
                  <div>Apartado: {formatMXN(localSummary.totalSavedSoFar)}</div>
                  <div>Efectivo: {localState.cashExpenses.length} movs</div>
                </div>
                <button
                  type="button"
                  onClick={() => onResolveConflict('local')}
                  className="btn-primary mt-3 min-h-[40px] w-full rounded-full text-xs font-medium"
                >
                  Conservar este dispositivo
                </button>
              </div>

              <div className="rounded-xl border border-[var(--line)] bg-[var(--bg)] p-4 text-xs">
                <div className="font-semibold text-[var(--ink)]">Nube (otro dispositivo)</div>
                <div className="mt-2 space-y-1 font-mono-num text-[var(--ink-2)]">
                  <div>Deuda neta: {formatMXN(cloudSummary.netDebtToCover)}</div>
                  <div>Apartado: {formatMXN(cloudSummary.totalSavedSoFar)}</div>
                  <div>Efectivo: {conflictCloudState.cashExpenses.length} movs</div>
                </div>
                <button
                  type="button"
                  onClick={() => onResolveConflict('cloud')}
                  className="btn-secondary mt-3 min-h-[40px] w-full rounded-full text-xs font-medium"
                >
                  Descargar de la nube
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="hairline-y flex items-center justify-between gap-3 py-3.5">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--signal-safe-soft)] text-[var(--signal-safe)]">
                  <Cloud className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-sm font-medium">{userEmail}</div>
                  <div className="font-mono-num text-xs text-[var(--ink-2)]">
                    {status === 'syncing'
                      ? 'Sincronizando...'
                      : status === 'error'
                        ? errorMessage ?? 'Error de sincronización'
                        : lastSyncedAt
                          ? `Sincronizado · ${new Date(lastSyncedAt).toLocaleTimeString('es-MX', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}`
                          : 'Conectado en tiempo real'}
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={onSyncNow}
                className="btn-secondary flex min-h-[42px] items-center justify-center gap-2 rounded-full text-xs font-medium"
              >
                <Upload className="h-3.5 w-3.5" />
                Subir este dispositivo
              </button>
              <button
                type="button"
                onClick={onForcePull}
                className="btn-secondary flex min-h-[42px] items-center justify-center gap-2 rounded-full text-xs font-medium"
              >
                <Download className="h-3.5 w-3.5" />
                Descargar nube
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  onSignOut();
                  onClose();
                }}
                className="inline-flex min-h-[38px] items-center gap-1.5 text-xs font-medium text-[var(--signal-alert)] hover:underline"
              >
                <LogOut className="h-3.5 w-3.5" />
                Cerrar sesión y limpiar equipo
              </button>

              {config.source === 'local' && (
                <button
                  type="button"
                  onClick={onDisconnectConfig}
                  className="inline-flex min-h-[38px] items-center gap-1.5 text-xs text-[var(--ink-3)] hover:text-[var(--ink)]"
                >
                  <CloudOff className="h-3.5 w-3.5" />
                  Desvincular proyecto
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
