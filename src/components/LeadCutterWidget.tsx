import { Check, Scissors, ZoomIn } from 'lucide-react';
import { AppLanguage, LeadTrimState, ToolId } from '../types/repair';

interface LeadCutterWidgetProps {
  state: LeadTrimState;
  currentTool: ToolId;
  language?: AppLanguage;
  onTrimLengthChange: (mm: number) => void;
  onFocusPin?: (pinIndex?: number) => void;
  onSelectCutterTool?: () => void;
}

const CUTTER_TEXT: Record<
  AppLanguage,
  {
    title: string;
    pinLabel: (idx: number, total: number) => string;
    lengthLabel: string;
    idealBtn: string;
    statusTooShort: string;
    statusIdeal: string;
    statusTooLong: string;
    idealRangeHint: (min: number, max: number) => string;
    switchToolBtn: string;
    clickLeadHint: string;
    macroZoomBtn: string;
  }
> = {
  ms: {
    title: 'Potong Kaki Komponen THT',
    pinLabel: (idx, total) => `Kaki ${idx + 1}/${total}`,
    lengthLabel: 'Panjang Potongan Kaki',
    idealBtn: 'Ideal 1.5 mm',
    statusTooShort: 'Terlalu Pendek (<1.0 mm)',
    statusIdeal: 'Panjang Ideal (1.0–2.0 mm)',
    statusTooLong: 'Terlalu Panjang (>2.0 mm)',
    idealRangeHint: (min, max) => `Sasaran selamat: ${min.toFixed(1)}–${max.toFixed(1)} mm di atas timah gunung`,
    switchToolBtn: 'Pilih Cutter [9] Untuk Potong',
    clickLeadHint: 'Tetapkan panjang 1.0–2.0 mm, kemudian klik setiap kaki panjang pada PCB 3D.',
    macroZoomBtn: 'Zum Kaki',
  },
  id: {
    title: 'Potong Kaki Komponen THT',
    pinLabel: (idx, total) => `Kaki ${idx + 1}/${total}`,
    lengthLabel: 'Panjang Potongan Kaki',
    idealBtn: 'Ideal 1.5 mm',
    statusTooShort: 'Terlalu Pendek (<1.0 mm)',
    statusIdeal: 'Panjang Ideal (1.0–2.0 mm)',
    statusTooLong: 'Terlalu Panjang (>2.0 mm)',
    idealRangeHint: (min, max) => `Target aman: ${min.toFixed(1)}–${max.toFixed(1)} mm di atas timah gunung`,
    switchToolBtn: 'Pilih Cutter [9] Untuk Memotong',
    clickLeadHint: 'Atur panjang 1.0–2.0 mm, lalu klik setiap kaki panjang di PCB 3D.',
    macroZoomBtn: 'Zoom Kaki',
  },
  en: {
    title: 'Trim THT Component Leads',
    pinLabel: (idx, total) => `Lead ${idx + 1}/${total}`,
    lengthLabel: 'Cut Lead Length',
    idealBtn: 'Ideal 1.5 mm',
    statusTooShort: 'Too Short (<1.0 mm)',
    statusIdeal: 'Ideal Length (1.0–2.0 mm)',
    statusTooLong: 'Too Long (>2.0 mm)',
    idealRangeHint: (min, max) => `Safe target: ${min.toFixed(1)}–${max.toFixed(1)} mm above volcano fillet`,
    switchToolBtn: 'Switch to Cutter [9] to Trim',
    clickLeadHint: 'Set cut length to 1.0–2.0 mm, then click each protruding wire lead on the 3D PCB.',
    macroZoomBtn: 'Macro Zoom',
  },
};

export function LeadCutterWidget({
  state,
  currentTool,
  language = 'ms',
  onTrimLengthChange,
  onFocusPin,
  onSelectCutterTool,
}: LeadCutterWidgetProps) {
  if (!state.active) return null;
  const t = CUTTER_TEXT[language] ?? CUTTER_TEXT.ms;

  const isTooShort = state.trimLengthMm < state.idealMinMm - 0.001;
  const isTooLong = state.trimLengthMm > state.idealMaxMm + 0.001;
  const isIdeal = !isTooShort && !isTooLong;

  const minMm = 0.5;
  const maxMm = 4.0;
  const span = maxMm - minMm;
  const idealStartPct = ((state.idealMinMm - minMm) / span) * 100;
  const idealWidthPct = ((state.idealMaxMm - state.idealMinMm) / span) * 100;
  const markerPct = Math.max(0, Math.min(100, ((state.trimLengthMm - minMm) / span) * 100));

  const statusText = isTooShort
    ? t.statusTooShort
    : isTooLong
      ? t.statusTooLong
      : t.statusIdeal;

  const statusClasses = isTooShort
    ? 'border-red-500/50 bg-red-500/20 text-red-200'
    : isTooLong
      ? 'border-amber-500/50 bg-amber-500/20 text-amber-200'
      : 'border-emerald-500/50 bg-emerald-500/20 text-emerald-200';

  const readoutColor = isTooShort
    ? 'text-red-300'
    : isTooLong
      ? 'text-amber-300'
      : 'text-emerald-300';

  const trimmedCount = state.trimmedPins.filter(Boolean).length;

  return (
    <div className="pointer-events-auto w-60 @[640px]:w-72 rounded-xl border border-cyan-500/50 bg-[#0d1624]/96 p-3 text-slate-100 shadow-2xl space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Scissors className="h-4 w-4 text-cyan-400 shrink-0" />
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-wider text-cyan-300 truncate">
              {t.title}
            </div>
            <div className="text-[11px] font-semibold text-slate-200 truncate">
              {state.partName} · {t.pinLabel(state.activePinIndex, state.pinCount)}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {onFocusPin && (
            <button
              type="button"
              onClick={() => onFocusPin(state.activePinIndex)}
              title={t.macroZoomBtn}
              className="flex items-center gap-1 rounded-md border border-sky-500/45 bg-sky-500/15 px-1.5 py-0.5 text-[9px] font-bold text-sky-200 hover:bg-sky-500/25 transition-colors"
            >
              <ZoomIn className="h-3 w-3" />
              <span>{t.macroZoomBtn}</span>
            </button>
          )}
          <div className={`font-mono-tabular text-sm font-bold ${readoutColor}`}>
            {state.trimLengthMm.toFixed(1)} mm
          </div>
        </div>
      </div>

      {/* Status + Preset */}
      <div className="flex items-center justify-between gap-1.5 text-[10px]">
        <span className={`rounded border px-1.5 py-0.5 font-semibold truncate ${statusClasses}`}>
          {statusText}
        </span>
        <button
          type="button"
          onClick={() => onTrimLengthChange(1.5)}
          className="rounded border border-emerald-500/40 bg-emerald-500/15 px-1.5 py-0.5 font-mono-tabular font-bold text-emerald-200 hover:bg-emerald-500/25 transition-colors shrink-0"
        >
          {t.idealBtn}
        </button>
      </div>

      {/* Visual Ideal Zone Gauge + Slider */}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-[10px] text-slate-300">
          <span>{t.lengthLabel}</span>
          <span className="font-mono-tabular text-slate-400">
            {trimmedCount}/{state.pinCount}
          </span>
        </div>

        <div className="relative h-2.5 w-full overflow-hidden rounded-full border border-slate-700 bg-slate-900">
          <div
            className="absolute inset-y-0 bg-emerald-500/45 border-x border-emerald-400/80"
            style={{ left: `${idealStartPct}%`, width: `${idealWidthPct}%` }}
          />
          <div
            className={`absolute inset-y-0 w-1.5 rounded-full ${
              isIdeal ? 'bg-emerald-300' : isTooShort ? 'bg-red-400' : 'bg-amber-300'
            }`}
            style={{ left: `calc(${Math.max(2, Math.min(97, markerPct))}% - 3px)` }}
          />
        </div>

        <input
          type="range"
          min={minMm}
          max={maxMm}
          step={0.1}
          value={state.trimLengthMm}
          onChange={(e) => onTrimLengthChange(Number(e.target.value))}
          className="bench-slider w-full"
          aria-label={t.lengthLabel}
        />

        <div className="flex justify-between font-mono-tabular text-[9px] text-slate-400">
          <span>0.5 mm</span>
          <span className="text-emerald-300">
            {state.idealMinMm.toFixed(1)}–{state.idealMaxMm.toFixed(1)} mm
          </span>
          <span>4.0 mm</span>
        </div>
      </div>

      {/* Pin Trim Progress Pills */}
      <div className="flex items-center gap-1">
        {Array.from({ length: state.pinCount }).map((_, idx) => {
          const done = Boolean(state.trimmedPins[idx]);
          const isActive = idx === state.activePinIndex && !done;
          return (
            <button
              type="button"
              key={idx}
              onClick={() => onFocusPin?.(idx)}
              className={`flex-1 flex items-center justify-center gap-0.5 rounded border px-1 py-0.5 font-mono-tabular text-[9px] font-bold transition-colors hover:brightness-110 ${
                done
                  ? 'border-emerald-500/60 bg-emerald-500/20 text-emerald-200'
                  : isActive
                    ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                    : 'border-slate-700 bg-slate-900 text-slate-400 hover:border-slate-500'
              }`}
            >
              <span>P{idx + 1}</span>
              {done && <Check className="h-2.5 w-2.5" />}
            </button>
          );
        })}
      </div>

      {currentTool !== 'cutter' ? (
        <button
          type="button"
          onClick={() => onSelectCutterTool?.()}
          className="w-full rounded-lg border border-cyan-400/60 bg-cyan-500/20 px-2.5 py-1.5 text-[10px] font-bold text-cyan-100 hover:bg-cyan-500/30 transition-colors"
        >
          {t.switchToolBtn}
        </button>
      ) : (
        <p className="text-[10px] text-slate-400 leading-snug">
          {t.clickLeadHint} · {t.idealRangeHint(state.idealMinMm, state.idealMaxMm)}
        </p>
      )}
    </div>
  );
}
