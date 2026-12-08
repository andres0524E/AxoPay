import { describe, expect, it } from 'vitest';
import { createInitialState } from '../data/seed';
import { calculateFinanceSummary } from './calculations';
import { previewNextCycle, rolloverCycleState } from './cycle';

describe('calculateFinanceSummary', () => {
  it('reproduces the exact arithmetic from the user seed note without manual sum errors', () => {
    const state = createInitialState();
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

  it('recalculates remaining weekly target when a week is skipped or partially saved', () => {
    const state = createInitialState();
    // Semana 1 solo aparta 200 en vez de 481.60
    state.weeks[0] = {
      index: 0,
      label: 'Sem 1',
      savedAmount: 200,
      status: 'partial',
    };
    state.currentWeekIndex = 1;

    const summary = calculateFinanceSummary(state, new Date(2026, 11, 14));
    expect(summary.totalSavedSoFar).toBeCloseTo(200, 2);
    expect(summary.remainingDebtToSave).toBeCloseTo(2208.01, 2);
    // Quedan 4 semanas (Sem 2..5)
    expect(summary.weeklyTarget).toBeCloseTo(2208.01 / 4, 2);
  });

  it('handles toggling off guardadito and subscription discount', () => {
    const state = createInitialState();
    state.subscriptionDiscount.enabled = false;
    state.guardadito.enabled = false;

    const summary = calculateFinanceSummary(state, new Date(2026, 11, 7));
    expect(summary.subscriptionsNet).toBeCloseTo(926, 2);
    expect(summary.totalGrossDebt).toBeCloseTo(4205, 2);
    expect(summary.netDebtToCover).toBeCloseTo(4205, 2);
    expect(summary.weeklyTarget).toBeCloseTo(4205 / 5, 2);
  });

  it('isolates cash expenses from debt totals and only reduces weekly remaining free cash', () => {
    const state = createInitialState();
    state.cashExpenses.push({
      id: 'cash-1',
      concept: 'Tacos y café',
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
    const state = createInitialState();
    state.adjustments.push(
      {
        id: 'adj-1',
        title: 'Abono familiar a deuda',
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
    const state = createInitialState();
    // Ponemos Mica en 3/3 para verificar que al cerrar ciclo desaparezca
    const mica = state.installments.find((m) => m.id === 'msi-mica');
    if (mica) mica.currentPayment = 3;

    const preview = previewNextCycle(state, {
      nextCycleLabel: 'Ciclo Enero – Febrero',
      resetGuardadito: true,
      resetSubDiscount: true,
    });
    expect(preview.completedInstallments.map((m) => m.name)).toContain('Mica');
    expect(preview.monthlyMsiSavings).toBeCloseTo(86, 2);
    expect(preview.nextSummary.installmentsTotal).toBeCloseTo(1444.42 - 86, 2);

    const { nextState, archive } = rolloverCycleState(state, {
      nextCycleLabel: 'Ciclo Enero – Febrero',
      resetGuardadito: true,
      resetSubDiscount: true,
    });

    const telefono = nextState.installments.find((m) => m.id === 'msi-telefono');
    const micaAfter = nextState.installments.find((m) => m.id === 'msi-mica');

    expect(telefono?.currentPayment).toBe(9);
    expect(telefono?.active).toBe(true);
    expect(micaAfter).toBeUndefined();
    expect(archive.completedInstallments).toContain('Mica');
    expect(nextState.monthlyPurchases).toHaveLength(0);
    expect(nextState.weeks.every((w) => w.status === 'pending' && w.savedAmount === 0)).toBe(true);
  });
});
