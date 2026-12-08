import { buildWeeks } from '../data/seed';
import type {
  CycleArchive,
  FinanceState,
  FinanceSummary,
  Installment,
} from '../types/finance';
import { calculateFinanceSummary } from './calculations';
import { getTodayISO } from './dates';

const SPANISH_MONTHS = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

export function suggestNextCycleLabel(currentLabel: string): string {
  const lower = currentLabel.toLowerCase();
  const matchedIndices: number[] = [];
  SPANISH_MONTHS.forEach((m, idx) => {
    if (lower.includes(m.toLowerCase())) {
      matchedIndices.push(idx);
    }
  });
  if (matchedIndices.length >= 2) {
    const second = matchedIndices[1];
    const nextFirst = SPANISH_MONTHS[second];
    const nextSecond = SPANISH_MONTHS[(second + 1) % 12];
    return `Ciclo ${nextFirst} – ${nextSecond}`;
  }
  if (matchedIndices.length === 1) {
    const first = (matchedIndices[0] + 1) % 12;
    const second = (first + 1) % 12;
    return `Ciclo ${SPANISH_MONTHS[first]} – ${SPANISH_MONTHS[second]}`;
  }
  const nextMonth = (new Date().getMonth() + 1) % 12;
  return `Ciclo ${SPANISH_MONTHS[nextMonth]} – ${SPANISH_MONTHS[(nextMonth + 1) % 12]}`;
}

export interface RolloverOptions {
  nextCycleLabel: string;
  nextTotalWeeks?: number;
  resetGuardadito?: boolean;
  resetSubDiscount?: boolean;
  clearMonthlyPurchases?: boolean;
}

export interface CyclePreview {
  nextState: FinanceState;
  nextSummary: FinanceSummary;
  advancingInstallments: Array<{
    item: Installment;
    nextPayment: number;
  }>;
  completedInstallments: Installment[];
  monthlyMsiSavings: number;
}

export function previewNextCycle(
  state: FinanceState,
  options: RolloverOptions
): CyclePreview {
  const advancingInstallments: Array<{ item: Installment; nextPayment: number }> = [];
  const completedInstallments: Installment[] = [];
  const remainingInstallments: Installment[] = [];

  for (const item of state.installments) {
    if (!item.active) continue;
    const nextPayment = item.currentPayment + 1;
    if (nextPayment > item.totalPayments) {
      completedInstallments.push(item);
    } else {
      advancingInstallments.push({ item, nextPayment });
      remainingInstallments.push({
        ...item,
        currentPayment: nextPayment,
      });
    }
  }

  const monthlyMsiSavings = completedInstallments.reduce(
    (sum, item) => sum + item.monthlyAmount,
    0
  );

  const targetWeeks = Math.max(
    1,
    Math.min(12, options.nextTotalWeeks ?? state.totalWeeks)
  );

  const todayISO = getTodayISO();
  const nextState: FinanceState = {
    ...state,
    cycleLabel: options.nextCycleLabel.trim() || suggestNextCycleLabel(state.cycleLabel),
    lastClosedMonthKey: todayISO.slice(0, 7),
    totalWeeks: targetWeeks,
    currentWeekIndex: 0,
    installments: remainingInstallments,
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
  };

  return {
    nextState,
    nextSummary: calculateFinanceSummary(nextState),
    advancingInstallments,
    completedInstallments,
    monthlyMsiSavings,
  };
}

export function rolloverCycleState(
  state: FinanceState,
  options: RolloverOptions
): { nextState: FinanceState; archive: CycleArchive } {
  const summary = calculateFinanceSummary(state);
  const preview = previewNextCycle(state, options);

  const archive: CycleArchive = {
    id: `cycle-${Date.now()}`,
    label: state.cycleLabel,
    closedAtISO: getTodayISO(),
    totalGrossDebt: summary.totalGrossDebt,
    guardaditoApplied: summary.guardaditoApplied,
    totalSaved: summary.totalSavedSoFar,
    totalCashSpent: summary.totalCashSpentCycle,
    completedInstallments: preview.completedInstallments.map((m) => m.name),
  };

  return {
    nextState: {
      ...preview.nextState,
      history: [archive, ...state.history],
    },
    archive,
  };
}
