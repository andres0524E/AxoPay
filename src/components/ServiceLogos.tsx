import type { ServiceBrand } from '../types/finance';

interface IconProps {
  className?: string;
}

export function NetflixLogo({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" role="img" aria-label="Netflix" className={className}>
      <path d="m5.398 0 8.348 23.602c2.346.059 4.856.398 4.856.398L10.113 0H5.398zm8.489 0v9.172l4.715 13.33V0h-4.715zM5.398 1.5V24c1.873-.225 2.81-.312 4.715-.398V14.83L5.398 1.5z" />
    </svg>
  );
}

export function GeminiLogo({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" role="img" aria-label="Google Gemini" className={className}>
      <path d="M11.04 19.32Q12 21.51 12 24q0-2.49.93-4.68.96-2.19 2.58-3.81t3.81-2.55Q21.51 12 24 12q-2.49 0-4.68-.93a12.3 12.3 0 0 1-3.81-2.58 12.3 12.3 0 0 1-2.58-3.81Q12 2.49 12 0q0 2.49-.96 4.68-.93 2.19-2.55 3.81a12.3 12.3 0 0 1-3.81 2.58Q2.49 12 0 12q2.49 0 4.68.96 2.19.93 3.81 2.55t2.55 3.81" />
    </svg>
  );
}

export function AttLogo({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" role="img" aria-label="AT&T" className={className}>
      <path d="M4.584 21.438a12.077 12.077 0 0 0 7.349 2.495 12 12 0 0 0 7.887-2.967c-.944.607-3.64 2.023-7.887 2.023-3.708 0-6.068-.81-7.349-1.55m8.158.606c2.966 0 6.202-.809 8.09-2.427.539-.405 1.01-1.011 1.483-1.753.27-.472.539-1.011.741-1.483-1.82 2.63-7.011 4.315-12.404 4.315-3.776 0-7.888-1.214-9.506-3.573 1.483 3.236 6 4.92 11.596 4.92m-3.236-5.257C3.37 16.787.472 13.955 0 12c0 .674.067 1.483.202 2.09.068.27.27.674.607 1.079 1.483 1.55 5.191 3.707 11.595 3.707 8.697 0 10.72-2.898 11.124-3.842.27-.674.472-1.888.472-2.967v-.674c-.607 2.292-8.022 5.394-14.494 5.394m-8.427-9.91C.742 7.55.337 8.763.202 9.37c-.067.27 0 .404.068.607.741 1.55 4.45 4.044 13.078 4.044 5.259 0 9.371-1.28 10.045-3.64.135-.404.135-.876 0-1.483-.202-.674-.472-1.483-.809-2.09.068 3.101-8.562 5.124-12.944 5.124-4.719 0-8.696-1.888-8.696-4.248.067-.337.135-.606.135-.809M19.82 3.034c.068.067.068.135.068.27 0 1.348-4.045 3.64-10.517 3.64-4.787 0-5.663-1.753-5.663-2.9 0-.404.135-.808.472-1.213-.607.607-1.146 1.147-1.686 1.82-.202.27-.337.54-.337.675 0 2.36 5.865 3.977 11.259 3.977 5.797 0 8.427-1.887 8.427-3.573 0-.606-.203-.943-.81-1.618a17.301 17.301 0 0 0-1.213-1.078m-1.753-1.281A11.794 11.794 0 0 0 11.933.067C9.64.067 7.55.674 5.73 1.82c-.539.27-.876.54-.876.877 0 1.01 2.36 2.09 6.54 2.09 4.112 0 7.348-1.214 7.348-2.36.067-.202-.203-.405-.675-.674" />
    </svg>
  );
}

export function AppleMusicLogo({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" role="img" aria-label="Apple Music" className={className}>
      <path d="M23.994 6.124a9.23 9.23 0 00-.24-2.19c-.317-1.31-1.062-2.31-2.18-3.043a5.022 5.022 0 00-1.877-.726 10.496 10.496 0 00-1.564-.15c-.04-.003-.083-.01-.124-.013H5.986c-.152.01-.303.017-.455.026-.747.043-1.49.123-2.193.4-1.336.53-2.3 1.452-2.865 2.78-.192.448-.292.925-.363 1.408-.056.392-.088.785-.1 1.18 0 .032-.007.062-.01.093v12.223c.01.14.017.283.027.424.05.815.154 1.624.497 2.373.65 1.42 1.738 2.353 3.234 2.801.42.127.856.187 1.293.228.555.053 1.11.06 1.667.06h11.03a12.5 12.5 0 001.57-.1c.822-.106 1.596-.35 2.295-.81a5.046 5.046 0 001.88-2.207c.186-.42.293-.87.37-1.324.113-.675.138-1.358.137-2.04-.002-3.8 0-7.595-.003-11.393zm-6.423 3.99v5.712c0 .417-.058.827-.244 1.206-.29.59-.76.962-1.388 1.14-.35.1-.706.157-1.07.173-.95.045-1.773-.6-1.943-1.536a1.88 1.88 0 011.038-2.022c.323-.16.67-.25 1.018-.324.378-.082.758-.153 1.134-.24.274-.063.457-.23.51-.516a.904.904 0 00.02-.193c0-1.815 0-3.63-.002-5.443a.725.725 0 00-.026-.185c-.04-.15-.15-.243-.304-.234-.16.01-.318.035-.475.066-.76.15-1.52.303-2.28.456l-2.325.47-1.374.278c-.016.003-.032.01-.048.013-.277.077-.377.203-.39.49-.002.042 0 .086 0 .13-.002 2.602 0 5.204-.003 7.805 0 .42-.047.836-.215 1.227-.278.64-.77 1.04-1.434 1.233-.35.1-.71.16-1.075.172-.96.036-1.755-.6-1.92-1.544-.14-.812.23-1.685 1.154-2.075.357-.15.73-.232 1.108-.31.287-.06.575-.116.86-.177.383-.083.583-.323.6-.714v-.15c0-2.96 0-5.922.002-8.882 0-.123.013-.25.042-.37.07-.285.273-.448.546-.518.255-.066.515-.112.774-.165.733-.15 1.466-.296 2.2-.444l2.27-.46c.67-.134 1.34-.27 2.01-.403.22-.043.442-.088.663-.106.31-.025.523.17.554.482.008.073.012.148.012.223.002 1.91.002 3.822 0 5.732z" />
    </svg>
  );
}

export function IcloudLogo({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" role="img" aria-label="iCloud" className={className}>
      <path d="M13.762 4.29a6.51 6.51 0 0 0-5.669 3.332 3.571 3.571 0 0 0-1.558-.36 3.571 3.571 0 0 0-3.516 3A4.918 4.918 0 0 0 0 14.796a4.918 4.918 0 0 0 4.92 4.914 4.93 4.93 0 0 0 .617-.045h14.42c2.305-.272 4.041-2.258 4.043-4.589v-.009a4.594 4.594 0 0 0-3.727-4.508 6.51 6.51 0 0 0-6.511-6.27z" />
    </svg>
  );
}

export function SteamLogo({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" role="img" aria-label="Steam" className={className}>
      <path d="M11.979 0C5.678 0 .511 4.86.022 11.037l6.432 2.658c.545-.371 1.203-.59 1.912-.59.063 0 .125.004.188.006l2.861-4.142V8.91c0-2.495 2.028-4.524 4.524-4.524 2.494 0 4.524 2.031 4.524 4.527s-2.03 4.525-4.524 4.525h-.105l-4.076 2.911c0 .052.004.105.004.159 0 1.875-1.515 3.396-3.39 3.396-1.635 0-3.016-1.173-3.331-2.727L.436 15.27C1.862 20.307 6.486 24 11.979 24c6.627 0 11.999-5.373 11.999-12S18.605 0 11.979 0zM7.54 18.21l-1.473-.61c.262.543.714.999 1.314 1.25 1.297.539 2.793-.076 3.332-1.375.263-.63.264-1.319.005-1.949s-.75-1.121-1.377-1.383c-.624-.26-1.29-.249-1.878-.03l1.523.63c.956.4 1.409 1.5 1.009 2.455-.397.957-1.497 1.41-2.454 1.012H7.54zm11.415-9.303c0-1.662-1.353-3.015-3.015-3.015-1.665 0-3.015 1.353-3.015 3.015 0 1.665 1.35 3.015 3.015 3.015 1.663 0 3.015-1.35 3.015-3.015zm-5.273-.005c0-1.252 1.013-2.266 2.265-2.266 1.249 0 2.266 1.014 2.266 2.266 0 1.251-1.017 2.265-2.266 2.265-1.253 0-2.265-1.014-2.265-2.265z" />
    </svg>
  );
}

const BRAND_META: Record<
  Exclude<ServiceBrand, 'none'>,
  {
    label: string;
    color: string;
    bg: string;
    Icon: typeof NetflixLogo;
  }
> = {
  netflix: {
    label: 'Netflix',
    color: '#E50914',
    bg: 'rgba(229, 9, 20, 0.14)',
    Icon: NetflixLogo,
  },
  gemini: {
    label: 'Gemini',
    color: '#60A5FA',
    bg: 'rgba(96, 165, 250, 0.14)',
    Icon: GeminiLogo,
  },
  att: {
    label: 'AT&T',
    color: '#00A8E0',
    bg: 'rgba(0, 168, 224, 0.14)',
    Icon: AttLogo,
  },
  applemusic: {
    label: 'Apple Music',
    color: '#FA243C',
    bg: 'rgba(250, 36, 60, 0.14)',
    Icon: AppleMusicLogo,
  },
  icloud: {
    label: 'iCloud',
    color: '#3B9EFF',
    bg: 'rgba(59, 158, 255, 0.14)',
    Icon: IcloudLogo,
  },
  steam: {
    label: 'Steam',
    color: '#66C0F4',
    bg: 'rgba(102, 192, 244, 0.16)',
    Icon: SteamLogo,
  },
};

export const SERVICE_BRAND_OPTIONS: Array<{
  id: ServiceBrand;
  label: string;
}> = [
  { id: 'none', label: 'Sin logo' },
  { id: 'netflix', label: 'Netflix' },
  { id: 'gemini', label: 'Gemini' },
  { id: 'att', label: 'AT&T' },
  { id: 'applemusic', label: 'Apple Music' },
  { id: 'icloud', label: 'iCloud' },
  { id: 'steam', label: 'Steam' },
];

export function resolveServiceBrand(
  name: string,
  explicitBrand?: ServiceBrand
): ServiceBrand {
  if (explicitBrand) return explicitBrand;
  const normalized = name.toLowerCase();
  if (normalized.includes('netflix')) return 'netflix';
  if (normalized.includes('gemini')) return 'gemini';
  if (normalized.includes('at&t') || normalized.includes('att')) return 'att';
  if (normalized.includes('apple music')) return 'applemusic';
  if (normalized.includes('icloud')) return 'icloud';
  if (normalized.includes('steam') || normalized.includes('gears')) return 'steam';
  return 'none';
}

export function ServiceBrandIcon({
  brand,
  name = '',
  size = 'md',
}: {
  brand?: ServiceBrand;
  name?: string;
  size?: 'sm' | 'md';
}) {
  const resolved = resolveServiceBrand(name, brand);
  if (resolved === 'none') return null;
  const meta = BRAND_META[resolved];
  const { Icon } = meta;
  const boxClass = size === 'sm' ? 'h-5 w-5 rounded-md' : 'h-7 w-7 rounded-lg';
  const iconClass = size === 'sm' ? 'h-3 w-3' : 'h-3.5 w-3.5';

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center ${boxClass}`}
      style={{ backgroundColor: meta.bg, color: meta.color }}
      title={meta.label}
    >
      <Icon className={iconClass} />
    </span>
  );
}

export function ServiceBrandPicker({
  value,
  onChange,
}: {
  value: ServiceBrand;
  onChange: (next: ServiceBrand) => void;
}) {
  return (
    <div>
      <span className="mb-1.5 block text-xs font-medium text-[var(--ink-2)]">
        Logo de servicio / plataforma
      </span>
      <div className="flex flex-wrap gap-1.5">
        {SERVICE_BRAND_OPTIONS.map((opt) => {
          const selected = value === opt.id;
          const meta = opt.id !== 'none' ? BRAND_META[opt.id] : null;
          const Icon = meta?.Icon;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChange(opt.id)}
              className={`flex min-h-[38px] items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors ${
                selected
                  ? 'border-[var(--cta-bg)] bg-[var(--cta-bg)] text-[var(--cta-ink)]'
                  : 'border-[var(--line)] text-[var(--ink-2)] hover:text-[var(--ink)]'
              }`}
            >
              {Icon && (
                <Icon
                  className="h-3.5 w-3.5"
                />
              )}
              <span>{opt.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
