import {
  AlertTriangle,
  BatteryCharging,
  BatteryFull,
  BatteryLow,
  BatteryWarning,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import { getUiText } from '../i18n/translations';
import { AppLanguage, DevicePowerState } from '../types/repair';

interface BatteryHealthWidgetProps {
  powerState: DevicePowerState;
  language?: AppLanguage;
}

export function BatteryHealthWidget({
  powerState,
  language = 'ms',
}: BatteryHealthWidgetProps) {
  const bw = getUiText(language).hud.batteryWidget;
  const {
    chargePercent,
    voltageDisplay,
    sourceLabel,
    powerRole,
    isCritical,
    severity,
    statusLabel,
    warningMessage,
  } = powerState;

  const isBattery = powerRole === 'battery';

  const Icon =
    severity === 'healthy'
      ? isBattery
        ? BatteryCharging
        : BatteryFull
      : severity === 'isolated'
        ? ShieldCheck
        : isCritical
          ? isBattery
            ? BatteryWarning
            : Zap
          : BatteryLow;

  const borderClasses =
    severity === 'critical'
      ? 'border-red-500/60 bg-[#1a1016]/95'
      : severity === 'warning'
        ? 'border-amber-500/55 bg-[#19150e]/95'
        : severity === 'isolated'
          ? 'border-sky-500/45 bg-[#0e1624]/95'
          : 'border-emerald-500/45 bg-[#0e1a18]/95';

  const accentText =
    severity === 'critical'
      ? 'text-red-400'
      : severity === 'warning'
        ? 'text-amber-300'
        : severity === 'isolated'
          ? 'text-sky-300'
          : 'text-emerald-300';

  const barFill =
    severity === 'critical'
      ? 'bg-red-500'
      : severity === 'warning'
        ? 'bg-amber-400'
        : severity === 'isolated'
          ? 'bg-sky-400'
          : 'bg-emerald-400';

  const clampedWidth = Math.max(4, Math.min(100, chargePercent));

  return (
    <div
      className={`pointer-events-auto w-40 @[640px]:w-56 @[920px]:w-60 rounded-xl border p-1.5 @[640px]:p-2.5 shadow-xl text-slate-100 transition-colors ${borderClasses}`}
      role="status"
      aria-live="polite"
    >
      {/* Header Row */}
      <div className="flex items-center justify-between gap-2 mb-1">
        <div className="flex items-center gap-1.5 min-w-0">
          <Icon className={`h-3.5 w-3.5 shrink-0 ${accentText}`} />
          <span className="font-display text-[10px] @[640px]:text-[11px] font-bold tracking-wide text-slate-200 truncate">
            {isBattery ? bw.batteryTitle : bw.hvTitle}
          </span>
        </div>
        <span className={`font-mono-tabular text-xs font-bold shrink-0 ${accentText}`}>
          {chargePercent}%
        </span>
      </div>

      {/* Charge Level Meter Bar */}
      <div className="h-1.5 @[640px]:h-2 w-full overflow-hidden rounded-full bg-slate-800/95 border border-slate-700/70 mb-1">
        <div
          className={`h-full rounded-full transition-all duration-300 ${barFill}`}
          style={{ width: `${clampedWidth}%` }}
        />
      </div>

      {/* Voltage & Connection Status */}
      <div className="flex items-center justify-between gap-2 text-[10px]">
        <span className="font-mono-tabular font-semibold text-slate-200 truncate">
          {voltageDisplay}
        </span>
        <span className={`font-mono-tabular font-bold truncate ${accentText}`}>
          {statusLabel}
        </span>
      </div>
      <div className="phone-hide-verbose truncate text-[10px] text-slate-400 mt-0.5">{sourceLabel}</div>

      {/* Critical Power / Battery Warning */}
      {warningMessage && (
        <div
          className={`mt-1 flex items-start gap-1.5 rounded-lg border px-1.5 py-1 text-[10px] leading-snug ${
            isCritical
              ? 'border-red-500/45 bg-red-950/55 text-red-200'
              : 'border-amber-500/40 bg-amber-950/40 text-amber-200'
          }`}
        >
          <AlertTriangle
            className={`h-3 w-3 shrink-0 mt-0.5 ${isCritical ? 'text-red-400' : 'text-amber-300'}`}
          />
          <span className="line-clamp-2">{warningMessage}</span>
        </div>
      )}
    </div>
  );
}
