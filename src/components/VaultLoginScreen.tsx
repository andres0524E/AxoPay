import { useState } from 'react';
import { Lock, LogOut, Moon, ShieldAlert, ShieldCheck, Sun } from 'lucide-react';
import type { CloudSyncStatus } from '../hooks/useCloudSync';

interface VaultLoginScreenProps {
  theme: 'light' | 'dark';
  status: CloudSyncStatus;
  errorMessage: string | null;
  onToggleTheme: () => void;
  onSignIn: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  onSignOut: () => Promise<void>;
}

export function VaultLoginScreen({
  theme,
  status,
  errorMessage,
  onToggleTheme,
  onSignIn,
  onSignOut,
}: VaultLoginScreenProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setLocalError(null);
    const res = await onSignIn(email, password);
    if (!res.ok) {
      setLocalError(res.error ?? 'Credenciales inválidas o acceso no autorizado.');
    }
    setLoading(false);
  };

  const isChecking = status === 'checking';
  const isSetupRequired = status === 'setup_required';

  return (
    <div
      className="flex min-h-[100dvh] flex-col items-center justify-center px-4 py-10"
      style={{
        paddingTop: 'env(safe-area-inset-top)',
        paddingBottom: 'env(safe-area-inset-bottom)',
      }}
    >
      <button
        type="button"
        onClick={onToggleTheme}
        aria-label={theme === 'dark' ? 'Activar modo claro' : 'Activar modo oscuro'}
        className="btn-secondary fixed top-4 right-4 flex min-h-[40px] min-w-[40px] items-center justify-center rounded-full"
      >
        {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
      </button>

      <div className="animate-modal-enter w-full max-w-sm space-y-8">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[var(--line-strong)] bg-[var(--bg-elevated)] shadow-lg">
            {isSetupRequired ? (
              <ShieldAlert className="h-6 w-6 text-[var(--signal-msi)]" />
            ) : (
              <Lock className="h-6 w-6 text-[var(--signal-charge)]" />
            )}
          </div>
          <h1 className="font-display mt-4 text-2xl font-semibold tracking-tight">
            AxoPay
          </h1>
          <p className="mt-1 text-xs text-[var(--ink-2)]">
            {isChecking
              ? 'Verificando credenciales de bóveda...'
              : isSetupRequired
                ? 'Configuración de seguridad pendiente en servidor'
                : 'Bóveda financiera privada · Inicia sesión para acceder'}
          </p>
        </div>

        {isChecking ? (
          <div className="hairline-y py-8 text-center font-mono-num text-xs text-[var(--ink-2)]">
            Validando acceso...
          </div>
        ) : isSetupRequired ? (
          <div className="space-y-4 rounded-2xl border border-[var(--signal-msi)]/35 bg-[var(--signal-msi-soft)] p-5 text-xs leading-relaxed">
            <p className="font-medium text-[var(--ink)]">
              {errorMessage ??
                'Ejecuta el script de blindaje en el SQL Editor de Supabase para activar la validación de bóveda.'}
            </p>
            <button
              type="button"
              onClick={onSignOut}
              className="btn-secondary flex min-h-[42px] w-full items-center justify-center gap-2 rounded-full text-xs font-medium"
            >
              <LogOut className="h-3.5 w-3.5" />
              Cerrar sesión e intentar de nuevo
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="vault-email"
                className="mb-1.5 block text-xs font-medium text-[var(--ink-2)]"
              >
                Correo electrónico
              </label>
              <input
                id="vault-email"
                type="email"
                autoComplete="email"
                className="input-ledger"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="tucorreo@ejemplo.com"
                required
              />
            </div>

            <div>
              <label
                htmlFor="vault-password"
                className="mb-1.5 block text-xs font-medium text-[var(--ink-2)]"
              >
                Contraseña
              </label>
              <input
                id="vault-password"
                type="password"
                autoComplete="current-password"
                minLength={6}
                className="input-ledger"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            {(localError || errorMessage) && (
              <p role="alert" className="text-xs font-medium text-[var(--signal-alert)]">
                {localError ?? errorMessage}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="btn-primary min-h-[46px] w-full rounded-full text-sm font-medium disabled:opacity-50"
            >
              {loading ? 'Abriendo bóveda...' : 'Desbloquear AxoPay'}
            </button>

            <div className="flex items-center justify-center gap-1.5 pt-2 text-[11px] text-[var(--ink-3)]">
              <ShieldCheck className="h-3.5 w-3.5 text-[var(--signal-safe)]" />
              <span>Acceso restringido · Registro público cerrado</span>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
