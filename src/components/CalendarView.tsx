import { useMemo, useState } from 'react';
import { CalendarDays, CreditCard, Scissors, Sparkles } from 'lucide-react';
import type { CardId, FinanceState } from '../types/finance';
import {
  buildMonthlyLedgerEvents,
  formatMXN,
  type CalendarLedgerEvent,
} from '../utils/dates';
import { CardBrandBadge } from './BrandLogos';
import { ServiceBrandIcon } from './ServiceLogos';

interface CalendarViewProps {
  state: FinanceState;
}

export function CalendarView({ state }: CalendarViewProps) {
  const [filterCard, setFilterCard] = useState<'all' | CardId>('all');
  const [selectedDay, setSelectedDay] = useState<number | null>(null);

  const allEvents = useMemo(() => buildMonthlyLedgerEvents(state), [state]);
  const filteredEvents = useMemo(
    () =>
      filterCard === 'all'
        ? allEvents
        : allEvents.filter((ev) => ev.card === filterCard),
    [allEvents, filterCard]
  );

  const eventsByDay = useMemo(() => {
    const map = new Map<number, CalendarLedgerEvent[]>();
    for (const ev of filteredEvents) {
      const list = map.get(ev.day) ?? [];
      list.push(ev);
      map.set(ev.day, list);
    }
    return map;
  }, [filteredEvents]);

  const unscheduledSubs = state.subscriptions.filter(
    (s) => s.active && s.chargeDays.length === 0 && (filterCard === 'all' || s.card === filterCard)
  );
  const unscheduledMsi = state.installments.filter(
    (m) => m.active && !m.chargeDay && (filterCard === 'all' || m.card === filterCard)
  );

  const days = Array.from({ length: 31 }, (_, i) => i + 1);
  const selectedEvents = selectedDay ? eventsByDay.get(selectedDay) ?? [] : [];

  return (
    <div className="space-y-10">
      <div className="hairline-b flex flex-col gap-4 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="font-mono-num text-[11px] uppercase tracking-[0.16em] text-[var(--ink-2)]">
            Cronograma del mes
          </span>
          <h1 className="font-display mt-1 text-3xl font-semibold tracking-tight">
            Agenda de fechas
          </h1>
          <p className="mt-1 text-sm text-[var(--ink-2)]">
            Cargos recurrentes, cortes y fechas límite de pago del día 1 al 31.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'all', label: 'Todas' },
              { id: 'bbva', label: 'BBVA' },
              { id: 'nu', label: 'Nu' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setFilterCard(opt.id)}
              className={`min-h-[38px] rounded-full border px-4 text-xs font-medium transition-colors ${
                filterCard === opt.id
                  ? 'border-[var(--cta-bg)] bg-[var(--cta-bg)] text-[var(--cta-ink)]'
                  : 'border-[var(--line)] text-[var(--ink-2)] hover:text-[var(--ink)]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Rejilla arquitectónica 1-31 */}
      <section aria-label="Calendario mensual 1 al 31" className="space-y-4">
        <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--ink-2)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[var(--signal-charge)]" />
            Suscripción
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[var(--signal-msi)]" />
            MSI
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#004481]" />
            Corte BBVA / Nu
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[var(--signal-alert)]" />
            Pago límite
          </span>
        </div>

        <div className="grid grid-cols-4 border-t border-l border-[var(--line)] sm:grid-cols-7">
          {days.map((day) => {
            const dayEvents = eventsByDay.get(day) ?? [];
            const isSelected = selectedDay === day;
            const hasPayment = dayEvents.some((e) => e.kind === 'payment');
            const hasCutoff = dayEvents.some((e) => e.kind === 'cutoff');

            return (
              <button
                key={day}
                type="button"
                onClick={() => setSelectedDay(isSelected ? null : day)}
                className={`flex min-h-[72px] flex-col justify-between border-r border-b border-[var(--line)] p-2.5 text-left transition-colors ${
                  isSelected
                    ? 'bg-[var(--bg-hover)]'
                    : dayEvents.length > 0
                      ? 'hover:bg-[var(--bg-hover)]'
                      : 'opacity-45 hover:opacity-80'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className={`font-mono-num text-xs font-medium ${
                      isSelected ? 'text-[var(--signal-charge)]' : 'text-[var(--ink)]'
                    }`}
                  >
                    {String(day).padStart(2, '0')}
                  </span>
                  {hasPayment && (
                    <span className="font-mono-num text-[9px] font-semibold uppercase tracking-wider text-[var(--signal-alert)]">
                      PAGO
                    </span>
                  )}
                  {!hasPayment && hasCutoff && (
                    <span className="font-mono-num text-[9px] font-medium uppercase tracking-wider text-[var(--ink-2)]">
                      CORTE
                    </span>
                  )}
                </div>

                <div className="mt-2 flex flex-wrap gap-1">
                  {dayEvents.map((ev) => {
                    const dotColor =
                      ev.kind === 'payment'
                        ? 'var(--signal-alert)'
                        : ev.kind === 'cutoff'
                          ? ev.card === 'bbva'
                            ? '#004481'
                            : '#820AD1'
                          : ev.kind === 'msi'
                            ? 'var(--signal-msi)'
                            : 'var(--signal-charge)';
                    return (
                      <span
                        key={ev.id}
                        title={ev.title}
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: dotColor }}
                      />
                    );
                  })}
                </div>
              </button>
            );
          })}
        </div>

        {selectedDay !== null && (
          <div className="border-l-2 border-[var(--signal-charge)] pl-4 py-1">
            <h2 className="font-display text-base font-semibold">
              Día {selectedDay}
            </h2>
            {selectedEvents.length === 0 ? (
              <p className="mt-1 text-xs text-[var(--ink-2)]">
                Sin cargos ni fechas de tarjeta en este día.
              </p>
            ) : (
              <ul className="divide-fade mt-2">
                {selectedEvents.map((ev) => (
                  <li
                    key={ev.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-2 text-sm"
                  >
                    <span className="flex flex-wrap items-center gap-2">
                      <ServiceBrandIcon name={ev.title} size="sm" />
                      <strong className="font-medium">{ev.title}</strong>
                      <CardBrandBadge card={ev.card} />
                      <span className="text-xs text-[var(--ink-2)]">{ev.detail}</span>
                    </span>
                    {ev.amount !== undefined && (
                      <span className="font-mono-num font-medium">
                        {formatMXN(ev.amount)}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>

      {/* Cronología y sin día fijo */}
      <div className="hairline-t grid grid-cols-1 gap-10 pt-8 lg:grid-cols-3 lg:gap-0">
        <section className="space-y-3 lg:col-span-2 lg:pr-8">
          <h2 className="font-display text-lg font-semibold">
            Cronología del mes
          </h2>
          <div className="hairline-t divide-fade">
            {filteredEvents.map((ev) => {
              const Icon =
                ev.kind === 'cutoff'
                  ? Scissors
                  : ev.kind === 'payment'
                    ? CreditCard
                    : ev.kind === 'msi'
                      ? CalendarDays
                      : Sparkles;
              return (
                <div
                  key={ev.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
                >
                  <div className="flex items-center gap-3">
                    <span className="w-12 font-mono-num text-xs font-medium text-[var(--signal-charge)]">
                      Día {String(ev.day).padStart(2, '0')}
                    </span>
                    <Icon className="h-3.5 w-3.5 text-[var(--ink-2)]" aria-hidden="true" />
                    <ServiceBrandIcon name={ev.title} size="sm" />
                    <span className="font-medium">{ev.title}</span>
                    <CardBrandBadge card={ev.card} />
                  </div>
                  {ev.amount !== undefined && (
                    <span className="font-mono-num text-sm font-medium">
                      {formatMXN(ev.amount)}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        <section className="hairline-t lg-hairline-l space-y-3 pt-8 lg:pt-0 lg:pl-8">
          <h2 className="font-display text-lg font-semibold">
            Sin día fijo
          </h2>
          <p className="text-xs text-[var(--ink-2)]">
            Asigna el día desde la pestaña Deudas cuando lo confirmes.
          </p>
          <div className="hairline-t divide-fade">
            {unscheduledSubs.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between py-2.5 text-sm"
              >
                <span className="flex items-center gap-2">
                  <ServiceBrandIcon brand={s.brand} name={s.name} size="sm" />
                  <span>{s.name}</span>
                  <CardBrandBadge card={s.card} />
                </span>
                <span className="font-mono-num font-medium">
                  {formatMXN(s.amount)}
                </span>
              </div>
            ))}
            {unscheduledMsi.map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between py-2.5 text-sm"
              >
                <span className="flex items-center gap-2">
                  <ServiceBrandIcon brand={m.brand} name={m.name} size="sm" />
                  <span>{m.name}</span>
                  <span className="font-mono-num text-xs text-[var(--signal-msi)]">
                    {m.currentPayment}/{m.totalPayments}
                  </span>
                  <CardBrandBadge card={m.card} />
                </span>
                <span className="font-mono-num font-medium">
                  {formatMXN(m.monthlyAmount)}
                </span>
              </div>
            ))}
            {unscheduledSubs.length === 0 && unscheduledMsi.length === 0 && (
              <p className="py-4 text-xs text-[var(--ink-3)]">
                Todos tus cargos tienen día asignado.
              </p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
