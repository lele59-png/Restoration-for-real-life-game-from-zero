interface ZDollarIconProps {
  className?: string;
}

/**
 * Custom "$" currency emblem shaped like a sharp geometric "Z" with vertical dollar bar.
 */
export function ZDollarIcon({ className = 'h-3.5 w-3.5' }: ZDollarIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {/* Vertical $ bar */}
      <line x1="12" y1="2.2" x2="12" y2="21.8" />
      {/* Z-shaped $ body */}
      <path d="M5.5 6.2H18.5L5.5 17.8H18.5" />
    </svg>
  );
}

interface ZAmountProps {
  amount: number;
  showPlus?: boolean;
  showUnit?: boolean;
  className?: string;
  iconClassName?: string;
}

export function ZAmount({
  amount,
  showPlus = false,
  showUnit = true,
  className = '',
  iconClassName = 'h-3.5 w-3.5',
}: ZAmountProps) {
  const isNeg = amount < 0;
  const abs = Math.round(Math.abs(amount));
  const formatted = abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const sign = isNeg ? '-' : showPlus && abs > 0 ? '+' : '';

  return (
    <span className={`inline-flex items-center gap-0.5 font-mono-tabular ${className}`}>
      {sign && <span>{sign}</span>}
      <ZDollarIcon className={iconClassName} />
      <span>{formatted}</span>
      {showUnit && <span className="text-[0.82em] opacity-90 ml-0.5">zer</span>}
    </span>
  );
}
