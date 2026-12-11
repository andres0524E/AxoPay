import { useCallback, useEffect, useState } from 'react';
import { CalendarCheck2, CheckCircle2, Cloud, Plus, X } from 'lucide-react';
import { CASH_CATEGORIES } from './data/seed';
import type { CashCategory } from './types/finance';
import { formatMXN, getTodayISO } from './utils/dates';
import { resolveDisplayPeriodLabel } from './utils/cycle';
import { getSessionStartedAt } from './lib/supabase';
import { useFinanceStore } from './hooks/useFinanceStore';
import { useCloudSync } from './hooks/useCloudSync';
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
import { CloudSyncModal } from './components/CloudSyncModal';
import { VaultLoginScreen } from './components/VaultLoginScreen';
import { CelebrationBurst } from './components/CelebrationBurst';
import { Modal } from './components/Modal';

const INACTIVITY_PRIVACY_MS = 10 * 60 * 1000;
const INACTIVITY_LOCK_MS = 20 * 60 * 1000;
const MAX_SESSION_MS = 4 * 60 * 60 * 1000;

export default function App() {
  const store = useFinanceStore();
  const { state, summary } = store;

  const [activeTab, setActiveTab] = useState<ActiveTab>('pulso');
  const [privacyMode, setPrivacyMode] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [cloudSyncOpen, setCloudSyncOpen] = useState(false);
  const [quickCashOpen, setQuickCashOpen] = useState(false);
  const [cardExpenseOpen, setCardExpenseOpen] = useState(false);
  const [cardExpenseMode, setCardExpenseMode] = useState<CardExpenseMode>('single');
  const [payCardsOpen, setPayCardsOpen] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [celebrationKey, setCelebrationKey] = useState(0);

  const [quickCashAmount, setQuickCashAmount] = useState('');
  const [quickCashConcept, setQuickCashConcept] = useState('');
  const [quickCashCategory, setQuickCashCategory] = useState<CashCategory>('Comida');

  const notify = useCallback((message: string) => {
    setToast(message);
  }, []);

  const triggerCelebration = useCallback(() => {
    setCelebrationKey((k) => k + 1);
  }, []);

  const cloudSync = useCloudSync({
    state: store.state,
    localRevision: store.localRevision,
    replaceStateFromCloud: store.replaceStateFromCloud,
    clearLocalVaultData: store.clearLocalVaultData,
    onNotify: notify,
  });

  useEffect(() => {
    document.documentElement.setAttribute(
      'data-privacy',
      privacyMode ? 'true' : 'false'
    );
  }, [privacyMode]);

  // Activar modo privacidad automático tras 10 min sin interacción
  useEffect(() => {
    if (privacyMode) return;
    let timer = window.setTimeout(() => setPrivacyMode(true), INACTIVITY_PRIVACY_MS);
    const resetTimer = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setPrivacyMode(true), INACTIVITY_PRIVACY_MS);
    };
    window.addEventListener('pointerdown', resetTimer, { passive: true });
    window.addEventListener('keydown', resetTimer, { passive: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pointerdown', resetTimer);
      window.removeEventListener('keydown', resetTimer);
    };
  }, [privacyMode]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const isVaultLocked =
    Boolean(cloudSync.config) && (!cloudSync.user || !cloudSync.isAuthorized);

  // Auto-cierre real de sesión por inactividad (20 min) o expiración máxima (4 horas)
  useEffect(() => {
    if (isVaultLocked || !cloudSync.config || !cloudSync.user) return;
    let lastActivityMs = Date.now();
    const touchActivity = () => {
      lastActivityMs = Date.now();
    };

    const enforceSessionTimeout = () => {
      const now = Date.now();
      const startedAt = getSessionStartedAt();
      if (startedAt && now - startedAt >= MAX_SESSION_MS) {
        void cloudSync.signOut('Tu sesión expiró por límite de tiempo. Vuelve a iniciar sesión.');
        return true;
      }
      if (now - lastActivityMs >= INACTIVITY_LOCK_MS) {
        void cloudSync.signOut('Sesión cerrada automáticamente por inactividad.');
        return true;
      }
      return false;
    };

    const intervalId = window.setInterval(enforceSessionTimeout, 30_000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        enforceSessionTimeout();
      }
    };
    window.addEventListener('pointerdown', touchActivity, { passive: true });
    window.addEventListener('keydown', touchActivity, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);
    enforceSessionTimeout();

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('pointerdown', touchActivity);
      window.removeEventListener('keydown', touchActivity);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [isVaultLocked, cloudSync]);

  // Atajos de teclado "E" (efectivo) y "P" (privacidad) solo con bóveda desbloqueada
  useEffect(() => {
    if (isVaultLocked) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }
      if (
        settingsOpen ||
        cloudSyncOpen ||
        quickCashOpen ||
        cardExpenseOpen ||
        payCardsOpen
      ) {
        return;
      }
      const key = e.key.toLowerCase();
      if (key === 'e') {
        e.preventDefault();
        setQuickCashOpen(true);
      } else if (key === 'p') {
        e.preventDefault();
        setPrivacyMode((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    isVaultLocked,
    settingsOpen,
    cloudSyncOpen,
    quickCashOpen,
    cardExpenseOpen,
    payCardsOpen,
  ]);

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

  if (isVaultLocked) {
    return (
      <VaultLoginScreen
        theme={state.theme}
        status={cloudSync.status}
        errorMessage={cloudSync.errorMessage}
        onToggleTheme={store.toggleTheme}
        onSignIn={cloudSync.signIn}
        onVerifyMfa={cloudSync.verifyMfaCode}
        onSignOut={() => cloudSync.signOut()}
      />
    );
  }

  const currentMonthKey = getTodayISO().slice(0, 7);
  const displayPeriodLabel = resolveDisplayPeriodLabel(state);
  const showNewMonthReminder =
    !bannerDismissed &&
    Boolean(state.lastClosedMonthKey) &&
    state.lastClosedMonthKey !== currentMonthKey;

  return (
    <div className="min-h-screen pb-[calc(7rem+env(safe-area-inset-bottom))] md:pb-16">
      <Header
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        periodLabel={displayPeriodLabel}
        currentWeekNumber={state.currentWeekIndex + 1}
        totalWeeks={state.totalWeeks}
        theme={state.theme}
        privacyMode={privacyMode}
        cloudStatus={cloudSync.status}
        hasActiveSession={Boolean(cloudSync.user && cloudSync.isAuthorized)}
        onToggleTheme={store.toggleTheme}
        onTogglePrivacy={() => setPrivacyMode((p) => !p)}
        onLockSession={() => {
          void cloudSync.signOut('Sesión cerrada y bloqueada');
        }}
        onOpenQuickCash={() => setQuickCashOpen(true)}
        onOpenCardExpense={() => openCardExpense('single')}
        onOpenCloudSync={() => setCloudSyncOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <main className="mx-auto mt-8 max-w-5xl px-4 sm:mt-10 sm:px-6">
        {cloudSync.status === 'conflict' && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--signal-msi)]/45 bg-[var(--signal-msi-soft)] px-4 py-3 text-xs">
            <div className="flex items-center gap-2.5 text-[var(--ink)]">
              <Cloud className="h-4 w-4 shrink-0 text-[var(--signal-msi)]" aria-hidden="true" />
              <span>
                Tienes datos distintos en este dispositivo y en tu cuenta en la nube. Elige cuál conservar.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setCloudSyncOpen(true)}
              className="btn-primary min-h-[34px] rounded-full px-3.5 text-xs font-medium"
            >
              Resolver ahora
            </button>
          </div>
        )}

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
                onCelebrate={triggerCelebration}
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
        currentPeriodLabel={displayPeriodLabel}
        onConfirmCloseCycle={(options) => {
          store.closeCycleAndAdvance(options);
          triggerCelebration();
        }}
        onNotify={notify}
      />

      <CloudSyncModal
        open={cloudSyncOpen}
        onClose={() => setCloudSyncOpen(false)}
        config={cloudSync.config}
        userEmail={cloudSync.user?.email}
        mfaEnabled={cloudSync.mfaEnabled}
        status={cloudSync.status}
        errorMessage={cloudSync.errorMessage}
        lastSyncedAt={cloudSync.lastSyncedAt}
        localState={state}
        conflictCloudState={cloudSync.conflictCloudState}
        onConfigure={cloudSync.configureSupabase}
        onDisconnectConfig={cloudSync.disconnectConfig}
        onSignIn={cloudSync.signIn}
        onSignOut={() => cloudSync.signOut()}
        onStartMfaEnroll={cloudSync.startMfaEnroll}
        onConfirmMfaEnroll={cloudSync.confirmMfaEnroll}
        onDisableMfa={cloudSync.disableMfa}
        onUpdatePassword={cloudSync.updatePassword}
        onResolveConflict={cloudSync.resolveConflict}
        onSyncNow={cloudSync.syncNow}
        onForcePull={cloudSync.forcePullFromCloud}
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
          periodLabel={displayPeriodLabel}
          theme={state.theme}
          cloudUserEmail={cloudSync.user?.email}
          onToggleTheme={store.toggleTheme}
          onOpenCloudSync={() => setCloudSyncOpen(true)}
          onUpdateCycleSettings={store.updateCycleSettings}
          onUpdateCard={store.updateCard}
          onExportJSON={store.exportJSON}
          onImportJSON={store.importJSON}
          onResetToSeed={store.resetToSeed}
          onNotify={notify}
        />
      )}

      <CelebrationBurst triggerKey={celebrationKey} />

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
