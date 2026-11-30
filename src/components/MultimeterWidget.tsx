import { getUiText } from '../i18n/translations';
import { AppLanguage, MultimeterMode, MultimeterProbeState } from '../types/repair';

interface MultimeterWidgetProps {
  mode: MultimeterMode;
  probe: MultimeterProbeState;
  language?: AppLanguage;
  onModeChange: (mode: MultimeterMode) => void;
}

const MODE_ORDER: MultimeterMode[] = ['dc_volts', 'continuity', 'resistance', 'capacitance'];

export function MultimeterWidget({
  mode,
  probe,
  language = 'ms',
  onModeChange,
}: MultimeterWidgetProps) {
  const hud = getUiText(language).hud;
  const mw = hud.multimeterWidget;
  const modes = hud.multimeterModes;
  const reading = probe.reading;

  const statusColor =
    !reading
      ? 'text-emerald-300'
      : reading.status === 'danger'
        ? 'text-red-400'
        : reading.status === 'fault'
          ? 'text-amber-300'
          : 'text-emerald-300';

  return (
    <div className="w-48 @[640px]:w-64 rounded-xl border border-slate-700/80 bg-[#111824]/95 p-2 @[640px]:p-2.5 shadow-xl text-slate-100 pointer-events-auto">
      <div className="flex items-center justify-between mb-1.5">
        <span className="font-display text-[11px] font-bold tracking-wide text-amber-400">
          {mw.title}
        </span>
        <span className="font-mono-tabular text-[10px] text-slate-400">
          {reading?.isBeep ? mw.beepBadge : 'Auto'}
        </span>
      </div>

      {/* Backlit LCD Screen */}
      <div className="rounded-lg border border-slate-700 bg-[#0b1512] px-2.5 py-1.5 mb-2">
        <div className="flex items-baseline justify-between">
          <span className={`font-mono-tabular text-xl font-bold tracking-tight ${statusColor}`}>
            {reading ? reading.display : '---'}
          </span>
          <span className="font-mono-tabular text-xs font-semibold text-slate-300">
            {reading ? reading.unit : modes[mode].short}
          </span>
        </div>
        <div className="truncate text-[10px] text-slate-400">
          {probe.partName ? probe.partName : mw.noProbe}
        </div>
      </div>

      {/* Mode Selector Buttons */}
      <div className="grid grid-cols-4 gap-1">
        {MODE_ORDER.map((id) => {
          const active = mode === id;
          const m = modes[id];
          return (
            <button
              key={id}
              onClick={() => onModeChange(id)}
              className={`rounded-md py-1 text-center transition-colors ${
                active
                  ? 'bg-amber-500 text-slate-950 font-bold'
                  : 'bg-slate-800/90 text-slate-300 hover:bg-slate-700'
              }`}
            >
              <div className="font-mono-tabular text-[11px]">{m.short}</div>
              <div className="text-[9px] leading-tight truncate px-0.5">{m.label.split(' ')[0]}</div>
            </button>
          );
        })}
      </div>

      {/* Real-Life Interpretation */}
      {reading && (
        <div className="mt-1.5 border-t border-slate-800 pt-1.5 text-[10px] leading-snug text-slate-200 line-clamp-2">
          {reading.interpretation}
        </div>
      )}
    </div>
  );
}
