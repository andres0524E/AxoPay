import { useCallback, useEffect, useMemo, useState } from 'react';
import { buildWeeks, createInitialState } from '../data/seed';
import { getSupabaseConfig } from '../lib/supabase';
import type {
  Adjustment,
  CardConfig,
  CardId,
  CashExpense,
  FinanceState,
  Installment,
  MonthlyPurchase,
  Subscription,
  WeekStatus,
} from '../types/finance';
import { calculateFinanceSummary } from '../utils/calculations';
import { rolloverCycleState } from '../utils/cycle';
import { safeJsonParse } from '../utils/security';
import { validateAndSanitizeState } from '../utils/stateValidator';

const STORAGE_KEY = 'axopay_finanzas_v1';
const LEGACY_STORAGE_KEY = 'cabal_finanzas_v1';
const THEME_STORAGE_KEY = 'axopay_theme_v1';

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function sanitizeLoadedState(raw: unknown): FinanceState {
  return validateAndSanitizeState(raw);
}

function purgeFinancialLocalStorage(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    window.localStorage.removeItem(LEGACY_STORAGE_KEY);
  } catch {
    // Silencioso si localStorage está restringido
  }
}

function readSavedTheme(): 'light' | 'dark' {
  try {
    return window.localStorage.getItem(THEME_STORAGE_KEY) === 'light'
      ? 'light'
      : 'dark';
  } catch {
    return 'dark';
  }
}

function loadInitialState(): FinanceState {
  const theme = readSavedTheme();
  if (getSupabaseConfig()) {
    // Con nube activa: cero datos financieros guardados en claro en localStorage (solo RAM)
    purgeFinancialLocalStorage();
    return { ...createInitialState(), theme };
  }
  try {
    const raw =
      window.localStorage.getItem(STORAGE_KEY) ??
      window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return { ...createInitialState(), theme };
    return sanitizeLoadedState(safeJsonParse(raw, 1_024_000));
  } catch {
    return { ...createInitialState(), theme };
  }
}

export function useFinanceStore() {
  const [state, setState] = useState<FinanceState>(loadInitialState);
  const [localRevision, setLocalRevision] = useState(0);

  const mutateState = useCallback(
    (updater: (prev: FinanceState) => FinanceState) => {
      setState((prev) => ({
        ...updater(prev),
        updatedAtISO: new Date().toISOString(),
      }));
      setLocalRevision((r) => r + 1);
    },
    []
  );

  const replaceStateFromCloud = useCallback((incoming: FinanceState) => {
    setState((prev) => ({
      ...sanitizeLoadedState(incoming),
      theme: prev.theme,
    }));
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, state.theme);
      if (getSupabaseConfig()) {
        purgeFinancialLocalStorage();
      } else {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      }
    } catch {
      // Silencioso si localStorage está restringido
    }
  }, [state]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', state.theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute(
        'content',
        state.theme === 'dark' ? '#09090B' : '#F8F8F7'
      );
    }
  }, [state.theme]);

  const summary = useMemo(() => calculateFinanceSummary(state), [state]);

  const toggleTheme = useCallback(() => {
    setState((prev) => ({
      ...prev,
      theme: prev.theme === 'light' ? 'dark' : 'light',
    }));
  }, []);

  const updateCycleSettings = useCallback(
    (patch: {
      cycleLabel?: string;
      weeklyIncome?: number;
      totalWeeks?: number;
      currentWeekIndex?: number;
    }) => {
      mutateState((prev) => {
        const nextTotalWeeks =
          patch.totalWeeks !== undefined
            ? Math.max(1, Math.min(12, Math.round(patch.totalWeeks)))
            : prev.totalWeeks;
        const nextWeeks =
          nextTotalWeeks !== prev.totalWeeks
            ? buildWeeks(nextTotalWeeks, prev.weeks)
            : prev.weeks;
        const rawWeekIdx =
          patch.currentWeekIndex !== undefined
            ? patch.currentWeekIndex
            : prev.currentWeekIndex;
        return {
          ...prev,
          cycleLabel: patch.cycleLabel ?? prev.cycleLabel,
          weeklyIncome:
            patch.weeklyIncome !== undefined
              ? Math.max(0, patch.weeklyIncome)
              : prev.weeklyIncome,
          totalWeeks: nextTotalWeeks,
          currentWeekIndex: Math.min(Math.max(0, rawWeekIdx), nextTotalWeeks - 1),
          weeks: nextWeeks,
        };
      });
    },
    [mutateState]
  );

  const updateCard = useCallback(
    (cardId: CardId, patch: Partial<CardConfig>) => {
      mutateState((prev) => ({
        ...prev,
        cards: {
          ...prev.cards,
          [cardId]: {
            ...prev.cards[cardId],
            ...patch,
            cutoffDay:
              patch.cutoffDay !== undefined
                ? Math.min(31, Math.max(1, Math.round(patch.cutoffDay)))
                : prev.cards[cardId].cutoffDay,
            paymentDay:
              patch.paymentDay !== undefined
                ? Math.min(31, Math.max(1, Math.round(patch.paymentDay)))
                : prev.cards[cardId].paymentDay,
          },
        },
      }));
    },
    [mutateState]
  );

  const recordWeekSaving = useCallback(
    (weekIndex: number, amount: number, status: WeekStatus) => {
      mutateState((prev) => {
        const safeAmount = status === 'skipped' ? 0 : Math.max(0, amount);
        const weeks = prev.weeks.map((w) =>
          w.index === weekIndex
            ? {
                ...w,
                savedAmount: safeAmount,
                status,
                updatedAt: new Date().toISOString(),
              }
            : w
        );
        let nextCurrent = prev.currentWeekIndex;
        if (
          weekIndex === prev.currentWeekIndex &&
          (status === 'saved' || status === 'skipped') &&
          prev.currentWeekIndex < prev.totalWeeks - 1
        ) {
          nextCurrent = prev.currentWeekIndex + 1;
        }
        return {
          ...prev,
          weeks,
          currentWeekIndex: nextCurrent,
        };
      });
    },
    [mutateState]
  );

  const setCurrentWeekIndex = useCallback(
    (weekIndex: number) => {
      mutateState((prev) => ({
        ...prev,
        currentWeekIndex: Math.min(Math.max(0, weekIndex), prev.totalWeeks - 1),
      }));
    },
    [mutateState]
  );

  const toggleSubscriptionDiscount = useCallback(
    (enabled?: boolean, amount?: number, label?: string) => {
      mutateState((prev) => ({
        ...prev,
        subscriptionDiscount: {
          enabled:
            enabled !== undefined ? enabled : !prev.subscriptionDiscount.enabled,
          amount:
            amount !== undefined
              ? Math.max(0, amount)
              : prev.subscriptionDiscount.amount,
          label: label !== undefined ? label : prev.subscriptionDiscount.label,
        },
      }));
    },
    [mutateState]
  );

  const addSubscription = useCallback(
    (sub: Omit<Subscription, 'id'>) => {
      mutateState((prev) => ({
        ...prev,
        subscriptions: [...prev.subscriptions, { ...sub, id: createId('sub') }],
      }));
    },
    [mutateState]
  );

  const updateSubscription = useCallback(
    (id: string, patch: Partial<Subscription>) => {
      mutateState((prev) => ({
        ...prev,
        subscriptions: prev.subscriptions.map((s) =>
          s.id === id ? { ...s, ...patch } : s
        ),
      }));
    },
    [mutateState]
  );

  const deleteSubscription = useCallback(
    (id: string) => {
      mutateState((prev) => ({
        ...prev,
        subscriptions: prev.subscriptions.filter((s) => s.id !== id),
      }));
    },
    [mutateState]
  );

  const addInstallment = useCallback(
    (item: Omit<Installment, 'id'>) => {
      mutateState((prev) => ({
        ...prev,
        installments: [...prev.installments, { ...item, id: createId('msi') }],
      }));
    },
    [mutateState]
  );

  const updateInstallment = useCallback(
    (id: string, patch: Partial<Installment>) => {
      mutateState((prev) => ({
        ...prev,
        installments: prev.installments.map((m) =>
          m.id === id ? { ...m, ...patch } : m
        ),
      }));
    },
    [mutateState]
  );

  const advanceInstallment = useCallback(
    (id: string, delta: 1 | -1) => {
      mutateState((prev) => ({
        ...prev,
        installments: prev.installments.flatMap((m) => {
          if (m.id !== id) return [m];
          if (delta === 1) {
            if (m.currentPayment >= m.totalPayments) {
              return [];
            }
            return [{ ...m, currentPayment: m.currentPayment + 1, active: true }];
          }
          return [
            {
              ...m,
              currentPayment: Math.max(1, m.currentPayment - 1),
              active: true,
            },
          ];
        }),
      }));
    },
    [mutateState]
  );

  const deleteInstallment = useCallback(
    (id: string) => {
      mutateState((prev) => ({
        ...prev,
        installments: prev.installments.filter((m) => m.id !== id),
      }));
    },
    [mutateState]
  );

  const addMonthlyPurchase = useCallback(
    (item: Omit<MonthlyPurchase, 'id'>) => {
      mutateState((prev) => ({
        ...prev,
        monthlyPurchases: [
          ...prev.monthlyPurchases,
          { ...item, id: createId('purchase') },
        ],
      }));
    },
    [mutateState]
  );

  const updateMonthlyPurchase = useCallback(
    (id: string, patch: Partial<MonthlyPurchase>) => {
      mutateState((prev) => ({
        ...prev,
        monthlyPurchases: prev.monthlyPurchases.map((p) =>
          p.id === id ? { ...p, ...patch } : p
        ),
      }));
    },
    [mutateState]
  );

  const deleteMonthlyPurchase = useCallback(
    (id: string) => {
      mutateState((prev) => ({
        ...prev,
        monthlyPurchases: prev.monthlyPurchases.filter((p) => p.id !== id),
      }));
    },
    [mutateState]
  );

  const updateGuardadito = useCallback(
    (patch: Partial<FinanceState['guardadito']>) => {
      mutateState((prev) => ({
        ...prev,
        guardadito: {
          ...prev.guardadito,
          ...patch,
          amount:
            patch.amount !== undefined
              ? Math.max(0, patch.amount)
              : prev.guardadito.amount,
        },
      }));
    },
    [mutateState]
  );

  const addAdjustment = useCallback(
    (adj: Omit<Adjustment, 'id'>) => {
      mutateState((prev) => ({
        ...prev,
        adjustments: [{ ...adj, id: createId('adj') }, ...prev.adjustments],
      }));
    },
    [mutateState]
  );

  const deleteAdjustment = useCallback(
    (id: string) => {
      mutateState((prev) => ({
        ...prev,
        adjustments: prev.adjustments.filter((a) => a.id !== id),
      }));
    },
    [mutateState]
  );

  const addCashExpense = useCallback(
    (expense: Omit<CashExpense, 'id'>) => {
      mutateState((prev) => ({
        ...prev,
        cashExpenses: [{ ...expense, id: createId('cash') }, ...prev.cashExpenses],
      }));
    },
    [mutateState]
  );

  const deleteCashExpense = useCallback(
    (id: string) => {
      mutateState((prev) => ({
        ...prev,
        cashExpenses: prev.cashExpenses.filter((e) => e.id !== id),
      }));
    },
    [mutateState]
  );

  const closeCycleAndAdvance = useCallback(
    (options: {
      nextCycleLabel: string;
      nextTotalWeeks?: number;
      resetGuardadito?: boolean;
      resetSubDiscount?: boolean;
      clearMonthlyPurchases?: boolean;
    }) => {
      let resultArchive = null;
      mutateState((prev) => {
        const { nextState, archive } = rolloverCycleState(prev, options);
        resultArchive = archive;
        return nextState;
      });
      return resultArchive;
    },
    [mutateState]
  );

  const exportJSON = useCallback(() => {
    return JSON.stringify(state, null, 2);
  }, [state]);

  const importJSON = useCallback(
    (rawText: string): { ok: boolean; error?: string } => {
      try {
        const parsed = safeJsonParse(rawText);
        if (!parsed || typeof parsed !== 'object' || !('cards' in parsed) || !('subscriptions' in parsed)) {
          return { ok: false, error: 'El archivo no tiene el formato válido de AxoPay.' };
        }
        mutateState(() => sanitizeLoadedState(parsed));
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error:
            err instanceof Error && err.message.includes('tamaño')
              ? err.message
              : 'No se pudo leer el archivo JSON.',
        };
      }
    },
    [mutateState]
  );

  const resetToSeed = useCallback(() => {
    mutateState(() => createInitialState());
  }, [mutateState]);

  const clearLocalVaultData = useCallback(() => {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
      window.localStorage.removeItem(LEGACY_STORAGE_KEY);
    } catch {
      // Silencioso
    }
    setState((prev) => ({
      ...createInitialState(),
      theme: prev.theme,
    }));
    setLocalRevision(0);
  }, []);

  return {
    state,
    summary,
    localRevision,
    replaceStateFromCloud,
    clearLocalVaultData,
    toggleTheme,
    updateCycleSettings,
    updateCard,
    recordWeekSaving,
    setCurrentWeekIndex,
    toggleSubscriptionDiscount,
    addSubscription,
    updateSubscription,
    deleteSubscription,
    addInstallment,
    updateInstallment,
    advanceInstallment,
    deleteInstallment,
    addMonthlyPurchase,
    updateMonthlyPurchase,
    deleteMonthlyPurchase,
    updateGuardadito,
    addAdjustment,
    deleteAdjustment,
    addCashExpense,
    deleteCashExpense,
    closeCycleAndAdvance,
    exportJSON,
    importJSON,
    resetToSeed,
  };
}
