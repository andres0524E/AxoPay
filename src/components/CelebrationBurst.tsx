import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

interface CelebrationBurstProps {
  triggerKey: number;
}

const PARTICLES = Array.from({ length: 14 }, (_, idx) => {
  const angle = (idx / 14) * Math.PI * 2;
  const dist = 46 + (idx % 3) * 20;
  const bx = Math.round(Math.cos(angle) * dist);
  const by = Math.round(Math.sin(angle) * dist) - 18;
  const colors = ['#56D4E0', '#6EE7B7', '#F59E42', '#A855F7'];
  return {
    id: idx,
    bx: `${bx}px`,
    by: `${by}px`,
    color: colors[idx % colors.length],
    size: idx % 2 === 0 ? 7 : 5,
  };
});

export function CelebrationBurst({ triggerKey }: CelebrationBurstProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (triggerKey <= 0) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    setVisible(true);
    const timer = window.setTimeout(() => setVisible(false), 740);
    return () => window.clearTimeout(timer);
  }, [triggerKey]);

  if (!visible) return null;

  return createPortal(
    <div
      key={triggerKey}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[60] flex items-center justify-center"
    >
      <div className="relative">
        {PARTICLES.map((p) => (
          <span
            key={p.id}
            className="burst-particle absolute rounded-full"
            style={
              {
                width: p.size,
                height: p.size,
                backgroundColor: p.color,
                boxShadow: `0 0 8px ${p.color}`,
                '--bx': p.bx,
                '--by': p.by,
              } as React.CSSProperties
            }
          />
        ))}
      </div>
    </div>,
    document.body
  );
}
