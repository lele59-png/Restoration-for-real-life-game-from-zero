import { useEffect, useRef, useState } from 'react';
import { Flame, GripHorizontal, Pipette, RotateCcw, Thermometer, ZoomIn } from 'lucide-react';
import { AppLanguage, SolderThermalState, ToolId } from '../types/repair';

interface SolderThermalWidgetProps {
  state: SolderThermalState;
  language?: AppLanguage;
  currentTool?: ToolId;
  onSelectTool?: (tool: ToolId) => void;
  onFocusPin?: (pinIndex?: number) => void;
}

const SOLDER_TEXT: Record<
  AppLanguage,
  {
    phaseDesolder: string;
    phaseSolder: string;
    phaseReflow: string;
    phaseTinPad: string;
    phaseSolderJumper: string;
    pinLabel: (idx: number, total: number) => string;
    touchingUp: string;
    liftedDown: string;
    hintHold: string;
    hintDesolder: string;
    solderLeftLabel: string;
    moltenReadyBadge: string;
    solidNeedHeatBadge: string;
    btnSolder: string;
    btnSucker: string;
    statusCold: string;
    statusWarming: string;
    statusOptimal: string;
    statusOverheat: string;
    statusDone: string;
    macroZoomBtn: string;
    dragTitle: string;
    resetPosTitle: string;
  }
> = {
  ms: {
    phaseDesolder: 'Nyahpateri Kaki Lama (Solder + Sucker)',
    phaseSolder: 'Pateri Kaki Komponen Baru',
    phaseReflow: 'Pateri Semula Kaki Komponen',
    phaseTinPad: 'Taruh Timah Sedikit pada Pad',
    phaseSolderJumper: 'Pateri Wayar Jumper ke Pad',
    pinLabel: (idx, total) => `Kaki ${idx + 1}/${total}`,
    touchingUp: 'Sentuh: Suhu Naik ↑',
    liftedDown: 'Angkat: Suhu Turun ↓',
    hintHold: 'Tekan & tahan hujung pateri pada kaki tembaga (285–365°C). Angkat jika >385°C!',
    hintDesolder: '1) Cairkan timah dengan Solder [5] (>=183°C) · 2) Klik kaki dengan Sucker [0] hingga baki 0%.',
    solderLeftLabel: 'Baki Timah Lama',
    moltenReadyBadge: 'Cair · Sedia Sedut [0]',
    solidNeedHeatBadge: 'Pepejal · Cairkan [5]',
    btnSolder: 'Solder [5]',
    btnSucker: 'Sucker [0]',
    statusCold: 'Sejuk (<183°C)',
    statusWarming: 'Memanas...',
    statusOptimal: 'Suhu Sesuai · Memateri!',
    statusOverheat: 'Terlalu Panas! Angkat!',
    statusDone: 'Kaki Siap!',
    macroZoomBtn: 'Zum Kaki',
    dragTitle: 'Seret untuk gerakkan widget suhu',
    resetPosTitle: 'Kembalikan posisi asal',
  },
  id: {
    phaseDesolder: 'Lepas Timah Lama (Solder + Sucker)',
    phaseSolder: 'Solder Kaki Komponen Baru',
    phaseReflow: 'Solder Ulang Kaki Komponen',
    phaseTinPad: 'Beri Timah Sedikit di Pad',
    phaseSolderJumper: 'Solder Kawat Jumper ke Pad',
    pinLabel: (idx, total) => `Kaki ${idx + 1}/${total}`,
    touchingUp: 'Disentuh: Suhu Naik ↑',
    liftedDown: 'Diangkat: Suhu Turun ↓',
    hintHold: 'Tahan ujung solder di kaki tembaga (285–365°C). Angkat jika >385°C!',
    hintDesolder: '1) Cairkan timah dengan Solder [5] (>=183°C) · 2) Klik kaki dengan Sucker [0] hingga sisa 0%.',
    solderLeftLabel: 'Sisa Timah Lama',
    moltenReadyBadge: 'Cair · Sedot [0]',
    solidNeedHeatBadge: 'Padat · Panaskan [5]',
    btnSolder: 'Solder [5]',
    btnSucker: 'Sucker [0]',
    statusCold: 'Dingin (<183°C)',
    statusWarming: 'Memanas...',
    statusOptimal: 'Suhu Pas · Menyolder!',
    statusOverheat: 'Overheat! Angkat Solder!',
    statusDone: 'Kaki Selesai!',
    macroZoomBtn: 'Zoom Kaki',
    dragTitle: 'Seret untuk menggeser widget suhu',
    resetPosTitle: 'Kembalikan ke posisi awal',
  },
  en: {
    phaseDesolder: 'Desolder Pins (Solder + Sucker)',
    phaseSolder: 'Solder New Component Pins',
    phaseReflow: 'Reflow Component Pins',
    phaseTinPad: 'Pre-Tin Scraped Copper Pads',
    phaseSolderJumper: 'Solder Jumper Wire to Pads',
    pinLabel: (idx, total) => `Pin ${idx + 1}/${total}`,
    touchingUp: 'Touching: Temp Rising ↑',
    liftedDown: 'Lifted: Cooling Down ↓',
    hintHold: 'Hold iron tip on copper pin (285–365°C). Lift off if >385°C!',
    hintDesolder: '1) Melt tin with Solder [5] (>=183°C) · 2) Click pin with Sucker [0] until 0% left.',
    solderLeftLabel: 'Old Solder Left',
    moltenReadyBadge: 'Molten · Vacuum [0]',
    solidNeedHeatBadge: 'Solid · Melt [5]',
    btnSolder: 'Solder [5]',
    btnSucker: 'Sucker [0]',
    statusCold: 'Cold (<183°C)',
    statusWarming: 'Warming...',
    statusOptimal: 'Optimal Heat · Wetting!',
    statusOverheat: 'Overheat! Lift Iron!',
    statusDone: 'Pin Complete!',
    macroZoomBtn: 'Macro Zoom',
    dragTitle: 'Drag to move temperature widget',
    resetPosTitle: 'Snap back to dock',
  },
};

const POS_STORAGE_KEY = 'rfz_solder_widget_pos_v1';

function clampPos(x: number, y: number, width: number, height: number): { x: number; y: number } {
  const maxX = Math.max(8, window.innerWidth - width - 8);
  const maxY = Math.max(8, window.innerHeight - height - 8);
  return {
    x: Math.max(8, Math.min(maxX, x)),
    y: Math.max(8, Math.min(maxY, y)),
  };
}

export function SolderThermalWidget({
  state,
  language = 'ms',
  currentTool,
  onSelectTool,
  onFocusPin,
}: SolderThermalWidgetProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    origLeft: number;
    origTop: number;
    width: number;
    height: number;
  } | null>(null);

  const [pos, setPos] = useState<{ x: number; y: number } | null>(() => {
    try {
      const raw = localStorage.getItem(POS_STORAGE_KEY);
      if (!raw) return null;
      const p = JSON.parse(raw) as { x?: unknown; y?: unknown };
      if (typeof p.x === 'number' && typeof p.y === 'number') {
        return clampPos(p.x, p.y, 288, 220);
      }
    } catch {
      // ignore
    }
    return null;
  });
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    const onResize = () => {
      setPos((prev) => {
        if (!prev) return null;
        const rect = cardRef.current?.getBoundingClientRect();
        return clampPos(prev.x, prev.y, rect?.width ?? 288, rect?.height ?? 220);
      });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  if (!state.active) return null;
  const t = SOLDER_TEXT[language] ?? SOLDER_TEXT.ms;
  const isDesolder = state.phase === 'desolder';
  const isMolten = state.activePinTempC >= 183;

  const phaseTitle =
    state.phase === 'desolder'
      ? t.phaseDesolder
      : state.phase === 'solder'
        ? t.phaseSolder
        : state.phase === 'tin_pad'
          ? t.phaseTinPad
          : state.phase === 'solder_jumper'
            ? t.phaseSolderJumper
            : t.phaseReflow;

  const tempClamped = Math.max(25, Math.min(440, state.activePinTempC));
  const needlePct = ((tempClamped - 25) / (440 - 25)) * 100;
  const optStartPct = ((state.optimalMinC - 25) / (440 - 25)) * 100;
  const optEndPct = ((state.optimalMaxC - 25) / (440 - 25)) * 100;

  const tempColor =
    state.status === 'overheat'
      ? 'text-red-400'
      : isDesolder
        ? isMolten
          ? 'text-purple-300'
          : 'text-sky-300'
        : state.status === 'optimal'
          ? 'text-emerald-300'
          : state.status === 'warming'
            ? 'text-amber-300'
            : 'text-sky-300';

  const statusText = isDesolder
    ? state.status === 'overheat'
      ? t.statusOverheat
      : isMolten
        ? t.moltenReadyBadge
        : t.solidNeedHeatBadge
    : state.status === 'overheat'
      ? t.statusOverheat
      : state.status === 'optimal'
        ? t.statusOptimal
        : state.status === 'warming'
          ? t.statusWarming
          : state.status === 'done'
            ? t.statusDone
            : t.statusCold;

  const activeProg = state.pinProgress[state.activePinIndex] ?? 0;
  const activeRemaining = state.pinSolderRemaining?.[state.activePinIndex] ?? 1 - activeProg;

  const persistPos = (next: { x: number; y: number } | null) => {
    try {
      if (next) {
        localStorage.setItem(POS_STORAGE_KEY, JSON.stringify(next));
      } else {
        localStorage.removeItem(POS_STORAGE_KEY);
      }
    } catch {
      // ignore
    }
  };

  const handleHeaderPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, input, a, select')) return;
    if (!cardRef.current) return;
    e.preventDefault();
    e.stopPropagation();
    const rect = cardRef.current.getBoundingClientRect();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origLeft: rect.left,
      origTop: rect.top,
      width: rect.width,
      height: rect.height,
    };
    setDragging(true);
    setPos(clampPos(rect.left, rect.top, rect.width, rect.height));
  };

  const handleHeaderPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    e.preventDefault();
    const next = clampPos(
      d.origLeft + (e.clientX - d.startX),
      d.origTop + (e.clientY - d.startY),
      d.width,
      d.height,
    );
    setPos(next);
  };

  const handleHeaderPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragRef.current = null;
    setDragging(false);
    setPos((cur) => {
      persistPos(cur);
      return cur;
    });
  };

  const handleResetPos = () => {
    setPos(null);
    persistPos(null);
  };

  return (
    <div
      ref={cardRef}
      style={
        pos
          ? { position: 'fixed', left: `${pos.x}px`, top: `${pos.y}px`, zIndex: 42, margin: 0 }
          : undefined
      }
      className={`pointer-events-auto w-60 @[640px]:w-72 rounded-xl border bg-[#0e1522]/96 p-3 text-slate-100 shadow-2xl space-y-2 ${
        dragging
          ? 'border-amber-400 ring-2 ring-amber-400/35'
          : isDesolder && isMolten
            ? 'border-purple-400/70'
            : 'border-amber-500/45'
      }`}
    >
      {/* Draggable Header Handle */}
      <div
        onPointerDown={handleHeaderPointerDown}
        onPointerMove={handleHeaderPointerMove}
        onPointerUp={handleHeaderPointerUp}
        onPointerCancel={handleHeaderPointerUp}
        onDoubleClick={handleResetPos}
        title={t.dragTitle}
        className="flex items-center justify-between gap-1.5 cursor-grab active:cursor-grabbing select-none touch-none rounded-md -mx-1 -mt-1 px-1 py-0.5 hover:bg-slate-800/45 transition-colors"
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <GripHorizontal className="h-3.5 w-3.5 text-amber-400/75 shrink-0" />
          <Flame className="h-4 w-4 text-amber-400 shrink-0" />
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300 truncate">
              {phaseTitle}
            </div>
            <div className="text-[11px] font-semibold text-slate-200 truncate">
              {state.partName} · {t.pinLabel(state.activePinIndex, state.pinCount)}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {pos && (
            <button
              type="button"
              onClick={handleResetPos}
              title={t.resetPosTitle}
              className="rounded border border-slate-700 bg-slate-800/80 p-0.5 text-slate-300 hover:bg-slate-700 hover:text-white transition-colors"
            >
              <RotateCcw className="h-3 w-3" />
            </button>
          )}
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
          <div className={`font-mono-tabular text-base font-bold ${tempColor}`}>
            {Math.round(state.activePinTempC)}°C
          </div>
        </div>
      </div>

      {/* Contact / Cooling Physics Badge */}
      <div className="flex items-center justify-between gap-2 text-[10px] font-semibold">
        <span
          className={`flex items-center gap-1 rounded px-1.5 py-0.5 ${
            state.isTouching
              ? 'bg-orange-500/20 text-orange-200 border border-orange-500/40'
              : 'bg-sky-500/15 text-sky-200 border border-sky-500/30'
          }`}
        >
          <Thermometer className="h-3 w-3" />
          {state.isTouching ? t.touchingUp : t.liftedDown}
        </span>
        <span className={tempColor}>{statusText}</span>
      </div>

      {/* Desolder Quick Tool Switcher: Solder [5] vs Sucker [0] */}
      {isDesolder && onSelectTool && (
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => onSelectTool('solder')}
            className={`flex items-center justify-center gap-1 rounded-md border px-2 py-1 text-[10px] font-bold transition-colors ${
              currentTool === 'solder'
                ? 'border-amber-400 bg-amber-500/25 text-amber-100'
                : 'border-slate-700 bg-slate-900/90 text-slate-300 hover:border-amber-500/50'
            }`}
          >
            <Flame className="h-3 w-3 text-amber-400" />
            <span>{t.btnSolder}</span>
          </button>
          <button
            type="button"
            onClick={() => onSelectTool('sucker')}
            className={`flex items-center justify-center gap-1 rounded-md border px-2 py-1 text-[10px] font-bold transition-colors ${
              currentTool === 'sucker'
                ? 'border-purple-400 bg-purple-500/30 text-purple-100'
                : isMolten
                  ? 'border-purple-400/75 bg-purple-500/15 text-purple-200 animate-pulse hover:bg-purple-500/25'
                  : 'border-slate-700 bg-slate-900/90 text-slate-300 hover:border-purple-500/50'
            }`}
          >
            <Pipette className="h-3 w-3 text-purple-300" />
            <span>{t.btnSucker}</span>
          </button>
        </div>
      )}

      {/* Thermal Spectrum Gauge with Optimal Green Window */}
      <div className="space-y-1">
        <div className="relative h-3 w-full overflow-hidden rounded-full border border-slate-700 bg-slate-900">
          {/* Optimal wetting temperature zone */}
          <div
            className="absolute inset-y-0 bg-emerald-500/45 border-x border-emerald-400/70"
            style={{
              left: `${optStartPct}%`,
              width: `${optEndPct - optStartPct}%`,
            }}
          />
          {/* Overheat danger tail */}
          <div
            className="absolute inset-y-0 right-0 bg-red-500/35"
            style={{ width: `${100 - ((state.overheatTempC - 25) / (440 - 25)) * 100}%` }}
          />
          {/* Live Temp Needle */}
          <div
            className="absolute inset-y-0 w-1 bg-white shadow-[0_0_6px_#ffffff]"
            style={{ left: `calc(${Math.max(1, Math.min(98, needlePct))}% - 2px)` }}
          />
        </div>
        <div className="flex justify-between font-mono-tabular text-[9px] text-slate-400">
          <span>26°C</span>
          <span className="text-emerald-300">
            {isDesolder ? '≥183°C' : `${state.optimalMinC}–${state.optimalMaxC}°C`}
          </span>
          <span className="text-red-400">{state.overheatTempC}°C+</span>
        </div>
      </div>

      {/* Active Pin Solder Wetting OR Desolder Remaining Solder */}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-[10px] text-slate-300">
          <span>
            {isDesolder ? t.solderLeftLabel : t.pinLabel(state.activePinIndex, state.pinCount)}
          </span>
          <span
            className={`font-mono-tabular font-bold ${
              isDesolder ? 'text-purple-300' : 'text-amber-300'
            }`}
          >
            {isDesolder
              ? `${Math.round(Math.max(0, Math.min(1, activeRemaining)) * 100)}%`
              : `${Math.round(Math.min(1, activeProg) * 100)}%`}
          </span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
          <div
            className={`h-full rounded-full transition-[width] duration-75 ${
              isDesolder ? 'bg-purple-400' : 'bg-emerald-400'
            }`}
            style={{
              width: `${
                isDesolder
                  ? Math.round(Math.max(0, Math.min(1, activeRemaining)) * 100)
                  : Math.round(Math.min(1, activeProg) * 100)
              }%`,
            }}
          />
        </div>
      </div>

      {/* All Component Pins Status Strip (clickable to macro-zoom onto specific pin) */}
      <div className="flex items-center gap-1 pt-0.5">
        {Array.from({ length: state.pinCount }).map((_, idx) => {
          const done = state.pinDone[idx];
          const isActive = idx === state.activePinIndex;
          const prog = state.pinProgress[idx] ?? 0;
          const rem = state.pinSolderRemaining?.[idx] ?? 1 - prog;
          const pinTemp = Math.round(state.pinTempsC[idx] ?? 26);
          return (
            <button
              type="button"
              key={idx}
              onClick={() => onFocusPin?.(idx)}
              className={`flex-1 rounded border px-1 py-0.5 text-center font-mono-tabular text-[9px] font-bold transition-colors hover:brightness-110 ${
                done
                  ? 'border-emerald-500/60 bg-emerald-500/20 text-emerald-200'
                  : isActive
                    ? isDesolder && pinTemp >= 183
                      ? 'border-purple-400 bg-purple-500/25 text-purple-100'
                      : 'border-amber-400 bg-amber-500/20 text-amber-200'
                    : 'border-slate-700 bg-slate-900 text-slate-400 hover:border-slate-500'
              }`}
            >
              P{idx + 1}{' '}
              {done
                ? '✓'
                : isDesolder
                  ? `${Math.round(rem * 100)}%`
                  : prog > 0
                    ? `${Math.round(prog * 100)}%`
                    : `${pinTemp}°`}
            </button>
          );
        })}
      </div>

      <p className="text-[10px] text-slate-400 leading-snug">
        {isDesolder ? t.hintDesolder : t.hintHold}
      </p>
    </div>
  );
}
