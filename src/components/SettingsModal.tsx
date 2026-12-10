import { useRef, useState } from 'react';
import { Cloud, Download, History, RotateCcw, Upload } from 'lucide-react';
import type { CardConfig, CardId, FinanceState } from '../types/finance';
import { formatMXN, formatShortDate } from '../utils/dates';
import { BbvaLogo, NuLogo } from './BrandLogos';
import { Modal } from './Modal';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  state: FinanceState;
  theme: 'light' | 'dark';
  cloudUserEmail?: string;
  onToggleTheme: () => void;
  onOpenCloudSync: () => void;
  onUpdateCycleSettings: (patch: {
    cycleLabel?: string;
    weeklyIncome?: number;
    totalWeeks?: number;
    currentWeekIndex?: number;
  }) => void;
  onUpdateCard: (cardId: CardId, patch: Partial<CardConfig>) => void;
  onExportJSON: () => string;
  onImportJSON: (raw: string) => { ok: boolean; error?: string };
  onResetToSeed: () => void;
  onNotify: (msg: string) => void;
}

export function SettingsModal({
  open,
  onClose,
  state,
  theme,
  cloudUserEmail,
  onToggleTheme,
  onOpenCloudSync,
  onUpdateCycleSettings,
  onUpdateCard,
  onExportJSON,
  onImportJSON,
  onResetToSeed,
  onNotify,
}: SettingsModalProps) {
  const [cycleLabel, setCycleLabel] = useState(state.cycleLabel);
  const [weeklyIncome, setWeeklyIncome] = useState(String(state.weeklyIncome));
  const [totalWeeks, setTotalWeeks] = useState(String(state.totalWeeks));
  const [currentWeek, setCurrentWeek] = useState(String(state.currentWeekIndex + 1));

  const [bbvaCutoff, setBbvaCutoff] = useState(String(state.cards.bbva.cutoffDay));
  const [bbvaPayment, setBbvaPayment] = useState(String(state.cards.bbva.paymentDay));
  const [nuCutoff, setNuCutoff] = useState(String(state.cards.nu.cutoffDay));
  const [nuPayment, setNuPayment] = useState(String(state.cards.nu.paymentDay));

  const [confirmReset, setConfirmReset] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    const weeksNum = Math.max(1, Math.min(12, parseInt(totalWeeks, 10) || 5));
    const weekIdx = Math.max(
      0,
      Math.min(weeksNum - 1, (parseInt(currentWeek, 10) || 1) - 1)
    );
    onUpdateCycleSettings({
      cycleLabel: cycleLabel.trim() || state.cycleLabel,
      weeklyIncome: Math.max(0, parseFloat(weeklyIncome) || 0),
      totalWeeks: weeksNum,
      currentWeekIndex: weekIdx,
    });
    onUpdateCard('bbva', {
      cutoffDay: parseInt(bbvaCutoff, 10) || 24,
      paymentDay: parseInt(bbvaPayment, 10) || 14,
    });
    onUpdateCard('nu', {
      cutoffDay: parseInt(nuCutoff, 10) || 28,
      paymentDay: parseInt(nuPayment, 10) || 8,
    });
    onNotify('Configuración guardada');
    onClose();
  };

  const handleDownloadBackup = () => {
    const json = onExportJSON();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `axopay-respaldo-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('Respaldo JSON descargado');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = onImportJSON(String(reader.result ?? ''));
      if (res.ok) {
        setImportError(null);
        onNotify('Respaldo restaurado correctamente');
        onClose();
      } else {
        setImportError(res.error ?? 'Error al importar');
      }
    };
    reader.readAsText(file);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Configuración y respaldos"
      subtitle="Ajusta tu ingreso semanal, semanas del ciclo, fechas de tarjetas o exporta tus datos."
      maxWidthClass="max-w-xl"
    >
      <div className="space-y-6">
        <form onSubmit={handleSaveSettings} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="cfg-cycle" className="mb-1 block text-xs font-medium text-[var(--ink-2)]">
                Nombre del ciclo
              </label>
              <input
                id="cfg-cycle"
                className="input-ledger"
                value={cycleLabel}
                onChange={(e) => setCycleLabel(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="cfg-income" className="mb-1 block text-xs font-medium text-[var(--ink-2)]">
                Ingreso semanal base (MXN)
              </label>
              <input
                id="cfg-income"
                type="number"
                step="0.01"
                min="0"
                className="input-ledger font-mono-num"
                value={weeklyIncome}
                onChange={(e) => setWeeklyIncome(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="cfg-weeks" className="mb-1 block text-xs font-medium text-[var(--ink-2)]">
                Semanas del ciclo
              </label>
              <input
                id="cfg-weeks"
                type="number"
                min="1"
                max="12"
                className="input-ledger font-mono-num"
                value={totalWeeks}
                onChange={(e) => setTotalWeeks(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="cfg-cur-week" className="mb-1 block text-xs font-medium text-[var(--ink-2)]">
                Semana actual (1–{totalWeeks || 5})
              </label>
              <input
                id="cfg-cur-week"
                type="number"
                min="1"
                max="12"
                className="input-ledger font-mono-num"
                value={currentWeek}
                onChange={(e) => setCurrentWeek(e.target.value)}
              />
            </div>
          </div>

          <div className="hairline-y grid grid-cols-2 gap-4 py-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-[var(--brand-bbva-ink)]">
                <BbvaLogo className="h-3 w-auto" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="bbva-cut" className="block text-[11px] text-[var(--ink-2)]">
                    Corte
                  </label>
                  <input
                    id="bbva-cut"
                    type="number"
                    min="1"
                    max="31"
                    className="input-ledger font-mono-num"
                    value={bbvaCutoff}
                    onChange={(e) => setBbvaCutoff(e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor="bbva-pay" className="block text-[11px] text-[var(--ink-2)]">
                    Pago
                  </label>
                  <input
                    id="bbva-pay"
                    type="number"
                    min="1"
                    max="31"
                    className="input-ledger font-mono-num"
                    value={bbvaPayment}
                    onChange={(e) => setBbvaPayment(e.target.value)}
                  />
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-2 text-[var(--brand-nu-ink)]">
                <NuLogo className="h-3.5 w-auto" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="nu-cut" className="block text-[11px] text-[var(--ink-2)]">
                    Corte
                  </label>
                  <input
                    id="nu-cut"
                    type="number"
                    min="1"
                    max="31"
                    className="input-ledger font-mono-num"
                    value={nuCutoff}
                    onChange={(e) => setNuCutoff(e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor="nu-pay" className="block text-[11px] text-[var(--ink-2)]">
                    Pago
                  </label>
                  <input
                    id="nu-pay"
                    type="number"
                    min="1"
                    max="31"
                    className="input-ledger font-mono-num"
                    value={nuPayment}
                    onChange={(e) => setNuPayment(e.target.value)}
                  />
                </div>
              </div>
            </div>
          </div>

          <button type="submit" className="btn-primary min-h-[44px] w-full rounded-full text-sm font-medium">
            Guardar ajustes
          </button>
        </form>

        {/* Tema visual (también accesible en móvil) */}
        <div className="hairline-t flex items-center justify-between gap-3 pt-4 sm:hidden">
          <span className="text-sm font-medium">Apariencia</span>
          <button
            type="button"
            onClick={onToggleTheme}
            className="btn-secondary min-h-[40px] rounded-full px-4 text-xs font-medium"
          >
            {theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
          </button>
        </div>

        {/* Base de datos en la nube (Supabase) */}
        <div className="hairline-t space-y-2.5 pt-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-medium">Sincronización en la nube</h3>
              <p className="text-xs text-[var(--ink-2)]">
                {cloudUserEmail
                  ? `Conectado como ${cloudUserEmail}`
                  : 'Conecta Supabase para sincronizar tu iPhone y PC en tiempo real.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenCloudSync();
              }}
              className="btn-secondary flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full px-3.5 text-xs font-medium"
            >
              <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{cloudUserEmail ? 'Gestionar' : 'Conectar'}</span>
            </button>
          </div>
        </div>

        {/* Respaldo JSON */}
        <div className="hairline-t space-y-3 pt-4">
          <h3 className="text-sm font-medium">Respaldo portátil (JSON)</h3>
          <p className="text-xs text-[var(--ink-2)]">
            Tus datos viven en este navegador. Exporta un JSON para respaldar o pasarlos a otro dispositivo.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleDownloadBackup}
              className="btn-secondary flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full px-3 text-xs font-medium"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Exportar JSON
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="btn-secondary flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full px-3 text-xs font-medium"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              Importar JSON
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              className="hidden"
              onChange={handleFileChange}
            />
          </div>
          {importError && (
            <p className="text-xs font-medium text-[var(--signal-alert)]">
              {importError}
            </p>
          )}
        </div>

        {/* Historial */}
        {state.history.length > 0 && (
          <div className="hairline-t space-y-2 pt-4">
            <h3 className="flex items-center gap-1.5 text-sm font-medium">
              <History className="h-4 w-4 text-[var(--ink-2)]" aria-hidden="true" />
              Historial de ciclos ({state.history.length})
            </h3>
            <div className="divide-fade max-h-40 overflow-y-auto">
              {state.history.map((h) => (
                <div key={h.id} className="py-2 text-xs">
                  <div className="flex justify-between font-medium">
                    <span>{h.label}</span>
                    <span className="font-mono-num text-[var(--ink-2)]">
                      {formatShortDate(h.closedAtISO)}
                    </span>
                  </div>
                  <div className="mt-0.5 font-mono-num text-[var(--ink-2)]">
                    Deuda: {formatMXN(h.totalGrossDebt)} · Apartado:{' '}
                    {formatMXN(h.totalSaved)} · Efectivo: {formatMXN(h.totalCashSpent)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Restaurar */}
        <div className="hairline-t pt-4">
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="flex min-h-[40px] items-center gap-1.5 text-xs font-medium text-[var(--signal-alert)] hover:underline"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Restaurar datos iniciales de la nota
            </button>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--signal-alert)] bg-[var(--signal-alert-soft)] p-3 text-xs">
              <span className="font-medium text-[var(--signal-alert)]">
                ¿Seguro? Se perderán tus cambios actuales.
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="btn-secondary min-h-[36px] rounded-full px-3"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onResetToSeed();
                    setConfirmReset(false);
                    onNotify('Datos restaurados a la libreta inicial');
                    onClose();
                  }}
                  className="btn-primary min-h-[36px] rounded-full px-3 font-medium"
                >
                  Sí, restaurar
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
