import { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import type {
  CardAssignment,
  CardId,
  Installment,
  MonthlyPurchase,
  ServiceBrand,
} from '../types/finance';
import { formatMXN, getTodayISO } from '../utils/dates';
import { BbvaLogo, NuLogo } from './BrandLogos';
import { Modal } from './Modal';
import { ServiceBrandPicker } from './ServiceLogos';

export type CardExpenseMode = 'single' | 'msi';

interface CardExpenseModalProps {
  open: boolean;
  initialMode?: CardExpenseMode;
  onClose: () => void;
  onAddPurchase: (item: Omit<MonthlyPurchase, 'id'>) => void;
  onAddMsi: (item: Omit<Installment, 'id'>) => void;
  onNotify: (msg: string) => void;
}

const MSI_PLAZO_PRESETS = [3, 6, 9, 12, 18];

export function CardExpenseModal({
  open,
  initialMode = 'single',
  onClose,
  onAddPurchase,
  onAddMsi,
  onNotify,
}: CardExpenseModalProps) {
  const [mode, setMode] = useState<CardExpenseMode>(initialMode);
  const [name, setName] = useState('');
  const [card, setCard] = useState<CardAssignment>('nu');
  const [brand, setBrand] = useState<ServiceBrand>('none');
  const [note, setNote] = useState('');

  // Campos para "En esta mensualidad"
  const [grossAmount, setGrossAmount] = useState('');
  const [creditAmount, setCreditAmount] = useState('0');
  const [dateISO, setDateISO] = useState(getTodayISO());

  // Campos para "A meses (MSI)"
  const [amountInputType, setAmountInputType] = useState<'monthly' | 'total'>('total');
  const [msiInputAmount, setMsiInputAmount] = useState('');
  const [totalPayments, setTotalPayments] = useState('6');
  const [currentPayment, setCurrentPayment] = useState('1');
  const [chargeDay, setChargeDay] = useState('');

  useEffect(() => {
    if (!open) return;
    setMode(initialMode);
    setName('');
    setCard('nu');
    setBrand('none');
    setNote('');
    setGrossAmount('');
    setCreditAmount('0');
    setDateISO(getTodayISO());
    setAmountInputType('total');
    setMsiInputAmount('');
    setTotalPayments('6');
    setCurrentPayment('1');
    setChargeDay('');
  }, [open, initialMode]);

  const parsedMonths = Math.max(1, parseInt(totalPayments, 10) || 1);
  const parsedMsiRaw = Math.max(0, parseFloat(msiInputAmount) || 0);
  const computedMonthly =
    amountInputType === 'total' ? parsedMsiRaw / parsedMonths : parsedMsiRaw;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) return;

    if (mode === 'single') {
      const gross = Math.max(0, parseFloat(grossAmount) || 0);
      if (gross <= 0) return;
      onAddPurchase({
        name: cleanName,
        grossAmount: gross,
        creditAmount: Math.max(0, parseFloat(creditAmount) || 0),
        card,
        dateISO: dateISO || getTodayISO(),
        brand,
        note: note.trim() || undefined,
      });
      onNotify(`Gasto "${cleanName}" agregado a esta mensualidad`);
      onClose();
      return;
    }

    // Modo MSI (solo BBVA o Nu)
    const msiCard: CardId = card === 'bbva' ? 'bbva' : 'nu';
    const monthly = Math.round(computedMonthly * 100) / 100;
    if (monthly <= 0) return;
    const current = Math.min(
      parsedMonths,
      Math.max(1, parseInt(currentPayment, 10) || 1)
    );
    const parsedDay = parseInt(chargeDay, 10);

    onAddMsi({
      name: cleanName,
      monthlyAmount: monthly,
      currentPayment: current,
      totalPayments: parsedMonths,
      card: msiCard,
      chargeDay:
        !Number.isNaN(parsedDay) && parsedDay >= 1 && parsedDay <= 31
          ? parsedDay
          : undefined,
      brand,
      note: note.trim() || undefined,
      active: true,
    });
    onNotify(`"${cleanName}" (${current}/${parsedMonths}) agregado a MSI`);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Agregar gasto con tarjeta"
      subtitle="Elige tu tarjeta y si entra completo en esta mensualidad o dividido a meses (MSI)."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Selector de modalidad: Esta mensualidad vs A meses (MSI) */}
        <div className="grid grid-cols-2 gap-1.5 rounded-full border border-[var(--line)] bg-[var(--bg)] p-1">
          <button
            type="button"
            onClick={() => setMode('single')}
            className={`min-h-[40px] rounded-full px-3 text-xs font-medium transition-colors ${
              mode === 'single'
                ? 'bg-[var(--cta-bg)] text-[var(--cta-ink)]'
                : 'text-[var(--ink-2)] hover:text-[var(--ink)]'
            }`}
          >
            En esta mensualidad
          </button>
          <button
            type="button"
            onClick={() => setMode('msi')}
            className={`min-h-[40px] rounded-full px-3 text-xs font-medium transition-colors ${
              mode === 'msi'
                ? 'bg-[var(--cta-bg)] text-[var(--cta-ink)]'
                : 'text-[var(--ink-2)] hover:text-[var(--ink)]'
            }`}
          >
            A meses (MSI)
          </button>
        </div>

        {/* Selector visual de tarjeta */}
        <div>
          <span className="mb-1.5 block text-xs font-medium text-[var(--ink-2)]">
            Tarjeta
          </span>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setCard('nu')}
              className={`flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-full border px-4 text-xs font-medium transition-colors ${
                card === 'nu'
                  ? 'border-[#820AD1] bg-[var(--brand-nu-soft)] text-[var(--brand-nu-ink)]'
                  : 'border-[var(--line)] text-[var(--ink-2)]'
              }`}
            >
              <NuLogo className="h-3.5 w-auto" />
            </button>

            <button
              type="button"
              onClick={() => setCard('bbva')}
              className={`flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-full border px-4 text-xs font-medium transition-colors ${
                card === 'bbva'
                  ? 'border-[#004481] bg-[var(--brand-bbva-soft)] text-[var(--brand-bbva-ink)]'
                  : 'border-[var(--line)] text-[var(--ink-2)]'
              }`}
            >
              <BbvaLogo className="h-3 w-auto" />
            </button>

            {mode === 'single' && (
              <button
                type="button"
                onClick={() => setCard('shared')}
                className={`flex min-h-[42px] items-center justify-center rounded-full border px-3.5 text-xs font-medium transition-colors ${
                  card === 'shared'
                    ? 'border-[var(--cta-bg)] bg-[var(--cta-bg)] text-[var(--cta-ink)]'
                    : 'border-[var(--line)] text-[var(--ink-2)]'
                }`}
              >
                Ambas
              </button>
            )}
          </div>
        </div>

        {/* Concepto */}
        <div>
          <label htmlFor="ce-name" className="mb-1 block text-xs font-medium text-[var(--ink-2)]">
            Concepto
          </label>
          <input
            id="ce-name"
            className="input-ledger"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={
              mode === 'msi'
                ? 'Ej. Gears E-Day / Steam / Monitor'
                : 'Ej. Juego en Steam / Cena / Regalo'
            }
            autoFocus
            required
          />
        </div>

        <ServiceBrandPicker value={brand} onChange={setBrand} />

        {mode === 'single' ? (
          <>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="ce-gross" className="mb-1 block text-xs font-medium text-[var(--ink-2)]">
                  Monto (MXN)
                </label>
                <input
                  id="ce-gross"
                  type="number"
                  step="0.01"
                  min="0.01"
                  className="input-ledger font-mono-num"
                  value={grossAmount}
                  onChange={(e) => setGrossAmount(e.target.value)}
                  placeholder="0.00"
                  required
                />
              </div>
              <div>
                <label htmlFor="ce-credit" className="mb-1 block text-xs font-medium text-[var(--ink-2)]">
                  Descuento / Abono
                </label>
                <input
                  id="ce-credit"
                  type="number"
                  step="0.01"
                  min="0"
                  className="input-ledger font-mono-num"
                  value={creditAmount}
                  onChange={(e) => setCreditAmount(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label htmlFor="ce-date" className="mb-1 block text-xs font-medium text-[var(--ink-2)]">
                Fecha
              </label>
              <input
                id="ce-date"
                type="date"
                className="input-ledger font-mono-num"
                value={dateISO}
                onChange={(e) => setDateISO(e.target.value)}
              />
            </div>
          </>
        ) : (
          <>
            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="font-medium text-[var(--ink-2)]">
                  ¿Cómo quieres ingresar el monto?
                </span>
                <div className="flex gap-1.5 font-mono-num">
                  <button
                    type="button"
                    onClick={() => setAmountInputType('total')}
                    className={`rounded-full px-2.5 py-0.5 text-[11px] ${
                      amountInputType === 'total'
                        ? 'bg-[var(--bg-hover)] text-[var(--ink)]'
                        : 'text-[var(--ink-3)]'
                    }`}
                  >
                    Total compra
                  </button>
                  <button
                    type="button"
                    onClick={() => setAmountInputType('monthly')}
                    className={`rounded-full px-2.5 py-0.5 text-[11px] ${
                      amountInputType === 'monthly'
                        ? 'bg-[var(--bg-hover)] text-[var(--ink)]'
                        : 'text-[var(--ink-3)]'
                    }`}
                  >
                    Mensualidad
                  </button>
                </div>
              </div>
              <input
                id="ce-msi-amount"
                type="number"
                step="0.01"
                min="0.01"
                className="input-ledger font-mono-num"
                value={msiInputAmount}
                onChange={(e) => setMsiInputAmount(e.target.value)}
                placeholder={
                  amountInputType === 'total' ? 'Monto total de la compra' : 'Pago por mes'
                }
                required
              />
              {parsedMsiRaw > 0 && (
                <p className="mt-1 font-mono-num text-xs text-[var(--signal-msi)]">
                  Mensualidad calculada: {formatMXN(computedMonthly)} / mes × {parsedMonths} meses
                </p>
              )}
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-medium text-[var(--ink-2)]">
                Plazo (meses)
              </span>
              <div className="flex flex-wrap gap-1.5">
                {MSI_PLAZO_PRESETS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setTotalPayments(String(m))}
                    className={`min-h-[36px] rounded-full border px-3 font-mono-num text-xs ${
                      parsedMonths === m
                        ? 'border-[var(--cta-bg)] bg-[var(--cta-bg)] text-[var(--cta-ink)]'
                        : 'border-[var(--line)] text-[var(--ink-2)]'
                    }`}
                  >
                    {m}m
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label htmlFor="ce-cur-pay" className="mb-1 block text-xs font-medium text-[var(--ink-2)]">
                  Pago actual
                </label>
                <input
                  id="ce-cur-pay"
                  type="number"
                  min="1"
                  className="input-ledger font-mono-num"
                  value={currentPayment}
                  onChange={(e) => setCurrentPayment(e.target.value)}
                  required
                />
              </div>
              <div>
                <label htmlFor="ce-tot-pay" className="mb-1 block text-xs font-medium text-[var(--ink-2)]">
                  Total meses
                </label>
                <input
                  id="ce-tot-pay"
                  type="number"
                  min="1"
                  className="input-ledger font-mono-num"
                  value={totalPayments}
                  onChange={(e) => setTotalPayments(e.target.value)}
                  required
                />
              </div>
              <div>
                <label htmlFor="ce-day" className="mb-1 block text-xs font-medium text-[var(--ink-2)]">
                  Día (opc.)
                </label>
                <input
                  id="ce-day"
                  type="number"
                  min="1"
                  max="31"
                  className="input-ledger font-mono-num"
                  value={chargeDay}
                  onChange={(e) => setChargeDay(e.target.value)}
                />
              </div>
            </div>
          </>
        )}

        <button
          type="submit"
          className="btn-primary flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full text-sm font-medium"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          {mode === 'single' ? 'Agregar a esta mensualidad' : 'Agregar compra a meses'}
        </button>
      </form>
    </Modal>
  );
}
