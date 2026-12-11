export type CardId = 'bbva' | 'nu';
export type CardAssignment = CardId | 'shared';
export type ServiceBrand =
  | 'netflix'
  | 'gemini'
  | 'att'
  | 'applemusic'
  | 'icloud'
  | 'steam'
  | 'prime'
  | 'amazon'
  | 'mercadolibre'
  | 'shopping'
  | 'none';

export interface CardConfig {
  id: CardId;
  name: string;
  cutoffDay: number; // Día de corte (1..31)
  paymentDay: number; // Día límite de pago (1..31)
  notes?: string;
}

export interface Subscription {
  id: string;
  name: string;
  amount: number;
  card: CardId;
  chargeDays: number[]; // Vacío si el día aún no está definido
  brand?: ServiceBrand;
  note?: string;
  active: boolean;
}

export interface Installment {
  id: string;
  name: string;
  monthlyAmount: number;
  currentPayment: number; // Ej. 8
  totalPayments: number; // Ej. 12
  card: CardId;
  chargeDay?: number;
  brand?: ServiceBrand;
  note?: string;
  active: boolean;
}

export interface MonthlyPurchase {
  id: string;
  name: string;
  grossAmount: number;
  creditAmount: number; // Descuento, reembolso o cooperación aplicada
  card: CardAssignment;
  dateISO: string;
  brand?: ServiceBrand;
  note?: string;
}

export type AdjustmentKind = 'income_debt' | 'income_free' | 'expense_debt';

export interface Adjustment {
  id: string;
  title: string;
  amount: number;
  kind: AdjustmentKind;
  card?: CardAssignment;
  weekIndex?: number;
  dateISO: string;
  note?: string;
}

export type WeekStatus = 'pending' | 'saved' | 'partial' | 'skipped';

export interface WeekRecord {
  index: number; // 0..totalWeeks-1
  label: string; // "Sem 1" .. "Sem 5"
  savedAmount: number;
  status: WeekStatus;
  updatedAt?: string;
}

export type CashCategory =
  | 'Comida'
  | 'Transporte'
  | 'Antojos'
  | 'Salidas'
  | 'Hogar'
  | 'Salud'
  | 'Otros';

export interface CashExpense {
  id: string;
  concept: string;
  amount: number;
  category: CashCategory;
  dateISO: string;
  weekIndex: number;
  note?: string;
}

export interface CycleArchive {
  id: string;
  label: string;
  closedAtISO: string;
  totalGrossDebt: number;
  guardaditoApplied: number;
  totalSaved: number;
  totalCashSpent: number;
  completedInstallments: string[];
}

export interface FinanceState {
  version: number;
  theme: 'light' | 'dark';
  cycleLabel: string;
  lastClosedMonthKey?: string;
  updatedAtISO?: string;
  weeklyIncome: number; // 1300 por defecto
  totalWeeks: number; // 5 por defecto
  currentWeekIndex: number; // 0..totalWeeks-1
  cards: Record<CardId, CardConfig>;
  subscriptions: Subscription[];
  subscriptionDiscount: {
    enabled: boolean;
    amount: number;
    label: string;
  };
  installments: Installment[];
  monthlyPurchases: MonthlyPurchase[];
  guardadito: {
    enabled: boolean;
    amount: number;
    label: string;
  };
  adjustments: Adjustment[];
  weeks: WeekRecord[];
  cashExpenses: CashExpense[];
  history: CycleArchive[];
}

export interface CardSummary {
  card: CardConfig;
  subscriptionsTotal: number;
  installmentsTotal: number;
  monthlyPurchasesTotal: number;
  adjustmentsTotal: number;
  total: number;
  daysToCutoff: number;
  daysToPayment: number;
  nextCutoffDate: Date;
  nextPaymentDate: Date;
}

export interface FinanceSummary {
  subscriptionsGross: number;
  subscriptionsDiscountApplied: number;
  subscriptionsNet: number;
  installmentsTotal: number;
  fixedPlusInstallments: number;
  monthlyPurchasesGross: number;
  monthlyPurchasesCredits: number;
  monthlyPurchasesNet: number;
  extraDebtExpenses: number;
  extraDebtIncome: number;
  extraFreeIncome: number;
  totalGrossDebt: number;
  guardaditoApplied: number;
  netDebtToCover: number;
  totalSavedSoFar: number;
  remainingDebtToSave: number;
  progressPercent: number;
  weeksElapsed: number;
  weeksRemaining: number;
  originalWeeklyTarget: number;
  weeklyTarget: number;
  paceDeltaPerWeek: number;
  thisWeekIncome: number;
  thisWeekSaved: number;
  thisWeekRecommendedSave: number;
  thisWeekFreeBeforeCash: number;
  thisWeekCashSpent: number;
  thisWeekRemainingFree: number;
  totalCashSpentCycle: number;
  cashByCategory: Array<{ category: CashCategory; total: number; percent: number }>;
  cards: Record<CardId, CardSummary>;
  sharedPurchasesTotal: number;
}
