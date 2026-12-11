import type { CardId, FinanceState } from '../types/finance';

export function formatMXN(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

export function formatShortDate(iso: string): string {
  if (!iso) return 'Sin fecha';
  const parts = iso.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return iso;
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  return new Intl.DateTimeFormat('es-MX', {
    day: '2-digit',
    month: 'short',
  }).format(date);
}

export function getTodayISO(referenceDate = new Date()): string {
  const year = referenceDate.getFullYear();
  const month = String(referenceDate.getMonth() + 1).padStart(2, '0');
  const day = String(referenceDate.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function clampDayInMonth(year: number, monthIndex: number, day: number): Date {
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  return new Date(year, monthIndex, Math.min(Math.max(1, day), daysInMonth));
}

export function getNextOccurrenceOfDay(
  dayOfMonth: number,
  fromDate = new Date()
): { date: Date; daysRemaining: number } {
  const todayStart = new Date(
    fromDate.getFullYear(),
    fromDate.getMonth(),
    fromDate.getDate()
  );
  let target = clampDayInMonth(
    todayStart.getFullYear(),
    todayStart.getMonth(),
    dayOfMonth
  );
  if (target < todayStart) {
    target = clampDayInMonth(
      todayStart.getFullYear(),
      todayStart.getMonth() + 1,
      dayOfMonth
    );
  }
  const diffMs = target.getTime() - todayStart.getTime();
  const daysRemaining = Math.round(diffMs / (1000 * 60 * 60 * 24));
  return { date: target, daysRemaining };
}

export function formatCountdownLabel(days: number): string {
  if (days === 0) return 'Hoy';
  if (days === 1) return 'Mañana';
  return `En ${days} días`;
}

export function formatDayMonth(date: Date): string {
  return new Intl.DateTimeFormat('es-MX', {
    day: 'numeric',
    month: 'short',
  }).format(date);
}

export type CalendarEventKind = 'charge' | 'msi' | 'cutoff' | 'payment';

export interface CalendarLedgerEvent {
  id: string;
  day: number;
  title: string;
  card: CardId;
  kind: CalendarEventKind;
  amount?: number;
  detail?: string;
}

export function buildMonthlyLedgerEvents(state: FinanceState): CalendarLedgerEvent[] {
  const events: CalendarLedgerEvent[] = [];

  for (const card of Object.values(state.cards)) {
    events.push({
      id: `cutoff-${card.id}`,
      day: card.cutoffDay,
      title: `Corte ${card.name}`,
      card: card.id,
      kind: 'cutoff',
      detail: 'Cierre de periodo',
    });
    events.push({
      id: `payment-${card.id}`,
      day: card.paymentDay,
      title: `Pago límite ${card.name}`,
      card: card.id,
      kind: 'payment',
      detail: 'Fecha límite sin intereses',
    });
  }

  for (const sub of state.subscriptions) {
    if (!sub.active) continue;
    const uniqueDays = Array.from(new Set(sub.chargeDays));
    if (uniqueDays.length === 0) continue;
    const rawSplit =
      uniqueDays.length > 1 ? sub.amount / uniqueDays.length : sub.amount;
    const splitAmount = Math.round((rawSplit + Number.EPSILON) * 100) / 100;
    for (const day of uniqueDays) {
      events.push({
        id: `sub-${sub.id}-${day}`,
        day,
        title: sub.name,
        card: sub.card,
        kind: 'charge',
        amount: splitAmount,
        detail: sub.note ?? 'Suscripción mensual',
      });
    }
  }

  for (const msi of state.installments) {
    if (!msi.active || !msi.chargeDay) continue;
    events.push({
      id: `msi-${msi.id}-${msi.chargeDay}`,
      day: msi.chargeDay,
      title: `${msi.name} (${msi.currentPayment}/${msi.totalPayments})`,
      card: msi.card,
      kind: 'msi',
      amount: msi.monthlyAmount,
      detail: 'Mensualidad MSI',
    });
  }

  const kindOrder: Record<CalendarEventKind, number> = {
    payment: 0,
    cutoff: 1,
    msi: 2,
    charge: 3,
  };

  return events.sort((a, b) => {
    if (a.day !== b.day) return a.day - b.day;
    return kindOrder[a.kind] - kindOrder[b.kind];
  });
}
