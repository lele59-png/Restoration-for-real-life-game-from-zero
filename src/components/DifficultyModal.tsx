import { AlertTriangle, Check, Cpu, Flame, Play, ShieldAlert, ShieldCheck, Wrench, X } from 'lucide-react';
import { DIFFICULTY_PROFILES, RepairDifficulty } from '../types/repair';

interface DifficultyModalProps {
  open: boolean;
  difficulty: RepairDifficulty;
  pendingDeviceName?: string | null;
  inWorkbench: boolean;
  onSelectDifficulty: (difficulty: RepairDifficulty) => void;
  onConfirmStart?: () => void;
  onClose: () => void;
}

const ORDER: RepairDifficulty[] = ['easy', 'normal', 'hard'];

const DIFFICULTY_STYLES: Record<
  RepairDifficulty,
  {
    Icon: typeof ShieldCheck;
    activeBorder: string;
    iconBg: string;
    badgeCls: string;
  }
> = {
  easy: {
    Icon: ShieldCheck,
    activeBorder: 'border-emerald-500 bg-emerald-500/12',
    iconBg: 'bg-emerald-500/20 text-emerald-400',
    badgeCls: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
  },
  normal: {
    Icon: Wrench,
    activeBorder: 'border-amber-500 bg-amber-500/12',
    iconBg: 'bg-amber-500/20 text-amber-400',
    badgeCls: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  },
  hard: {
    Icon: Flame,
    activeBorder: 'border-red-500 bg-red-500/12',
    iconBg: 'bg-red-500/20 text-red-400',
    badgeCls: 'bg-red-500/20 text-red-300 border-red-500/40',
  },
};

export function DifficultyModal({
  open,
  difficulty,
  pendingDeviceName,
  inWorkbench,
  onSelectDifficulty,
  onConfirmStart,
  onClose,
}: DifficultyModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="difficulty-title"
    >
      <div className="w-full max-w-2xl rounded-xl border border-slate-700/80 bg-[#111824] text-slate-100 shadow-2xl overflow-hidden max-h-[92dvh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-5 w-5 text-amber-400 shrink-0" />
              <h2 id="difficulty-title" className="font-display text-base sm:text-lg font-bold tracking-wide truncate">
                Pilih Tingkat Kesulitan Servis
              </h2>
            </div>
            {pendingDeviceName && (
              <p className="text-xs text-sky-300 mt-0.5 truncate">
                Perangkat dipilih: <span className="font-semibold">{pendingDeviceName}</span>
              </p>
            )}
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-slate-100 transition-colors shrink-0"
            aria-label="Tutup pemilihan kesulitan"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Difficulty Cards */}
        <div className="overflow-y-auto px-5 py-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {ORDER.map((id) => {
              const profile = DIFFICULTY_PROFILES[id];
              const style = DIFFICULTY_STYLES[id];
              const Icon = style.Icon;
              const active = difficulty === id;

              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelectDifficulty(id)}
                  className={`relative flex flex-col justify-between rounded-xl border p-3.5 text-left transition-colors ${
                    active
                      ? style.activeBorder
                      : 'border-slate-800 bg-[#0d131d] hover:border-slate-600'
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${style.iconBg}`}>
                        <Icon className="h-5 w-5" />
                      </div>
                      <span
                        className={`rounded-md border px-2 py-0.5 font-mono-tabular text-[10px] font-bold ${style.badgeCls}`}
                      >
                        Maks {profile.maxMistakes}x Salah
                      </span>
                    </div>

                    <div>
                      <div className="flex items-center gap-1.5">
                        <h3 className="font-display text-sm sm:text-base font-bold text-slate-100">
                          {profile.name}
                        </h3>
                        {active && <Check className="h-4 w-4 text-amber-400 shrink-0" />}
                      </div>
                      <p className="text-[11px] text-slate-300 leading-snug mt-0.5">
                        {profile.tagline}
                      </p>
                    </div>

                    <div className="space-y-1.5 border-t border-slate-800/90 pt-2 text-[11px] leading-snug">
                      <div className="flex items-start gap-1.5 text-slate-300">
                        <Cpu className="h-3.5 w-3.5 text-sky-400 shrink-0 mt-0.5" />
                        <span>{profile.faultSummary}</span>
                      </div>
                      <div className="flex items-start gap-1.5 text-slate-300">
                        <AlertTriangle className="h-3.5 w-3.5 text-amber-400 shrink-0 mt-0.5" />
                        <span>{profile.safetySummary}</span>
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {inWorkbench && !pendingDeviceName && (
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 text-[11px] text-amber-200">
              Mengubah tingkat kesulitan saat di meja servis akan memulai ulang perbaikan perangkat ini dengan aturan baru.
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-slate-800 px-5 py-3.5 bg-[#0d131d]">
          <button
            onClick={onClose}
            className="rounded-lg border border-slate-700 bg-slate-800/80 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 transition-colors"
          >
            Batal
          </button>
          <button
            onClick={() => {
              if (onConfirmStart) {
                onConfirmStart();
              } else {
                onClose();
              }
            }}
            className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 transition-colors"
          >
            {pendingDeviceName ? (
              <>
                <Play className="h-3.5 w-3.5 fill-current" />
                Mulai Servis 3D
              </>
            ) : (
              <>
                <Check className="h-3.5 w-3.5" />
                Terapkan ({DIFFICULTY_PROFILES[difficulty].name})
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
