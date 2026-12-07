import { buildWeeks } from '../data/seed';
import type { CycleArchive, FinanceState } from '../types/finance';
import { calculateFinanceSummary } from './calculations';
import { getTodayISO } from './dates';

export function rolloverCycleState(
  state: FinanceState,
  options: {
    nextCycleLabel: string;
    nextTotalWeeks?: number;
    resetGuardadito?: boolean;
    resetSubDiscount?: boolean;
    clearMonthlyPurchases?: boolean;
  }
): { nextState: FinanceState; archive: CycleArchive } {
  const summary = calculateFinanceSummary(state);
  const completedInstallments: string[] = [];

  const updatedInstallments = state.installments
    .map((item) => {
      if (!item.active) return item;
      const nextPayment = item.currentPayment + 1;
      if (nextPayment > item.totalPayments) {
        completedInstallments.push(item.name);
        return {
          ...item,
          currentPayment: item.totalPayments,
          active: false,
        };
      }
      return {
        ...item,
        currentPayment: nextPayment,
      };
    })
    .filter(Boolean);

  const archive: CycleArchive = {
    id: `cycle-${Date.now()}`,
    label: state.cycleLabel,
    closedAtISO: getTodayISO(),
    totalGrossDebt: summary.totalGrossDebt,
    guardaditoApplied: summary.guardaditoApplied,
    totalSaved: summary.totalSavedSoFar,
    totalCashSpent: summary.totalCashSpentCycle,
    completedInstallments,
  };

  const targetWeeks = Math.max(
    1,
    Math.min(12, options.nextTotalWeeks ?? state.totalWeeks)
  );

  const nextState: FinanceState = {
    ...state,
    cycleLabel: options.nextCycleLabel.trim() || 'Nuevo ciclo mensual',
    totalWeeks: targetWeeks,
    currentWeekIndex: 0,
    installments: updatedInstallments,
    monthlyPurchases:
      options.clearMonthlyPurchases !== false ? [] : state.monthlyPurchases,
    adjustments: [],
    subscriptionDiscount: options.resetSubDiscount
      ? { ...state.subscriptionDiscount, enabled: false }
      : state.subscriptionDiscount,
    guardadito: options.resetGuardadito
      ? { ...state.guardadito, enabled: false, amount: 0 }
      : state.guardadito,
    weeks: buildWeeks(targetWeeks),
    cashExpenses: [],
    history: [archive, ...state.history],
  };

  return { nextState, archive };
}
