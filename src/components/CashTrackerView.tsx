import { useState } from 'react';
import {
  Bus,
  Coffee,
  HeartPulse,
  Home,
  Package,
  Plus,
  ShieldCheck,
  Sparkles,
  Table2,
  Trash2,
  Utensils,
} from 'lucide-react';
import { CASH_CATEGORIES } from '../data/seed';
import type {
  CashCategory,
  CashExpense,
  FinanceState,
  FinanceSummary,
} from '../types/finance';
import { formatMXN, formatShortDate, getTodayISO } from '../utils/dates';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { MoneyDisplay } from './MoneyDisplay';

interface CashTrackerViewProps {
  state: FinanceState;
  summary: FinanceSummary;
  onAddCash: (expense: Omit<CashExpense, 'id'>) => void;
  onDeleteCash: (id: string) => void;
  onNotify: (msg: string) => void;
}

const CATEGORY_ICONS: Record<CashCategory, typeof Utensils> = {
  Comida: Utensils,
  Transporte: Bus,
  Antojos: Coffee,
  Salidas: Sparkles,
  Hogar: Home,
  Salud: HeartPulse,
  Otros: Package,
};

export function CashTrackerView({
  state,
  summary,
  onAddCash,
  onDeleteCash,
  onNotify,
}: CashTrackerViewProps) {
  const [concept, setConcept] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<CashCategory>('Comida');
  const [weekFilter, setWeekFilter] = useState<'all' | number>('all');
  const [showTableView, setShowTableView] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<CashExpense | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = parseFloat(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) return;

    const finalConcept = concept.trim() || category;
    onAddCash({
      concept: finalConcept,
      amount: numericAmount,
      category,
      dateISO: getTodayISO(),
      weekIndex: state.currentWeekIndex,
    });
    onNotify(`Gasto en efectivo guardado: ${finalConcept} (${formatMXN(numericAmount)})`);
    setConcept('');
    setAmount('');
  };

  const filteredExpenses =
    weekFilter === 'all'
      ? state.cashExpenses
      : state.cashExpenses.filter((e) => e.weekIndex === weekFilter);

  const freeUsedPct =
    summary.thisWeekFreeBeforeCash > 0
      ? Math.min(
          100,
          Math.round((summary.thisWeekCashSpent / summary.thisWeekFreeBeforeCash) * 100)
        )
      : summary.thisWeekCashSpent > 0
        ? 100
        : 0;

  return (
    <div className="space-y-10">
      {/* Cabecera abierta */}
      <div className="hairline-b flex flex-col gap-5 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <span className="inline-flex items-center gap-1.5 font-mono-num text-[11px] uppercase tracking-[0.16em] text-[var(--signal-charge)]">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Aislado de tarjetas y deudas
          </span>
          <h1 className="font-display text-3xl font-semibold tracking-tight">
            Control de efectivo
          </h1>
          <p className="max-w-xl text-sm text-[var(--ink-2)]">
            Solo descuenta de tu dinero libre semanal para saber en qué gastas día a día, sin mover un peso de tus apartados de BBVA o Nu.
          </p>
        </div>

        <div className="shrink-0 sm:text-right">
          <div className="font-mono-num text-[11px] uppercase tracking-[0.14em] text-[var(--ink-2)]">
            Libre restante · Sem {state.currentWeekIndex + 1}
          </div>
          <MoneyDisplay
            value={summary.thisWeekRemainingFree}
            className={`mt-0.5 text-3xl font-semibold ${
              summary.thisWeekRemainingFree < 0
                ? 'text-[var(--signal-alert)]'
                : 'text-[var(--signal-safe)]'
            }`}
          />
        </div>
      </div>

      {/* Captura + desglose */}
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-0">
        <form
          onSubmit={handleSubmit}
          className="space-y-5 lg:col-span-7 lg:pr-10"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold">
              Registrar gasto rápido
            </h2>
            <span className="font-mono-num text-xs text-[var(--ink-2)]">
              Semana {state.currentWeekIndex + 1}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="cash-amount" className="mb-1 block text-xs font-medium text-[var(--ink-2)]">
                Monto (MXN)
              </label>
              <input
                id="cash-amount"
                type="number"
                step="0.01"
                min="0.01"
                className="input-ledger font-mono-num text-lg font-semibold"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                required
              />
            </div>
            <div>
              <label htmlFor="cash-concept" className="mb-1 block text-xs font-medium text-[var(--ink-2)]">
                ¿En qué? (opcional)
              </label>
              <input
                id="cash-concept"
                className="input-ledger"
                value={concept}
                onChange={(e) => setConcept(e.target.value)}
                placeholder={`Ej. ${category}`}
              />
            </div>
          </div>

          <div>
            <span className="mb-2 block text-xs font-medium text-[var(--ink-2)]">
              Categoría
            </span>
            <div className="flex flex-wrap gap-2">
              {CASH_CATEGORIES.map((cat) => {
                const Icon = CATEGORY_ICONS[cat];
                const selected = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`flex min-h-[42px] items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium transition-colors ${
                      selected
                        ? 'border-[var(--cta-bg)] bg-[var(--cta-bg)] text-[var(--cta-ink)]'
                        : 'border-[var(--line)] text-[var(--ink-2)] hover:text-[var(--ink)]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{cat}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            className="btn-primary flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full text-sm font-medium sm:w-auto sm:px-6"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Anotar gasto
          </button>
        </form>

        {/* Desglose semanal y categorías */}
        <section className="hairline-t lg-hairline-l space-y-5 pt-8 lg:col-span-5 lg:pt-0 lg:pl-10">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-semibold">
              Ritmo y categorías
            </h2>
            <button
              type="button"
              onClick={() => setShowTableView((v) => !v)}
              className="btn-secondary flex min-h-[36px] items-center gap-1.5 rounded-full px-3 text-xs"
            >
              <Table2 className="h-3.5 w-3.5" aria-hidden="true" />
              {showTableView ? 'Barras' : 'Tabla'}
            </button>
          </div>

          <div className="hairline-y space-y-2 py-3.5">
            <div className="flex justify-between text-xs">
              <span className="text-[var(--ink-2)]">Uso del libre semanal</span>
              <span className="font-mono-num font-medium">{freeUsedPct}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--line)]">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${freeUsedPct}%`,
                  backgroundColor:
                    summary.thisWeekRemainingFree < 0
                      ? 'var(--signal-alert)'
                      : 'var(--signal-safe)',
                }}
              />
            </div>
            <div className="flex justify-between font-mono-num text-[11px] text-[var(--ink-2)]">
              <span>Semana: {formatMXN(summary.thisWeekCashSpent)}</span>
              <span>Total mes: {formatMXN(summary.totalCashSpentCycle)}</span>
            </div>
          </div>

          <div className="space-y-3">
            {summary.cashByCategory.length === 0 ? (
              <p className="py-4 text-center text-xs text-[var(--ink-3)]">
                Aún no hay gastos en efectivo este mes.
              </p>
            ) : showTableView ? (
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="hairline-b text-[var(--ink-2)]">
                    <th className="py-1.5 font-medium">Categoría</th>
                    <th className="py-1.5 text-right font-medium">Monto</th>
                    <th className="py-1.5 text-right font-medium">%</th>
                  </tr>
                </thead>
                <tbody className="divide-fade font-mono-num">
                  {summary.cashByCategory.map((item) => (
                    <tr key={item.category}>
                      <td className="py-2 font-sans font-medium">{item.category}</td>
                      <td className="py-2 text-right">{formatMXN(item.total)}</td>
                      <td className="py-2 text-right">{item.percent.toFixed(0)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              summary.cashByCategory.map((item) => (
                <div key={item.category} className="space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <span className="font-medium">{item.category}</span>
                    <span className="font-mono-num text-[var(--ink-2)]">
                      <strong className="text-[var(--ink)]">{formatMXN(item.total)}</strong> ({item.percent.toFixed(0)}%)
                    </span>
                  </div>
                  <div className="h-1 w-full overflow-hidden rounded-full bg-[var(--line)]">
                    <div
                      className="h-full rounded-full bg-[var(--signal-charge)]"
                      style={{ width: `${item.percent}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Bitácora de efectivo */}
      <section className="hairline-t space-y-4 pt-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-lg font-semibold">
            Bitácora ({filteredExpenses.length})
          </h2>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setWeekFilter('all')}
              className={`min-h-[34px] rounded-full border px-3 text-xs font-medium ${
                weekFilter === 'all'
                  ? 'border-[var(--cta-bg)] bg-[var(--cta-bg)] text-[var(--cta-ink)]'
                  : 'border-[var(--line)] text-[var(--ink-2)]'
              }`}
            >
              Todo el mes
            </button>
            {state.weeks.map((w) => (
              <button
                key={w.index}
                type="button"
                onClick={() => setWeekFilter(w.index)}
                className={`min-h-[34px] rounded-full border px-3 text-xs font-medium ${
                  weekFilter === w.index
                    ? 'border-[var(--cta-bg)] bg-[var(--cta-bg)] text-[var(--cta-ink)]'
                    : 'border-[var(--line)] text-[var(--ink-2)]'
                }`}
              >
                {w.label}
              </button>
            ))}
          </div>
        </div>

        <div className="hairline-t divide-fade">
          {filteredExpenses.length === 0 ? (
            <p className="py-8 text-center text-sm text-[var(--ink-3)]">
              No hay movimientos en este filtro.
            </p>
          ) : (
            filteredExpenses.map((exp) => {
              const Icon = CATEGORY_ICONS[exp.category];
              return (
                <div
                  key={exp.id}
                  className="flex items-center justify-between gap-2.5 py-3"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <Icon className="h-4 w-4 shrink-0 text-[var(--ink-2)]" aria-hidden="true" />
                    <div className="min-w-0">
                      <div className="truncate font-medium">{exp.concept}</div>
                      <div className="font-mono-num text-xs text-[var(--ink-2)]">
                        {exp.category} · Sem {exp.weekIndex + 1} ·{' '}
                        {formatShortDate(exp.dateISO)}
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <span className="money-sensitive whitespace-nowrap font-mono-num text-sm font-medium tabular-nums">
                      {formatMXN(exp.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setPendingDelete(exp)}
                      aria-label={`Eliminar gasto ${exp.concept}`}
                      className="btn-secondary flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--signal-alert)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      <ConfirmDeleteModal
        open={pendingDelete !== null}
        itemName={pendingDelete?.concept ?? ''}
        itemDetail={
          pendingDelete
            ? `${pendingDelete.category} · ${formatMXN(pendingDelete.amount)}`
            : undefined
        }
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (!pendingDelete) return;
          onDeleteCash(pendingDelete.id);
          onNotify(`Eliminado: ${pendingDelete.concept}`);
          setPendingDelete(null);
        }}
      />
    </div>
  );
}
