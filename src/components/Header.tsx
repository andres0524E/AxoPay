import {
  CalendarDays,
  Cloud,
  CreditCard,
  Eye,
  EyeOff,
  LayoutDashboard,
  Lock,
  Moon,
  Plus,
  Settings,
  Sun,
  Wallet,
} from 'lucide-react';
import type { CloudSyncStatus } from '../hooks/useCloudSync';

export type ActiveTab = 'pulso' | 'deudas' | 'calendario' | 'efectivo';

interface HeaderProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  periodLabel: string;
  currentWeekNumber: number;
  totalWeeks: number;
  theme: 'light' | 'dark';
  privacyMode: boolean;
  cloudStatus: CloudSyncStatus;
  hasActiveSession?: boolean;
  onToggleTheme: () => void;
  onTogglePrivacy: () => void;
  onLockSession?: () => void;
  onOpenQuickCash: () => void;
  onOpenCardExpense: () => void;
  onOpenCloudSync: () => void;
  onOpenSettings: () => void;
}

const TABS: Array<{ id: ActiveTab; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'pulso', label: 'Pulso', icon: LayoutDashboard },
  { id: 'deudas', label: 'Deudas', icon: CreditCard },
  { id: 'calendario', label: 'Agenda', icon: CalendarDays },
  { id: 'efectivo', label: 'Efectivo', icon: Wallet },
];

export function Header({
  activeTab,
  onSelectTab,
  periodLabel,
  currentWeekNumber,
  totalWeeks,
  theme,
  privacyMode,
  cloudStatus,
  hasActiveSession = false,
  onToggleTheme,
  onTogglePrivacy,
  onLockSession,
  onOpenQuickCash,
  onOpenCardExpense,
  onOpenCloudSync,
  onOpenSettings,
}: HeaderProps) {
  const isDebtsTab = activeTab === 'deudas';
  const activeIdx = Math.max(
    0,
    TABS.findIndex((t) => t.id === activeTab)
  );

  const cloudDotColor =
    cloudStatus === 'synced'
      ? 'var(--signal-safe)'
      : cloudStatus === 'syncing' || cloudStatus === 'conflict'
        ? 'var(--signal-msi)'
        : cloudStatus === 'error'
          ? 'var(--signal-alert)'
          : 'var(--ink-3)';

  return (
    <header
      className="hairline-b sticky top-0 z-30 backdrop-blur-xl"
      style={{
        backgroundColor: 'var(--bg-header)',
        paddingTop: 'env(safe-area-inset-top)',
      }}
    >
      <div className="mx-auto flex max-w-5xl min-w-0 items-center justify-between gap-2 px-4 py-3 sm:px-6">
        {/* Marca arquitectónica minimalista */}
        <div className="flex min-w-0 flex-1 items-center gap-3 md:flex-initial">
          <div
            aria-hidden="true"
            className="flex h-8 w-8 shrink-0 items-center justify-center gap-[2.5px] rounded-lg border border-[var(--line-strong)] bg-[var(--bg-elevated)]"
          >
            <span className="h-3.5 w-[2px] rounded-full bg-[var(--ink)]" />
            <span className="h-2.5 w-[2px] rounded-full bg-[var(--signal-charge)]" />
            <span className="h-4 w-[2px] rounded-full bg-[var(--ink)]" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="font-display text-base font-semibold tracking-tight text-[var(--ink)]">
                AxoPay
              </span>
              <span className="hidden font-mono-num text-[11px] text-[var(--ink-2)] sm:inline">
                · Sem {currentWeekNumber}/{totalWeeks}
              </span>
            </div>
            <p className="truncate text-xs text-[var(--ink-2)]">{periodLabel}</p>
          </div>
        </div>

        {/* Navegación escritorio con indicador deslizante */}
        <nav
          aria-label="Secciones principales"
          className="relative hidden grid-cols-4 rounded-full border border-[var(--line)] bg-[var(--bg-elevated)] p-1 md:grid"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1 bottom-1 left-1 w-[calc((100%-8px)/4)] rounded-full bg-[var(--bg-hover)] transition-transform duration-250 ease-[cubic-bezier(0.16,1,0.3,1)]"
            style={{ transform: `translateX(${activeIdx * 100}%)` }}
          />
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectTab(tab.id)}
                className={`relative z-10 flex min-h-[36px] min-w-[92px] items-center justify-center gap-1.5 rounded-full px-3 text-sm font-medium transition-colors ${
                  isActive
                    ? 'text-[var(--ink)]'
                    : 'text-[var(--ink-2)] hover:text-[var(--ink)]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Acciones rápidas */}
        <div className="flex shrink-0 items-center gap-1.5">
          {isDebtsTab ? (
            <button
              type="button"
              onClick={onOpenCardExpense}
              className="btn-primary flex min-h-[40px] items-center gap-1.5 rounded-full px-3 text-xs font-medium sm:px-3.5"
            >
              <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Gasto tarjeta</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenQuickCash}
              className="btn-primary flex min-h-[40px] items-center gap-1.5 rounded-full px-3 text-xs font-medium sm:px-3.5"
            >
              <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Efectivo</span>
              <kbd className="hidden rounded border border-current/25 px-1 py-0.5 font-mono-num text-[10px] opacity-65 lg:inline">
                E
              </kbd>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenCloudSync}
            aria-label="Sincronización en la nube"
            title="Sincronización en la nube (Supabase)"
            className="btn-secondary relative flex min-h-[40px] min-w-[40px] items-center justify-center rounded-full"
          >
            <Cloud className="h-4 w-4" aria-hidden="true" />
            <span
              aria-hidden="true"
              className="absolute top-2 right-2 h-2 w-2 rounded-full ring-2 ring-[var(--bg)]"
              style={{ backgroundColor: cloudDotColor }}
            />
          </button>

          <button
            type="button"
            onClick={onTogglePrivacy}
            aria-label={privacyMode ? 'Mostrar montos en pantalla' : 'Ocultar montos en pantalla (solo visual)'}
            title={privacyMode ? 'Mostrar montos (tecla P)' : 'Ocultar montos en pantalla (solo visual, tecla P)'}
            className={`btn-secondary flex min-h-[40px] min-w-[40px] items-center justify-center rounded-full ${
              privacyMode ? 'border-[var(--signal-charge)] text-[var(--signal-charge)]' : ''
            }`}
          >
            {privacyMode ? (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          {hasActiveSession && onLockSession && (
            <button
              type="button"
              onClick={onLockSession}
              aria-label="Cerrar y bloquear sesión"
              title="Cerrar y bloquear sesión"
              className="btn-secondary flex min-h-[40px] min-w-[40px] items-center justify-center rounded-full"
            >
              <Lock className="h-4 w-4" aria-hidden="true" />
            </button>
          )}

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={
              theme === 'dark' ? 'Activar modo claro' : 'Activar modo oscuro'
            }
            className="btn-secondary hidden min-h-[40px] min-w-[40px] items-center justify-center rounded-full sm:flex"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Configuración y respaldos"
            className="btn-secondary flex min-h-[40px] min-w-[40px] items-center justify-center rounded-full"
          >
            <Settings className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </header>
  );
}
