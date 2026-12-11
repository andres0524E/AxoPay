import { ArrowUpRight, CheckCircle2 } from 'lucide-react';
import type { FinanceSummary } from '../types/finance';
import { formatCountdownLabel, formatDayMonth, formatMXN } from '../utils/dates';
import { PhysicalCard } from './PhysicalCard';

interface CardsOverviewProps {
  summary: FinanceSummary;
  onOpenCalendar: () => void;
  onOpenPayCards: () => void;
}

export function CardsOverview({
  summary,
  onOpenCalendar,
  onOpenPayCards,
}: CardsOverviewProps) {
  const { bbva, nu } = summary.cards;
  const totalAssigned = bbva.total + nu.total + summary.sharedPurchasesTotal;
  const bbvaPct = totalAssigned > 0 ? (bbva.total / totalAssigned) * 100 : 0;
  const nuPct = totalAssigned > 0 ? (nu.total / totalAssigned) * 100 : 0;
  const sharedPct =
    totalAssigned > 0 ? (summary.sharedPurchasesTotal / totalAssigned) * 100 : 0;

  return (
    <section aria-label="Tarjetas y fechas de corte" className="mx-auto max-w-[760px] space-y-10">
      {/* Dos tarjetas físicas centradas */}
      <div className="grid grid-cols-1 justify-items-center gap-10 md:grid-cols-2">
        {[bbva, nu].map((data) => (
          <article
            key={data.card.id}
            className="flex w-full max-w-[348px] min-w-0 flex-col items-center space-y-5"
          >
            <PhysicalCard card={data.card} total={data.total} />

            {/* Métricas de corte/pago centradas bajo cada tarjeta */}
            <div className="divide-fade w-full">
              <div className="flex items-center justify-between py-2.5 text-sm">
                <span className="text-[var(--ink-2)]">Próximo corte</span>
                <span className="font-mono-num flex items-center gap-2.5">
                  <strong className="font-medium text-[var(--ink)]">
                    {formatDayMonth(data.nextCutoffDate)}
                  </strong>
                  <span className="text-xs text-[var(--signal-charge)]">
                    {formatCountdownLabel(data.daysToCutoff)}
                  </span>
                </span>
              </div>

              <div className="flex items-center justify-between py-2.5 text-sm">
                <span className="text-[var(--ink-2)]">Fecha límite de pago</span>
                <span className="font-mono-num flex items-center gap-2.5">
                  <strong className="font-medium text-[var(--ink)]">
                    {formatDayMonth(data.nextPaymentDate)}
                  </strong>
                  <span
                    className={`text-xs font-medium ${
                      data.daysToPayment <= 5
                        ? 'text-[var(--signal-alert)]'
                        : 'text-[var(--ink-2)]'
                    }`}
                  >
                    {formatCountdownLabel(data.daysToPayment)}
                  </span>
                </span>
              </div>

              <div className="money-sensitive flex flex-wrap items-center justify-between gap-2 py-2.5 font-mono-num text-xs text-[var(--ink-2)]">
                <span>
                  Suscripciones{' '}
                  <strong className="text-[var(--ink)]">
                    {formatMXN(data.subscriptionsTotal)}
                  </strong>
                </span>
                <span>
                  MSI{' '}
                  <strong className="text-[var(--ink)]">
                    {formatMXN(data.installmentsTotal)}
                  </strong>
                </span>
                {data.monthlyPurchasesTotal > 0 && (
                  <span>
                    Mes{' '}
                    <strong className="text-[var(--ink)]">
                      {formatMXN(data.monthlyPurchasesTotal)}
                    </strong>
                  </span>
                )}
                {data.adjustmentsTotal > 0 && (
                  <span>
                    Extras{' '}
                    <strong className="text-[var(--ink)]">
                      {formatMXN(data.adjustmentsTotal)}
                    </strong>
                  </span>
                )}
              </div>
            </div>
          </article>
        ))}
      </div>

      {/* Distribución bruta y acciones centradas */}
      <div className="hairline-t space-y-5 pt-6 text-center">
        <div className="mx-auto max-w-[560px] space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-medium text-[var(--ink-2)]">
              Distribución bruta ·{' '}
              <span className="font-mono-num text-[var(--ink)]">
                {formatMXN(totalAssigned)}
              </span>
            </span>
            <div className="flex flex-wrap items-center gap-4 font-mono-num text-[var(--ink-2)]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#004481]" />
                BBVA {bbvaPct.toFixed(0)}%
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#820AD1]" />
                Nu {nuPct.toFixed(0)}%
              </span>
              {summary.sharedPurchasesTotal > 0 && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[var(--signal-msi)]" />
                  Compartida {sharedPct.toFixed(0)}%
                </span>
              )}
            </div>
          </div>

          <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-[var(--line)]">
            <div
              className="transition-all duration-300"
              style={{ width: `${bbvaPct}%`, backgroundColor: '#004481' }}
              title={`BBVA: ${formatMXN(bbva.total)}`}
            />
            <div
              className="transition-all duration-300"
              style={{ width: `${nuPct}%`, backgroundColor: '#820AD1' }}
              title={`Nu: ${formatMXN(nu.total)}`}
            />
            {summary.sharedPurchasesTotal > 0 && (
              <div
                className="transition-all duration-300"
                style={{ width: `${sharedPct}%`, backgroundColor: 'var(--signal-msi)' }}
                title={`Compras compartidas: ${formatMXN(summary.sharedPurchasesTotal)}`}
              />
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onOpenPayCards}
            className="btn-primary flex min-h-[44px] items-center justify-center gap-2 rounded-full px-5 text-xs font-medium"
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span>Ya pagué las tarjetas</span>
          </button>

          <button
            type="button"
            onClick={onOpenCalendar}
            className="btn-secondary flex min-h-[44px] items-center justify-center gap-1.5 rounded-full px-4 text-xs font-medium"
          >
            <span>Agenda de fechas</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
}
