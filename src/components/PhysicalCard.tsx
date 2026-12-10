import type { MouseEvent } from 'react';
import type { CardConfig } from '../types/finance';
import { BbvaLogo, NuLogo } from './BrandLogos';
import { MoneyDisplay } from './MoneyDisplay';

interface PhysicalCardProps {
  card: CardConfig;
  total: number;
}

function EmvChip() {
  return (
    <svg
      width="34"
      height="25"
      viewBox="0 0 34 25"
      fill="none"
      aria-hidden="true"
      className="opacity-90"
    >
      <rect
        x="0.75"
        y="0.75"
        width="32.5"
        height="23.5"
        rx="4.25"
        fill="url(#chipGrad)"
        stroke="rgba(255,255,255,0.35)"
        strokeWidth="1"
      />
      <path
        d="M11 1V24M23 1V24M1 9H11M1 16H11M23 9H33M23 16H33"
        stroke="rgba(20, 20, 24, 0.35)"
        strokeWidth="0.9"
      />
      <defs>
        <linearGradient id="chipGrad" x1="0" y1="0" x2="34" y2="25" gradientUnits="userSpaceOnUse">
          <stop stopColor="#F5E6B8" />
          <stop offset="0.5" stopColor="#D6B970" />
          <stop offset="1" stopColor="#A88B44" />
        </linearGradient>
      </defs>
    </svg>
  );
}

function ContactlessMark() {
  return (
    <svg
      width="15"
      height="17"
      viewBox="0 0 16 18"
      fill="none"
      aria-hidden="true"
      className="text-white/65"
    >
      <path
        d="M3.5 6.5C4.8 7.9 4.8 10.1 3.5 11.5M6.5 4.3C8.8 6.9 8.8 11.1 6.5 13.7M9.6 2C13 5.9 13 12.1 9.6 16"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function PhysicalCard({ card, total }: PhysicalCardProps) {
  const isBbva = card.id === 'bbva';

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const x = px * 100;
    const y = py * 100;
    const rotY = (px - 0.5) * 7;
    const rotX = (0.5 - py) * 7;
    e.currentTarget.style.setProperty('--mx', `${x.toFixed(1)}%`);
    e.currentTarget.style.setProperty('--my', `${y.toFixed(1)}%`);
    e.currentTarget.style.setProperty('--rx', `${rotX.toFixed(2)}deg`);
    e.currentTarget.style.setProperty('--ry', `${rotY.toFixed(2)}deg`);
  };

  const handleMouseLeave = (e: MouseEvent<HTMLDivElement>) => {
    e.currentTarget.style.setProperty('--rx', '0deg');
    e.currentTarget.style.setProperty('--ry', '0deg');
  };

  const bgGradient = isBbva
    ? 'linear-gradient(135deg, #071E3D 0%, #004481 55%, #0B5CA8 100%)'
    : 'linear-gradient(135deg, #3D0566 0%, #6E07B3 48%, #820AD1 100%)';

  const cutoffStr = String(card.cutoffDay).padStart(2, '0');
  const paymentStr = String(card.paymentDay).padStart(2, '0');

  return (
    <div
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className="physical-card flex aspect-[1.586/1] w-full max-w-[348px] flex-col justify-between rounded-[20px] p-5 text-white shadow-lg sm:p-6"
      style={{
        background: bgGradient,
        boxShadow: isBbva
          ? '0 20px 38px -18px rgba(0, 68, 129, 0.58), inset 0 1px 0 rgba(255,255,255,0.2)'
          : '0 20px 38px -18px rgba(130, 10, 209, 0.58), inset 0 1px 0 rgba(255,255,255,0.2)',
      }}
    >
      {/* Refracción geométrica sutil */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-16 -right-12 h-44 w-44 rounded-full opacity-20 blur-2xl"
        style={{
          background: isBbva ? '#56D4E0' : '#E0A8FF',
        }}
      />

      {/* Fila superior: Logo oficial + Contactless */}
      <div className="relative flex items-center justify-between gap-3">
        {isBbva ? (
          <BbvaLogo className="h-4 w-auto text-white" />
        ) : (
          <NuLogo className="h-5 w-auto text-white" />
        )}
        <ContactlessMark />
      </div>

      {/* Fila media: Chip + Saldo del ciclo */}
      <div className="relative flex items-end justify-between gap-3">
        <EmvChip />
        <div className="text-right">
          <span className="block font-mono-num text-[10px] uppercase tracking-[0.18em] text-white/65">
            Total asignado
          </span>
          <MoneyDisplay
            value={total}
            className="text-xl font-semibold tracking-tight text-white sm:text-2xl"
            symbolClassName="text-[0.65em] text-white/70 mr-0.5 font-normal"
            centsClassName="text-[0.65em] text-white/70 font-normal"
          />
        </div>
      </div>

      {/* Fila inferior grabada: Corte y Pago */}
      <div className="relative flex items-center justify-between border-t border-white/15 pt-2.5 font-mono-num text-[11px] tracking-[0.12em] text-white/85">
        <span>CORTE · DÍA {cutoffStr}</span>
        <span>PAGO · DÍA {paymentStr}</span>
      </div>
    </div>
  );
}
