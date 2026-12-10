import { useAnimatedNumber } from '../hooks/useAnimatedNumber';

interface MoneyDisplayProps {
  value: number;
  className?: string;
  centsClassName?: string;
  symbolClassName?: string;
  animate?: boolean;
}

export function MoneyDisplay({
  value,
  className = '',
  centsClassName = 'text-[0.58em] opacity-55 font-normal',
  symbolClassName = 'text-[0.55em] opacity-55 font-normal mr-1',
  animate = true,
}: MoneyDisplayProps) {
  const animated = useAnimatedNumber(value);
  const current = animate ? animated : value;
  const safe = Number.isFinite(current) ? current : 0;
  const isNegative = safe < -0.004;
  const abs = Math.abs(safe);

  const formatted = new Intl.NumberFormat('es-MX', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(abs);

  const [integerPart, decimalPart = '00'] = formatted.split('.');

  return (
    <span className={`font-mono-num money-sensitive inline-flex items-baseline ${className}`}>
      {isNegative && <span className="mr-0.5">−</span>}
      <span className={symbolClassName}>$</span>
      <span>{integerPart}</span>
      <span className={centsClassName}>.{decimalPart}</span>
    </span>
  );
}
