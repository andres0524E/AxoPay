import { buildWeeks, CASH_CATEGORIES, createInitialState } from '../data/seed';
import type {
  Adjustment,
  AdjustmentKind,
  CardAssignment,
  CardConfig,
  CardId,
  CashCategory,
  CashExpense,
  CycleArchive,
  FinanceState,
  Installment,
  MonthlyPurchase,
  ServiceBrand,
  Subscription,
  WeekRecord,
  WeekStatus,
} from '../types/finance';
import { cleanPeriodLabel } from './cycle';
import { getTodayISO } from './dates';
import { sanitizeText } from './security';

const CARD_IDS = new Set<CardId>(['bbva', 'nu']);
const CARD_ASSIGNMENTS = new Set<CardAssignment>(['bbva', 'nu', 'shared']);
const SERVICE_BRANDS = new Set<ServiceBrand>([
  'netflix',
  'gemini',
  'att',
  'applemusic',
  'icloud',
  'steam',
  'prime',
  'amazon',
  'mercadolibre',
  'shopping',
  'none',
]);
const ADJUSTMENT_KINDS = new Set<AdjustmentKind>([
  'income_debt',
  'income_free',
  'expense_debt',
]);
const WEEK_STATUSES = new Set<WeekStatus>([
  'pending',
  'saved',
  'partial',
  'skipped',
]);
const CASH_CATEGORY_SET = new Set<CashCategory>(CASH_CATEGORIES);

const DATE_ISO_RE = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_KEY_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
const MAX_MONEY = 10_000_000;

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function finiteNonNegative(
  value: unknown,
  max = MAX_MONEY,
  fallback = 0
): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    return fallback;
  }
  const clamped = Math.min(max, value);
  return Math.round((clamped + Number.EPSILON) * 100) / 100;
}

function clampInt(
  value: unknown,
  min: number,
  max: number,
  fallback: number
): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, Math.round(value)));
}

function sanitizeId(value: unknown, prefix: string, idx: number): string {
  if (typeof value === 'string') {
    const clean = value.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40);
    if (clean.length > 0) return clean;
  }
  return `${prefix}-${idx + 1}`;
}

function validDateISO(value: unknown, fallback: string): string {
  if (typeof value !== 'string' || !DATE_ISO_RE.test(value)) {
    return fallback;
  }
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return fallback;
  }
  return value;
}

function validMonthKey(value: unknown): string | undefined {
  if (typeof value !== 'string' || !MONTH_KEY_RE.test(value)) {
    return undefined;
  }
  return value;
}

function validTimestampISO(value: unknown): string | undefined {
  if (typeof value !== 'string' || value.length > 40) {
    return undefined;
  }
  const ms = Date.parse(value);
  if (!Number.isFinite(ms)) {
    return undefined;
  }
  return new Date(ms).toISOString();
}

function whitelistEnum<T extends string>(
  value: unknown,
  allowed: Set<T>,
  fallback: T
): T {
  if (typeof value === 'string' && allowed.has(value as T)) {
    return value as T;
  }
  return fallback;
}

function sanitizeCard(
  rawCard: unknown,
  id: CardId,
  fallback: CardConfig
): CardConfig {
  if (!isPlainRecord(rawCard)) return { ...fallback };
  return {
    id,
    name: sanitizeText(rawCard.name, 24) || fallback.name,
    cutoffDay: clampInt(rawCard.cutoffDay, 1, 31, fallback.cutoffDay),
    paymentDay: clampInt(rawCard.paymentDay, 1, 31, fallback.paymentDay),
    notes: rawCard.notes ? sanitizeText(rawCard.notes, 120) : undefined,
  };
}

function sanitizeChargeDays(rawDays: unknown): number[] {
  if (!Array.isArray(rawDays)) return [];
  const valid = new Set<number>();
  for (const item of rawDays.slice(0, 31)) {
    if (typeof item === 'number' && Number.isFinite(item)) {
      const day = Math.round(item);
      if (day >= 1 && day <= 31) valid.add(day);
    }
  }
  return Array.from(valid).sort((a, b) => a - b);
}

export function validateAndSanitizeState(raw: unknown): FinanceState {
  const fallback = createInitialState();
  if (!isPlainRecord(raw)) return fallback;
  if (
    !isPlainRecord(raw.cards) ||
    !Array.isArray(raw.subscriptions) ||
    !Array.isArray(raw.installments)
  ) {
    return fallback;
  }

  const todayISO = getTodayISO();
  const isLegacyV1 = typeof raw.version !== 'number' || raw.version < 2;
  const totalWeeks = clampInt(raw.totalWeeks, 1, 12, fallback.totalWeeks);
  const currentWeekIndex = clampInt(raw.currentWeekIndex, 0, totalWeeks - 1, 0);

  const rawWeeks: WeekRecord[] = [];
  if (Array.isArray(raw.weeks)) {
    raw.weeks.slice(0, 12).forEach((item, idx) => {
      if (!isPlainRecord(item)) return;
      const index = clampInt(item.index, 0, totalWeeks - 1, idx);
      const status = whitelistEnum(item.status, WEEK_STATUSES, 'pending');
      const savedAmount =
        status === 'skipped' ? 0 : finiteNonNegative(item.savedAmount);
      rawWeeks.push({
        index,
        label: `Sem ${index + 1}`,
        savedAmount,
        status,
        updatedAt: validTimestampISO(item.updatedAt),
      });
    });
  }
  const weeks = buildWeeks(totalWeeks, rawWeeks);

  const subscriptions: Subscription[] = [];
  raw.subscriptions.slice(0, 100).forEach((item, idx) => {
    if (!isPlainRecord(item)) return;
    const id = sanitizeId(item.id, 'sub', idx);
    const brand = whitelistEnum(item.brand, SERVICE_BRANDS, 'none');
    subscriptions.push({
      id,
      name: sanitizeText(item.name, 60) || 'Suscripción',
      amount: finiteNonNegative(item.amount),
      card: whitelistEnum(item.card, CARD_IDS, 'bbva'),
      chargeDays: sanitizeChargeDays(item.chargeDays),
      brand: id === 'sub-prime' && brand === 'none' ? 'prime' : brand,
      note: item.note ? sanitizeText(item.note, 100) : undefined,
      active: typeof item.active === 'boolean' ? item.active : true,
    });
  });

  const installments: Installment[] = [];
  raw.installments.slice(0, 100).forEach((item, idx) => {
    if (!isPlainRecord(item)) return;
    const totalPayments = clampInt(item.totalPayments, 1, 120, 1);
    const currentPayment = clampInt(item.currentPayment, 1, totalPayments, 1);
    const parsedChargeDay =
      typeof item.chargeDay === 'number' && Number.isFinite(item.chargeDay)
        ? clampInt(item.chargeDay, 1, 31, 1)
        : undefined;
    installments.push({
      id: sanitizeId(item.id, 'msi', idx),
      name: sanitizeText(item.name, 60) || 'Compra a meses',
      monthlyAmount: finiteNonNegative(item.monthlyAmount),
      currentPayment,
      totalPayments,
      card: whitelistEnum(item.card, CARD_IDS, 'nu'),
      chargeDay: parsedChargeDay,
      brand: whitelistEnum(item.brand, SERVICE_BRANDS, 'none'),
      note: item.note ? sanitizeText(item.note, 100) : undefined,
      active: typeof item.active === 'boolean' ? item.active : true,
    });
  });

  const monthlyPurchases: MonthlyPurchase[] = [];
  if (Array.isArray(raw.monthlyPurchases)) {
    raw.monthlyPurchases.slice(0, 200).forEach((item, idx) => {
      if (!isPlainRecord(item)) return;
      monthlyPurchases.push({
        id: sanitizeId(item.id, 'pur', idx),
        name: sanitizeText(item.name, 60) || 'Compra',
        grossAmount: finiteNonNegative(item.grossAmount),
        creditAmount: finiteNonNegative(item.creditAmount),
        card: whitelistEnum(item.card, CARD_ASSIGNMENTS, 'nu'),
        dateISO: validDateISO(item.dateISO, todayISO),
        brand: whitelistEnum(item.brand, SERVICE_BRANDS, 'none'),
        note: item.note ? sanitizeText(item.note, 100) : undefined,
      });
    });
  }

  const adjustments: Adjustment[] = [];
  if (Array.isArray(raw.adjustments)) {
    raw.adjustments.slice(0, 200).forEach((item, idx) => {
      if (!isPlainRecord(item)) return;
      const kind = whitelistEnum(item.kind, ADJUSTMENT_KINDS, 'income_debt');
      const weekIndex =
        typeof item.weekIndex === 'number' && Number.isFinite(item.weekIndex)
          ? clampInt(item.weekIndex, 0, totalWeeks - 1, currentWeekIndex)
          : undefined;
      adjustments.push({
        id: sanitizeId(item.id, 'adj', idx),
        title: sanitizeText(item.title, 60) || 'Movimiento',
        amount: finiteNonNegative(item.amount),
        kind,
        card:
          kind === 'expense_debt'
            ? whitelistEnum(item.card, CARD_ASSIGNMENTS, 'shared')
            : undefined,
        weekIndex,
        dateISO: validDateISO(item.dateISO, todayISO),
        note: item.note ? sanitizeText(item.note, 100) : undefined,
      });
    });
  }

  const cashExpenses: CashExpense[] = [];
  if (Array.isArray(raw.cashExpenses)) {
    raw.cashExpenses.slice(0, 1000).forEach((item, idx) => {
      if (!isPlainRecord(item)) return;
      const category = whitelistEnum(item.category, CASH_CATEGORY_SET, 'Otros');
      cashExpenses.push({
        id: sanitizeId(item.id, 'cash', idx),
        concept: sanitizeText(item.concept, 60) || category,
        amount: finiteNonNegative(item.amount),
        category,
        dateISO: validDateISO(item.dateISO, todayISO),
        weekIndex: clampInt(item.weekIndex, 0, totalWeeks - 1, 0),
        note: item.note ? sanitizeText(item.note, 100) : undefined,
      });
    });
  }

  const history: CycleArchive[] = [];
  if (Array.isArray(raw.history)) {
    raw.history.slice(0, 120).forEach((item, idx) => {
      if (!isPlainRecord(item)) return;
      const completed = Array.isArray(item.completedInstallments)
        ? item.completedInstallments
            .slice(0, 100)
            .map((c) => sanitizeText(c, 60))
            .filter(Boolean)
        : [];
      history.push({
        id: sanitizeId(item.id, 'hist', idx),
        label: cleanPeriodLabel(sanitizeText(item.label, 60)),
        closedAtISO: validDateISO(item.closedAtISO, todayISO),
        totalGrossDebt: finiteNonNegative(item.totalGrossDebt),
        guardaditoApplied: finiteNonNegative(item.guardaditoApplied),
        totalSaved: finiteNonNegative(item.totalSaved),
        totalCashSpent: finiteNonNegative(item.totalCashSpent),
        completedInstallments: completed,
      });
    });
  }

  const rawSubDiscount = isPlainRecord(raw.subscriptionDiscount)
    ? raw.subscriptionDiscount
    : null;
  const rawDiscLabel = rawSubDiscount
    ? sanitizeText(rawSubDiscount.label, 60)
    : '';
  const cleanDiscLabel =
    !rawDiscLabel ||
    rawDiscLabel.toLowerCase().includes('apoyo') ||
    rawDiscLabel.toLowerCase().includes('extra para suscripciones')
      ? 'Abono de $500'
      : rawDiscLabel;

  const rawGuardadito = isPlainRecord(raw.guardadito) ? raw.guardadito : null;

  return {
    version: 2,
    theme: isLegacyV1 ? 'dark' : raw.theme === 'light' ? 'light' : 'dark',
    cycleLabel: sanitizeText(raw.cycleLabel, 60) || fallback.cycleLabel,
    lastClosedMonthKey: validMonthKey(raw.lastClosedMonthKey),
    updatedAtISO: validTimestampISO(raw.updatedAtISO),
    weeklyIncome: finiteNonNegative(raw.weeklyIncome, MAX_MONEY, fallback.weeklyIncome),
    totalWeeks,
    currentWeekIndex,
    cards: {
      bbva: sanitizeCard(raw.cards.bbva, 'bbva', fallback.cards.bbva),
      nu: sanitizeCard(raw.cards.nu, 'nu', fallback.cards.nu),
    },
    subscriptions,
    subscriptionDiscount: rawSubDiscount
      ? {
          enabled:
            typeof rawSubDiscount.enabled === 'boolean'
              ? rawSubDiscount.enabled
              : fallback.subscriptionDiscount.enabled,
          amount: finiteNonNegative(
            rawSubDiscount.amount,
            MAX_MONEY,
            fallback.subscriptionDiscount.amount
          ),
          label: cleanDiscLabel,
        }
      : { ...fallback.subscriptionDiscount },
    installments,
    monthlyPurchases,
    guardadito: rawGuardadito
      ? {
          enabled:
            typeof rawGuardadito.enabled === 'boolean'
              ? rawGuardadito.enabled
              : fallback.guardadito.enabled,
          amount: finiteNonNegative(rawGuardadito.amount),
          label:
            sanitizeText(rawGuardadito.label, 60) || fallback.guardadito.label,
        }
      : { ...fallback.guardadito },
    adjustments,
    weeks,
    cashExpenses,
    history,
  };
}
