import {
  AlertTriangle,
  Check,
  Cpu,
  Crown,
  Flame,
  ShieldAlert,
  ShieldCheck,
  Shuffle,
  Wrench,
  X,
} from 'lucide-react';
import { getDifficultyProfiles, getUiText } from '../i18n/translations';
import { AppLanguage, CareerProgress, RepairDifficulty } from '../types/repair';

interface DifficultyModalProps {
  open: boolean;
  difficulty: RepairDifficulty;
  career?: CareerProgress;
  inWorkbench: boolean;
  language?: AppLanguage;
  onClose: () => void;
}

const ORDER: RepairDifficulty[] = ['easy', 'normal', 'hard', 'expert'];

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
  expert: {
    Icon: Crown,
    activeBorder: 'border-fuchsia-500 bg-fuchsia-500/14',
    iconBg: 'bg-fuchsia-500/20 text-fuchsia-300',
    badgeCls: 'bg-fuchsia-500/20 text-fuchsia-200 border-fuchsia-500/45',
  },
};

export function DifficultyModal({
  open,
  difficulty,
  career,
  inWorkbench,
  language = 'ms',
  onClose,
}: DifficultyModalProps) {
  if (!open) return null;

  const ui = getUiText(language);
  const dText = ui.difficultyModal;
  const profiles = getDifficultyProfiles(language);
  const streak = career?.hardExpertStreak ?? 0;
  const streakBonusActive = Boolean(career?.streakBonusActive);

  const streakLabel =
    language === 'en'
      ? streakBonusActive
        ? `Hard/Expert Streak: ${streak} in a row (+15% Balance Bonus Active!)`
        : `Hard/Expert Zero-Mistake Streak: ${streak}/3 (+15% bonus at 3x)`
      : language === 'id'
        ? streakBonusActive
          ? `Streak Hard/Expert: ${streak}x beruntun (Bonus Saldo +15% Aktif!)`
          : `Streak Hard/Expert Tanpa Kesalahan: ${streak}/3 (Bonus +15% di 3x)`
        : streakBonusActive
          ? `Streak Sukar/Pakar: ${streak}x berturut-turut (Bonus Baki +15% Aktif!)`
          : `Streak Sukar/Pakar Tanpa Kesilapan: ${streak}/3 (Bonus +15% pada 3x)`;

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 p-2.5 @[640px]:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="difficulty-title"
    >
      <div className="w-full max-w-4xl rounded-xl border border-slate-700/80 bg-[#111824] text-slate-100 shadow-2xl overflow-hidden max-h-full flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-2.5 @[640px]:px-5 @[640px]:py-3 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4.5 w-4.5 @[640px]:h-5 @[640px]:w-5 text-amber-400 shrink-0" />
              <h2 id="difficulty-title" className="font-display text-sm @[640px]:text-lg font-bold tracking-wide truncate">
                {dText.title}
              </h2>
              <span className="inline-flex items-center gap-1 rounded border border-sky-500/45 bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-bold text-sky-200 shrink-0">
                <Shuffle className="h-3 w-3" />
                {dText.randomBadge}
              </span>
            </div>
            <p className="text-[11px] @[640px]:text-xs text-slate-400 mt-0.5">
              {dText.subtitle}
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 @[640px]:p-2 text-slate-400 hover:bg-slate-800 hover:text-slate-100 transition-colors shrink-0"
            aria-label={ui.guideModal.closeBtn}
          >
            <X className="h-4.5 w-4.5 @[640px]:h-5 @[640px]:w-5" />
          </button>
        </div>

        {/* Informational Difficulty Tier Cards (Current Roll Highlighted) */}
        <div className="modal-scroll flex-1 min-h-0 overflow-y-auto px-4 py-2.5 @[640px]:px-5 @[640px]:py-3.5 space-y-2.5">
          {career && (
            <div
              className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-[11px] @[640px]:text-xs font-semibold ${
                streakBonusActive
                  ? 'border-emerald-500/55 bg-emerald-500/15 text-emerald-200'
                  : 'border-amber-500/35 bg-amber-500/10 text-amber-200'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <Flame className={`h-4 w-4 shrink-0 ${streakBonusActive ? 'text-emerald-400' : 'text-amber-400'}`} />
                <span className="truncate">{streakLabel}</span>
              </div>
              <span className="font-mono-tabular rounded border border-current/30 px-1.5 py-0.5 text-[10px] shrink-0">
                {streakBonusActive ? '+15%' : `${Math.min(3, streak)}/3`}
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 @[500px]:grid-cols-2 @[820px]:grid-cols-4 gap-2 @[640px]:gap-3">
            {ORDER.map((id) => {
              const profile = profiles[id];
              const style = DIFFICULTY_STYLES[id];
              const Icon = style.Icon;
              const active = difficulty === id;

              return (
                <div
                  key={id}
                  className={`relative flex flex-col justify-between rounded-xl border p-2.5 @[640px]:p-3.5 text-left ${
                    active
                      ? style.activeBorder
                      : 'border-slate-800/90 bg-[#0d131d] opacity-75'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-1.5">
                      <div className={`flex h-7 w-7 @[640px]:h-9 @[640px]:w-9 items-center justify-center rounded-lg ${style.iconBg}`}>
                        <Icon className="h-4 w-4 @[640px]:h-5 @[640px]:w-5" />
                      </div>
                      <span
                        className={`rounded-md border px-1.5 @[640px]:px-2 py-0.5 font-mono-tabular text-[10px] font-bold ${style.badgeCls}`}
                      >
                        {profile.maxMistakes}x
                      </span>
                    </div>

                    <div>
                      <div className="flex items-center justify-between gap-1">
                        <h3 className="font-display text-xs @[640px]:text-base font-bold text-slate-100 truncate">
                          {profile.name}
                        </h3>
                        {active && (
                          <span className="inline-flex items-center gap-0.5 rounded bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-bold text-amber-300 shrink-0">
                            <Check className="h-3 w-3" />
                            {dText.activeLabel}
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] @[640px]:text-[11px] text-slate-300 leading-snug mt-0.5">
                        {profile.tagline}
                      </p>
                    </div>

                    <div className="space-y-1 border-t border-slate-800/90 pt-1.5 text-[10px] @[640px]:text-[11px] leading-snug">
                      <div className="flex items-start gap-1 text-slate-300">
                        <Cpu className="h-3 w-3 @[640px]:h-3.5 @[640px]:w-3.5 text-sky-400 shrink-0 mt-0.5" />
                        <span>{profile.faultSummary}</span>
                      </div>
                      <div className="flex items-start gap-1 text-slate-300">
                        <AlertTriangle className="h-3 w-3 @[640px]:h-3.5 @[640px]:w-3.5 text-amber-400 shrink-0 mt-0.5" />
                        <span>{profile.safetySummary}</span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {inWorkbench && (
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-[11px] text-amber-200">
              {dText.activeLabel}: <span className="font-bold">{profiles[difficulty].name}</span> · {dText.maxMistakesLabel}: {profiles[difficulty].maxMistakes}x
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-slate-800 px-4 py-2.5 @[640px]:px-5 @[640px]:py-3 bg-[#0d131d] shrink-0">
          <button
            onClick={onClose}
            className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 transition-colors"
          >
            <Check className="h-3.5 w-3.5" />
            {dText.useModeBtn}
          </button>
        </div>
      </div>
    </div>
  );
}
