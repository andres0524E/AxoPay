import { CASH_CATEGORIES } from '../data/seed';
import type {
  CardId,
  CardSummary,
  FinanceState,
  FinanceSummary,
} from '../types/finance';
import { getNextOccurrenceOfDay } from './dates';

function round2(n: number): number {
  const r = Math.round((n + Number.EPSILON) * 100) / 100;
  return r === 0 ? 0 : r;
}

export function calculateFinanceSummary(
  state: FinanceState,
  referenceDate = new Date()
): FinanceSummary {
  const activeSubs = state.subscriptions.filter((s) => s.active);
  const subscriptionsGross = round2(
    activeSubs.reduce((sum, s) => sum + Math.max(0, s.amount), 0)
  );
  const rawDiscount = state.subscriptionDiscount.enabled
    ? Math.max(0, state.subscriptionDiscount.amount)
    : 0;
  const subscriptionsDiscountApplied = round2(
    Math.min(subscriptionsGross, rawDiscount)
  );
  const subscriptionsNet = round2(
    Math.max(0, subscriptionsGross - subscriptionsDiscountApplied)
  );

  const activeMsi = state.installments.filter(
    (m) => m.active && m.currentPayment <= m.totalPayments
  );
  const installmentsTotal = round2(
    activeMsi.reduce((sum, m) => sum + Math.max(0, m.monthlyAmount), 0)
  );
  const fixedPlusInstallments = round2(subscriptionsNet + installmentsTotal);

  const monthlyPurchasesGross = round2(
    state.monthlyPurchases.reduce((sum, p) => sum + Math.max(0, p.grossAmount), 0)
  );
  const monthlyPurchasesCredits = round2(
    state.monthlyPurchases.reduce((sum, p) => {
      const gross = Math.max(0, p.grossAmount);
      return sum + Math.min(gross, Math.max(0, p.creditAmount));
    }, 0)
  );
  const monthlyPurchasesNet = round2(
    state.monthlyPurchases.reduce(
      (sum, p) => sum + Math.max(0, p.grossAmount - p.creditAmount),
      0
    )
  );

  let extraDebtExpenses = 0;
  let extraDebtIncome = 0;
  let extraFreeIncome = 0;

  const totalWeeks = Math.max(1, state.weeks.length || state.totalWeeks || 1);
  const clampedCurrentWeek = Math.min(
    Math.max(0, state.currentWeekIndex),
    totalWeeks - 1
  );

  for (const adj of state.adjustments) {
    const amt = Math.max(0, adj.amount);
    if (adj.kind === 'expense_debt') {
      extraDebtExpenses += amt;
    } else if (adj.kind === 'income_debt') {
      extraDebtIncome += amt;
    } else if (
      adj.kind === 'income_free' &&
      (adj.weekIndex === undefined || adj.weekIndex === clampedCurrentWeek)
    ) {
      extraFreeIncome += amt;
    }
  }
  extraDebtExpenses = round2(extraDebtExpenses);
  extraDebtIncome = round2(extraDebtIncome);
  extraFreeIncome = round2(extraFreeIncome);

  const totalGrossDebt = round2(
    Math.max(
      0,
      fixedPlusInstallments +
        monthlyPurchasesNet +
        extraDebtExpenses -
        extraDebtIncome
    )
  );

  const rawGuardadito = state.guardadito.enabled
    ? Math.max(0, state.guardadito.amount)
    : 0;
  const guardaditoApplied = round2(Math.min(totalGrossDebt, rawGuardadito));
  const netDebtToCover = round2(Math.max(0, totalGrossDebt - guardaditoApplied));

  const totalSavedSoFar = round2(
    state.weeks.reduce((sum, w) => sum + Math.max(0, w.savedAmount), 0)
  );
  const remainingDebtToSave = round2(Math.max(0, netDebtToCover - totalSavedSoFar));
  const progressPercent =
    netDebtToCover > 0
      ? Math.min(100, round2((totalSavedSoFar / netDebtToCover) * 100))
      : 100;

  const originalWeeklyTarget = round2(netDebtToCover / totalWeeks);

  const pendingWeeks = state.weeks.filter((w) => w.status === 'pending');
  const weeksRemaining = pendingWeeks.length;
  const weeksElapsed = Math.max(0, totalWeeks - weeksRemaining);
  const currentWeekRecord = state.weeks[clampedCurrentWeek];

  const weeklyTarget =
    remainingDebtToSave <= 0
      ? 0
      : round2(remainingDebtToSave / Math.max(1, pendingWeeks.length));

  const paceDeltaPerWeek = round2(weeklyTarget - originalWeeklyTarget);

  const thisWeekSaved = round2(currentWeekRecord?.savedAmount ?? 0);
  const thisWeekRecommendedSave =
    currentWeekRecord?.status === 'pending' ? Math.max(0, weeklyTarget) : 0;

  const thisWeekIncome = round2(Math.max(0, state.weeklyIncome) + extraFreeIncome);
  // Si ya apartó esta semana (total o parcial), se descuenta lo apartado real; si está pendiente, se proyecta la meta semanal
  const saveDeductionThisWeek =
    currentWeekRecord &&
    (currentWeekRecord.status === 'saved' || currentWeekRecord.status === 'partial')
      ? thisWeekSaved
      : currentWeekRecord?.status === 'skipped'
        ? 0
        : thisWeekRecommendedSave;

  const thisWeekFreeBeforeCash = round2(thisWeekIncome - saveDeductionThisWeek);

  // El efectivo NUNCA modifica netDebtToCover ni weeklyTarget; solo descuenta del libre semanal
  const thisWeekCashSpent = round2(
    state.cashExpenses
      .filter((e) => e.weekIndex === clampedCurrentWeek)
      .reduce((sum, e) => sum + Math.max(0, e.amount), 0)
  );
  const thisWeekRemainingFree = round2(thisWeekFreeBeforeCash - thisWeekCashSpent);

  const totalCashSpentCycle = round2(
    state.cashExpenses.reduce((sum, e) => sum + Math.max(0, e.amount), 0)
  );

  const cashByCategory = CASH_CATEGORIES.map((category) => {
    const total = round2(
      state.cashExpenses
        .filter((e) => e.category === category)
        .reduce((sum, e) => sum + Math.max(0, e.amount), 0)
    );
    const percent =
      totalCashSpentCycle > 0 ? round2((total / totalCashSpentCycle) * 100) : 0;
    return { category, total, percent };
  })
    .filter((item) => item.total > 0)
    .sort((a, b) => b.total - a.total);

  const buildCardSummary = (cardId: CardId): CardSummary => {
    const card = state.cards[cardId];
    const subs = round2(
      activeSubs
        .filter((s) => s.card === cardId)
        .reduce((sum, s) => sum + Math.max(0, s.amount), 0)
    );
    const msi = round2(
      activeMsi
        .filter((m) => m.card === cardId)
        .reduce((sum, m) => sum + Math.max(0, m.monthlyAmount), 0)
    );
    const purchases = round2(
      state.monthlyPurchases
        .filter((p) => p.card === cardId)
        .reduce((sum, p) => sum + Math.max(0, p.grossAmount - p.creditAmount), 0)
    );
    const adjTotal = round2(
      state.adjustments
        .filter((a) => a.card === cardId && a.kind === 'expense_debt')
        .reduce((sum, a) => sum + Math.max(0, a.amount), 0)
    );
    const cutoffInfo = getNextOccurrenceOfDay(card.cutoffDay, referenceDate);
    const paymentInfo = getNextOccurrenceOfDay(card.paymentDay, referenceDate);

    return {
      card,
      subscriptionsTotal: subs,
      installmentsTotal: msi,
      monthlyPurchasesTotal: purchases,
      adjustmentsTotal: adjTotal,
      total: round2(subs + msi + purchases + adjTotal),
      daysToCutoff: cutoffInfo.daysRemaining,
      daysToPayment: paymentInfo.daysRemaining,
      nextCutoffDate: cutoffInfo.date,
      nextPaymentDate: paymentInfo.date,
    };
  };

  const sharedPurchasesTotal = round2(
    state.monthlyPurchases
      .filter((p) => p.card === 'shared')
      .reduce((sum, p) => sum + Math.max(0, p.grossAmount - p.creditAmount), 0) +
      state.adjustments
        .filter((a) => a.kind === 'expense_debt' && (!a.card || a.card === 'shared'))
        .reduce((sum, a) => sum + Math.max(0, a.amount), 0)
  );

  return {
    subscriptionsGross,
    subscriptionsDiscountApplied,
    subscriptionsNet,
    installmentsTotal,
    fixedPlusInstallments,
    monthlyPurchasesGross,
    monthlyPurchasesCredits,
    monthlyPurchasesNet,
    extraDebtExpenses,
    extraDebtIncome,
    extraFreeIncome,
    totalGrossDebt,
    guardaditoApplied,
    netDebtToCover,
    totalSavedSoFar,
    remainingDebtToSave,
    progressPercent,
    weeksElapsed,
    weeksRemaining,
    originalWeeklyTarget,
    weeklyTarget,
    paceDeltaPerWeek,
    thisWeekIncome,
    thisWeekSaved,
    thisWeekRecommendedSave,
    thisWeekFreeBeforeCash,
    thisWeekCashSpent,
    thisWeekRemainingFree,
    totalCashSpentCycle,
    cashByCategory,
    cards: {
      bbva: buildCardSummary('bbva'),
      nu: buildCardSummary('nu'),
    },
    sharedPurchasesTotal,
  };
}

export function calculateFairTargetForWeek(
  state: FinanceState,
  summary: FinanceSummary,
  weekIndex: number
): number {
  const targetWeek = state.weeks.find((w) => w.index === weekIndex);
  if (!targetWeek) return summary.weeklyTarget;
  const otherSaved = round2(
    summary.totalSavedSoFar - Math.max(0, targetWeek.savedAmount)
  );
  const debtExcludingWeek = round2(
    Math.max(0, summary.netDebtToCover - otherSaved)
  );
  if (debtExcludingWeek <= 0) return 0;
  const otherPendingCount = state.weeks.filter(
    (w) => w.index !== weekIndex && w.status === 'pending'
  ).length;
  return round2(debtExcludingWeek / (otherPendingCount + 1));
}
