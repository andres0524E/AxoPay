import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Plus } from 'lucide-react';
import { CASH_CATEGORIES } from './data/seed';
import type { CashCategory } from './types/finance';
import { formatMXN, getTodayISO } from './utils/dates';
import { useFinanceStore } from './hooks/useFinanceStore';
import { Header, type ActiveTab } from './components/Header';
import { MobileNav } from './components/MobileNav';
import { WeeklyPulseHero } from './components/WeeklyPulseHero';
import { CardsOverview } from './components/CardsOverview';
import { DebtsView } from './components/DebtsView';
import { CalendarView } from './components/CalendarView';
import { CashTrackerView } from './components/CashTrackerView';
import { SettingsModal } from './components/SettingsModal';
import { Modal } from './components/Modal';

export default function App() {
  const store = useFinanceStore();
  const { state, summary } = store;

  const [activeTab, setActiveTab] = useState<ActiveTab>('pulso');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [quickCashOpen, setQuickCashOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [quickCashAmount, setQuickCashAmount] = useState('');
  const [quickCashConcept, setQuickCashConcept] = useState('');
  const [quickCashCategory, setQuickCashCategory] = useState<CashCategory>('Comida');

  const notify = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Atajo de teclado "E" para abrir gasto rápido en efectivo
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }
      if (e.key.toLowerCase() === 'e' && !settingsOpen && !quickCashOpen) {
        e.preventDefault();
        setQuickCashOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [settingsOpen, quickCashOpen]);

  const handleQuickCashSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = parseFloat(quickCashAmount);
    if (!Number.isFinite(numeric) || numeric <= 0) return;
    const concept = quickCashConcept.trim() || quickCashCategory;
    store.addCashExpense({
      concept,
      amount: numeric,
      category: quickCashCategory,
      dateISO: getTodayISO(),
      weekIndex: state.currentWeekIndex,
    });
    notify(`Efectivo registrado: ${concept} (${formatMXN(numeric)})`);
    setQuickCashAmount('');
    setQuickCashConcept('');
    setQuickCashOpen(false);
  };

  return (
    <div className="min-h-screen pb-[calc(7rem+env(safe-area-inset-bottom))] md:pb-16">
      <Header
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        cycleLabel={state.cycleLabel}
        currentWeekNumber={state.currentWeekIndex + 1}
        totalWeeks={state.totalWeeks}
        theme={state.theme}
        onToggleTheme={store.toggleTheme}
        onOpenQuickCash={() => setQuickCashOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <main className="mx-auto mt-8 max-w-5xl px-4 sm:mt-10 sm:px-6">
        <div key={activeTab} className="animate-tab-enter">
          {activeTab === 'pulso' && (
            <div className="space-y-12">
              <WeeklyPulseHero
                state={state}
                summary={summary}
                onRecordWeek={store.recordWeekSaving}
                onSelectWeek={store.setCurrentWeekIndex}
                onToggleDiscount={() => {
                  store.toggleSubscriptionDiscount();
                  notify(
                    state.subscriptionDiscount.enabled
                      ? `Abono de ${formatMXN(state.subscriptionDiscount.amount)} quitado`
                      : `Abono de ${formatMXN(state.subscriptionDiscount.amount)} aplicado`
                  );
                }}
                onToggleGuardadito={() => {
                  store.updateGuardadito({ enabled: !state.guardadito.enabled });
                  notify(
                    state.guardadito.enabled
                      ? 'Guardadito desactivado para este cálculo'
                      : 'Guardadito aplicado al cálculo'
                  );
                }}
                onGoToDebts={() => setActiveTab('deudas')}
                onNotify={notify}
              />
              <CardsOverview
                summary={summary}
                onOpenCalendar={() => setActiveTab('calendario')}
              />
            </div>
          )}

          {activeTab === 'deudas' && (
            <DebtsView
              state={state}
              summary={summary}
              onToggleDiscount={store.toggleSubscriptionDiscount}
              onAddSub={store.addSubscription}
              onUpdateSub={store.updateSubscription}
              onDeleteSub={store.deleteSubscription}
              onAddMsi={store.addInstallment}
              onUpdateMsi={store.updateInstallment}
              onAdvanceMsi={store.advanceInstallment}
              onDeleteMsi={store.deleteInstallment}
              onAddPurchase={store.addMonthlyPurchase}
              onUpdatePurchase={store.updateMonthlyPurchase}
              onDeletePurchase={store.deleteMonthlyPurchase}
              onUpdateGuardadito={store.updateGuardadito}
              onAddAdjustment={store.addAdjustment}
              onDeleteAdjustment={store.deleteAdjustment}
              onCloseCycle={store.closeCycleAndAdvance}
              onNotify={notify}
            />
          )}

          {activeTab === 'calendario' && <CalendarView state={state} />}

          {activeTab === 'efectivo' && (
            <CashTrackerView
              state={state}
              summary={summary}
              onAddCash={store.addCashExpense}
              onDeleteCash={store.deleteCashExpense}
              onNotify={notify}
            />
          )}
        </div>
      </main>

      <MobileNav activeTab={activeTab} onSelectTab={setActiveTab} />

      <Modal
        open={quickCashOpen}
        onClose={() => setQuickCashOpen(false)}
        title="Gasto rápido en efectivo"
        subtitle="Solo descuenta de tu libre semanal; no altera tus deudas de tarjetas."
      >
        <form onSubmit={handleQuickCashSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="qc-amount" className="mb-1 block text-xs font-medium text-[var(--ink-2)]">
                Monto (MXN)
              </label>
              <input
                id="qc-amount"
                type="number"
                step="0.01"
                min="0.01"
                className="input-ledger font-mono-num text-lg font-semibold"
                value={quickCashAmount}
                onChange={(e) => setQuickCashAmount(e.target.value)}
                placeholder="0.00"
                autoFocus
                required
              />
            </div>
            <div>
              <label htmlFor="qc-concept" className="mb-1 block text-xs font-medium text-[var(--ink-2)]">
                Concepto (opcional)
              </label>
              <input
                id="qc-concept"
                className="input-ledger"
                value={quickCashConcept}
                onChange={(e) => setQuickCashConcept(e.target.value)}
                placeholder={`Ej. ${quickCashCategory}`}
              />
            </div>
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-medium text-[var(--ink-2)]">
              Categoría
            </span>
            <div className="flex flex-wrap gap-2">
              {CASH_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setQuickCashCategory(cat)}
                  className={`min-h-[40px] rounded-full border px-3.5 text-xs font-medium transition-colors ${
                    quickCashCategory === cat
                      ? 'border-[var(--cta-bg)] bg-[var(--cta-bg)] text-[var(--cta-ink)]'
                      : 'border-[var(--line)] text-[var(--ink-2)]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            className="btn-primary flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full text-sm font-medium"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Registrar gasto en efectivo
          </button>
        </form>
      </Modal>

      {settingsOpen && (
        <SettingsModal
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          state={state}
          onUpdateCycleSettings={store.updateCycleSettings}
          onUpdateCard={store.updateCard}
          onExportJSON={store.exportJSON}
          onImportJSON={store.importJSON}
          onResetToSeed={store.resetToSeed}
          onNotify={notify}
        />
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="animate-toast-enter fixed right-4 bottom-24 z-50 flex items-center gap-2 rounded-full border border-[var(--line-strong)] bg-[var(--bg-elevated)] px-4 py-2.5 text-xs font-medium text-[var(--ink)] shadow-xl md:bottom-6"
        >
          <CheckCircle2 className="h-4 w-4 text-[var(--signal-safe)]" aria-hidden="true" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
