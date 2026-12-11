import { describe, expect, it } from 'vitest';
import { buildWeeks, createInitialState } from '../data/seed';
import type { FinanceState } from '../types/finance';
import { calculateFairTargetForWeek, calculateFinanceSummary } from './calculations';
import {
  getCurrentMonthRangeLabel,
  previewNextCycle,
  resolveDisplayPeriodLabel,
  rolloverCycleState,
  suggestNextCycleLabel,
} from './cycle';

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

    expect(summary.originalWeeklyTarget).toBe(481.6);
    expect(summary.weeklyTarget).toBe(481.6);
    expect(summary.thisWeekFreeBeforeCash).toBe(818.4);
    expect(summary.thisWeekRemainingFree).toBe(818.4);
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
    expect(summary.weeklyTarget).toBe(481.6);
    expect(summary.thisWeekCashSpent).toBeCloseTo(150, 2);
    expect(summary.thisWeekRemainingFree).toBe(668.4);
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

  it('splits a $900 purchase added mid-month strictly across the remaining pending weeks', () => {
    const state = createSampleState();
    // Deuda inicial neta = 2408.01, con 5 semanas -> 481.60/sem.
    // Ya se apartaron 2 semanas (481.60 + 481.60 = 963.20). Quedan 3 semanas pendientes.
    state.weeks[0] = { index: 0, label: 'Sem 1', savedAmount: 481.6, status: 'saved' };
    state.weeks[1] = { index: 1, label: 'Sem 2', savedAmount: 481.6, status: 'saved' };
    state.currentWeekIndex = 2;

    state.monthlyPurchases.push({
      id: 'p-900',
      name: 'Compra de 900',
      grossAmount: 900,
      creditAmount: 0,
      card: 'nu',
      dateISO: '2026-12-10',
    });

    const summary = calculateFinanceSummary(state, new Date(2026, 11, 10));
    expect(summary.netDebtToCover).toBe(3308.01);
    expect(summary.totalSavedSoFar).toBe(963.2);
    expect(summary.remainingDebtToSave).toBe(2344.81);
    expect(summary.weeksRemaining).toBe(3);
    // 2344.81 / 3 = 781.6033... -> 781.60 (+300 respecto a los 481.60 anteriores)
    expect(summary.weeklyTarget).toBe(781.6);
    expect(summary.thisWeekRecommendedSave).toBe(781.6);
    expect(summary.thisWeekFreeBeforeCash).toBe(518.4);
  });

  it('divides remaining debt across future pending weeks when a week is partial so total closes to the cent', () => {
    const state = createSampleState();
    state.weeks[0] = { index: 0, label: 'Sem 1', savedAmount: 200, status: 'partial' };
    state.currentWeekIndex = 0; // Aún viendo Sem 1 en estado partial

    const summary = calculateFinanceSummary(state, new Date(2026, 11, 7));
    expect(summary.weeksRemaining).toBe(4);
    expect(summary.remainingDebtToSave).toBe(2208.01);
    expect(summary.weeklyTarget).toBe(552);
    expect(summary.thisWeekRecommendedSave).toBe(0);
    expect(summary.thisWeekFreeBeforeCash).toBe(1100);

    // Al marcar Sem 2, Sem 3, Sem 4 y llegar a Sem 5, el último centavo se absorbe exacto
    state.weeks[1] = { index: 1, label: 'Sem 2', savedAmount: 552, status: 'saved' };
    state.weeks[2] = { index: 2, label: 'Sem 3', savedAmount: 552, status: 'saved' };
    state.weeks[3] = { index: 3, label: 'Sem 4', savedAmount: 552, status: 'saved' };
    state.currentWeekIndex = 4;

    const finalSummary = calculateFinanceSummary(state, new Date(2026, 11, 28));
    expect(finalSummary.weeksRemaining).toBe(1);
    expect(finalSummary.weeklyTarget).toBe(552.01);
    expect(200 + 552 + 552 + 552 + finalSummary.weeklyTarget).toBeCloseTo(2408.01, 2);
  });

  it('auto-corrects rounding cents across weeks so the total track closes exact to netDebtToCover', () => {
    const state = createSampleState();
    for (let i = 0; i < 4; i++) {
      const s = calculateFinanceSummary(state, new Date(2026, 11, 7));
      state.weeks[i] = { index: i, label: `Sem ${i + 1}`, savedAmount: s.weeklyTarget, status: 'saved' };
      state.currentWeekIndex = i + 1;
    }
    const lastSummary = calculateFinanceSummary(state, new Date(2026, 11, 28));
    expect(lastSummary.weeksRemaining).toBe(1);
    expect(lastSummary.weeklyTarget).toBe(481.6);
    const totalTrack =
      state.weeks.slice(0, 4).reduce((acc, w) => acc + w.savedAmount, 0) +
      lastSummary.weeklyTarget;
    expect(totalTrack).toBeCloseTo(2408.01, 2);

    // También con tercios periódicos (1000 / 3 -> 333.33 + 333.33 + 333.34 = 1000.00)
    const state3 = createSampleState();
    state3.totalWeeks = 3;
    state3.weeks = buildWeeks(3);
    state3.subscriptions = [{ id: 's1', name: 'Test', amount: 1000, card: 'nu', chargeDays: [1], active: true }];
    state3.subscriptionDiscount.enabled = false;
    state3.installments = [];
    state3.monthlyPurchases = [];
    state3.guardadito.enabled = false;
    for (let i = 0; i < 2; i++) {
      const s = calculateFinanceSummary(state3, new Date(2026, 11, 7));
      state3.weeks[i] = { index: i, label: `Sem ${i + 1}`, savedAmount: s.weeklyTarget, status: 'saved' };
      state3.currentWeekIndex = i + 1;
    }
    const last3 = calculateFinanceSummary(state3, new Date(2026, 11, 21));
    expect(state3.weeks[0].savedAmount).toBe(333.33);
    expect(state3.weeks[1].savedAmount).toBe(333.34);
    expect(last3.weeklyTarget).toBe(333.33);
    expect(
      state3.weeks.slice(0, 2).reduce((acc, w) => acc + w.savedAmount, 0) + last3.weeklyTarget
    ).toBeCloseTo(1000, 2);
  });

  it('calculates fair target for a specific week when editing partial or last saved week', () => {
    const state = createSampleState();
    state.weeks[0] = { index: 0, label: 'Sem 1', savedAmount: 200, status: 'partial' };
    const summaryPartial = calculateFinanceSummary(state, new Date(2026, 11, 7));
    expect(calculateFairTargetForWeek(state, summaryPartial, 0)).toBe(481.6);

    // Si las 5 semanas estaban guardadas (2408.01) y queremos bajar/editar la última
    state.weeks = [
      { index: 0, label: 'Sem 1', savedAmount: 481.6, status: 'saved' },
      { index: 1, label: 'Sem 2', savedAmount: 481.6, status: 'saved' },
      { index: 2, label: 'Sem 3', savedAmount: 481.6, status: 'saved' },
      { index: 3, label: 'Sem 4', savedAmount: 481.6, status: 'saved' },
      { index: 4, label: 'Sem 5', savedAmount: 481.61, status: 'saved' },
    ];
    const summaryAllSaved = calculateFinanceSummary(state, new Date(2026, 11, 28));
    expect(calculateFairTargetForWeek(state, summaryAllSaved, 4)).toBe(481.61);
  });

  it('handles 0 pending weeks left with remaining debt (e.g. extra $900 purchase after saving all weeks)', () => {
    const state = createSampleState();
    state.weeks = state.weeks.map((w) => ({
      ...w,
      savedAmount: 481.6,
      status: 'saved',
    }));
    state.monthlyPurchases.push({
      id: 'p-late',
      name: 'Compra tardía',
      grossAmount: 900,
      creditAmount: 0,
      card: 'bbva',
      dateISO: '2026-12-29',
    });

    const summary = calculateFinanceSummary(state, new Date(2026, 11, 29));
    expect(summary.weeksRemaining).toBe(0);
    expect(summary.remainingDebtToSave).toBe(900.01);
    expect(summary.weeklyTarget).toBe(900.01);
  });

  it('isolates income_free adjustments to their own weekIndex', () => {
    const state = createSampleState();
    state.adjustments.push({
      id: 'adj-w0',
      title: 'Ingreso semana 1',
      amount: 300,
      kind: 'income_free',
      weekIndex: 0,
      dateISO: '2026-12-07',
    });

    state.currentWeekIndex = 0;
    const week1Summary = calculateFinanceSummary(state, new Date(2026, 11, 7));
    expect(week1Summary.extraFreeIncome).toBe(300);
    expect(week1Summary.thisWeekIncome).toBe(1600);

    state.currentWeekIndex = 1;
    const week2Summary = calculateFinanceSummary(state, new Date(2026, 11, 14));
    expect(week2Summary.extraFreeIncome).toBe(0);
    expect(week2Summary.thisWeekIncome).toBe(1300);
  });

  it('caps effective credit at grossAmount when credit exceeds purchase cost', () => {
    const state = createSampleState();
    state.monthlyPurchases = [
      {
        id: 'p-over',
        name: 'Reembolso completo',
        grossAmount: 200,
        creditAmount: 350,
        card: 'nu',
        dateISO: '2026-12-10',
      },
    ];

    const summary = calculateFinanceSummary(state, new Date(2026, 11, 10));
    expect(summary.monthlyPurchasesGross).toBe(200);
    expect(summary.monthlyPurchasesCredits).toBe(200);
    expect(summary.monthlyPurchasesNet).toBe(0);
  });

  it('includes shared expense_debt adjustments in sharedPurchasesTotal so card breakdown matches totalGrossDebt', () => {
    const state = createSampleState();
    state.subscriptionDiscount.enabled = false;
    state.adjustments.push({
      id: 'adj-shared',
      title: 'Cargo compartido',
      amount: 250,
      kind: 'expense_debt',
      card: 'shared',
      dateISO: '2026-12-10',
    });

    const summary = calculateFinanceSummary(state, new Date(2026, 11, 10));
    expect(summary.sharedPurchasesTotal).toBe(2084.58);
    const assignedSum =
      summary.cards.bbva.total + summary.cards.nu.total + summary.sharedPurchasesTotal;
    expect(assignedSum).toBeCloseTo(summary.totalGrossDebt, 2);
  });

  it('generates automatic month range labels without "Ciclo" and advances Diciembre – Enero -> Enero – Febrero', () => {
    expect(getCurrentMonthRangeLabel(new Date(2026, 11, 10))).toBe('Diciembre – Enero');
    expect(getCurrentMonthRangeLabel(new Date(2027, 0, 5))).toBe('Enero – Febrero');

    expect(suggestNextCycleLabel('Diciembre – Enero')).toBe('Enero – Febrero');
    expect(suggestNextCycleLabel('Ciclo Diciembre – Enero')).toBe('Enero – Febrero');

    expect(
      resolveDisplayPeriodLabel(
        { cycleLabel: 'Ciclo Mensual', lastClosedMonthKey: undefined },
        new Date(2026, 11, 10)
      )
    ).toBe('Diciembre – Enero');

    expect(
      resolveDisplayPeriodLabel(
        { cycleLabel: 'Enero – Febrero', lastClosedMonthKey: '2026-12' },
        new Date(2026, 11, 29)
      )
    ).toBe('Enero – Febrero');

    expect(
      resolveDisplayPeriodLabel(
        { cycleLabel: 'Diciembre – Enero', lastClosedMonthKey: '2026-12' },
        new Date(2027, 0, 15)
      )
    ).toBe('Enero – Febrero');
  });
});
