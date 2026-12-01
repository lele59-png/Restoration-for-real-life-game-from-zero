import { CustomerAppearance } from '../types/repair';

const FEMALE_CUSTOMER_NAMES = new Set([
  'Siti Nurhaliza',
  'Mei Ling',
  'Dewi Lestari',
  'Nadia Sofea',
  'Putri Amanda',
  'Hannah Wong',
]);

function toCssHex(num: number | undefined, fallback: string): string {
  if (typeof num !== 'number' || !Number.isFinite(num)) return fallback;
  return `#${Math.max(0, Math.min(0xffffff, Math.round(num))).toString(16).padStart(6, '0')}`;
}

interface CustomerPortraitProps {
  customerName: string;
  appearance?: CustomerAppearance;
  isSpeaking?: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<CustomerPortraitProps['size']>, string> = {
  xs: 'h-10 w-10 rounded-lg',
  sm: 'h-12 w-12 rounded-xl',
  md: 'h-16 w-16 rounded-xl',
  lg: 'h-20 w-20 rounded-2xl',
};

export function CustomerPortrait({
  customerName,
  appearance,
  isSpeaking = false,
  size = 'md',
  className = '',
}: CustomerPortraitProps) {
  const isFemale = FEMALE_CUSTOMER_NAMES.has(customerName);
  const shirtCss = toCssHex(appearance?.shirtHex, '#2563eb');
  const skinCss = toCssHex(appearance?.skinHex, '#f1c27d');
  const hairCss = toCssHex(appearance?.hairHex, '#111827');
  const accentCss = toCssHex(appearance?.accentHex, '#38bdf8');
  const hasGlasses = Boolean(appearance?.hasGlasses);
  const hasCap = Boolean(appearance?.hasCap);

  return (
    <div
      className={`relative shrink-0 overflow-hidden border bg-[#0b1322] shadow-md ${
        isSpeaking ? 'border-sky-400 shadow-[0_0_12px_rgba(56,189,248,0.35)]' : 'border-slate-600/80'
      } ${SIZE_CLASSES[size]} ${className}`}
      aria-label={customerName}
    >
      <svg viewBox="0 0 80 80" className="h-full w-full" aria-hidden="true">
        {/* Soft studio workshop backdrop */}
        <rect width="80" height="80" fill="#101b2e" />
        <circle cx="40" cy="34" r="30" fill={accentCss} fillOpacity="0.12" />

        {/* Back hair for female characters */}
        {isFemale && !hasCap && (
          <path
            d="M19 38 C19 20, 61 20, 61 38 L64 62 C55 66, 25 66, 16 62 Z"
            fill={hairCss}
          />
        )}

        {/* Shoulders & Shirt */}
        <path d="M12 80 C14 60, 26 55, 40 55 C54 55, 66 60, 68 80 Z" fill={shirtCss} />
        {/* Shirt collar & accent trim */}
        <path d="M31 55 L40 65 L49 55 Z" fill="#0f172a" fillOpacity="0.45" />
        <path d="M29 56 L40 64 L51 56" stroke={accentCss} strokeWidth="2.4" fill="none" strokeLinecap="round" />

        {/* Neck */}
        <rect x="34" y="45" width="12" height="14" rx="5" fill={skinCss} />
        <path d="M34 49 Q40 53 46 49" fill="#000000" fillOpacity="0.14" />

        {/* Ears */}
        <circle cx="23" cy="36" r="4.2" fill={skinCss} />
        <circle cx="57" cy="36" r="4.2" fill={skinCss} />

        {/* Head */}
        <rect x="24" y="18" width="32" height="33" rx="15" fill={skinCss} />

        {/* Top Hair */}
        {!hasCap ? (
          isFemale ? (
            <path
              d="M22 33 C22 16, 58 16, 58 33 C55 24, 46 22, 40 25 C34 22, 25 24, 22 33 Z"
              fill={hairCss}
            />
          ) : (
            <path
              d="M23 32 C22 15, 58 14, 57 32 C54 24, 45 21, 35 23 C28 24, 25 27, 23 32 Z"
              fill={hairCss}
            />
          )
        ) : (
          <g>
            {/* Cap Crown & Visor */}
            <path d="M22 28 C22 13, 58 13, 58 28 Z" fill={accentCss} />
            <path d="M20 27 Q40 22 62 28 Q40 31 20 27 Z" fill="#0f172a" fillOpacity="0.88" />
          </g>
        )}

        {/* Eyebrows */}
        <path d="M29 29 Q33 27.5 36.5 29" stroke={hairCss} strokeWidth="2" fill="none" strokeLinecap="round" />
        <path d="M43.5 29 Q47 27.5 51 29" stroke={hairCss} strokeWidth="2" fill="none" strokeLinecap="round" />

        {/* Eyes */}
        <circle cx="33" cy="34" r="2.3" fill="#0f172a" />
        <circle cx="47" cy="34" r="2.3" fill="#0f172a" />
        <circle cx="33.7" cy="33.2" r="0.8" fill="#ffffff" />
        <circle cx="47.7" cy="33.2" r="0.8" fill="#ffffff" />

        {/* Optional Glasses */}
        {hasGlasses && (
          <g stroke="#e2e8f0" strokeWidth="1.6" fill="#38bdf8" fillOpacity="0.14">
            <rect x="27" y="30.5" width="11.5" height="7" rx="2.2" />
            <rect x="41.5" y="30.5" width="11.5" height="7" rx="2.2" />
            <line x1="38.5" y1="33.8" x2="41.5" y2="33.8" strokeOpacity="0.9" fill="none" />
          </g>
        )}

        {/* Nose subtle curve */}
        <path d="M40 34.5 L39 39.2 L41.2 39.5" stroke="#000000" strokeOpacity="0.22" strokeWidth="1.3" fill="none" strokeLinecap="round" />

        {/* Mouth (Speaking vs Rest Smile) */}
        {isSpeaking ? (
          <g>
            <ellipse cx="40" cy="43.8" rx="4.4" ry="3.2" fill="#7f1d1d" />
            <path d="M37 42.3 Q40 42.8 43 42.3" stroke="#ffffff" strokeWidth="1.2" fill="none" />
            <ellipse cx="40" cy="45.2" rx="2.3" ry="1.1" fill="#fb7185" />
          </g>
        ) : (
          <path
            d="M34.5 43 Q40 46.8 45.5 43"
            stroke="#7c2d12"
            strokeWidth="1.8"
            fill="none"
            strokeLinecap="round"
          />
        )}
      </svg>

      {isSpeaking && (
        <div
          className="pointer-events-none absolute bottom-1 right-1 flex items-end gap-0.5 rounded bg-slate-950/85 px-1 py-0.5 border border-sky-400/60"
          aria-hidden="true"
        >
          <span className="w-0.5 h-2 rounded-full bg-sky-400" />
          <span className="w-0.5 h-3 rounded-full bg-amber-300" />
          <span className="w-0.5 h-1.5 rounded-full bg-sky-400" />
        </div>
      )}
    </div>
  );
}
