import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, Sparkles } from 'lucide-react';
import type { FinanceState } from '../types/finance';
import { previewNextCycle, suggestNextCycleLabel } from '../utils/cycle';
import { formatMXN } from '../utils/dates';
import { CardBrandBadge } from './BrandLogos';
import { Modal } from './Modal';
import { ServiceBrandIcon } from './ServiceLogos';

interface PayCardsPreviewModalProps {
  open: boolean;
  onClose: () => void;
  state: FinanceState;
  currentPeriodLabel: string;
  onConfirmCloseCycle: (options: {
    nextCycleLabel: string;
    nextTotalWeeks?: number;
    resetGuardadito?: boolean;
    resetSubDiscount?: boolean;
    clearMonthlyPurchases?: boolean;
  }) => void;
  onNotify: (msg: string) => void;
}

export function PayCardsPreviewModal({
  open,
  onClose,
  state,
  currentPeriodLabel,
  onConfirmCloseCycle,
  onNotify,
}: PayCardsPreviewModalProps) {
  const [nextCycleLabel, setNextCycleLabel] = useState(() =>
    suggestNextCycleLabel(currentPeriodLabel)
  );
  const [nextTotalWeeks, setNextTotalWeeks] = useState(String(state.totalWeeks));
  const [clearMonthlyPurchases, setClearMonthlyPurchases] = useState(true);
  const [resetGuardadito, setResetGuardadito] = useState(true);
  const [resetSubDiscount, setResetSubDiscount] = useState(true);

  useEffect(() => {
    if (!open) return;
    setNextCycleLabel(suggestNextCycleLabel(currentPeriodLabel));
    setNextTotalWeeks(String(state.totalWeeks));
    setClearMonthlyPurchases(true);
    setResetGuardadito(true);
    setResetSubDiscount(true);
  }, [open, currentPeriodLabel, state.totalWeeks]);

  const preview = useMemo(
    () =>
      previewNextCycle(state, {
        nextCycleLabel,
        nextTotalWeeks: parseInt(nextTotalWeeks, 10) || state.totalWeeks,
        resetGuardadito,
        resetSubDiscount,
        clearMonthlyPurchases,
      }),
    [
      state,
      nextCycleLabel,
      nextTotalWeeks,
      resetGuardadito,
      resetSubDiscount,
      clearMonthlyPurchases,
    ]
  );

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    onConfirmCloseCycle({
      nextCycleLabel,
      nextTotalWeeks: parseInt(nextTotalWeeks, 10) || state.totalWeeks,
      resetGuardadito,
      resetSubDiscount,
      clearMonthlyPurchases,
    });
    onNotify(`¡Tarjetas pagadas! Avanzaste a ${nextCycleLabel}`);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Ya pagué las tarjetas · Vista previa"
      subtitle="Así quedará tu siguiente mes antes de confirmar: tus MSI avanzan solos y los liquidados desaparecen."
      maxWidthClass="max-w-xl"
    >
      <form onSubmit={handleConfirm} className="space-y-5">
        {/* Resumen proyectado del siguiente mes */}
        <div className="hairline-y grid grid-cols-3 gap-3 py-4 text-center">
          <div>
            <span className="block font-mono-num text-[10px] uppercase tracking-wider text-[var(--ink-2)]">
              Deuda próx. mes
            </span>
            <span className="font-mono-num mt-1 block text-base font-semibold text-[var(--ink)] sm:text-lg">
              {formatMXN(preview.nextSummary.netDebtToCover)}
            </span>
          </div>
          <div>
            <span className="block font-mono-num text-[10px] uppercase tracking-wider text-[var(--ink-2)]">
              Meta semanal
            </span>
            <span className="font-mono-num mt-1 block text-base font-semibold text-[var(--signal-charge)] sm:text-lg">
              {formatMXN(preview.nextSummary.weeklyTarget)}
            </span>
          </div>
          <div>
            <span className="block font-mono-num text-[10px] uppercase tracking-wider text-[var(--ink-2)]">
              Libre semanal
            </span>
            <span className="font-mono-num mt-1 block text-base font-semibold text-[var(--signal-safe)] sm:text-lg">
              {formatMXN(preview.nextSummary.thisWeekFreeBeforeCash)}
            </span>
          </div>
        </div>

        {/* Compras a meses que se liquidan y desaparecen */}
        {preview.completedInstallments.length > 0 && (
          <div className="rounded-xl border border-[var(--signal-safe)]/30 bg-[var(--signal-safe-soft)] p-3.5 text-xs">
            <div className="flex items-center gap-1.5 font-semibold text-[var(--signal-safe)]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Se terminan de pagar y desaparecen ({preview.completedInstallments.length}) · Liberas{' '}
              <span className="font-mono-num">{formatMXN(preview.monthlyMsiSavings)}/mes</span>
            </div>
            <div className="mt-2 space-y-1">
              {preview.completedInstallments.map((item) => (
                <div key={item.id} className="flex items-center justify-between font-mono-num">
                  <span className="flex items-center gap-2 font-sans font-medium text-[var(--ink)]">
                    <ServiceBrandIcon brand={item.brand} name={item.name} size="sm" />
                    {item.name}
                  </span>
                  <span className="text-[var(--signal-safe)]">
                    {item.totalPayments}/{item.totalPayments} · Liquidada
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Compras a meses que avanzan +1 */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-[var(--ink-2)]">
            <span className="font-medium">
              Compras a meses que continúan ({preview.advancingInstallments.length})
            </span>
            <span className="font-mono-num">
              Total MSI próx. mes: <strong className="text-[var(--ink)]">{formatMXN(preview.nextSummary.installmentsTotal)}</strong>
            </span>
          </div>

          {preview.advancingInstallments.length === 0 ? (
            <p className="py-3 text-center text-xs text-[var(--ink-3)]">
              No quedan mensualidades MSI activas para el próximo mes.
            </p>
          ) : (
            <div className="hairline-y divide-fade max-h-44 overflow-y-auto">
              {preview.advancingInstallments.map(({ item, nextPayment }) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 py-2.5 text-xs"
                >
                  <span className="flex items-center gap-2">
                    <ServiceBrandIcon brand={item.brand} name={item.name} size="sm" />
                    <span className="font-medium text-[var(--ink)]">{item.name}</span>
                    <CardBrandBadge card={item.card} />
                  </span>
                  <span className="font-mono-num flex items-center gap-2">
                    <span className="text-[var(--ink-3)]">
                      {item.currentPayment}/{item.totalPayments}
                    </span>
                    <ArrowRight className="h-3 w-3 text-[var(--signal-msi)]" aria-hidden="true" />
                    <strong className="text-[var(--signal-msi)]">
                      {nextPayment}/{item.totalPayments}
                    </strong>
                    <span className="text-[var(--ink)]">({formatMXN(item.monthlyAmount)})</span>
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Configuración rápida del siguiente mes */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="pc-label" className="mb-1 block text-xs font-medium text-[var(--ink-2)]">
              Siguiente periodo
            </label>
            <input
              id="pc-label"
              className="input-ledger"
              value={nextCycleLabel}
              onChange={(e) => setNextCycleLabel(e.target.value)}
              required
            />
          </div>
          <div>
            <label htmlFor="pc-weeks" className="mb-1 block text-xs font-medium text-[var(--ink-2)]">
              Semanas del mes
            </label>
            <input
              id="pc-weeks"
              type="number"
              min="1"
              max="12"
              className="input-ledger font-mono-num"
              value={nextTotalWeeks}
              onChange={(e) => setNextTotalWeeks(e.target.value)}
              required
            />
          </div>
        </div>

        <div className="space-y-2 text-xs text-[var(--ink-2)]">
          <label className="flex items-center gap-2.5">
            <input
              type="checkbox"
              checked={clearMonthlyPurchases}
              onChange={(e) => setClearMonthlyPurchases(e.target.checked)}
              className="h-4 w-4"
            />
            Limpiar compras puntuales del mes actual (ej. Navidad)
          </label>
          <label className="flex items-center gap-2.5">
            <input
              type="checkbox"
              checked={resetGuardadito}
              onChange={(e) => setResetGuardadito(e.target.checked)}
              className="h-4 w-4"
            />
            Reiniciar guardadito a $0 para el siguiente mes
          </label>
          <label className="flex items-center gap-2.5">
            <input
              type="checkbox"
              checked={resetSubDiscount}
              onChange={(e) => setResetSubDiscount(e.target.checked)}
              className="h-4 w-4"
            />
            Desactivar abono −{formatMXN(state.subscriptionDiscount.amount)} al iniciar el mes
          </label>
        </div>

        <button
          type="submit"
          className="btn-primary flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full text-sm font-medium"
        >
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          Confirmar pago y pasar al siguiente mes
        </button>
      </form>
    </Modal>
  );
}
