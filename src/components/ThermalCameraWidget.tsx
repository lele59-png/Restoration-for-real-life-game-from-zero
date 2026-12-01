import { AlertTriangle, CheckCircle2, Flame, ShieldAlert, Thermometer } from 'lucide-react';
import { getUiText } from '../i18n/translations';
import { AppLanguage, ThermalPalette, ThermalProbeState } from '../types/repair';

interface ThermalCameraWidgetProps {
  probe: ThermalProbeState;
  language?: AppLanguage;
  onPaletteChange: (palette: ThermalPalette) => void;
}

const PALETTES: Array<{ id: ThermalPalette; label: string; gradient: string }> = [
  {
    id: 'ironbow',
    label: 'Ironbow',
    gradient: 'linear-gradient(90deg, #070624 0%, #4b0f75 26%, #c82333 52%, #f97316 74%, #fde047 90%, #ffffff 100%)',
  },
  {
    id: 'lava',
    label: 'Lava',
    gradient: 'linear-gradient(90deg, #0b0b10 0%, #730d0d 30%, #e03d0a 58%, #fcbf1e 82%, #ffffeb 100%)',
  },
  {
    id: 'arctic',
    label: 'Arctic',
    gradient: 'linear-gradient(90deg, #071438 0%, #0a73a6 30%, #2ed1b8 58%, #fad638 82%, #fa3d2e 100%)',
  },
];

export function ThermalCameraWidget({
  probe,
  language = 'ms',
  onPaletteChange,
}: ThermalCameraWidgetProps) {
  const tw = getUiText(language).hud.thermalWidget;
  const activePalette = PALETTES.find((p) => p.id === probe.palette) ?? PALETTES[0];

  const statusMeta =
    probe.status === 'hotspot'
      ? {
          text: tw.hotspotBadge,
          color: 'text-red-400',
          Icon: Flame,
        }
      : probe.status === 'cover_blocked'
        ? {
            text: tw.blockedBadge,
            color: 'text-amber-300',
            Icon: ShieldAlert,
          }
        : probe.status === 'warm'
          ? {
              text: tw.warmBadge,
              color: 'text-amber-300',
              Icon: AlertTriangle,
            }
          : {
              text: tw.normalBadge,
              color: 'text-emerald-300',
              Icon: CheckCircle2,
            };

  const StatusIcon = statusMeta.Icon;

  return (
    <div className="w-46 @[640px]:w-58 @[920px]:w-68 rounded-xl border border-orange-500/45 bg-[#10141f]/96 p-1.5 @[640px]:p-2.5 shadow-xl text-slate-100 pointer-events-auto">
      <div className="flex items-center justify-between mb-1">
        <div className="flex items-center gap-1.5">
          <Thermometer className="h-3.5 w-3.5 text-orange-400" />
          <span className="font-display text-[10px] @[640px]:text-[11px] font-bold tracking-wide text-orange-300">
            {tw.title}
          </span>
        </div>
        <span className="font-mono-tabular text-[10px] font-semibold text-slate-300">
          {tw.maxTemp.toUpperCase()} {probe.maxBoardTempC.toFixed(1)}°C
        </span>
      </div>

      {/* Live Spot Temperature Screen */}
      <div className="rounded-lg border border-slate-700/80 bg-[#080a14] px-2 py-1.5 mb-1.5 space-y-0.5">
        <div className="flex items-baseline justify-between gap-2">
          <span
            className={`font-mono-tabular text-lg @[640px]:text-xl font-bold tracking-tight ${statusMeta.color}`}
          >
            {probe.spotTempC.toFixed(1)}
            <span className="text-xs font-semibold ml-0.5">°C</span>
          </span>
          <span className={`flex items-center gap-1 text-[10px] font-bold ${statusMeta.color}`}>
            <StatusIcon className="h-3 w-3 shrink-0" />
            {statusMeta.text}
          </span>
        </div>
        <div className="truncate text-[10px] font-medium text-slate-300">
          {probe.partName ? probe.partName : tw.prompt}
        </div>
      </div>

      {/* Thermal Color Legend Scale */}
      <div className="mb-1.5 space-y-0.5">
        <div
          className="h-2 w-full rounded-sm border border-slate-700"
          style={{ background: activePalette.gradient }}
          aria-label={tw.paletteLabel}
        />
        <div className="flex items-center justify-between font-mono-tabular text-[9px] text-slate-400">
          <span>{probe.ambientTempC.toFixed(0)}°C</span>
          <span>50°C</span>
          <span>75°C</span>
          <span className="text-amber-300 font-semibold">100°C+</span>
        </div>
      </div>

      {/* Palette Switcher */}
      <div className="grid grid-cols-3 gap-1">
        {PALETTES.map((pal) => {
          const active = probe.palette === pal.id;
          return (
            <button
              key={pal.id}
              onClick={() => onPaletteChange(pal.id)}
              className={`rounded-md py-1 text-[10px] font-semibold transition-colors ${
                active
                  ? 'bg-orange-500 text-slate-950 font-bold'
                  : 'bg-slate-800/90 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {pal.label}
            </button>
          );
        })}
      </div>

      {/* Real-Life Thermal Diagnosis */}
      <div className="phone-hide-verbose mt-1.5 border-t border-slate-800 pt-1 text-[10px] leading-snug text-slate-200 line-clamp-2">
        {probe.diagnosis}
      </div>
    </div>
  );
}
