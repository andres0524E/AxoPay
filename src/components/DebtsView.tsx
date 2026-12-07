import { useState } from 'react';
import {
  ArrowUpRight,
  Check,
  CheckCircle2,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import type {
  Adjustment,
  AdjustmentKind,
  CardAssignment,
  CardId,
  FinanceState,
  FinanceSummary,
  Installment,
  MonthlyPurchase,
  ServiceBrand,
  Subscription,
} from '../types/finance';
import { formatMXN, formatShortDate, getTodayISO } from '../utils/dates';
import { CardBrandBadge } from './BrandLogos';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { Modal } from './Modal';
import {
  resolveServiceBrand,
  ServiceBrandIcon,
  ServiceBrandPicker,
} from './ServiceLogos';

interface DebtsViewProps {
  state: FinanceState;
  summary: FinanceSummary;
  onToggleDiscount: (enabled?: boolean, amount?: number, label?: string) => void;
  onAddSub: (sub: Omit<Subscription, 'id'>) => void;
  onUpdateSub: (id: string, patch: Partial<Subscription>) => void;
  onDeleteSub: (id: string) => void;
  onAddMsi: (msi: Omit<Installment, 'id'>) => void;
  onUpdateMsi: (id: string, patch: Partial<Installment>) => void;
  onAdvanceMsi: (id: string, delta: 1 | -1) => void;
  onDeleteMsi: (id: string) => void;
  onAddPurchase: (p: Omit<MonthlyPurchase, 'id'>) => void;
  onUpdatePurchase: (id: string, patch: Partial<MonthlyPurchase>) => void;
  onDeletePurchase: (id: string) => void;
  onUpdateGuardadito: (patch: Partial<FinanceState['guardadito']>) => void;
  onAddAdjustment: (adj: Omit<Adjustment, 'id'>) => void;
  onDeleteAdjustment: (id: string) => void;
  onCloseCycle: (options: {
    nextCycleLabel: string;
    nextTotalWeeks?: number;
    resetGuardadito?: boolean;
    resetSubDiscount?: boolean;
    clearMonthlyPurchases?: boolean;
  }) => void;
  onNotify: (msg: string) => void;
}

type PendingDelete =
  | { type: 'sub'; id: string; name: string; detail: string }
  | { type: 'msi'; id: string; name: string; detail: string }
  | { type: 'purchase'; id: string; name: string; detail: string }
  | { type: 'adj'; id: string; name: string; detail: string };

function SegmentedTickMeter({
  current,
  total,
}: {
  current: number;
  total: number;
}) {
  const safeTotal = Math.max(1, Math.min(24, total));
  return (
    <div
      className="flex items-center gap-[3px]"
      aria-label={`${current} de ${total} pagos`}
    >
      {Array.from({ length: safeTotal }, (_, i) => {
        const filled = i < current;
        return (
          <span
            key={i}
            className="h-3 flex-1 rounded-[2px] transition-colors"
            style={{
              backgroundColor: filled ? 'var(--signal-msi)' : 'var(--line)',
            }}
          />
        );
      })}
    </div>
  );
}

export function DebtsView({
  state,
  summary,
  onToggleDiscount,
  onAddSub,
  onUpdateSub,
  onDeleteSub,
  onAddMsi,
  onUpdateMsi,
  onAdvanceMsi,
  onDeleteMsi,
  onAddPurchase,
  onUpdatePurchase,
  onDeletePurchase,
  onUpdateGuardadito,
  onAddAdjustment,
  onDeleteAdjustment,
  onCloseCycle,
  onNotify,
}: DebtsViewProps) {
  const [subModalOpen, setSubModalOpen] = useState(false);
  const [editingSub, setEditingSub] = useState<Subscription | null>(null);
  const [subForm, setSubForm] = useState({
    name: '',
    amount: '',
    card: 'bbva' as CardId,
    chargeDaysText: '',
    brand: 'none' as ServiceBrand,
    note: '',
  });

  const [msiModalOpen, setMsiModalOpen] = useState(false);
  const [editingMsi, setEditingMsi] = useState<Installment | null>(null);
  const [msiForm, setMsiForm] = useState({
    name: '',
    monthlyAmount: '',
    currentPayment: '1',
    totalPayments: '6',
    card: 'nu' as CardId,
    chargeDay: '',
    brand: 'none' as ServiceBrand,
    note: '',
  });

  const [purchaseModalOpen, setPurchaseModalOpen] = useState(false);
  const [editingPurchase, setEditingPurchase] = useState<MonthlyPurchase | null>(null);
  const [purchaseForm, setPurchaseForm] = useState({
    name: '',
    grossAmount: '',
    creditAmount: '0',
    card: 'nu' as CardAssignment,
    dateISO: getTodayISO(),
    brand: 'none' as ServiceBrand,
    note: '',
  });

  const [adjModalOpen, setAdjModalOpen] = useState(false);
  const [adjForm, setAdjForm] = useState({
    title: '',
    amount: '',
    kind: 'income_debt' as AdjustmentKind,
    card: 'shared' as CardAssignment,
    note: '',
  });

  const [discountModalOpen, setDiscountModalOpen] = useState(false);
  const [discountAmountInput, setDiscountAmountInput] = useState(
    String(state.subscriptionDiscount.amount)
  );
  const [discountLabelInput, setDiscountLabelInput] = useState(
    state.subscriptionDiscount.label
  );

  const [guardaditoModalOpen, setGuardaditoModalOpen] = useState(false);
  const [guardaditoAmountInput, setGuardaditoAmountInput] = useState(
    String(state.guardadito.amount)
  );

  const [closeCycleOpen, setCloseCycleOpen] = useState(false);
  const [rolloverForm, setRolloverForm] = useState({
    nextCycleLabel: 'Ciclo Enero – Febrero',
    nextTotalWeeks: String(state.totalWeeks),
    resetGuardadito: true,
    resetSubDiscount: true,
    clearMonthlyPurchases: true,
  });

  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);
  const [showArchivedMsi, setShowArchivedMsi] = useState(false);

  const activeMsi = state.installments.filter((m) => m.active);
  const archivedMsi = state.installments.filter((m) => !m.active);

  const handleConfirmDelete = () => {
    if (!pendingDelete) return;
    if (pendingDelete.type === 'sub') {
      onDeleteSub(pendingDelete.id);
      onNotify(`Suscripción "${pendingDelete.name}" eliminada`);
    } else if (pendingDelete.type === 'msi') {
      onDeleteMsi(pendingDelete.id);
      onNotify(`"${pendingDelete.name}" eliminada`);
    } else if (pendingDelete.type === 'purchase') {
      onDeletePurchase(pendingDelete.id);
      onNotify(`Compra "${pendingDelete.name}" eliminada`);
    } else if (pendingDelete.type === 'adj') {
      onDeleteAdjustment(pendingDelete.id);
      onNotify(`Movimiento "${pendingDelete.name}" eliminado`);
    }
    setPendingDelete(null);
  };

  const openNewSub = () => {
    setEditingSub(null);
    setSubForm({
      name: '',
      amount: '',
      card: 'bbva',
      chargeDaysText: '',
      brand: 'none',
      note: '',
    });
    setSubModalOpen(true);
  };

  const openEditSub = (sub: Subscription) => {
    setEditingSub(sub);
    setSubForm({
      name: sub.name,
      amount: String(sub.amount),
      card: sub.card,
      chargeDaysText: sub.chargeDays.join(', '),
      brand: resolveServiceBrand(sub.name, sub.brand),
      note: sub.note ?? '',
    });
    setSubModalOpen(true);
  };

  const submitSub = (e: React.FormEvent) => {
    e.preventDefault();
    const days = subForm.chargeDaysText
      .split(',')
      .map((s) => parseInt(s.trim(), 10))
      .filter((n) => !Number.isNaN(n) && n >= 1 && n <= 31);
    const payload = {
      name: subForm.name.trim(),
      amount: Math.max(0, parseFloat(subForm.amount) || 0),
      card: subForm.card,
      chargeDays: days,
      brand: subForm.brand,
      note: subForm.note.trim() || undefined,
      active: editingSub ? editingSub.active : true,
    };
    if (editingSub) {
      onUpdateSub(editingSub.id, payload);
      onNotify(`Suscripción "${payload.name}" actualizada`);
    } else {
      onAddSub(payload);
      onNotify(`Suscripción "${payload.name}" agregada`);
    }
    setSubModalOpen(false);
  };

  const openNewMsi = () => {
    setEditingMsi(null);
    setMsiForm({
      name: '',
      monthlyAmount: '',
      currentPayment: '1',
      totalPayments: '6',
      card: 'nu',
      chargeDay: '',
      brand: 'none',
      note: '',
    });
    setMsiModalOpen(true);
  };

  const openEditMsi = (msi: Installment) => {
    setEditingMsi(msi);
    setMsiForm({
      name: msi.name,
      monthlyAmount: String(msi.monthlyAmount),
      currentPayment: String(msi.currentPayment),
      totalPayments: String(msi.totalPayments),
      card: msi.card,
      chargeDay: msi.chargeDay ? String(msi.chargeDay) : '',
      brand: resolveServiceBrand(msi.name, msi.brand),
      note: msi.note ?? '',
    });
    setMsiModalOpen(true);
  };

  const submitMsi = (e: React.FormEvent) => {
    e.preventDefault();
    const total = Math.max(1, parseInt(msiForm.totalPayments, 10) || 1);
    const current = Math.min(total, Math.max(1, parseInt(msiForm.currentPayment, 10) || 1));
    const parsedDay = parseInt(msiForm.chargeDay, 10);
    const payload = {
      name: msiForm.name.trim(),
      monthlyAmount: Math.max(0, parseFloat(msiForm.monthlyAmount) || 0),
      currentPayment: current,
      totalPayments: total,
      card: msiForm.card,
      chargeDay:
        !Number.isNaN(parsedDay) && parsedDay >= 1 && parsedDay <= 31
          ? parsedDay
          : undefined,
      brand: msiForm.brand,
      note: msiForm.note.trim() || undefined,
      active: editingMsi ? editingMsi.active : true,
    };
    if (editingMsi) {
      onUpdateMsi(editingMsi.id, payload);
      onNotify(`Compra a meses "${payload.name}" actualizada`);
    } else {
      onAddMsi(payload);
      onNotify(`Compra a meses "${payload.name}" agregada`);
    }
    setMsiModalOpen(false);
  };

  const openNewPurchase = () => {
    setEditingPurchase(null);
    setPurchaseForm({
      name: '',
      grossAmount: '',
      creditAmount: '0',
      card: 'nu',
      dateISO: getTodayISO(),
      brand: 'none',
      note: '',
    });
    setPurchaseModalOpen(true);
  };

  const openEditPurchase = (p: MonthlyPurchase) => {
    setEditingPurchase(p);
    setPurchaseForm({
      name: p.name,
      grossAmount: String(p.grossAmount),
      creditAmount: String(p.creditAmount),
      card: p.card,
      dateISO: p.dateISO,
      brand: resolveServiceBrand(p.name, p.brand),
      note: p.note ?? '',
    });
    setPurchaseModalOpen(true);
  };

  const submitPurchase = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      name: purchaseForm.name.trim(),
      grossAmount: Math.max(0, parseFloat(purchaseForm.grossAmount) || 0),
      creditAmount: Math.max(0, parseFloat(purchaseForm.creditAmount) || 0),
      card: purchaseForm.card,
      dateISO: purchaseForm.dateISO || getTodayISO(),
      brand: purchaseForm.brand,
      note: purchaseForm.note.trim() || undefined,
    };
    if (editingPurchase) {
      onUpdatePurchase(editingPurchase.id, payload);
      onNotify(`Compra "${payload.name}" actualizada`);
    } else {
      onAddPurchase(payload);
      onNotify(`Compra "${payload.name}" agregada al mes`);
    }
    setPurchaseModalOpen(false);
  };

  const submitAdjustment = (e: React.FormEvent) => {
    e.preventDefault();
    const title = adjForm.title.trim();
    const amount = Math.max(0, parseFloat(adjForm.amount) || 0);
    if (!title || amount <= 0) return;
    onAddAdjustment({
      title,
      amount,
      kind: adjForm.kind,
      card: adjForm.kind === 'expense_debt' ? adjForm.card : undefined,
      dateISO: getTodayISO(),
      note: adjForm.note.trim() || undefined,
    });
    onNotify(`Movimiento "${title}" registrado`);
    setAdjForm({ title: '', amount: '', kind: 'income_debt', card: 'shared', note: '' });
    setAdjModalOpen(false);
  };

  return (
    <div className="space-y-12">
      {/* Cabecera abierta */}
      <div className="hairline-b flex flex-col gap-4 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="font-mono-num text-[11px] uppercase tracking-[0.16em] text-[var(--ink-2)]">
            Libro de compromisos
          </span>
          <h1 className="font-display mt-1 text-3xl font-semibold tracking-tight">
            Deudas del ciclo
          </h1>
          <p className="mt-1 text-sm text-[var(--ink-2)]">
            Suscripciones, mensualidades MSI, compras puntuales, guardadito y ajustes.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setCloseCycleOpen(true)}
          className="btn-primary flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-full px-5 text-sm font-medium"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Cerrar ciclo y avanzar mes
        </button>
      </div>

      {/* 1. Suscripciones fijas */}
      <section aria-labelledby="heading-subs" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="heading-subs" className="font-display text-xl font-semibold">
              Suscripciones fijas
            </h2>
            <p className="text-xs text-[var(--ink-2)]">
              Columna cian = día del mes en que cargan el cobro.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="font-mono-num text-xs text-[var(--ink-2)]">
              Bruto <strong className="text-[var(--ink)]">{formatMXN(summary.subscriptionsGross)}</strong> · Neto{' '}
              <strong className="text-[var(--ink)]">{formatMXN(summary.subscriptionsNet)}</strong>
            </span>
            <button
              type="button"
              onClick={openNewSub}
              className="btn-secondary flex min-h-[40px] items-center gap-1.5 rounded-full px-3.5 text-xs font-medium"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Agregar
            </button>
          </div>
        </div>

        {/* Botón rápido para abonar -500 o no */}
        <div className="hairline-y flex flex-wrap items-center justify-between gap-3 py-3">
          <div className="flex items-center gap-3">
            <span className="font-mono-num text-xs font-medium text-[var(--signal-charge)]">
              −{formatMXN(state.subscriptionDiscount.amount)}
            </span>
            <span className="text-sm font-medium">
              {state.subscriptionDiscount.label}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setDiscountAmountInput(String(state.subscriptionDiscount.amount));
                setDiscountLabelInput(state.subscriptionDiscount.label);
                setDiscountModalOpen(true);
              }}
              aria-label="Editar monto del abono de suscripciones"
              className="btn-secondary flex min-h-[38px] min-w-[38px] items-center justify-center rounded-full"
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onToggleDiscount()}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-3.5 font-mono-num text-xs font-medium transition-colors ${
                state.subscriptionDiscount.enabled
                  ? 'border-[var(--signal-charge)] bg-[var(--signal-charge-soft)] text-[var(--signal-charge)]'
                  : 'border-[var(--line)] text-[var(--ink-2)] hover:text-[var(--ink)]'
              }`}
            >
              {state.subscriptionDiscount.enabled && (
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>
                {state.subscriptionDiscount.enabled
                  ? `−${formatMXN(state.subscriptionDiscount.amount)} aplicado`
                  : `Abonar −${formatMXN(state.subscriptionDiscount.amount)}`}
              </span>
            </button>
          </div>
        </div>

        <div className="divide-fade">
          {state.subscriptions.map((sub) => (
            <div
              key={sub.id}
              className={`flex flex-wrap items-center justify-between gap-3 py-3 transition-opacity ${
                !sub.active ? 'opacity-40' : ''
              }`}
            >
              <div className="flex min-w-0 flex-wrap items-center gap-3">
                <span className="w-16 shrink-0 font-mono-num text-xs font-medium text-[var(--signal-charge)]">
                  {sub.chargeDays.length > 0
                    ? `Día ${sub.chargeDays.join('·')}`
                    : 'Sin día'}
                </span>
                <ServiceBrandIcon brand={sub.brand} name={sub.name} />
                <span className="font-medium text-[var(--ink)]">{sub.name}</span>
                <CardBrandBadge card={sub.card} />
                {sub.note && (
                  <span className="text-xs text-[var(--ink-3)]">· {sub.note}</span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <span className="mr-1 font-mono-num text-sm font-medium">
                  {formatMXN(sub.amount)}
                </span>
                <button
                  type="button"
                  onClick={() => onUpdateSub(sub.id, { active: !sub.active })}
                  className="btn-secondary min-h-[36px] rounded-full px-3 text-xs text-[var(--ink-2)]"
                >
                  {sub.active ? 'Pausar' : 'Activar'}
                </button>
                <button
                  type="button"
                  onClick={() => openEditSub(sub)}
                  aria-label={`Editar ${sub.name}`}
                  className="btn-secondary flex min-h-[36px] min-w-[36px] items-center justify-center rounded-full"
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setPendingDelete({
                      type: 'sub',
                      id: sub.id,
                      name: sub.name,
                      detail: `${formatMXN(sub.amount)} / mes · ${sub.card.toUpperCase()}`,
                    })
                  }
                  aria-label={`Eliminar ${sub.name}`}
                  className="btn-secondary flex min-h-[36px] min-w-[36px] items-center justify-center rounded-full text-[var(--signal-alert)]"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 2. Compras a meses (MSI) */}
      <section aria-labelledby="heading-msi" className="hairline-t space-y-5 pt-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="heading-msi" className="font-display text-xl font-semibold">
              Compras a meses (MSI)
            </h2>
            <p className="text-xs text-[var(--ink-2)]">
              Cada barra vertical representa una mensualidad; al cerrar ciclo avanzan en automático.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="font-mono-num text-xs text-[var(--ink-2)]">
              Total mensual{' '}
              <strong className="text-[var(--ink)]">
                {formatMXN(summary.installmentsTotal)}
              </strong>
            </span>
            <button
              type="button"
              onClick={openNewMsi}
              className="btn-secondary flex min-h-[40px] items-center gap-1.5 rounded-full px-3.5 text-xs font-medium"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Agregar MSI
            </button>
          </div>
        </div>

        <div className="hairline-y grid grid-cols-1 divide-fade md:grid-cols-2">
          {activeMsi.map((msi, idx) => {
            const remainingMonths = Math.max(0, msi.totalPayments - msi.currentPayment);
            return (
              <div
                key={msi.id}
                className={`flex flex-col justify-between gap-4 py-5 md:px-5 ${
                  idx % 2 === 0 ? 'md:pl-0' : 'lg-hairline-l md:pr-0'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      {msi.chargeDay && (
                        <span className="font-mono-num text-xs text-[var(--signal-charge)]">
                          Día {msi.chargeDay}
                        </span>
                      )}
                      <span className="font-mono-num text-xs font-semibold text-[var(--signal-msi)]">
                        {msi.currentPayment}/{msi.totalPayments}
                      </span>
                      <CardBrandBadge card={msi.card} />
                    </div>
                    <div className="flex items-center gap-2.5">
                      <ServiceBrandIcon brand={msi.brand} name={msi.name} />
                      <h3 className="text-base font-medium">{msi.name}</h3>
                    </div>
                    {msi.note && (
                      <p className="text-xs text-[var(--ink-2)]">{msi.note}</p>
                    )}
                  </div>

                  <div className="text-right">
                    <div className="font-mono-num text-base font-semibold">
                      {formatMXN(msi.monthlyAmount)}
                    </div>
                    <div className="font-mono-num text-[11px] text-[var(--ink-2)]">
                      {remainingMonths === 0
                        ? 'Último pago'
                        : `Faltan ${remainingMonths}`}
                    </div>
                  </div>
                </div>

                <SegmentedTickMeter
                  current={msi.currentPayment}
                  total={msi.totalPayments}
                />

                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onAdvanceMsi(msi.id, -1)}
                      disabled={msi.currentPayment <= 1}
                      className="btn-secondary min-h-[36px] rounded-full px-3 text-xs disabled:opacity-35"
                    >
                      −1
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onAdvanceMsi(msi.id, 1);
                        onNotify(
                          msi.currentPayment >= msi.totalPayments
                            ? `"${msi.name}" liquidado`
                            : `"${msi.name}" avanzó a ${msi.currentPayment + 1}/${msi.totalPayments}`
                        );
                      }}
                      className="btn-secondary min-h-[36px] rounded-full px-3.5 text-xs font-medium"
                    >
                      {msi.currentPayment >= msi.totalPayments
                        ? 'Liquidar'
                        : '+1 pago'}
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditMsi(msi)}
                      aria-label={`Editar ${msi.name}`}
                      className="btn-secondary flex min-h-[36px] min-w-[36px] items-center justify-center rounded-full"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setPendingDelete({
                          type: 'msi',
                          id: msi.id,
                          name: msi.name,
                          detail: `${formatMXN(msi.monthlyAmount)}/mes · Pago ${msi.currentPayment}/${msi.totalPayments}`,
                        })
                      }
                      aria-label={`Eliminar ${msi.name}`}
                      className="btn-secondary flex min-h-[36px] min-w-[36px] items-center justify-center rounded-full text-[var(--signal-alert)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {archivedMsi.length > 0 && (
          <div>
            <button
              type="button"
              onClick={() => setShowArchivedMsi((v) => !v)}
              className="text-xs font-medium text-[var(--ink-2)] hover:text-[var(--ink)]"
            >
              {showArchivedMsi
                ? 'Ocultar compras liquidadas'
                : `Ver compras liquidadas (${archivedMsi.length})`}
            </button>
            {showArchivedMsi && (
              <div className="hairline-y mt-3 divide-fade">
                {archivedMsi.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between py-2.5 text-xs"
                  >
                    <span className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-[var(--signal-safe)]" aria-hidden="true" />
                      <strong>{m.name}</strong> ({m.totalPayments}/{m.totalPayments})
                    </span>
                    <button
                      type="button"
                      onClick={() => onUpdateMsi(m.id, { active: true })}
                      className="text-[var(--signal-charge)] hover:underline"
                    >
                      Reactivar
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* 3. Compras del mes + Guardadito y Extras */}
      <div className="hairline-t grid grid-cols-1 gap-10 pt-8 lg:grid-cols-2 lg:gap-0">
        {/* Compras de este mes */}
        <section aria-labelledby="heading-purchases" className="space-y-4 lg:pr-8">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 id="heading-purchases" className="font-display text-xl font-semibold">
                Compras de este mes
              </h2>
              <p className="text-xs text-[var(--ink-2)]">
                Regalos o compras puntuales al corriente menos reembolsos/descuentos.
              </p>
            </div>
            <button
              type="button"
              onClick={openNewPurchase}
              className="btn-secondary flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full px-3.5 text-xs font-medium"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Agregar
            </button>
          </div>

          <div className="hairline-t divide-fade">
            {state.monthlyPurchases.length === 0 ? (
              <p className="py-6 text-center text-xs text-[var(--ink-3)]">
                Sin compras puntuales en este ciclo.
              </p>
            ) : (
              state.monthlyPurchases.map((p) => {
                const net = Math.max(0, p.grossAmount - p.creditAmount);
                return (
                  <div
                    key={p.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <ServiceBrandIcon brand={p.brand} name={p.name} size="sm" />
                        <span className="font-medium">{p.name}</span>
                        <CardBrandBadge card={p.card} />
                      </div>
                      <p className="font-mono-num text-xs text-[var(--ink-2)]">
                        {formatMXN(p.grossAmount)}
                        {p.creditAmount > 0 && ` − ${formatMXN(p.creditAmount)}`} ·{' '}
                        {formatShortDate(p.dateISO)}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="mr-1 font-mono-num text-sm font-semibold">
                        {formatMXN(net)}
                      </span>
                      <button
                        type="button"
                        onClick={() => openEditPurchase(p)}
                        aria-label={`Editar ${p.name}`}
                        className="btn-secondary flex min-h-[36px] min-w-[36px] items-center justify-center rounded-full"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setPendingDelete({
                            type: 'purchase',
                            id: p.id,
                            name: p.name,
                            detail: `Neto: ${formatMXN(net)}`,
                          })
                        }
                        aria-label={`Eliminar ${p.name}`}
                        className="btn-secondary flex min-h-[36px] min-w-[36px] items-center justify-center rounded-full text-[var(--signal-alert)]"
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

        {/* Guardadito e ingresos/gastos extra */}
        <section
          aria-labelledby="heading-extras"
          className="hairline-t lg-hairline-l space-y-4 pt-8 lg:pt-0 lg:pl-8"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 id="heading-extras" className="font-display text-xl font-semibold">
                Guardadito y extras
              </h2>
              <p className="text-xs text-[var(--ink-2)]">
                Aplica tu guardadito cuando exista y registra ingresos o gastos extra.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAdjModalOpen(true)}
              className="btn-secondary flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full px-3.5 text-xs font-medium"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Extra
            </button>
          </div>

          <div className="hairline-y flex flex-wrap items-center justify-between gap-3 py-3.5">
            <div>
              <div className="text-xs text-[var(--ink-2)]">{state.guardadito.label}</div>
              <div className="font-mono-num text-lg font-semibold text-[var(--signal-safe)]">
                {formatMXN(state.guardadito.amount)}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setGuardaditoAmountInput(String(state.guardadito.amount));
                  setGuardaditoModalOpen(true);
                }}
                aria-label="Editar monto del guardadito"
                className="btn-secondary flex min-h-[38px] min-w-[38px] items-center justify-center rounded-full"
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateGuardadito({ enabled: !state.guardadito.enabled })
                }
                className={`min-h-[38px] rounded-full border px-3.5 font-mono-num text-xs font-medium transition-colors ${
                  state.guardadito.enabled
                    ? 'border-[var(--signal-safe)] bg-[var(--signal-safe-soft)] text-[var(--signal-safe)]'
                    : 'border-[var(--line)] text-[var(--ink-2)]'
                }`}
              >
                {state.guardadito.enabled ? 'Aplicado' : 'No usar'}
              </button>
            </div>
          </div>

          <div className="divide-fade">
            {state.adjustments.length === 0 ? (
              <p className="py-6 text-center text-xs text-[var(--ink-3)]">
                Sin movimientos extra en este ciclo.
              </p>
            ) : (
              state.adjustments.map((adj) => {
                const badgeText =
                  adj.kind === 'income_debt'
                    ? 'Abono a deuda'
                    : adj.kind === 'income_free'
                      ? 'Ingreso libre'
                      : 'Gasto a deuda';
                const tone =
                  adj.kind === 'expense_debt'
                    ? 'text-[var(--signal-alert)]'
                    : 'text-[var(--signal-safe)]';
                return (
                  <div
                    key={adj.id}
                    className="flex items-center justify-between gap-2 py-3"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-sm font-medium">{adj.title}</span>
                        <span className={`font-mono-num text-[11px] ${tone}`}>
                          {badgeText}
                        </span>
                      </div>
                      <span className="font-mono-num text-xs text-[var(--ink-3)]">
                        {formatShortDate(adj.dateISO)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono-num text-sm font-medium">
                        {adj.kind === 'expense_debt' ? '+' : '−'}
                        {formatMXN(adj.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setPendingDelete({
                            type: 'adj',
                            id: adj.id,
                            name: adj.title,
                            detail: `${badgeText} · ${formatMXN(adj.amount)}`,
                          })
                        }
                        aria-label={`Eliminar ${adj.title}`}
                        className="btn-secondary flex min-h-[36px] min-w-[36px] items-center justify-center rounded-full text-[var(--signal-alert)]"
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
      </div>

      {/* Confirmación de borrado */}
      <ConfirmDeleteModal
        open={pendingDelete !== null}
        itemName={pendingDelete?.name ?? ''}
        itemDetail={pendingDelete?.detail}
        onCancel={() => setPendingDelete(null)}
        onConfirm={handleConfirmDelete}
      />

      {/* Modales CRUD */}
      <Modal
        open={subModalOpen}
        onClose={() => setSubModalOpen(false)}
        title={editingSub ? 'Editar suscripción' : 'Nueva suscripción'}
      >
        <form onSubmit={submitSub} className="space-y-4">
          <div>
            <label htmlFor="sub-name" className="mb-1 block text-sm font-medium">
              Nombre
            </label>
            <input
              id="sub-name"
              className="input-ledger"
              value={subForm.name}
              onChange={(e) => setSubForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="Ej. Netflix"
              required
            />
          </div>
          <ServiceBrandPicker
            value={subForm.brand}
            onChange={(brand) => setSubForm((f) => ({ ...f, brand }))}
          />
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="sub-amount" className="mb-1 block text-sm font-medium">
                Monto mensual (MXN)
              </label>
              <input
                id="sub-amount"
                type="number"
                step="0.01"
                min="0"
                className="input-ledger font-mono-num"
                value={subForm.amount}
                onChange={(e) => setSubForm((f) => ({ ...f, amount: e.target.value }))}
                required
              />
            </div>
            <div>
              <label htmlFor="sub-card" className="mb-1 block text-sm font-medium">
                Tarjeta
              </label>
              <select
                id="sub-card"
                className="input-ledger"
                value={subForm.card}
                onChange={(e) => setSubForm((f) => ({ ...f, card: e.target.value as CardId }))}
              >
                <option value="bbva">BBVA</option>
                <option value="nu">Nu</option>
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="sub-days" className="mb-1 block text-sm font-medium">
              Días de cobro (separados por coma, opcional)
            </label>
            <input
              id="sub-days"
              className="input-ledger font-mono-num"
              value={subForm.chargeDaysText}
              onChange={(e) => setSubForm((f) => ({ ...f, chargeDaysText: e.target.value }))}
              placeholder="Ej. 24, 25"
            />
          </div>
          <div>
            <label htmlFor="sub-note" className="mb-1 block text-sm font-medium">
              Nota (opcional)
            </label>
            <input
              id="sub-note"
              className="input-ledger"
              value={subForm.note}
              onChange={(e) => setSubForm((f) => ({ ...f, note: e.target.value }))}
              placeholder="Ej. 17 + 17"
            />
          </div>
          <button type="submit" className="btn-primary min-h-[44px] w-full rounded-full text-sm font-medium">
            {editingSub ? 'Guardar cambios' : 'Agregar suscripción'}
          </button>
        </form>
      </Modal>

      <Modal
        open={msiModalOpen}
        onClose={() => setMsiModalOpen(false)}
        title={editingMsi ? 'Editar compra a meses' : 'Nueva compra a meses (MSI)'}
      >
        <form onSubmit={submitMsi} className="space-y-4">
          <div>
            <label htmlFor="msi-name" className="mb-1 block text-sm font-medium">
              Concepto
            </label>
            <input
              id="msi-name"
              className="input-ledger"
              value={msiForm.name}
              onChange={(e) => setMsiForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="Ej. Gears E-Day / Steam"
              required
            />
          </div>
          <ServiceBrandPicker
            value={msiForm.brand}
            onChange={(brand) => setMsiForm((f) => ({ ...f, brand }))}
          />
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="msi-amount" className="mb-1 block text-sm font-medium">
                Mensualidad (MXN)
              </label>
              <input
                id="msi-amount"
                type="number"
                step="0.01"
                min="0"
                className="input-ledger font-mono-num"
                value={msiForm.monthlyAmount}
                onChange={(e) => setMsiForm((f) => ({ ...f, monthlyAmount: e.target.value }))}
                required
              />
            </div>
            <div>
              <label htmlFor="msi-card" className="mb-1 block text-sm font-medium">
                Tarjeta
              </label>
              <select
                id="msi-card"
                className="input-ledger"
                value={msiForm.card}
                onChange={(e) => setMsiForm((f) => ({ ...f, card: e.target.value as CardId }))}
              >
                <option value="nu">Nu</option>
                <option value="bbva">BBVA</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="msi-cur" className="mb-1 block text-sm font-medium">
                Pago actual
              </label>
              <input
                id="msi-cur"
                type="number"
                min="1"
                className="input-ledger font-mono-num"
                value={msiForm.currentPayment}
                onChange={(e) => setMsiForm((f) => ({ ...f, currentPayment: e.target.value }))}
                required
              />
            </div>
            <div>
              <label htmlFor="msi-tot" className="mb-1 block text-sm font-medium">
                Total meses
              </label>
              <input
                id="msi-tot"
                type="number"
                min="1"
                className="input-ledger font-mono-num"
                value={msiForm.totalPayments}
                onChange={(e) => setMsiForm((f) => ({ ...f, totalPayments: e.target.value }))}
                required
              />
            </div>
            <div>
              <label htmlFor="msi-day" className="mb-1 block text-sm font-medium">
                Día (opc.)
              </label>
              <input
                id="msi-day"
                type="number"
                min="1"
                max="31"
                className="input-ledger font-mono-num"
                value={msiForm.chargeDay}
                onChange={(e) => setMsiForm((f) => ({ ...f, chargeDay: e.target.value }))}
              />
            </div>
          </div>
          <div>
            <label htmlFor="msi-note" className="mb-1 block text-sm font-medium">
              Nota (opcional)
            </label>
            <input
              id="msi-note"
              className="input-ledger"
              value={msiForm.note}
              onChange={(e) => setMsiForm((f) => ({ ...f, note: e.target.value }))}
            />
          </div>
          <button type="submit" className="btn-primary min-h-[44px] w-full rounded-full text-sm font-medium">
            {editingMsi ? 'Guardar cambios' : 'Agregar compra a meses'}
          </button>
        </form>
      </Modal>

      <Modal
        open={purchaseModalOpen}
        onClose={() => setPurchaseModalOpen(false)}
        title={editingPurchase ? 'Editar compra del mes' : 'Nueva compra del mes'}
      >
        <form onSubmit={submitPurchase} className="space-y-4">
          <div>
            <label htmlFor="pur-name" className="mb-1 block text-sm font-medium">
              Concepto
            </label>
            <input
              id="pur-name"
              className="input-ledger"
              value={purchaseForm.name}
              onChange={(e) => setPurchaseForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="Ej. Juego en Steam / Regalos"
              required
            />
          </div>
          <ServiceBrandPicker
            value={purchaseForm.brand}
            onChange={(brand) => setPurchaseForm((f) => ({ ...f, brand }))}
          />
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="pur-gross" className="mb-1 block text-sm font-medium">
                Monto total (MXN)
              </label>
              <input
                id="pur-gross"
                type="number"
                step="0.01"
                min="0"
                className="input-ledger font-mono-num"
                value={purchaseForm.grossAmount}
                onChange={(e) => setPurchaseForm((f) => ({ ...f, grossAmount: e.target.value }))}
                required
              />
            </div>
            <div>
              <label htmlFor="pur-credit" className="mb-1 block text-sm font-medium">
                Descuento / Abono
              </label>
              <input
                id="pur-credit"
                type="number"
                step="0.01"
                min="0"
                className="input-ledger font-mono-num"
                value={purchaseForm.creditAmount}
                onChange={(e) => setPurchaseForm((f) => ({ ...f, creditAmount: e.target.value }))}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="pur-card" className="mb-1 block text-sm font-medium">
                Tarjeta
              </label>
              <select
                id="pur-card"
                className="input-ledger"
                value={purchaseForm.card}
                onChange={(e) => setPurchaseForm((f) => ({ ...f, card: e.target.value as CardAssignment }))}
              >
                <option value="nu">Nu</option>
                <option value="bbva">BBVA</option>
                <option value="shared">Compartida / Sin asignar</option>
              </select>
            </div>
            <div>
              <label htmlFor="pur-date" className="mb-1 block text-sm font-medium">
                Fecha
              </label>
              <input
                id="pur-date"
                type="date"
                className="input-ledger font-mono-num"
                value={purchaseForm.dateISO}
                onChange={(e) => setPurchaseForm((f) => ({ ...f, dateISO: e.target.value }))}
              />
            </div>
          </div>
          <button type="submit" className="btn-primary min-h-[44px] w-full rounded-full text-sm font-medium">
            {editingPurchase ? 'Guardar cambios' : 'Agregar compra'}
          </button>
        </form>
      </Modal>

      <Modal
        open={adjModalOpen}
        onClose={() => setAdjModalOpen(false)}
        title="Registrar ingreso o gasto extra"
        subtitle="Elige si el dinero reduce tus deudas, suma a tu libre semanal o agrega un gasto al mes."
      >
        <form onSubmit={submitAdjustment} className="space-y-4">
          <div>
            <label htmlFor="adj-kind" className="mb-1 block text-sm font-medium">
              Tipo de movimiento
            </label>
            <select
              id="adj-kind"
              className="input-ledger"
              value={adjForm.kind}
              onChange={(e) => setAdjForm((f) => ({ ...f, kind: e.target.value as AdjustmentKind }))}
            >
              <option value="income_debt">Ingreso extra para bajar deuda</option>
              <option value="income_free">Ingreso extra libre para esta semana</option>
              <option value="expense_debt">Gasto extra cargado a deuda del mes</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="adj-title" className="mb-1 block text-sm font-medium">
                Concepto
              </label>
              <input
                id="adj-title"
                className="input-ledger"
                value={adjForm.title}
                onChange={(e) => setAdjForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="Ej. Venta / Bono"
                required
              />
            </div>
            <div>
              <label htmlFor="adj-amount" className="mb-1 block text-sm font-medium">
                Monto (MXN)
              </label>
              <input
                id="adj-amount"
                type="number"
                step="0.01"
                min="0.01"
                className="input-ledger font-mono-num"
                value={adjForm.amount}
                onChange={(e) => setAdjForm((f) => ({ ...f, amount: e.target.value }))}
                required
              />
            </div>
          </div>
          {adjForm.kind === 'expense_debt' && (
            <div>
              <label htmlFor="adj-card" className="mb-1 block text-sm font-medium">
                Tarjeta
              </label>
              <select
                id="adj-card"
                className="input-ledger"
                value={adjForm.card}
                onChange={(e) => setAdjForm((f) => ({ ...f, card: e.target.value as CardAssignment }))}
              >
                <option value="nu">Nu</option>
                <option value="bbva">BBVA</option>
                <option value="shared">Sin asignar</option>
              </select>
            </div>
          )}
          <button type="submit" className="btn-primary min-h-[44px] w-full rounded-full text-sm font-medium">
            Registrar movimiento
          </button>
        </form>
      </Modal>

      <Modal
        open={discountModalOpen}
        onClose={() => setDiscountModalOpen(false)}
        title="Editar abono a suscripciones"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onToggleDiscount(
              state.subscriptionDiscount.enabled,
              parseFloat(discountAmountInput) || 0,
              discountLabelInput.trim() || 'Abono de $500'
            );
            onNotify('Abono a suscripciones actualizado');
            setDiscountModalOpen(false);
          }}
          className="space-y-4"
        >
          <div>
            <label htmlFor="disc-label" className="mb-1 block text-sm font-medium">
              Etiqueta
            </label>
            <input
              id="disc-label"
              className="input-ledger"
              value={discountLabelInput}
              onChange={(e) => setDiscountLabelInput(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="disc-amount" className="mb-1 block text-sm font-medium">
              Monto (MXN)
            </label>
            <input
              id="disc-amount"
              type="number"
              step="0.01"
              min="0"
              className="input-ledger font-mono-num"
              value={discountAmountInput}
              onChange={(e) => setDiscountAmountInput(e.target.value)}
              required
            />
          </div>
          <button type="submit" className="btn-primary min-h-[44px] w-full rounded-full text-sm font-medium">
            Guardar monto
          </button>
        </form>
      </Modal>

      <Modal
        open={guardaditoModalOpen}
        onClose={() => setGuardaditoModalOpen(false)}
        title="Editar guardadito"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onUpdateGuardadito({ amount: parseFloat(guardaditoAmountInput) || 0 });
            onNotify('Guardadito actualizado');
            setGuardaditoModalOpen(false);
          }}
          className="space-y-4"
        >
          <div>
            <label htmlFor="guard-amount" className="mb-1 block text-sm font-medium">
              Monto disponible en guardadito (MXN)
            </label>
            <input
              id="guard-amount"
              type="number"
              step="0.01"
              min="0"
              className="input-ledger font-mono-num"
              value={guardaditoAmountInput}
              onChange={(e) => setGuardaditoAmountInput(e.target.value)}
              required
            />
          </div>
          <button type="submit" className="btn-primary min-h-[44px] w-full rounded-full text-sm font-medium">
            Guardar guardadito
          </button>
        </form>
      </Modal>

      <Modal
        open={closeCycleOpen}
        onClose={() => setCloseCycleOpen(false)}
        title="Cerrar ciclo y avanzar al siguiente mes"
        subtitle="Se archivará este ciclo en tu historial y tus compras a meses (MSI) avanzarán +1 pago."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onCloseCycle({
              nextCycleLabel: rolloverForm.nextCycleLabel,
              nextTotalWeeks: parseInt(rolloverForm.nextTotalWeeks, 10) || 4,
              resetGuardadito: rolloverForm.resetGuardadito,
              resetSubDiscount: rolloverForm.resetSubDiscount,
              clearMonthlyPurchases: rolloverForm.clearMonthlyPurchases,
            });
            onNotify(`Ciclo cerrado. ¡Bienvenido a ${rolloverForm.nextCycleLabel}!`);
            setCloseCycleOpen(false);
          }}
          className="space-y-4"
        >
          <div className="hairline-y divide-fade py-2 text-xs">
            <div className="flex items-center gap-1.5 pb-2 font-medium text-[var(--signal-msi)]">
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              Vista previa de compras a meses:
            </div>
            {activeMsi.map((m) => (
              <div key={m.id} className="flex justify-between py-1.5 font-mono-num">
                <span>{m.name}</span>
                <span>
                  {m.currentPayment >= m.totalPayments
                    ? `${m.currentPayment}/${m.totalPayments} → Liquidada`
                    : `${m.currentPayment}/${m.totalPayments} → ${m.currentPayment + 1}/${m.totalPayments}`}
                </span>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="next-cycle-label" className="mb-1 block text-sm font-medium">
                Nombre del nuevo ciclo
              </label>
              <input
                id="next-cycle-label"
                className="input-ledger"
                value={rolloverForm.nextCycleLabel}
                onChange={(e) =>
                  setRolloverForm((f) => ({ ...f, nextCycleLabel: e.target.value }))
                }
                required
              />
            </div>
            <div>
              <label htmlFor="next-cycle-weeks" className="mb-1 block text-sm font-medium">
                Semanas del nuevo ciclo
              </label>
              <input
                id="next-cycle-weeks"
                type="number"
                min="1"
                max="12"
                className="input-ledger font-mono-num"
                value={rolloverForm.nextTotalWeeks}
                onChange={(e) =>
                  setRolloverForm((f) => ({ ...f, nextTotalWeeks: e.target.value }))
                }
                required
              />
            </div>
          </div>

          <div className="space-y-2 text-sm">
            <label className="flex items-center gap-2.5">
              <input
                type="checkbox"
                checked={rolloverForm.clearMonthlyPurchases}
                onChange={(e) =>
                  setRolloverForm((f) => ({
                    ...f,
                    clearMonthlyPurchases: e.target.checked,
                  }))
                }
                className="h-4 w-4"
              />
              Limpiar compras puntuales del mes (ej. Navidad)
            </label>
            <label className="flex items-center gap-2.5">
              <input
                type="checkbox"
                checked={rolloverForm.resetGuardadito}
                onChange={(e) =>
                  setRolloverForm((f) => ({ ...f, resetGuardadito: e.target.checked }))
                }
                className="h-4 w-4"
              />
              Reiniciar guardadito a $0 (ya no siempre existe)
            </label>
            <label className="flex items-center gap-2.5">
              <input
                type="checkbox"
                checked={rolloverForm.resetSubDiscount}
                onChange={(e) =>
                  setRolloverForm((f) => ({
                    ...f,
                    resetSubDiscount: e.target.checked,
                  }))
                }
                className="h-4 w-4"
              />
              Desactivar abono −$500 de suscripciones para el nuevo mes
            </label>
          </div>

          <button type="submit" className="btn-primary min-h-[44px] w-full rounded-full text-sm font-medium">
            Confirmar cierre de ciclo
          </button>
        </form>
      </Modal>
    </div>
  );
}
