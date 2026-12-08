import { useCallback, useEffect, useState } from 'react';
import { CalendarCheck2, CheckCircle2, Plus, X } from 'lucide-react';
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
import { CardExpenseModal, type CardExpenseMode } from './components/CardExpenseModal';
import { PayCardsPreviewModal } from './components/PayCardsPreviewModal';
import { Modal } from './components/Modal';

export default function App() {
  const store = useFinanceStore();
  const { state, summary } = store;

  const [activeTab, setActiveTab] = useState<ActiveTab>('pulso');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [quickCashOpen, setQuickCashOpen] = useState(false);
  const [cardExpenseOpen, setCardExpenseOpen] = useState(false);
  const [cardExpenseMode, setCardExpenseMode] = useState<CardExpenseMode>('single');
  const [payCardsOpen, setPayCardsOpen] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);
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

  // Atajo de teclado "E" para abrir gasto rápido en efectivo (cuando no hay modal abierto)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }
      if (
        e.key.toLowerCase() === 'e' &&
        !settingsOpen &&
        !quickCashOpen &&
        !cardExpenseOpen &&
        !payCardsOpen
      ) {
        e.preventDefault();
        setQuickCashOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [settingsOpen, quickCashOpen, cardExpenseOpen, payCardsOpen]);

  const openCardExpense = useCallback((mode: CardExpenseMode = 'single') => {
    setCardExpenseMode(mode);
    setCardExpenseOpen(true);
  }, []);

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

  const currentMonthKey = getTodayISO().slice(0, 7);
  const showNewMonthReminder =
    !bannerDismissed &&
    Boolean(state.lastClosedMonthKey) &&
    state.lastClosedMonthKey !== currentMonthKey;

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
        onOpenCardExpense={() => openCardExpense('single')}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <main className="mx-auto mt-8 max-w-5xl px-4 sm:mt-10 sm:px-6">
        {showNewMonthReminder && (
          <div className="mb-8 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--signal-charge)]/40 bg-[var(--signal-charge-soft)] px-4 py-3 text-xs">
            <div className="flex items-center gap-2.5 text-[var(--ink)]">
              <CalendarCheck2 className="h-4 w-4 shrink-0 text-[var(--signal-charge)]" aria-hidden="true" />
              <span>
                Inició un nuevo mes calendario. ¿Ya pagaste tus tarjetas para avanzar tus compras a meses?
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPayCardsOpen(true)}
                className="btn-primary min-h-[34px] rounded-full px-3.5 text-xs font-medium"
              >
                Ver vista previa
              </button>
              <button
                type="button"
                onClick={() => setBannerDismissed(true)}
                aria-label="Cerrar aviso"
                className="flex min-h-[34px] min-w-[34px] items-center justify-center rounded-full text-[var(--ink-2)] hover:text-[var(--ink)]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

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
                onOpenPayCards={() => setPayCardsOpen(true)}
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
              onUpdateMsi={store.updateInstallment}
              onAdvanceMsi={store.advanceInstallment}
              onDeleteMsi={store.deleteInstallment}
              onUpdatePurchase={store.updateMonthlyPurchase}
              onDeletePurchase={store.deleteMonthlyPurchase}
              onUpdateGuardadito={store.updateGuardadito}
              onAddAdjustment={store.addAdjustment}
              onDeleteAdjustment={store.deleteAdjustment}
              onOpenCardExpense={openCardExpense}
              onOpenPayCards={() => setPayCardsOpen(true)}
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

      <CardExpenseModal
        open={cardExpenseOpen}
        initialMode={cardExpenseMode}
        onClose={() => setCardExpenseOpen(false)}
        onAddPurchase={store.addMonthlyPurchase}
        onAddMsi={store.addInstallment}
        onNotify={notify}
      />

      <PayCardsPreviewModal
        open={payCardsOpen}
        onClose={() => setPayCardsOpen(false)}
        state={state}
        onConfirmCloseCycle={store.closeCycleAndAdvance}
        onNotify={notify}
      />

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
