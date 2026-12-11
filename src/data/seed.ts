import type { CashCategory, FinanceState, WeekRecord } from '../types/finance';
import { getCurrentMonthRangeLabel } from '../utils/cycle';

export const CASH_CATEGORIES: CashCategory[] = [
  'Comida',
  'Transporte',
  'Antojos',
  'Salidas',
  'Hogar',
  'Salud',
  'Otros',
];

export function buildWeeks(count: number, existing?: WeekRecord[]): WeekRecord[] {
  const safeCount = Math.max(1, Math.min(12, Math.round(count)));
  return Array.from({ length: safeCount }, (_, index) => {
    const prev = existing?.find((w) => w.index === index);
    if (prev) {
      return { ...prev, label: `Sem ${index + 1}` };
    }
    return {
      index,
      label: `Sem ${index + 1}`,
      savedAmount: 0,
      status: 'pending',
    };
  });
}

export function createInitialState(): FinanceState {
  return {
    version: 2,
    theme: 'dark',
    cycleLabel: getCurrentMonthRangeLabel(),
    weeklyIncome: 0,
    totalWeeks: 4,
    currentWeekIndex: 0,
    cards: {
      bbva: {
        id: 'bbva',
        name: 'BBVA',
        cutoffDay: 1,
        paymentDay: 15,
      },
      nu: {
        id: 'nu',
        name: 'Nu',
        cutoffDay: 1,
        paymentDay: 15,
      },
    },
    subscriptions: [],
    subscriptionDiscount: {
      enabled: false,
      amount: 500,
      label: 'Abono de $500',
    },
    installments: [],
    monthlyPurchases: [],
    guardadito: {
      enabled: false,
      amount: 0,
      label: 'Guardadito disponible',
    },
    adjustments: [],
    weeks: buildWeeks(4),
    cashExpenses: [],
    history: [],
  };
}
