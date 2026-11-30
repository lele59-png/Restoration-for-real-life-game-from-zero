import {
  BookOpen,
  CheckCircle2,
  Cpu,
  Laptop,
  Maximize2,
  Monitor,
  MonitorCog,
  Play,
  Smartphone,
  Speaker,
  Zap,
} from 'lucide-react';
import { DEVICE_LIST } from '../data/devices';
import { CareerProgress, DeviceId, RepairSettings } from '../types/repair';

interface DeviceSelectScreenProps {
  career: CareerProgress;
  settings: RepairSettings;
  onSelectDevice: (id: DeviceId) => void;
  onOpenSettings: () => void;
  onOpenGuide: () => void;
  onEnterFullscreenLandscape: () => void;
}

const DEVICE_ICONS: Record<DeviceId, typeof Smartphone> = {
  smartphone: Smartphone,
  laptop: Laptop,
  psu: Zap,
  monitor: Monitor,
  amplifier: Speaker,
};

export function DeviceSelectScreen({
  career,
  settings,
  onSelectDevice,
  onOpenSettings,
  onOpenGuide,
  onEnterFullscreenLandscape,
}: DeviceSelectScreenProps) {
  const completedCount = Object.keys(career.completedDevices).length;

  return (
    <div className="fixed inset-0 z-30 flex flex-col bg-[#0b0f17] text-slate-100 h-dvh overflow-hidden">
      {/* Compact 1-Row Top Bar */}
      <header className="safe-px flex items-center justify-between gap-3 border-b border-slate-800/90 py-2.5 max-w-7xl w-full mx-auto shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="font-display text-base sm:text-lg font-bold tracking-wide text-slate-100 whitespace-nowrap shrink-0">
            restoration from <span className="text-red-500">zer0</span>
          </div>
          <span className="hidden md:inline text-xs text-slate-400 truncate">
            Selesai {completedCount}/{DEVICE_LIST.length} · Total Servis {career.totalRepairs}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={onEnterFullscreenLandscape}
            className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#131b29] px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            title="Skrin Penuh Landskap"
          >
            <Maximize2 className="h-3.5 w-3.5 text-emerald-400" />
            <span className="hidden lg:inline">Skrin Penuh</span>
          </button>
          <button
            onClick={onOpenGuide}
            className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#131b29] px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <BookOpen className="h-3.5 w-3.5 text-sky-400" />
            <span>Panduan Real-Life</span>
          </button>
          <button
            onClick={onOpenSettings}
            className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#131b29] px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <MonitorCog className="h-3.5 w-3.5 text-amber-400" />
            <span>
              FPS ({settings.fpsLimit === 0 ? 'Max' : settings.fpsLimit})
            </span>
          </button>
        </div>
      </header>

      {/* Main Content Fitted to Landscape Screen */}
      <main className="safe-px flex-1 min-h-0 w-full max-w-7xl mx-auto py-3 sm:py-4 flex flex-col gap-3 overflow-y-auto">
        {/* Compact Title & Stats Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div>
            <h1 className="font-display text-lg sm:text-2xl font-bold tracking-tight text-slate-50">
              Pilih Perangkat Elektronik di Meja Servis
            </h1>
            <p className="text-[11px] sm:text-xs text-slate-400">
              Simulasi perbaikan 3D dengan Multimeter Digital, Safety K3 (ESD &amp; 400V), Solder
              350°C, dan panduan kerja nyata.
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs text-slate-400 md:hidden">
            <span className="font-mono-tabular text-slate-200 font-semibold">
              {completedCount}/{DEVICE_LIST.length} Selesai
            </span>
          </div>
        </div>

        {/* 3x2 Responsive Landscape Grid that Fits Screen Cleanly */}
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3.5 flex-1 min-h-0">
          {DEVICE_LIST.map((device) => {
            const Icon = DEVICE_ICONS[device.id];
            const record = career.completedDevices[device.id];

            return (
              <div
                key={device.id}
                className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#111824] p-3 sm:p-4 hover:border-slate-600 transition-colors min-h-0"
              >
                <div className="space-y-1.5 sm:space-y-2 min-h-0">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#182234] text-amber-400 border border-slate-700/70 shrink-0">
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <h2 className="truncate font-display text-sm sm:text-base font-bold text-slate-100 leading-tight">
                          {device.name}
                        </h2>
                        <div className="truncate text-[11px] text-slate-400">
                          {device.difficulty} · {device.steps.length} Langkah
                        </div>
                      </div>
                    </div>
                    {record && (
                      <CheckCircle2
                        className="h-4 w-4 text-emerald-400 shrink-0"
                        aria-label="Selesai"
                      />
                    )}
                  </div>

                  <p className="line-clamp-2 text-[11px] sm:text-xs text-slate-300 leading-snug">
                    {device.realLifeSymptom}
                  </p>
                </div>

                <button
                  onClick={() => onSelectDevice(device.id)}
                  className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-lg bg-amber-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 transition-colors shrink-0"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  Servis 3D
                </button>
              </div>
            );
          })}

          {/* Real-Life Technician Pocket Guide Card */}
          <div className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#0f1622] p-3 sm:p-4 min-h-0">
            <div className="space-y-1.5 sm:space-y-2 min-h-0">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#162235] text-sky-400 border border-slate-700/70 shrink-0">
                  <Cpu className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="font-display text-sm sm:text-base font-bold text-slate-100 leading-tight">
                    Buku Saku Teknisi
                  </h2>
                  <div className="text-[11px] text-slate-400">Panduan Real-Life</div>
                </div>
              </div>
              <p className="line-clamp-2 text-[11px] sm:text-xs text-slate-300 leading-snug">
                Cara cek sekring OL/Beep, ukur elco kembung, tes baterai, dan teknik solder aman.
              </p>
            </div>
            <button
              onClick={onOpenGuide}
              className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-2 text-xs font-semibold text-slate-100 hover:bg-slate-700 transition-colors shrink-0"
            >
              <BookOpen className="h-3.5 w-3.5 text-sky-400" />
              Buka Panduan
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
