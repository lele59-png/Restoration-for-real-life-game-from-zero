import { AnimatePresence, motion } from 'motion/react';
import {
  Award,
  CalendarCheck2,
  Camera,
  CheckCircle2,
  ChevronRight,
  Coins,
  Crown,
  Flame,
  Lock,
  ShieldCheck,
  Sparkles,
  Trash2,
  Trophy,
  User,
} from 'lucide-react';
import { ChangeEvent, useMemo, useState } from 'react';
import {
  getDailyLoginBonusRate,
  isDailyFirstRepairBonusAvailable,
} from '../data/spareParts';
import {
  computeTechnicianProfile,
  TECHNICIAN_RANKS,
} from '../data/technicianProfile';
import {
  AppLanguage,
  CareerProgress,
  RepairJournalSession,
  SparePartsInventoryState,
} from '../types/repair';
import { ZAmount } from './ZCurrency';

export const TECHNICIAN_AVATAR_STORAGE_KEY = 'rfz_technician_avatar_v1';

export function loadTechnicianAvatar(): string | null {
  try {
    const raw = localStorage.getItem(TECHNICIAN_AVATAR_STORAGE_KEY);
    if (raw && raw.startsWith('data:image/')) return raw;
  } catch {
    // ignore storage failures
  }
  return null;
}

export function saveTechnicianAvatar(dataUrl: string | null): void {
  try {
    if (dataUrl) {
      localStorage.setItem(TECHNICIAN_AVATAR_STORAGE_KEY, dataUrl);
    } else {
      localStorage.removeItem(TECHNICIAN_AVATAR_STORAGE_KEY);
    }
  } catch {
    // ignore quota errors
  }
}

async function resizeAvatarImageFile(file: File): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Invalid image file'));
      el.src = objectUrl;
    });

    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');

    const minSide = Math.max(1, Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height));
    const sx = ((img.naturalWidth || img.width) - minSide) / 2;
    const sy = ((img.naturalHeight || img.height) - minSide) / 2;
    ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
    return canvas.toDataURL('image/jpeg', 0.85);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

const PROFILE_COPY: Record<
  AppLanguage,
  {
    profileChip: string;
    rankShort: string;
    panelTitle: string;
    tapAnywhereClose: string;
    uploadPhoto: string;
    changePhoto: string;
    removePhoto: string;
    photoError: string;
    currentZer: string;
    earnedZer: string;
    dailyStreakLabel: string;
    dailyDays: (n: number) => string;
    dailyReadyBadge: (pct: number) => string;
    dailyClaimedBadge: string;
    xpLabel: string;
    nextRankLabel: string;
    maxRankReached: string;
    rankLadderTitle: string;
    rankLowToHigh: string;
    achievementsTitle: string;
    repairsLabel: string;
    perfectLabel: string;
  }
> = {
  ms: {
    profileChip: 'Profil',
    rankShort: 'Rank',
    panelTitle: 'Profil Juruteknik zer0',
    tapAnywhereClose: 'Tekan di mana-mana sahaja untuk tutup',
    uploadPhoto: 'Muat Naik Foto',
    changePhoto: 'Tukar Foto',
    removePhoto: 'Padam',
    photoError: 'Gagal memproses gambar.',
    currentZer: 'Baki ZER',
    earnedZer: 'Jumlah ZER Diperoleh',
    dailyStreakLabel: 'Streak Harian',
    dailyDays: (n) => `${n} Hari`,
    dailyReadyBadge: (pct) => `Bonus Servis Pertama +${pct}% Aktif`,
    dailyClaimedBadge: 'Bonus Hari Ini Dituntut',
    xpLabel: 'XP Bengkel',
    nextRankLabel: 'Ke Rank Seterusnya',
    maxRankReached: 'Rank Tertinggi Dicapai!',
    rankLadderTitle: 'Tangga Rank',
    rankLowToHigh: 'Rendah → Tinggi',
    achievementsTitle: 'Pencapaian (Achievement)',
    repairsLabel: 'Servis',
    perfectLabel: 'K3 Sempurna',
  },
  id: {
    profileChip: 'Profil',
    rankShort: 'Rank',
    panelTitle: 'Profil Teknisi zer0',
    tapAnywhereClose: 'Tekan di mana saja untuk tutup',
    uploadPhoto: 'Unggah Foto',
    changePhoto: 'Ganti Foto',
    removePhoto: 'Hapus',
    photoError: 'Gagal memproses gambar.',
    currentZer: 'Saldo ZER',
    earnedZer: 'Total ZER Didapat',
    dailyStreakLabel: 'Streak Harian',
    dailyDays: (n) => `${n} Hari`,
    dailyReadyBadge: (pct) => `Bonus Servis Pertama +${pct}% Aktif`,
    dailyClaimedBadge: 'Bonus Hari Ini Diklaim',
    xpLabel: 'XP Bengkel',
    nextRankLabel: 'Menuju Rank Berikutnya',
    maxRankReached: 'Rank Tertinggi Tercapai!',
    rankLadderTitle: 'Tangga Rank',
    rankLowToHigh: 'Rendah → Tinggi',
    achievementsTitle: 'Pencapaian (Achievement)',
    repairsLabel: 'Servis',
    perfectLabel: 'K3 Sempurna',
  },
  en: {
    profileChip: 'Profile',
    rankShort: 'Rank',
    panelTitle: 'zer0 Technician Profile',
    tapAnywhereClose: 'Tap anywhere to close',
    uploadPhoto: 'Upload Photo',
    changePhoto: 'Change Photo',
    removePhoto: 'Reset',
    photoError: 'Failed to process image.',
    currentZer: 'ZER Balance',
    earnedZer: 'Total ZER Earned',
    dailyStreakLabel: 'Daily Streak',
    dailyDays: (n) => `${n} Day${n === 1 ? '' : 's'}`,
    dailyReadyBadge: (pct) => `1st Repair Bonus +${pct}% Ready`,
    dailyClaimedBadge: 'Daily Bonus Claimed',
    xpLabel: 'Workshop XP',
    nextRankLabel: 'Next Rank Progress',
    maxRankReached: 'Highest Rank Reached!',
    rankLadderTitle: 'Rank Progression',
    rankLowToHigh: 'Low → High',
    achievementsTitle: 'Achievements',
    repairsLabel: 'Repairs',
    perfectLabel: '0-Mistake',
  },
};

interface TechnicianProfileTriggerProps {
  career: CareerProgress;
  inventory: SparePartsInventoryState;
  journalSessions: RepairJournalSession[];
  language: AppLanguage;
  avatarUrl?: string | null;
  onOpen: () => void;
}

export function TechnicianProfileTrigger({
  career,
  inventory,
  journalSessions,
  language,
  avatarUrl,
  onOpen,
}: TechnicianProfileTriggerProps) {
  const copy = PROFILE_COPY[language] ?? PROFILE_COPY.ms;
  const profile = useMemo(
    () => computeTechnicianProfile(career, inventory, journalSessions, language),
    [career, inventory, journalSessions, language],
  );
  const dailyBonusReady = isDailyFirstRepairBonusAvailable(career);
  const resolvedAvatar = avatarUrl !== undefined ? avatarUrl : loadTechnicianAvatar();

  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex items-center gap-1.5 rounded-lg border border-red-500/45 bg-gradient-to-r from-[#190d14] to-[#121a2b] px-2 py-1 text-left shadow-md hover:border-red-400/75 hover:brightness-110 transition shrink-0"
      title={copy.panelTitle}
    >
      <div className="relative flex h-6 w-6 items-center justify-center rounded-md border border-red-500/50 bg-[#230b11] text-red-300 shrink-0">
        {resolvedAvatar ? (
          <img
            src={resolvedAvatar}
            alt={copy.panelTitle}
            className="h-full w-full rounded-[5px] object-cover"
          />
        ) : (
          <User className="h-3.5 w-3.5" />
        )}
        {dailyBonusReady && (
          <span
            className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-emerald-400 ring-1 ring-[#0d1420]"
            aria-hidden="true"
          />
        )}
      </div>
      <div className="min-w-0 leading-none">
        <div className="flex items-center gap-1">
          <span className="font-display text-[10px] @[640px]:text-[11px] font-bold text-slate-100 whitespace-nowrap">
            {copy.rankShort} {profile.currentRank.level}
          </span>
          <span className="hidden @[860px]:inline text-[10px] font-semibold text-amber-300 truncate max-w-[110px]">
            · {profile.currentRank.titles[language]}
          </span>
        </div>
        <div className="mt-0.5 flex items-center gap-1.5 text-[9px] font-mono-tabular text-slate-300 whitespace-nowrap">
          <span className="text-amber-300 font-bold">{inventory.balance} ZER</span>
          <span className="text-slate-500">·</span>
          <span className="text-emerald-300 font-semibold">
            {profile.unlockedAchievementsCount}/{profile.achievements.length} ★
          </span>
        </div>
      </div>
      <ChevronRight className="h-3 w-3 text-slate-400 shrink-0" />
    </button>
  );
}

interface TechnicianProfileOverlayProps {
  open: boolean;
  career: CareerProgress;
  inventory: SparePartsInventoryState;
  journalSessions: RepairJournalSession[];
  language: AppLanguage;
  avatarUrl?: string | null;
  onAvatarChange?: (dataUrl: string | null) => void;
  onClose: () => void;
}

export function TechnicianProfileOverlay({
  open,
  career,
  inventory,
  journalSessions,
  language,
  avatarUrl,
  onAvatarChange,
  onClose,
}: TechnicianProfileOverlayProps) {
  const copy = PROFILE_COPY[language] ?? PROFILE_COPY.ms;
  const profile = useMemo(
    () => computeTechnicianProfile(career, inventory, journalSessions, language),
    [career, inventory, journalSessions, language],
  );
  const dailyBonusReady = isDailyFirstRepairBonusAvailable(career);
  const dailyPct = Math.round(getDailyLoginBonusRate(career.dailyLoginStreak) * 100);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const resolvedAvatar = avatarUrl !== undefined ? avatarUrl : loadTechnicianAvatar();

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPhotoError(null);
    try {
      const dataUrl = await resizeAvatarImageFile(file);
      onAvatarChange?.(dataUrl);
    } catch {
      setPhotoError(copy.photoError);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="technician-profile-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onClose}
          className="pointer-events-auto fixed inset-0 z-[65] bg-black/60 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label={copy.panelTitle}
        >
          {/* Half-Screen Top-Left Expanded Profile Card — tapping anywhere closes */}
          <motion.div
            key="technician-profile-panel"
            initial={{ opacity: 0, scale: 0.86, x: -24, y: -24 }}
            animate={{ opacity: 1, scale: 1, x: 0, y: 0 }}
            exit={{ opacity: 0, scale: 0.88, x: -20, y: -20 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            onClick={onClose}
            style={{ transformOrigin: 'top left' }}
            className="fixed left-2 top-2 w-[min(94vw,540px)] @[768px]:w-[50vw] @[768px]:max-w-[600px] max-h-[76dvh] flex flex-col overflow-hidden rounded-2xl border border-red-500/45 bg-[#0c121e]/98 text-slate-100 shadow-[0_24px_64px_rgba(0,0,0,0.75)] cursor-pointer"
          >
            {/* Header Banner */}
            <div className="flex items-center justify-between gap-2.5 border-b border-slate-800 bg-gradient-to-r from-[#1c0c14] via-[#121928] to-[#0e1522] px-3.5 py-2.5 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="relative flex h-11 w-11 items-center justify-center rounded-xl border border-red-500/60 bg-[#250c12] text-red-400 shadow-inner shrink-0 overflow-hidden"
                >
                  {resolvedAvatar ? (
                    <img
                      src={resolvedAvatar}
                      alt={copy.panelTitle}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <Crown className="h-5 w-5" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="font-display text-sm @[640px]:text-base font-bold text-white truncate">
                      {copy.panelTitle}
                    </h2>
                    <span
                      className={`rounded border px-1.5 py-0.5 text-[10px] font-bold whitespace-nowrap ${profile.currentRank.badgeClass}`}
                    >
                      {copy.rankShort} {profile.currentRank.level}/{TECHNICIAN_RANKS.length}
                    </span>
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                    <p className={`text-xs font-semibold truncate ${profile.currentRank.accentClass}`}>
                      {profile.currentRank.titles[language]}
                    </p>
                    <label
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-600/80 bg-slate-800/90 px-1.5 py-0.5 text-[10px] font-semibold text-slate-200 hover:border-amber-400/70 hover:text-white transition-colors cursor-pointer"
                    >
                      <Camera className="h-3 w-3 text-amber-300" />
                      <span>{resolvedAvatar ? copy.changePhoto : copy.uploadPhoto}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleFileChange}
                        onClick={(e) => e.stopPropagation()}
                        className="sr-only"
                      />
                    </label>
                    {resolvedAvatar && onAvatarChange && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPhotoError(null);
                          onAvatarChange(null);
                        }}
                        className="inline-flex items-center gap-1 rounded-md border border-red-500/45 bg-red-950/50 px-1.5 py-0.5 text-[10px] font-semibold text-red-200 hover:bg-red-900/60 transition-colors"
                      >
                        <Trash2 className="h-2.5 w-2.5" />
                        <span>{copy.removePhoto}</span>
                      </button>
                    )}
                    {photoError && (
                      <span className="text-[10px] text-red-300">{photoError}</span>
                    )}
                  </div>
                </div>
              </div>

              <span className="rounded-lg border border-slate-700/80 bg-slate-900/80 px-2 py-1 text-[10px] font-medium text-slate-300 whitespace-nowrap shrink-0">
                {copy.tapAnywhereClose}
              </span>
            </div>

            {/* Scrollable Body */}
            <div className="modal-scroll flex-1 min-h-0 overflow-y-auto p-3.5 space-y-3.5">
              {/* Top Metrics: ZER + Daily Streak + Repairs */}
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-xl border border-amber-500/35 bg-[#16150f] p-2.5">
                  <div className="flex items-center gap-1 text-[10px] font-semibold text-amber-300/90">
                    <Coins className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                    <span className="truncate">{copy.currentZer}</span>
                  </div>
                  <div className="mt-1">
                    <ZAmount
                      amount={inventory.balance}
                      className="text-sm font-bold text-amber-300"
                      iconClassName="h-3.5 w-3.5"
                    />
                  </div>
                  <div className="mt-0.5 text-[10px] text-slate-400 font-mono-tabular truncate">
                    {copy.earnedZer}: {profile.totalZerEarned}
                  </div>
                </div>

                <div className="rounded-xl border border-emerald-500/35 bg-[#0d1c17] p-2.5">
                  <div className="flex items-center gap-1 text-[10px] font-semibold text-emerald-300/90">
                    <CalendarCheck2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                    <span className="truncate">{copy.dailyStreakLabel}</span>
                  </div>
                  <div className="mt-1 flex items-center gap-1 font-display text-sm font-bold text-white">
                    <Flame className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                    <span>{copy.dailyDays(Math.max(1, career.dailyLoginStreak ?? 1))}</span>
                  </div>
                  <div
                    className={`mt-0.5 text-[10px] font-semibold truncate ${
                      dailyBonusReady ? 'text-emerald-300' : 'text-slate-400'
                    }`}
                  >
                    {dailyBonusReady ? copy.dailyReadyBadge(dailyPct) : copy.dailyClaimedBadge}
                  </div>
                </div>

                <div className="rounded-xl border border-sky-500/35 bg-[#0e1726] p-2.5">
                  <div className="flex items-center gap-1 text-[10px] font-semibold text-sky-300/90">
                    <ShieldCheck className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                    <span className="truncate">{copy.repairsLabel}</span>
                  </div>
                  <div className="mt-1 font-display text-sm font-bold text-white font-mono-tabular">
                    {career.totalRepairs}×
                  </div>
                  <div className="mt-0.5 text-[10px] text-slate-400 font-mono-tabular truncate">
                    {copy.perfectLabel}: {profile.perfectRepairsCount}×
                  </div>
                </div>
              </div>

              {/* XP Progress to Next Rank */}
              <div className="rounded-xl border border-slate-800 bg-[#101827] p-2.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-semibold text-slate-200">
                    {copy.xpLabel}:{' '}
                    <span className="font-mono-tabular text-amber-300">{profile.xp} XP</span>
                  </span>
                  <span className="text-slate-400 font-mono-tabular">
                    {profile.nextRank
                      ? `${copy.nextRankLabel}: ${profile.nextRank.titles[language]} (${profile.nextRank.minXp} XP)`
                      : copy.maxRankReached}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${profile.currentRank.barClass}`}
                    style={{ width: `${profile.progressPct}%` }}
                  />
                </div>
              </div>

              {/* Rank Ladder: Low -> High */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-100">
                    <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                    <span>{copy.rankLadderTitle}</span>
                  </div>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    {copy.rankLowToHigh}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  {TECHNICIAN_RANKS.map((rank) => {
                    const isCurrent = rank.level === profile.currentRank.level;
                    const isUnlocked = profile.xp >= rank.minXp;
                    return (
                      <div
                        key={rank.level}
                        className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-[11px] ${
                          isCurrent
                            ? 'border-amber-400/75 bg-amber-500/12 shadow-sm'
                            : isUnlocked
                              ? 'border-emerald-500/30 bg-[#0f1a1c]'
                              : 'border-slate-800 bg-[#0d131f] opacity-65'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1">
                            <span className={`font-mono-tabular font-bold text-[10px] ${rank.accentClass}`}>
                              R{rank.level}
                            </span>
                            <span className="font-semibold text-slate-100 truncate">
                              {rank.titles[language]}
                            </span>
                          </div>
                          <div className="text-[9px] text-slate-400 truncate">
                            {rank.minXp} XP · {rank.perks[language]}
                          </div>
                        </div>
                        {isCurrent ? (
                          <Crown className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                        ) : isUnlocked ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                        ) : (
                          <Lock className="h-3 w-3 text-slate-500 shrink-0" />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Achievements */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-100">
                    <Trophy className="h-3.5 w-3.5 text-amber-400" />
                    <span>{copy.achievementsTitle}</span>
                  </div>
                  <span className="font-mono-tabular text-[11px] font-bold text-emerald-300">
                    {profile.unlockedAchievementsCount}/{profile.achievements.length}
                  </span>
                </div>

                <div className="grid grid-cols-1 @[520px]:grid-cols-2 gap-1.5">
                  {profile.achievements.map((ach) => (
                    <div
                      key={ach.id}
                      className={`flex items-start justify-between gap-2 rounded-lg border px-2.5 py-2 text-[11px] ${
                        ach.unlocked
                          ? 'border-emerald-500/45 bg-[#0e201b]'
                          : 'border-slate-800 bg-[#0d1420] opacity-75'
                      }`}
                    >
                      <div className="flex items-start gap-2 min-w-0">
                        <Award
                          className={`h-4 w-4 shrink-0 mt-0.5 ${
                            ach.unlocked ? 'text-amber-400' : 'text-slate-500'
                          }`}
                        />
                        <div className="min-w-0">
                          <div className="font-bold text-slate-100 truncate">{ach.title}</div>
                          <div className="text-[10px] text-slate-400 leading-snug">{ach.desc}</div>
                        </div>
                      </div>
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono-tabular text-[9px] font-bold shrink-0 ${
                          ach.unlocked
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {ach.unlocked ? '✓ ' : ''}
                        {ach.badgeText}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
