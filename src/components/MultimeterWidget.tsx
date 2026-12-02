import { BatteryCharging, BatteryWarning } from 'lucide-react';
import { getUiText } from '../i18n/translations';
import { AppLanguage, MultimeterMode, MultimeterProbeState } from '../types/repair';

interface MultimeterWidgetProps {
  mode: MultimeterMode;
  probe: MultimeterProbeState;
  requiredModeHint?: MultimeterMode | null;
  batteryLevel?: number;
  language?: AppLanguage;
  onModeChange: (mode: MultimeterMode) => void;
  onOpenMaintenance?: () => void;
}

const MODE_ORDER: MultimeterMode[] = ['dc_volts', 'continuity', 'resistance', 'capacitance'];

const BATTERY_COPY: Record<
  AppLanguage,
  {
    swapBtn: string;
    emptyMsg: string;
    lowMsg: string;
  }
> = {
  ms: {
    swapBtn: 'Ganti Bateri',
    emptyMsg: 'Bateri 9V habis! Ganti bateri untuk mengukur.',
    lowMsg: 'Bateri 9V hampir habis.',
  },
  id: {
    swapBtn: 'Ganti Baterai',
    emptyMsg: 'Baterai 9V habis! Ganti baterai untuk mengukur.',
    lowMsg: 'Baterai 9V hampir habis.',
  },
  en: {
    swapBtn: 'Swap Battery',
    emptyMsg: '9V battery dead! Replace battery to measure.',
    lowMsg: '9V battery running low.',
  },
};

export function MultimeterWidget({
  mode,
  probe,
  requiredModeHint = null,
  batteryLevel = 100,
  language = 'ms',
  onModeChange,
  onOpenMaintenance,
}: MultimeterWidgetProps) {
  const hud = getUiText(language).hud;
  const mw = hud.multimeterWidget;
  const modes = hud.multimeterModes;
  const batCopy = BATTERY_COPY[language] ?? BATTERY_COPY.ms;
  const reading = probe.reading;
  const batPct = Math.max(0, Math.min(100, Math.round(batteryLevel)));
  const isDead = batPct <= 0;
  const isLow = batPct > 0 && batPct <= 25;

  const statusColor = isDead
    ? 'text-red-400'
    : !reading
      ? 'text-emerald-300'
      : reading.status === 'danger'
        ? 'text-red-400'
        : reading.status === 'fault'
          ? 'text-amber-300'
          : 'text-emerald-300';

  return (
    <div className="w-44 @[640px]:w-56 @[920px]:w-64 rounded-xl border border-slate-700/80 bg-[#111824]/95 p-1.5 @[640px]:p-2.5 shadow-xl text-slate-100 pointer-events-auto">
      <div className="flex items-center justify-between mb-1 gap-1">
        <span className="font-display text-[10px] @[640px]:text-[11px] font-bold tracking-wide text-amber-400 truncate">
          {mw.title}
        </span>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onOpenMaintenance}
            className={`rounded border px-1 py-0.5 font-mono-tabular text-[9px] font-bold transition-colors ${
              isDead
                ? 'border-red-500/70 bg-red-500/20 text-red-200'
                : isLow
                  ? 'border-amber-500/60 bg-amber-500/20 text-amber-200'
                  : 'border-slate-700 bg-slate-800/80 text-emerald-300 hover:bg-slate-700'
            }`}
          >
            9V {batPct}%
          </button>
          <span className="font-mono-tabular text-[10px] text-slate-400">
            {reading?.isBeep ? mw.beepBadge : 'Auto'}
          </span>
        </div>
      </div>

      {/* Backlit LCD Screen */}
      <div className="rounded-lg border border-slate-700 bg-[#0b1512] px-2 py-1 mb-1.5">
        <div className="flex items-baseline justify-between">
          <span className={`font-mono-tabular text-lg @[640px]:text-xl font-bold tracking-tight ${statusColor}`}>
            {isDead ? 'LO BAT' : reading ? reading.display : '---'}
          </span>
          <span className="font-mono-tabular text-xs font-semibold text-slate-300">
            {isDead ? '0V' : reading ? reading.unit : modes[mode].short}
          </span>
        </div>
        <div className="truncate text-[10px] text-slate-400">
          {isDead ? batCopy.emptyMsg : probe.partName ? probe.partName : mw.noProbe}
        </div>
      </div>

      {/* Mode Selector Buttons */}
      <div className="grid grid-cols-4 gap-1">
        {MODE_ORDER.map((id) => {
          const active = mode === id;
          const isSuggested = !active && requiredModeHint === id;
          const m = modes[id];
          return (
            <button
              key={id}
              onClick={() => onModeChange(id)}
              className={`rounded-md py-1 text-center transition-colors ${
                active
                  ? 'bg-amber-500 text-slate-950 font-bold'
                  : isSuggested
                    ? 'bg-sky-500/25 text-sky-200 ring-1 ring-sky-400 hover:bg-sky-500/35'
                    : 'bg-slate-800/90 text-slate-300 hover:bg-slate-700'
              }`}
            >
              <div className="font-mono-tabular text-[10px] @[640px]:text-[11px]">{m.short}</div>
              <div className="text-[8px] @[640px]:text-[9px] leading-tight truncate px-0.5">{m.label.split(' ')[0]}</div>
            </button>
          );
        })}
      </div>

      {/* Low / Dead Battery Action Banner */}
      {(isDead || isLow) && onOpenMaintenance && (
        <div className="mt-1.5 flex items-center justify-between gap-1.5 rounded-lg border border-red-500/50 bg-red-950/45 px-2 py-1 text-[10px] text-red-200">
          <span className="flex items-center gap-1 min-w-0 truncate">
            <BatteryWarning className="h-3 w-3 text-red-400 shrink-0" />
            <span className="truncate">{isDead ? batCopy.emptyMsg : batCopy.lowMsg}</span>
          </span>
          <button
            type="button"
            onClick={onOpenMaintenance}
            className="flex items-center gap-0.5 rounded bg-amber-500 px-1.5 py-0.5 text-[9px] font-bold text-slate-950 hover:bg-amber-400 shrink-0"
          >
            <BatteryCharging className="h-2.5 w-2.5" />
            {batCopy.swapBtn}
          </button>
        </div>
      )}

      {/* Real-Life Interpretation */}
      {reading && !isDead && (
        <div className="mt-1.5 border-t border-slate-800 pt-1 text-[10px] leading-snug text-slate-200 whitespace-normal break-words">
          {reading.interpretation}
        </div>
      )}
    </div>
  );
}
