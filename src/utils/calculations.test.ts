import { describe, expect, it } from 'vitest';
import { buildWeeks, createInitialState } from '../data/seed';
import type { FinanceState } from '../types/finance';
import { calculateFinanceSummary } from './calculations';
import { previewNextCycle, rolloverCycleState } from './cycle';

function createSampleState(): FinanceState {
  const base = createInitialState();
  return {
    ...base,
    cycleLabel: 'Ciclo Prueba',
    weeklyIncome: 1300,
    totalWeeks: 5,
    weeks: buildWeeks(5),
    cards: {
      bbva: { id: 'bbva', name: 'BBVA', cutoffDay: 24, paymentDay: 14 },
      nu: { id: 'nu', name: 'Nu', cutoffDay: 28, paymentDay: 8 },
    },
    subscriptions: [
      { id: 's1', name: 'Servicio A', amount: 300, card: 'bbva', chargeDays: [6], active: true },
      { id: 's2', name: 'Servicio B', amount: 626, card: 'nu', chargeDays: [1], active: true },
    ],
    subscriptionDiscount: { enabled: true, amount: 500, label: 'Abono de $500' },
    installments: [
      {
        id: 'm1',
        name: 'Compra A',
        monthlyAmount: 662.23,
        currentPayment: 8,
        totalPayments: 12,
        card: 'nu',
        active: true,
      },
      {
        id: 'm2',
        name: 'Compra B',
        monthlyAmount: 782.19,
        currentPayment: 2,
        totalPayments: 3,
        card: 'bbva',
        active: true,
      },
    ],
    monthlyPurchases: [
      {
        id: 'p1',
        name: 'Compra Mes',
        grossAmount: 2615.08,
        creditAmount: 780.5,
        card: 'shared',
        dateISO: '2026-12-07',
      },
    ],
    guardadito: { enabled: true, amount: 1296.99, label: 'Guardadito' },
  };
}

describe('calculateFinanceSummary', () => {
  it('computes gross/net debt, weekly target, and weekly free cash accurately', () => {
    const state = createSampleState();
    const summary = calculateFinanceSummary(state, new Date(2026, 11, 7));

    expect(summary.subscriptionsGross).toBeCloseTo(926, 2);
    expect(summary.subscriptionsDiscountApplied).toBeCloseTo(500, 2);
    expect(summary.subscriptionsNet).toBeCloseTo(426, 2);

    expect(summary.installmentsTotal).toBeCloseTo(1444.42, 2);
    expect(summary.fixedPlusInstallments).toBeCloseTo(1870.42, 2);

    expect(summary.monthlyPurchasesGross).toBeCloseTo(2615.08, 2);
    expect(summary.monthlyPurchasesCredits).toBeCloseTo(780.5, 2);
    expect(summary.monthlyPurchasesNet).toBeCloseTo(1834.58, 2);

    expect(summary.totalGrossDebt).toBeCloseTo(3705, 2);
    expect(summary.guardaditoApplied).toBeCloseTo(1296.99, 2);
    expect(summary.netDebtToCover).toBeCloseTo(2408.01, 2);

    expect(summary.originalWeeklyTarget).toBeCloseTo(481.602, 3);
    expect(summary.weeklyTarget).toBeCloseTo(481.602, 3);
    expect(summary.thisWeekFreeBeforeCash).toBeCloseTo(818.398, 3);
    expect(summary.thisWeekRemainingFree).toBeCloseTo(818.398, 3);
  });

  it('recalculates remaining weekly target when a week is partially saved', () => {
    const state = createSampleState();
    state.weeks[0] = { index: 0, label: 'Sem 1', savedAmount: 200, status: 'partial' };
    state.currentWeekIndex = 1;

    const summary = calculateFinanceSummary(state, new Date(2026, 11, 14));
    expect(summary.totalSavedSoFar).toBeCloseTo(200, 2);
    expect(summary.remainingDebtToSave).toBeCloseTo(2208.01, 2);
    expect(summary.weeklyTarget).toBeCloseTo(2208.01 / 4, 2);
  });

  it('handles toggling off guardadito and subscription discount', () => {
    const state = createSampleState();
    state.subscriptionDiscount.enabled = false;
    state.guardadito.enabled = false;

    const summary = calculateFinanceSummary(state, new Date(2026, 11, 7));
    expect(summary.subscriptionsNet).toBeCloseTo(926, 2);
    expect(summary.totalGrossDebt).toBeCloseTo(4205, 2);
    expect(summary.netDebtToCover).toBeCloseTo(4205, 2);
    expect(summary.weeklyTarget).toBeCloseTo(4205 / 5, 2);
  });

  it('isolates cash expenses from debt totals and only reduces weekly remaining free cash', () => {
    const state = createSampleState();
    state.cashExpenses.push({
      id: 'cash-1',
      concept: 'Comida',
      amount: 150,
      category: 'Comida',
      dateISO: '2026-12-07',
      weekIndex: 0,
    });

    const summary = calculateFinanceSummary(state, new Date(2026, 11, 7));
    expect(summary.netDebtToCover).toBeCloseTo(2408.01, 2);
    expect(summary.weeklyTarget).toBeCloseTo(481.602, 3);
    expect(summary.thisWeekCashSpent).toBeCloseTo(150, 2);
    expect(summary.thisWeekRemainingFree).toBeCloseTo(818.398 - 150, 3);
  });

  it('separates income_debt (reduces debt) from income_free (adds to weekly pocket)', () => {
    const state = createSampleState();
    state.adjustments.push(
      {
        id: 'adj-1',
        title: 'Abono a deuda',
        amount: 408.01,
        kind: 'income_debt',
        dateISO: '2026-12-07',
      },
      {
        id: 'adj-2',
        title: 'Bono semanal libre',
        amount: 200,
        kind: 'income_free',
        dateISO: '2026-12-07',
      }
    );

    const summary = calculateFinanceSummary(state, new Date(2026, 11, 7));
    expect(summary.netDebtToCover).toBeCloseTo(2000, 2);
    expect(summary.weeklyTarget).toBeCloseTo(400, 2);
    expect(summary.thisWeekIncome).toBeCloseTo(1500, 2);
    expect(summary.thisWeekFreeBeforeCash).toBeCloseTo(1100, 2);
  });

  it('advances installments on cycle rollover and removes completed ones (e.g., 3/3)', () => {
    const state = createSampleState();
    const m2 = state.installments.find((m) => m.id === 'm2');
    if (m2) m2.currentPayment = 3;

    const preview = previewNextCycle(state, {
      nextCycleLabel: 'Ciclo Siguiente',
      resetGuardadito: true,
      resetSubDiscount: true,
    });
    expect(preview.completedInstallments.map((m) => m.name)).toContain('Compra B');
    expect(preview.monthlyMsiSavings).toBeCloseTo(782.19, 2);
    expect(preview.nextSummary.installmentsTotal).toBeCloseTo(662.23, 2);

    const { nextState, archive } = rolloverCycleState(state, {
      nextCycleLabel: 'Ciclo Siguiente',
      resetGuardadito: true,
      resetSubDiscount: true,
    });

    const m1After = nextState.installments.find((m) => m.id === 'm1');
    const m2After = nextState.installments.find((m) => m.id === 'm2');

    expect(m1After?.currentPayment).toBe(9);
    expect(m1After?.active).toBe(true);
    expect(m2After).toBeUndefined();
    expect(archive.completedInstallments).toContain('Compra B');
    expect(nextState.monthlyPurchases).toHaveLength(0);
    expect(nextState.weeks.every((w) => w.status === 'pending' && w.savedAmount === 0)).toBe(true);
  });
});
