import {
  BookOpen,
  CheckCircle2,
  Cpu,
  History,
  Laptop,
  Maximize2,
  Minimize2,
  Monitor,
  MonitorCog,
  Package,
  Play,
  ShieldAlert,
  Smartphone,
  Speaker,
  Zap,
} from 'lucide-react';
import { DEVICE_LIST } from '../data/devices';
import {
  formatRupiah,
  getDeviceMissingPartsCount,
  SPARE_PART_CATALOG,
} from '../data/spareParts';
import {
  CareerProgress,
  DeviceId,
  DIFFICULTY_PROFILES,
  RepairDifficulty,
  RepairJournalSession,
  RepairSettings,
  SparePartsInventoryState,
} from '../types/repair';

interface DeviceSelectScreenProps {
  career: CareerProgress;
  settings: RepairSettings;
  difficulty: RepairDifficulty;
  journalSessions: RepairJournalSession[];
  inventory: SparePartsInventoryState;
  isFullscreen: boolean;
  onSelectDevice: (id: DeviceId) => void;
  onOpenDifficulty: () => void;
  onOpenJournal: (deviceId?: DeviceId) => void;
  onOpenInventory: (deviceId?: DeviceId) => void;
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
  difficulty,
  journalSessions,
  inventory,
  isFullscreen,
  onSelectDevice,
  onOpenDifficulty,
  onOpenJournal,
  onOpenInventory,
  onOpenSettings,
  onOpenGuide,
  onEnterFullscreenLandscape,
}: DeviceSelectScreenProps) {
  const completedCount = Object.keys(career.completedDevices).length;
  const diffProfile = DIFFICULTY_PROFILES[difficulty];
  const lowOrOutCount = SPARE_PART_CATALOG.filter((item) => {
    const entry = inventory.stock[item.id];
    return !entry || entry.quantity === 0 || entry.quantity < entry.minThreshold;
  }).length;
  const diffColor =
    difficulty === 'hard'
      ? 'border-red-500/50 bg-red-500/15 text-red-200 hover:bg-red-500/25'
      : difficulty === 'easy'
        ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
        : 'border-amber-500/45 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25';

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

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 overflow-x-auto">
          <button
            onClick={() => onOpenInventory()}
            className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              lowOrOutCount > 0
                ? 'border-amber-500/55 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                : 'border-slate-700 bg-[#131b29] text-slate-200 hover:bg-slate-800'
            }`}
            title="Inventori Spare Part & Toko Komponen"
          >
            <Package className="h-3.5 w-3.5 text-amber-400 shrink-0" />
            <span>Stok</span>
            <span className="font-mono-tabular text-amber-300">
              {formatRupiah(inventory.balance)}
            </span>
          </button>
          <button
            onClick={onOpenDifficulty}
            className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${diffColor}`}
            title="Pilih Tingkat Kesulitan (Easy, Normal, Hard)"
          >
            <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
            <span>{diffProfile.name.split(' ')[0]}</span>
          </button>
          <button
            onClick={onEnterFullscreenLandscape}
            className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              isFullscreen
                ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                : 'border-slate-700 bg-[#131b29] text-slate-200 hover:bg-slate-800'
            }`}
            title={isFullscreen ? 'Keluar Skrin Penuh' : 'Skrin Penuh Landskap'}
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5 text-emerald-400" />
            )}
            <span className="hidden xl:inline">
              {isFullscreen ? 'Keluar Skrin Penuh' : 'Skrin Penuh'}
            </span>
          </button>
          <button
            onClick={() => onOpenJournal()}
            className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#131b29] px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            title="Jurnal & Riwayat Perbaikan"
          >
            <History className="h-3.5 w-3.5 text-amber-400" />
            <span className="hidden sm:inline">
              Jurnal{journalSessions.length > 0 ? ` (${journalSessions.length})` : ''}
            </span>
          </button>
          <button
            onClick={onOpenGuide}
            className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#131b29] px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <BookOpen className="h-3.5 w-3.5 text-sky-400" />
            <span className="hidden lg:inline">Panduan Real-Life</span>
            <span className="lg:hidden">Panduan</span>
          </button>
          <button
            onClick={onOpenSettings}
            className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#131b29] px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <MonitorCog className="h-3.5 w-3.5 text-amber-400" />
            <span className="font-mono-tabular">
              {settings.fpsLimit === 0 ? 'Max' : settings.fpsLimit} FPS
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
              350°C, dan manajemen stok komponen bengkel.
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
            const deviceSessionCount = journalSessions.filter(
              (s) => s.deviceId === device.id,
            ).length;
            const missingParts = getDeviceMissingPartsCount(device.id, inventory.stock);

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
                          {device.difficulty} · {device.steps.length} Langkah ·{' '}
                          <span className={missingParts > 0 ? 'text-amber-300 font-medium' : 'text-emerald-300'}>
                            {missingParts > 0 ? `Kurang ${missingParts} part` : 'Stok Siap'}
                          </span>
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

                <div className="mt-2.5 flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => onSelectDevice(device.id)}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-amber-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 transition-colors"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    Servis 3D
                  </button>
                  <button
                    onClick={() => onOpenInventory(device.id)}
                    className={`flex items-center justify-center gap-1 rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors shrink-0 ${
                      missingParts > 0
                        ? 'border-amber-500/50 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                        : 'border-slate-700 bg-slate-800/80 text-slate-200 hover:bg-slate-700'
                    }`}
                    title={`Cek & beli spare part untuk ${device.name}`}
                  >
                    <Package className="h-3.5 w-3.5 text-amber-400" />
                  </button>
                  {deviceSessionCount > 0 && (
                    <button
                      onClick={() => onOpenJournal(device.id)}
                      className="flex items-center justify-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 transition-colors shrink-0"
                      title={`Lihat jurnal riwayat ${device.name} (${deviceSessionCount})`}
                    >
                      <History className="h-3.5 w-3.5 text-amber-400" />
                      <span className="font-mono-tabular text-[11px]">{deviceSessionCount}</span>
                    </button>
                  )}
                </div>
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
