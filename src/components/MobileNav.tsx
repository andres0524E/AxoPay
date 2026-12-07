import { CalendarDays, CreditCard, LayoutDashboard, Wallet } from 'lucide-react';
import type { ActiveTab } from './Header';

interface MobileNavProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
}

const ITEMS: Array<{ id: ActiveTab; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'pulso', label: 'Pulso', icon: LayoutDashboard },
  { id: 'deudas', label: 'Deudas', icon: CreditCard },
  { id: 'calendario', label: 'Agenda', icon: CalendarDays },
  { id: 'efectivo', label: 'Efectivo', icon: Wallet },
];

export function MobileNav({ activeTab, onSelectTab }: MobileNavProps) {
  return (
    <nav
      aria-label="Navegación móvil"
      className="fixed right-3 left-3 z-30 md:hidden"
      style={{ bottom: 'calc(0.75rem + env(safe-area-inset-bottom))' }}
    >
      <div
        className="grid grid-cols-4 gap-1 rounded-full border border-[var(--line-strong)] p-1.5 backdrop-blur-xl shadow-2xl"
        style={{ backgroundColor: 'var(--bg-header)' }}
      >
        {ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-full px-2 py-1 text-[11px] font-medium transition-colors ${
                isActive
                  ? 'bg-[var(--cta-bg)] text-[var(--cta-ink)]'
                  : 'text-[var(--ink-2)] hover:text-[var(--ink)]'
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
