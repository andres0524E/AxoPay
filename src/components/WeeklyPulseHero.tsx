import { useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronRight,
  SkipForward,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import type { FinanceState, FinanceSummary, WeekRecord, WeekStatus } from '../types/finance';
import { calculateFairTargetForWeek } from '../utils/calculations';
import { formatMXN } from '../utils/dates';
import { Modal } from './Modal';
import { MoneyDisplay } from './MoneyDisplay';

interface WeeklyPulseHeroProps {
  state: FinanceState;
  summary: FinanceSummary;
  onRecordWeek: (weekIndex: number, amount: number, status: WeekStatus) => void;
  onSelectWeek: (weekIndex: number) => void;
  onToggleDiscount: () => void;
  onToggleGuardadito: () => void;
  onGoToDebts: () => void;
  onCelebrate?: () => void;
  onNotify: (msg: string) => void;
}

export function WeeklyPulseHero({
  state,
  summary,
  onRecordWeek,
  onSelectWeek,
  onToggleDiscount,
  onToggleGuardadito,
  onGoToDebts,
  onCelebrate,
  onNotify,
}: WeeklyPulseHeroProps) {
  const [editingWeek, setEditingWeek] = useState<WeekRecord | null>(null);
  const [customAmount, setCustomAmount] = useState('');

  const currentWeek = state.weeks[state.currentWeekIndex] ?? state.weeks[0];
  const isFreeDeficit = summary.thisWeekRemainingFree < 0;
  const heroSaveDisplay =
    currentWeek.status === 'saved' || currentWeek.status === 'partial'
      ? currentWeek.savedAmount
      : currentWeek.status === 'skipped'
        ? 0
        : summary.weeklyTarget;

  const cashUsedPct =
    summary.thisWeekFreeBeforeCash > 0
      ? Math.min(
          100,
          Math.round((summary.thisWeekCashSpent / summary.thisWeekFreeBeforeCash) * 100)
        )
      : summary.thisWeekCashSpent > 0
        ? 100
        : 0;

  const fairTargetForEditingWeek = editingWeek
    ? calculateFairTargetForWeek(state, summary, editingWeek.index)
    : summary.weeklyTarget;

  const openWeekModal = (week: WeekRecord) => {
    const fairTarget = calculateFairTargetForWeek(state, summary, week.index);
    const suggested =
      week.status === 'saved' ? week.savedAmount : Math.max(0, fairTarget);
    setCustomAmount(suggested.toFixed(2));
    setEditingWeek(week);
  };

  const handleSaveCustomWeek = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingWeek) return;
    const parsed = Math.max(0, parseFloat(customAmount) || 0);
    const targetRef = calculateFairTargetForWeek(state, summary, editingWeek.index);
    const status: WeekStatus =
      parsed === 0
        ? 'pending'
        : parsed + 0.01 >= targetRef
          ? 'saved'
          : 'partial';
    onRecordWeek(editingWeek.index, parsed, status);
    onNotify(`${editingWeek.label} actualizada: ${formatMXN(parsed)}`);
    setEditingWeek(null);
  };

  const handleQuickMarkCurrent = () => {
    const target = Math.max(0, Math.round(summary.weeklyTarget * 100) / 100);
    onRecordWeek(currentWeek.index, target, 'saved');
    onCelebrate?.();
    onNotify(`Apartado de ${currentWeek.label} registrado (${formatMXN(target)})`);
  };

  return (
    <section aria-label="Pulso semanal de deudas y flujo" className="space-y-10">
      {/* Escenario abierto principal (cero cajas anidadas) */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-0">
        {/* Columna izquierda: Apartar esta semana */}
        <div className="min-w-0 space-y-4 lg:col-span-7 lg:pr-10">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-mono-num text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--ink-2)]">
              Apartar · {currentWeek.label} de {state.totalWeeks}
            </span>
            {summary.paceDeltaPerWeek > 1 && (
              <span className="inline-flex items-center gap-1 font-mono-num text-xs text-[var(--signal-msi)]">
                <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
                +{formatMXN(summary.paceDeltaPerWeek)}/sem
              </span>
            )}
            {summary.paceDeltaPerWeek < -1 && (
              <span className="inline-flex items-center gap-1 font-mono-num text-xs text-[var(--signal-safe)]">
                <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" />
                {formatMXN(summary.paceDeltaPerWeek)}/sem
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <h1 className="font-display text-5xl font-semibold tracking-tight text-[var(--ink)] sm:text-6xl">
              <MoneyDisplay value={heroSaveDisplay} />
            </h1>
            <span className="text-sm text-[var(--ink-2)]">
              {currentWeek.status === 'saved'
                ? `ya apartados en ${currentWeek.label}`
                : currentWeek.status === 'partial'
                  ? `apartados en ${currentWeek.label}${
                      summary.weeksRemaining > 0
                        ? ` · siguiente sem: ${formatMXN(summary.weeklyTarget)}`
                        : ''
                    }`
                  : currentWeek.status === 'skipped'
                    ? `${currentWeek.label} saltada`
                    : 'meta semanal para tarjetas'}
            </span>
          </div>

          <p className="max-w-lg text-sm text-[var(--ink-2)]">
            De tu ingreso de{' '}
            <span className="font-mono-num text-[var(--ink)]">
              {formatMXN(summary.thisWeekIncome)}
            </span>
            {summary.extraFreeIncome > 0 && (
              <span> (+{formatMXN(summary.extraFreeIncome)} extra)</span>
            )}
            , faltan{' '}
            <span className="font-mono-num text-[var(--ink)]">
              {formatMXN(summary.remainingDebtToSave)}
            </span>{' '}
            por cubrir en{' '}
            <span className="font-mono-num text-[var(--ink)]">
              {summary.weeksRemaining}
            </span>{' '}
            {summary.weeksRemaining === 1 ? 'semana' : 'semanas'}.
          </p>

          {summary.remainingDebtToSave > 0 && summary.weeksRemaining === 0 && (
            <p className="text-xs font-medium text-[var(--signal-alert)]">
              Faltan {formatMXN(summary.remainingDebtToSave)} por cubrir y no quedan semanas pendientes (ajusta una semana o suma semanas en Configuración).
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            {currentWeek.status === 'pending' ? (
              <button
                type="button"
                onClick={handleQuickMarkCurrent}
                className="btn-primary flex min-h-[44px] items-center gap-2 rounded-full px-5 text-sm font-medium"
              >
                <Check className="h-4 w-4" aria-hidden="true" />
                Apartar {currentWeek.label}
              </button>
            ) : currentWeek.status === 'partial' ? (
              <button
                type="button"
                onClick={() => openWeekModal(currentWeek)}
                className="btn-primary flex min-h-[44px] items-center gap-2 rounded-full px-5 text-sm font-medium"
              >
                <Check className="h-4 w-4" aria-hidden="true" />
                Completar {currentWeek.label}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => openWeekModal(currentWeek)}
                className="btn-secondary flex min-h-[44px] items-center gap-2 rounded-full px-5 text-sm font-medium"
              >
                <Check className="h-4 w-4 text-[var(--signal-safe)]" aria-hidden="true" />
                Editar {currentWeek.label}
              </button>
            )}

            <button
              type="button"
              onClick={() => openWeekModal(currentWeek)}
              className="btn-secondary min-h-[44px] rounded-full px-4 text-sm font-medium text-[var(--ink-2)]"
            >
              Ajustar monto
            </button>
          </div>
        </div>

        {/* Columna derecha: Libre esta semana (separada por línea desvanecida) */}
        <div className="hairline-t lg-hairline-l min-w-0 flex flex-col justify-between gap-4 pt-6 lg:col-span-5 lg:pt-0 lg:pl-10">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono-num text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--ink-2)]">
                Libre esta semana
              </span>
              <span className="font-mono-num text-xs text-[var(--ink-2)]">
                Efectivo: {formatMXN(summary.thisWeekCashSpent)}
              </span>
            </div>

            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <MoneyDisplay
                value={summary.thisWeekRemainingFree}
                className={`text-4xl font-semibold tracking-tight sm:text-5xl ${
                  isFreeDeficit ? 'text-[var(--signal-alert)]' : 'text-[var(--signal-safe)]'
                }`}
              />
              <span className="font-mono-num text-xs text-[var(--ink-2)]">
                de {formatMXN(summary.thisWeekFreeBeforeCash)}
              </span>
            </div>

            {/* Medidor de gasto en efectivo ultra fino */}
            <div className="pt-2">
              <div className="h-1 w-full overflow-hidden rounded-full bg-[var(--line)]">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${cashUsedPct}%`,
                    backgroundColor: isFreeDeficit
                      ? 'var(--signal-alert)'
                      : 'var(--signal-safe)',
                  }}
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <span className="text-xs text-[var(--ink-2)]">
              Progreso del mes:{' '}
              <strong className="font-mono-num text-[var(--ink)]">
                {summary.progressPercent.toFixed(0)}%
              </strong>
            </span>
            <button
              type="button"
              onClick={onGoToDebts}
              className="inline-flex min-h-[40px] items-center gap-1 text-xs font-medium text-[var(--ink)] transition-opacity hover:opacity-75"
            >
              <span>Desglose de deudas</span>
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Regla táctil de semanas (Weekly Ruler) */}
      <div className="hairline-t pt-6">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <div className="flex items-baseline gap-3">
            <h2 className="text-xs font-medium uppercase tracking-[0.14em] text-[var(--ink-2)]">
              Pista semanal
            </h2>
            <span className="text-xs text-[var(--ink-3)]">
              Toca una semana para registrar o ajustar
            </span>
          </div>
          <span className="font-mono-num text-xs text-[var(--ink-2)]">
            <strong className="text-[var(--ink)]">{formatMXN(summary.totalSavedSoFar)}</strong>
            {' / '}
            {formatMXN(summary.netDebtToCover)}
          </span>
        </div>

        <div className="hairline-y grid grid-cols-2 divide-fade sm:grid-cols-3 lg:grid-cols-5">
          {state.weeks.map((week) => {
            const isCurrent = week.index === state.currentWeekIndex;
            const topBarColor =
              week.status === 'saved'
                ? 'var(--signal-safe)'
                : week.status === 'partial'
                  ? 'var(--signal-msi)'
                  : isCurrent
                    ? 'var(--ink)'
                    : 'transparent';

            const statusLabel =
              week.status === 'saved'
                ? 'Apartada'
                : week.status === 'partial'
                  ? 'Parcial'
                  : week.status === 'skipped'
                    ? 'Saltada'
                    : isCurrent
                      ? 'En curso'
                      : 'Pendiente';

            return (
              <button
                key={week.index}
                type="button"
                onClick={() => openWeekModal(week)}
                style={{ animationDelay: `${week.index * 35}ms` }}
                className={`stagger-in group relative flex min-h-[82px] flex-col justify-between p-3.5 text-left transition-colors hover:bg-[var(--bg-hover)] ${
                  week.status === 'skipped' ? 'opacity-45' : ''
                }`}
              >
                <span
                  aria-hidden="true"
                  className="absolute top-0 right-0 left-0 h-[2px] transition-colors"
                  style={{ backgroundColor: topBarColor }}
                />

                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-num text-[11px] font-medium uppercase tracking-wider text-[var(--ink-2)]">
                    {week.label}
                  </span>
                  {isCurrent && (
                    <span
                      className="h-1.5 w-1.5 rounded-full bg-[var(--signal-charge)]"
                      title="Semana actual"
                    />
                  )}
                </div>

                <div className="mt-2">
                  <div className="font-mono-num money-sensitive text-sm font-medium text-[var(--ink)]">
                    {week.status === 'saved' || week.status === 'partial'
                      ? formatMXN(week.savedAmount)
                      : week.status === 'skipped'
                        ? '$0.00'
                        : formatMXN(summary.weeklyTarget)}
                  </div>
                  <div
                    className={`mt-0.5 text-[11px] ${
                      week.status === 'saved'
                        ? 'text-[var(--signal-safe)]'
                        : week.status === 'partial'
                          ? 'text-[var(--signal-msi)]'
                          : isCurrent
                            ? 'text-[var(--signal-charge)]'
                            : 'text-[var(--ink-3)]'
                    }`}
                  >
                    {statusLabel}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Cuentas centradas en una sola cinta horizontal sin cajas anidadas */}
      <div className="mx-auto max-w-[760px] space-y-3.5 text-center">
        <div className="flex flex-col items-center justify-center gap-2.5">
          <h2 className="text-xs font-medium uppercase tracking-[0.18em] text-[var(--ink-2)]">
            Cuentas
          </h2>

          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={onToggleDiscount}
              className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-3 font-mono-num text-xs transition-colors ${
                state.subscriptionDiscount.enabled
                  ? 'border-[var(--signal-charge)] bg-[var(--signal-charge-soft)] text-[var(--signal-charge)]'
                  : 'border-[var(--line)] text-[var(--ink-2)] hover:text-[var(--ink)]'
              }`}
            >
              {state.subscriptionDiscount.enabled && (
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>−{formatMXN(state.subscriptionDiscount.amount)}</span>
            </button>

            <button
              type="button"
              onClick={onToggleGuardadito}
              className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-3 font-mono-num text-xs transition-colors ${
                state.guardadito.enabled
                  ? 'border-[var(--signal-safe)] bg-[var(--signal-safe-soft)] text-[var(--signal-safe)]'
                  : 'border-[var(--line)] text-[var(--ink-2)] hover:text-[var(--ink)]'
              }`}
            >
              {state.guardadito.enabled && (
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>Guardadito −{formatMXN(state.guardadito.amount)}</span>
            </button>
          </div>
        </div>

        <div className="hairline-y money-sensitive flex flex-wrap items-center justify-center gap-x-5 gap-y-3 py-3.5 text-center font-mono-num text-xs sm:text-sm">
          <div>
            <span className="block text-[10px] uppercase tracking-wider text-[var(--ink-3)]">
              Suscripciones
            </span>
            <span className="font-medium text-[var(--ink)]">
              {formatMXN(summary.subscriptionsNet)}
            </span>
          </div>

          <span className="text-[var(--ink-3)]" aria-hidden="true">+</span>

          <div>
            <span className="block text-[10px] uppercase tracking-wider text-[var(--ink-3)]">
              Meses (MSI)
            </span>
            <span className="font-medium text-[var(--ink)]">
              {formatMXN(summary.installmentsTotal)}
            </span>
          </div>

          <span className="text-[var(--ink-3)]" aria-hidden="true">+</span>

          <div>
            <span className="block text-[10px] uppercase tracking-wider text-[var(--ink-3)]">
              Compras mes
            </span>
            <span className="font-medium text-[var(--ink)]">
              {formatMXN(summary.monthlyPurchasesNet)}
            </span>
          </div>

          {(summary.extraDebtExpenses > 0 || summary.extraDebtIncome > 0) && (
            <>
              <span className="text-[var(--ink-3)]" aria-hidden="true">±</span>
              <div>
                <span className="block text-[10px] uppercase tracking-wider text-[var(--ink-3)]">
                  Extras deuda
                </span>
                <span className="font-medium text-[var(--ink)]">
                  {formatMXN(summary.extraDebtExpenses - summary.extraDebtIncome)}
                </span>
              </div>
            </>
          )}

          <span className="text-[var(--ink-3)]" aria-hidden="true">=</span>

          <div>
            <span className="block text-[10px] uppercase tracking-wider text-[var(--ink-3)]">
              Bruto
            </span>
            <span className="font-medium text-[var(--ink-2)]">
              {formatMXN(summary.totalGrossDebt)}
            </span>
          </div>

          {summary.guardaditoApplied > 0 && (
            <>
              <span className="text-[var(--ink-3)]" aria-hidden="true">−</span>
              <div>
                <span className="block text-[10px] uppercase tracking-wider text-[var(--signal-safe)]">
                  Guardadito
                </span>
                <span className="font-medium text-[var(--signal-safe)]">
                  {formatMXN(summary.guardaditoApplied)}
                </span>
              </div>
            </>
          )}

          <ArrowRight className="h-4 w-4 text-[var(--ink-2)]" aria-hidden="true" />

          <div>
            <span className="block text-[10px] uppercase tracking-wider text-[var(--ink-2)]">
              Por juntar ({state.totalWeeks} sem)
            </span>
            <span className="font-semibold text-[var(--ink)]">
              {formatMXN(summary.netDebtToCover)}
            </span>
          </div>
        </div>
      </div>

      {/* Modal de semana */}
      <Modal
        open={editingWeek !== null}
        onClose={() => setEditingWeek(null)}
        title={editingWeek ? `Gestionar ${editingWeek.label}` : ''}
        subtitle="Registra cuánto pudiste apartar para tus tarjetas en esta semana."
      >
        {editingWeek && (
          <form onSubmit={handleSaveCustomWeek} className="space-y-4">
            <div>
              <label htmlFor="week-amount-input" className="mb-1.5 block text-sm font-medium">
                Monto apartado en {editingWeek.label} (MXN)
              </label>
              <input
                id="week-amount-input"
                type="number"
                step="0.01"
                min="0"
                className="input-ledger font-mono-num"
                value={customAmount}
                onChange={(e) => setCustomAmount(e.target.value)}
                required
              />
              <p className="mt-1.5 text-xs text-[var(--ink-2)]">
                Meta sugerida actual:{' '}
                <span className="font-mono-num font-semibold text-[var(--ink)]">
                  {formatMXN(fairTargetForEditingWeek)}
                </span>
              </p>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="submit"
                className="btn-primary min-h-[44px] rounded-full px-4 text-sm font-medium"
              >
                Guardar monto
              </button>
              <button
                type="button"
                onClick={() => {
                  onRecordWeek(editingWeek.index, 0, 'skipped');
                  onNotify(`${editingWeek.label} marcada como saltada; se recalculó el resto.`);
                  setEditingWeek(null);
                }}
                className="btn-secondary flex min-h-[44px] items-center justify-center gap-1.5 rounded-full px-4 text-sm font-medium"
              >
                <SkipForward className="h-4 w-4" aria-hidden="true" />
                Saltar semana ($0)
              </button>
            </div>

            <div className="hairline-t flex flex-wrap items-center justify-between gap-2 pt-3">
              <button
                type="button"
                onClick={() => {
                  onSelectWeek(editingWeek.index);
                  onNotify(`Semana activa cambiada a ${editingWeek.label}`);
                  setEditingWeek(null);
                }}
                className="text-xs font-medium text-[var(--signal-charge)] hover:underline"
              >
                Marcar {editingWeek.label} como semana actual
              </button>

              <button
                type="button"
                onClick={() => {
                  onRecordWeek(editingWeek.index, 0, 'pending');
                  onNotify(`${editingWeek.label} reiniciada a pendiente`);
                  setEditingWeek(null);
                }}
                className="text-xs text-[var(--ink-2)] hover:underline"
              >
                Reiniciar a pendiente
              </button>
            </div>
          </form>
        )}
      </Modal>
    </section>
  );
}
