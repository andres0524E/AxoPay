import { useState } from 'react';
import {
  Cloud,
  CloudOff,
  Copy,
  Download,
  KeyRound,
  Lock,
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
  mfaEnabled: boolean;
  status: CloudSyncStatus;
  errorMessage: string | null;
  lastSyncedAt: string | null;
  localState: FinanceState;
  conflictCloudState: FinanceState | null;
  onConfigure: (url: string, anonKey: string) => boolean;
  onDisconnectConfig: () => void;
  onSignIn: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  onSignOut: () => Promise<void>;
  onStartMfaEnroll: () => Promise<{
    ok: boolean;
    factorId?: string;
    qrCode?: string;
    secret?: string;
    error?: string;
  }>;
  onConfirmMfaEnroll: (factorId: string, code: string) => Promise<{ ok: boolean; error?: string }>;
  onDisableMfa: () => Promise<{ ok: boolean; error?: string }>;
  onUpdatePassword: (newPassword: string) => Promise<{ ok: boolean; error?: string }>;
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
  mfaEnabled,
  status,
  errorMessage,
  lastSyncedAt,
  localState,
  conflictCloudState,
  onConfigure,
  onDisconnectConfig,
  onSignIn,
  onSignOut,
  onStartMfaEnroll,
  onConfirmMfaEnroll,
  onDisableMfa,
  onUpdatePassword,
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

  // Estado UI 2FA (TOTP)
  const [enrollData, setEnrollData] = useState<{
    factorId: string;
    qrCode: string;
    secret: string;
  } | null>(null);
  const [enrollCode, setEnrollCode] = useState('');
  const [mfaBusy, setMfaBusy] = useState(false);
  const [mfaError, setMfaError] = useState<string | null>(null);

  // Estado UI cambio de contraseña (>= 12 caracteres)
  const [showPassForm, setShowPassForm] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passBusy, setPassBusy] = useState(false);
  const [passError, setPassError] = useState<string | null>(null);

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

  const handleBeginMfa = async () => {
    setMfaBusy(true);
    setMfaError(null);
    const res = await onStartMfaEnroll();
    if (res.ok && res.factorId && res.qrCode && res.secret) {
      setEnrollData({
        factorId: res.factorId,
        qrCode: res.qrCode,
        secret: res.secret,
      });
      setEnrollCode('');
    } else {
      setMfaError(res.error ?? 'No se pudo iniciar la configuración 2FA.');
    }
    setMfaBusy(false);
  };

  const handleConfirmMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!enrollData) return;
    setMfaBusy(true);
    setMfaError(null);
    const res = await onConfirmMfaEnroll(enrollData.factorId, enrollCode);
    if (res.ok) {
      setEnrollData(null);
      setEnrollCode('');
    } else {
      setMfaError(res.error ?? 'Código inválido.');
    }
    setMfaBusy(false);
  };

  const handleDisableMfa = async () => {
    setMfaBusy(true);
    setMfaError(null);
    const res = await onDisableMfa();
    if (!res.ok) {
      setMfaError(res.error ?? 'No se pudo desactivar 2FA.');
    }
    setMfaBusy(false);
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassError(null);
    if (newPassword.length < 12) {
      setPassError('La contraseña nueva debe tener mínimo 12 caracteres.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPassError('Las contraseñas no coinciden.');
      return;
    }
    setPassBusy(true);
    const res = await onUpdatePassword(newPassword);
    if (res.ok) {
      setNewPassword('');
      setConfirmPassword('');
      setShowPassForm(false);
    } else {
      setPassError(res.error ?? 'No se pudo actualizar la contraseña.');
    }
    setPassBusy(false);
  };

  const localSummary = calculateFinanceSummary(localState);
  const cloudSummary = conflictCloudState
    ? calculateFinanceSummary(conflictCloudState)
    : null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Sincronización en la nube"
      subtitle="Conexión HTTPS con Supabase y control de acceso por usuario (RLS). El registro público está cerrado."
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

            {/* Seguridad de cuenta: 2FA (TOTP) y contraseña >= 12 */}
            <div className="hairline-t space-y-3 pt-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <KeyRound className="h-4 w-4 text-[var(--signal-charge)]" />
                  <div>
                    <div className="text-xs font-medium text-[var(--ink)]">
                      Autenticación en 2 pasos (2FA / TOTP)
                    </div>
                    <div className="text-[11px] text-[var(--ink-2)]">
                      {mfaEnabled
                        ? 'Activo · Se solicita código al iniciar sesión'
                        : 'Recomendado · Usa Apple Contraseñas o Google Authenticator'}
                    </div>
                  </div>
                </div>
                {!enrollData && (
                  mfaEnabled ? (
                    <button
                      type="button"
                      disabled={mfaBusy}
                      onClick={handleDisableMfa}
                      className="btn-secondary min-h-[36px] shrink-0 rounded-full px-3 text-xs text-[var(--signal-alert)] disabled:opacity-50"
                    >
                      Desactivar
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={mfaBusy}
                      onClick={handleBeginMfa}
                      className="btn-secondary min-h-[36px] shrink-0 rounded-full px-3 text-xs font-medium disabled:opacity-50"
                    >
                      Activar 2FA
                    </button>
                  )
                )}
              </div>

              {enrollData && (
                <form
                  onSubmit={handleConfirmMfa}
                  className="space-y-3 rounded-xl border border-[var(--line)] bg-[var(--bg)] p-3.5 text-xs"
                >
                  <p className="text-[var(--ink-2)]">
                    1. Escanea el código QR con tu app autenticadora (o copia la clave secreta) y escribe el código de 6 dígitos para activar.
                  </p>
                  <div className="flex flex-col items-center gap-3 sm:flex-row">
                    <img
                      src={enrollData.qrCode}
                      alt="Código QR para autenticación 2FA"
                      className="h-32 w-32 rounded-lg bg-white p-1.5"
                    />
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="text-[11px] text-[var(--ink-2)]">Clave manual:</div>
                      <div className="flex items-center gap-1.5">
                        <code className="truncate rounded bg-[var(--bg-elevated)] px-2 py-1 font-mono-num text-[11px]">
                          {enrollData.secret}
                        </code>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(enrollData.secret).catch(() => {});
                            onNotify('Clave copiada');
                          }}
                          aria-label="Copiar clave secreta"
                          className="btn-secondary flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
                        >
                          <Copy className="h-3 w-3" />
                        </button>
                      </div>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        pattern="[0-9]{6}"
                        className="input-ledger font-mono-num text-center tracking-[0.22em]"
                        value={enrollCode}
                        onChange={(e) => setEnrollCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="Código 6 dígitos"
                        required
                      />
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      disabled={mfaBusy || enrollCode.length !== 6}
                      className="btn-primary min-h-[38px] flex-1 rounded-full text-xs font-medium disabled:opacity-50"
                    >
                      {mfaBusy ? 'Verificando...' : 'Confirmar 2FA'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEnrollData(null);
                        setMfaError(null);
                      }}
                      className="btn-secondary min-h-[38px] rounded-full px-3.5 text-xs"
                    >
                      Cancelar
                    </button>
                  </div>
                </form>
              )}

              {mfaError && (
                <p className="text-xs font-medium text-[var(--signal-alert)]">{mfaError}</p>
              )}

              <div className="flex items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-2">
                  <Lock className="h-4 w-4 text-[var(--ink-2)]" />
                  <span className="text-xs font-medium text-[var(--ink)]">
                    Contraseña de acceso (mín. 12 caracteres)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowPassForm((v) => !v);
                    setPassError(null);
                  }}
                  className="btn-secondary min-h-[36px] shrink-0 rounded-full px-3 text-xs"
                >
                  {showPassForm ? 'Ocultar' : 'Cambiar'}
                </button>
              </div>

              {showPassForm && (
                <form onSubmit={handlePasswordChange} className="space-y-2.5 pt-1 text-xs">
                  <input
                    type="password"
                    autoComplete="new-password"
                    minLength={12}
                    className="input-ledger"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Nueva contraseña (mínimo 12 caracteres)"
                    required
                  />
                  <input
                    type="password"
                    autoComplete="new-password"
                    minLength={12}
                    className="input-ledger"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Confirmar nueva contraseña"
                    required
                  />
                  {passError && (
                    <p className="font-medium text-[var(--signal-alert)]">{passError}</p>
                  )}
                  <button
                    type="submit"
                    disabled={passBusy}
                    className="btn-primary min-h-[38px] w-full rounded-full text-xs font-medium disabled:opacity-50"
                  >
                    {passBusy ? 'Actualizando...' : 'Guardar nueva contraseña'}
                  </button>
                </form>
              )}
            </div>

            <div className="hairline-t flex flex-wrap items-center justify-between gap-2 pt-3">
              <button
                type="button"
                onClick={() => {
                  onSignOut();
                  onClose();
                }}
                className="inline-flex min-h-[38px] items-center gap-1.5 text-xs font-medium text-[var(--signal-alert)] hover:underline"
              >
                <LogOut className="h-3.5 w-3.5" />
                Cerrar sesión y limpiar memoria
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
