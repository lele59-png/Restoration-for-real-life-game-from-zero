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
        <defs>
          <linearGradient id={`skin_${customerName.replace(/\W+/g, '')}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={skinCss} stopOpacity="1" />
            <stop offset="100%" stopColor={skinCss} stopOpacity="0.88" />
          </linearGradient>
        </defs>

        {/* Soft studio workshop backdrop */}
        <rect width="80" height="80" fill="#101b2e" />
        <ellipse cx="40" cy="34" rx="28" ry="30" fill={accentCss} fillOpacity="0.12" />

        {/* Back hair for female characters */}
        {isFemale && !hasCap && (
          <path
            d="M19 37 C19 19, 61 19, 61 37 L63 63 C54 67, 26 67, 17 63 Z"
            fill={hairCss}
          />
        )}

        {/* Shoulders & Shirt */}
        <path d="M11 80 C13 60, 25 54, 40 54 C55 54, 67 60, 69 80 Z" fill={shirtCss} />
        <path d="M31 54 L40 65 L49 54 Z" fill="#0f172a" fillOpacity="0.45" />
        <path d="M29 55 L40 64 L51 55" stroke={accentCss} strokeWidth="2.3" fill="none" strokeLinecap="round" />

        {/* Neck with sternocleidomastoid shadow */}
        <path d="M33.5 45 L33.5 57 Q40 60 46.5 57 L46.5 45 Z" fill={skinCss} />
        <path d="M33.5 46 Q40 53.5 46.5 46 L46.5 50.5 Q40 54.5 33.5 50.5 Z" fill="#000000" fillOpacity="0.2" />

        {/* Anatomical Contoured Ears */}
        <path d="M25.5 31 C22 30.5, 21.5 36.5, 23.2 40.5 C24.2 42, 25.8 41.5, 26.2 39.5 Z" fill={skinCss} />
        <path d="M54.5 31 C58 30.5, 58.5 36.5, 56.8 40.5 C55.8 42, 54.2 41.5, 53.8 39.5 Z" fill={skinCss} />
        <path d="M24 33.5 C23 35.5, 23.5 38.5, 25 39" stroke="#000000" strokeOpacity="0.22" strokeWidth="0.9" fill="none" />
        <path d="M56 33.5 C57 35.5, 56.5 38.5, 55 39" stroke="#000000" strokeOpacity="0.22" strokeWidth="0.9" fill="none" />

        {/* Sculpted Non-Round Human Head (cranium -> temples -> cheekbones -> defined jawline -> chin) */}
        <path
          d={
            isFemale
              ? 'M40 16 C49.5 16, 55 21.5, 55.2 29.5 C55.4 33.2, 54.6 36, 53.8 39.2 C52.6 43.8, 49 47.4, 43.8 50.5 C41.6 51.6, 38.4 51.6, 36.2 50.5 C31 47.4, 27.4 43.8, 26.2 39.2 C25.4 36, 24.6 33.2, 24.8 29.5 C25 21.5, 30.5 16, 40 16 Z'
              : 'M40 15.5 C50 15.5, 55.5 21.2, 55.6 29.5 C55.7 33.5, 55.1 37, 54.2 41 C52.8 45.2, 48.8 48.2, 43.6 50.8 C41.4 51.8, 38.6 51.8, 36.4 50.8 C31.2 48.2, 27.2 45.2, 25.8 41 C24.9 37, 24.3 33.5, 24.4 29.5 C24.5 21.2, 30 15.5, 40 15.5 Z'
          }
          fill={skinCss}
        />

        {/* Temple, Cheekbone & Jawline Plane Shading */}
        <path
          d="M25.2 33.5 C26.6 39.5, 30.2 45.2, 36.5 49.6 C32 48.5, 27.5 44.8, 25.8 40.5 Z"
          fill="#000000"
          fillOpacity="0.11"
        />
        <path
          d="M54.8 33.5 C53.4 39.5, 49.8 45.2, 43.5 49.6 C48 48.5, 52.5 44.8, 54.2 40.5 Z"
          fill="#000000"
          fillOpacity="0.11"
        />
        <ellipse cx="30.5" cy="36.5" rx="3.2" ry="2" fill="#fb7185" fillOpacity={isFemale ? '0.16' : '0.09'} />
        <ellipse cx="49.5" cy="36.5" rx="3.2" ry="2" fill="#fb7185" fillOpacity={isFemale ? '0.16' : '0.09'} />

        {/* Top Hair or Cap */}
        {!hasCap ? (
          isFemale ? (
            <path
              d="M23.5 31 C23 15.5, 57 15.5, 56.5 31 C53.8 23.2, 45.5 21.2, 40 24 C34.5 21.2, 26.2 23.2, 23.5 31 Z"
              fill={hairCss}
            />
          ) : (
            <path
              d="M24 30 C23.5 14.5, 56.5 14, 56 30 C53 22.8, 45 20.5, 35 22 C28.5 23, 26 26, 24 30 Z"
              fill={hairCss}
            />
          )
        ) : (
          <g>
            <path d="M23.5 27 C23.5 13, 56.5 13, 56.5 27 Z" fill={accentCss} />
            <path d="M21 26.5 Q40 21.5 60 27.5 Q40 30 21 26.5 Z" fill="#0f172a" fillOpacity="0.88" />
          </g>
        )}

        {/* Eyebrows */}
        <path d="M28.5 29.2 Q32.8 27.2 36.8 29" stroke={hairCss} strokeWidth={isFemale ? '1.5' : '2'} fill="none" strokeLinecap="round" />
        <path d="M43.2 29 Q47.2 27.2 51.5 29.2" stroke={hairCss} strokeWidth={isFemale ? '1.5' : '2'} fill="none" strokeLinecap="round" />

        {/* Realistic Almond Eyes (Sclera + Iris + Pupil + Eyelid Crease) */}
        <g>
          {/* Left eye */}
          <path d="M29.2 33.4 Q32.8 30.8 36.4 33.4 Q32.8 35.6 29.2 33.4 Z" fill="#f8fafc" />
          <circle cx="32.8" cy="33.3" r="1.65" fill="#3f2718" />
          <circle cx="32.8" cy="33.3" r="0.82" fill="#09090b" />
          <circle cx="33.3" cy="32.8" r="0.45" fill="#ffffff" />
          <path d="M29.2 33.3 Q32.8 30.8 36.4 33.3" stroke="#1e293b" strokeWidth="0.95" fill="none" strokeLinecap="round" />
          <path d="M29.8 31.4 Q32.8 29.9 35.8 31.4" stroke="#000000" strokeOpacity="0.2" strokeWidth="0.65" fill="none" />

          {/* Right eye */}
          <path d="M43.6 33.4 Q47.2 30.8 50.8 33.4 Q47.2 35.6 43.6 33.4 Z" fill="#f8fafc" />
          <circle cx="47.2" cy="33.3" r="1.65" fill="#3f2718" />
          <circle cx="47.2" cy="33.3" r="0.82" fill="#09090b" />
          <circle cx="47.7" cy="32.8" r="0.45" fill="#ffffff" />
          <path d="M43.6 33.3 Q47.2 30.8 50.8 33.3" stroke="#1e293b" strokeWidth="0.95" fill="none" strokeLinecap="round" />
          <path d="M44.2 31.4 Q47.2 29.9 50.2 31.4" stroke="#000000" strokeOpacity="0.2" strokeWidth="0.65" fill="none" />
        </g>

        {/* Optional Glasses */}
        {hasGlasses && (
          <g stroke="#e2e8f0" strokeWidth="1.4" fill="#38bdf8" fillOpacity="0.14">
            <rect x="27.2" y="30.2" width="11" height="6.4" rx="1.8" />
            <rect x="41.8" y="30.2" width="11" height="6.4" rx="1.8" />
            <line x1="38.2" y1="33.2" x2="41.8" y2="33.2" strokeOpacity="0.9" fill="none" />
          </g>
        )}

        {/* Sculpted Nose Bridge & Tip Shadow */}
        <path d="M39.5 33.5 L38.6 38.6 Q40 39.6 41.6 38.6" stroke="#000000" strokeOpacity="0.26" strokeWidth="1.05" fill="none" strokeLinecap="round" />
        <ellipse cx="40" cy="39.4" rx="2.1" ry="0.7" fill="#000000" fillOpacity="0.14" />

        {/* Contoured Natural Lips (Cupid's Bow + Lower Lip) */}
        {isSpeaking ? (
          <g>
            <path d="M35.2 43.2 Q38 41.8 40 42.4 Q42 41.8 44.8 43.2 Q40 46.8 35.2 43.2 Z" fill="#7f1d1d" />
            <path d="M36.6 43 Q40 43.5 43.4 43" stroke="#ffffff" strokeWidth="1.05" fill="none" />
            <ellipse cx="40" cy="44.9" rx="2.1" ry="0.95" fill="#fb7185" />
          </g>
        ) : (
          <g>
            <path
              d="M35.2 43.3 Q37.8 42.1 40 42.7 Q42.2 42.1 44.8 43.3 Q40 44.1 35.2 43.3 Z"
              fill={isFemale ? '#be4b5e' : '#9f524a'}
              fillOpacity="0.88"
            />
            <path
              d="M35.5 43.4 Q40 46.1 44.5 43.4 Q40 44.2 35.5 43.4 Z"
              fill={isFemale ? '#d96b7c' : '#b86860'}
              fillOpacity="0.82"
            />
            <path d="M35.2 43.3 Q40 44.3 44.8 43.3" stroke="#4c1d18" strokeOpacity="0.55" strokeWidth="0.9" fill="none" />
          </g>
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
