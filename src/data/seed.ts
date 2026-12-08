import type { CashCategory, FinanceState, WeekRecord } from '../types/finance';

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
    cycleLabel: 'Ciclo Diciembre – Enero',
    weeklyIncome: 1300,
    totalWeeks: 5,
    currentWeekIndex: 0,
    cards: {
      bbva: {
        id: 'bbva',
        name: 'BBVA',
        cutoffDay: 24,
        paymentDay: 14,
        notes: 'Corte día 24 · Pago día 14',
      },
      nu: {
        id: 'nu',
        name: 'Nu',
        cutoffDay: 28,
        paymentDay: 8,
        notes: 'Corte día 28 · Pago día 8',
      },
    },
    subscriptions: [
      {
        id: 'sub-gemini',
        name: 'Gemini',
        amount: 99,
        card: 'bbva',
        chargeDays: [6],
        brand: 'gemini',
        active: true,
      },
      {
        id: 'sub-icloud',
        name: 'iCloud',
        amount: 34,
        card: 'bbva',
        chargeDays: [24, 25],
        brand: 'icloud',
        note: '17 + 17',
        active: true,
      },
      {
        id: 'sub-netflix',
        name: 'Netflix',
        amount: 269,
        card: 'bbva',
        chargeDays: [8],
        brand: 'netflix',
        active: true,
      },
      {
        id: 'sub-att',
        name: 'AT&T',
        amount: 320,
        card: 'bbva',
        chargeDays: [],
        brand: 'att',
        note: 'Día por definir',
        active: true,
      },
      {
        id: 'sub-apple-music',
        name: 'Apple Music',
        amount: 75,
        card: 'bbva',
        chargeDays: [18],
        brand: 'applemusic',
        active: true,
      },
      {
        id: 'sub-prime',
        name: 'Prime',
        amount: 129,
        card: 'nu',
        chargeDays: [1],
        brand: 'prime',
        active: true,
      },
    ],
    subscriptionDiscount: {
      enabled: true,
      amount: 500,
      label: 'Abono de $500',
    },
    installments: [
      {
        id: 'msi-prestamo',
        name: 'Préstamo',
        monthlyAmount: 294.65,
        currentPayment: 1,
        totalPayments: 6,
        card: 'nu',
        chargeDay: 30,
        active: true,
      },
      {
        id: 'msi-gears',
        name: 'Gears E-Day',
        monthlyAmount: 401.54,
        currentPayment: 4,
        totalPayments: 6,
        card: 'nu',
        brand: 'steam',
        active: true,
      },
      {
        id: 'msi-telefono',
        name: 'Teléfono',
        monthlyAmount: 662.23,
        currentPayment: 8,
        totalPayments: 12,
        card: 'nu',
        note: 'En el corte del 28 dic al 8 ene toca el pago 9/12',
        active: true,
      },
      {
        id: 'msi-mica',
        name: 'Mica',
        monthlyAmount: 86,
        currentPayment: 2,
        totalPayments: 3,
        card: 'bbva',
        chargeDay: 24,
        active: true,
      },
    ],
    monthlyPurchases: [
      {
        id: 'purchase-navidad',
        name: 'Navidad (Regalos)',
        grossAmount: 2615.08,
        creditAmount: 780.5,
        card: 'shared',
        dateISO: '2026-12-07',
        note: 'Compras navideñas del mes (descontando $780.50)',
      },
    ],
    guardadito: {
      enabled: true,
      amount: 1296.99,
      label: 'Guardadito disponible',
    },
    adjustments: [],
    weeks: buildWeeks(5),
    cashExpenses: [],
    history: [],
  };
}
