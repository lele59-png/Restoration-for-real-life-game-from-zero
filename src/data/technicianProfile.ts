import {
  AppLanguage,
  CareerProgress,
  RepairJournalSession,
  SparePartsInventoryState,
} from '../types/repair';

export interface TechnicianRankSpec {
  level: number;
  minXp: number;
  accentClass: string;
  badgeClass: string;
  barClass: string;
  titles: Record<AppLanguage, string>;
  perks: Record<AppLanguage, string>;
}

export const TECHNICIAN_RANKS: TechnicianRankSpec[] = [
  {
    level: 1,
    minXp: 0,
    accentClass: 'text-slate-300',
    badgeClass: 'border-slate-600/80 bg-slate-800/80 text-slate-200',
    barClass: 'bg-slate-400',
    titles: {
      ms: 'Perantis Meja ESD',
      id: 'Magang Meja ESD',
      en: 'ESD Bench Apprentice',
    },
    perks: {
      ms: 'Asas keselamatan K3 & pemeriksaan visual',
      id: 'Dasar keselamatan K3 & inspeksi visual',
      en: 'Basic ESD safety & visual diagnostics',
    },
  },
  {
    level: 2,
    minXp: 100,
    accentClass: 'text-sky-300',
    badgeClass: 'border-sky-500/50 bg-sky-500/15 text-sky-200',
    barClass: 'bg-sky-400',
    titles: {
      ms: 'Juruteknik Muda',
      id: 'Teknisi Muda',
      en: 'Junior Bench Tech',
    },
    perks: {
      ms: 'Pengujian multimeter & tukar komponen asas',
      id: 'Pengujian multimeter & ganti komponen dasar',
      en: 'Multimeter probing & basic part replacement',
    },
  },
  {
    level: 3,
    minXp: 250,
    accentClass: 'text-cyan-300',
    badgeClass: 'border-cyan-500/50 bg-cyan-500/15 text-cyan-200',
    barClass: 'bg-cyan-400',
    titles: {
      ms: 'Teknisi Solder Terampil',
      id: 'Teknisi Solder Terampil',
      en: 'Skilled Solder Tech',
    },
    perks: {
      ms: 'Kawalan suhu pin pateri & kerja fluks kemas',
      id: 'Kontrol suhu pin solder & pengerjaan flux rapi',
      en: 'Thermal pin control & clean flux joints',
    },
  },
  {
    level: 4,
    minXp: 480,
    accentClass: 'text-emerald-300',
    badgeClass: 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200',
    barClass: 'bg-emerald-400',
    titles: {
      ms: 'Pakar Diagnostik',
      id: 'Spesialis Diagnostik',
      en: 'Diagnostics Specialist',
    },
    perks: {
      ms: 'Pengesanan litar pintas & kamera termal IR',
      id: 'Pelacakan korsleting & kamera termal IR',
      en: 'Short-circuit tracing & IR thermal imaging',
    },
  },
  {
    level: 5,
    minXp: 800,
    accentClass: 'text-violet-300',
    badgeClass: 'border-violet-500/50 bg-violet-500/15 text-violet-200',
    barClass: 'bg-violet-400',
    titles: {
      ms: 'Juruteknik Mikro-Jumper',
      id: 'Teknisi Mikro-Jumper',
      en: 'Micro-Jumper Engineer',
    },
    perks: {
      ms: 'Pulih pad terputus & laluan mikrosolder',
      id: 'Pemulihan pad putus & jalur mikrosolder',
      en: 'Trace jumper recovery & micro-soldering',
    },
  },
  {
    level: 6,
    minXp: 1200,
    accentClass: 'text-amber-300',
    badgeClass: 'border-amber-500/55 bg-amber-500/18 text-amber-200',
    barClass: 'bg-amber-400',
    titles: {
      ms: 'Ketua Bengkel Kanan',
      id: 'Kepala Bengkel Senior',
      en: 'Senior Workshop Lead',
    },
    perks: {
      ms: 'Servis berbilang peranti tanpa ralat K3',
      id: 'Servis multi-perangkat tanpa kesalahan K3',
      en: 'Multi-device mastery with strict safety',
    },
  },
  {
    level: 7,
    minXp: 1750,
    accentClass: 'text-orange-300',
    badgeClass: 'border-orange-500/60 bg-orange-500/20 text-orange-200',
    barClass: 'bg-orange-400',
    titles: {
      ms: 'Master Pemulihan',
      id: 'Master Restorasi',
      en: 'Restoration Master',
    },
    perks: {
      ms: 'Pakar SMPS 400V, papan utama & konsol kuasa',
      id: 'Ahli SMPS 400V, mainboard & sistem daya',
      en: '400V SMPS, mainboard & power-rail authority',
    },
  },
  {
    level: 8,
    minXp: 2500,
    accentClass: 'text-red-300',
    badgeClass: 'border-red-500/70 bg-gradient-to-r from-red-500/25 to-amber-500/20 text-red-100',
    barClass: 'bg-gradient-to-r from-red-500 to-amber-400',
    titles: {
      ms: 'Legenda zer0',
      id: 'Legenda zer0',
      en: 'zer0 Grandmaster',
    },
    perks: {
      ms: 'Pangkat tertinggi bengkel restoration from zer0',
      id: 'Peringkat tertinggi bengkel restoration from zer0',
      en: 'Highest prestige rank in restoration from zer0',
    },
  },
];

export interface TechnicianAchievementItem {
  id: string;
  unlocked: boolean;
  progress: number;
  target: number;
  title: string;
  desc: string;
  badgeText: string;
}

export interface TechnicianProfileSnapshot {
  xp: number;
  currentRank: TechnicianRankSpec;
  nextRank: TechnicianRankSpec | null;
  progressPct: number;
  uniqueDevicesCount: number;
  perfectRepairsCount: number;
  totalZerEarned: number;
  achievements: TechnicianAchievementItem[];
  unlockedAchievementsCount: number;
}

export function computeTechnicianProfile(
  career: CareerProgress,
  inventory: SparePartsInventoryState,
  journalSessions: RepairJournalSession[],
  lang: AppLanguage,
): TechnicianProfileSnapshot {
  const uniqueDevicesCount = Object.keys(career.completedDevices ?? {}).length;
  const perfectDevicesCount = Object.values(career.completedDevices ?? {}).filter(
    (entry) => entry && entry.safetyMistakes === 0,
  ).length;
  const perfectRepairsCount = Math.max(career.perfectRepairs ?? 0, perfectDevicesCount);

  const rewardSumFromLedger = inventory.transactions
    .filter((tx) => tx.kind === 'reward' && tx.amountDelta > 0)
    .reduce((acc, tx) => acc + tx.amountDelta, 0);
  const totalZerEarned = Math.max(career.totalZerEarned ?? 0, rewardSumFromLedger);

  const dailyStreak = Math.max(1, career.dailyLoginStreak ?? 1);
  const hardStreakBonus = career.streakBonusActive || career.hardExpertStreak >= 3;

  // Transparent XP formula combining repairs, safety perfection, device breadth, streak, and ZER earnings
  const xp =
    career.totalRepairs * 90 +
    uniqueDevicesCount * 75 +
    perfectRepairsCount * 45 +
    Math.max(0, dailyStreak - 1) * 35 +
    Math.floor(totalZerEarned / 25);

  let currentRank = TECHNICIAN_RANKS[0];
  for (const rank of TECHNICIAN_RANKS) {
    if (xp >= rank.minXp) {
      currentRank = rank;
    }
  }
  const nextRank = TECHNICIAN_RANKS.find((r) => r.level === currentRank.level + 1) ?? null;
  const progressPct = nextRank
    ? Math.min(
        100,
        Math.max(
          0,
          Math.round(((xp - currentRank.minXp) / Math.max(1, nextRank.minXp - currentRank.minXp)) * 100),
        ),
      )
    : 100;

  const pick = (ms: string, id: string, en: string) =>
    lang === 'en' ? en : lang === 'id' ? id : ms;

  const peakZer = Math.max(inventory.balance, totalZerEarned);

  const achievements: TechnicianAchievementItem[] = [
    {
      id: 'first_repair',
      unlocked: career.totalRepairs >= 1,
      progress: Math.min(1, career.totalRepairs),
      target: 1,
      title: pick('Percikan Pertama', 'Percikan Pertama', 'First Spark'),
      desc: pick(
        'Selesaikan 1 pembaikan peranti',
        'Selesaikan 1 perbaikan perangkat',
        'Complete 1 device repair',
      ),
      badgeText: pick('Servis 1×', 'Servis 1×', '1 Repair'),
    },
    {
      id: 'safety_zero',
      unlocked: perfectRepairsCount >= 1,
      progress: Math.min(1, perfectRepairsCount),
      target: 1,
      title: pick('Tangan Stabil K3', 'Tangan Stabil K3', 'Zero-Mistake Pro'),
      desc: pick(
        'Siapkan servis dengan 0 kesilapan K3',
        'Selesaikan servis dengan 0 kesalahan K3',
        'Finish a repair with 0 safety mistakes',
      ),
      badgeText: pick('0 Ralat K3', '0 Error K3', '0 Mistakes'),
    },
    {
      id: 'daily_streak_3',
      unlocked: dailyStreak >= 3,
      progress: Math.min(3, dailyStreak),
      target: 3,
      title: pick('Teknisi Berdisiplin', 'Teknisi Disiplin', 'Daily Regular'),
      desc: pick(
        'Capai streak log masuk harian 3 hari',
        'Capai streak login harian 3 hari',
        'Reach a 3-day daily login streak',
      ),
      badgeText: `${Math.min(3, dailyStreak)}/3`,
    },
    {
      id: 'device_explorer',
      unlocked: uniqueDevicesCount >= 5,
      progress: Math.min(5, uniqueDevicesCount),
      target: 5,
      title: pick('Serba Boleh', 'Teknisi Serba Bisa', 'All-Rounder'),
      desc: pick(
        'Baiki 5 jenis peranti berbeza',
        'Perbaiki 5 jenis perangkat berbeda',
        'Repair 5 different device types',
      ),
      badgeText: `${Math.min(5, uniqueDevicesCount)}/5`,
    },
    {
      id: 'master_10_devices',
      unlocked: uniqueDevicesCount >= 10,
      progress: Math.min(10, uniqueDevicesCount),
      target: 10,
      title: pick('Penakluk 10 Peranti', 'Penakluk 10 Perangkat', 'Master of 10'),
      desc: pick(
        'Lengkapkan kesemua 10 jenis peranti',
        'Selesaikan seluruh 10 jenis perangkat',
        'Complete all 10 device types',
      ),
      badgeText: `${Math.min(10, uniqueDevicesCount)}/10`,
    },
    {
      id: 'hard_streak_3',
      unlocked: hardStreakBonus,
      progress: hardStreakBonus ? 3 : Math.min(3, career.hardExpertStreak),
      target: 3,
      title: pick('Pakar Tanpa Gentar', 'Pakar Tanpa Celah', 'Elite Streak +15%'),
      desc: pick(
        'Streak 3× Sukar/Pakar tanpa kesilapan',
        'Streak 3× Hard/Expert tanpa kesalahan',
        '3× Hard/Expert zero-mistake streak',
      ),
      badgeText: hardStreakBonus ? '+15%' : `${Math.min(3, career.hardExpertStreak)}/3`,
    },
    {
      id: 'zer_tycoon',
      unlocked: peakZer >= 1000,
      progress: Math.min(1000, peakZer),
      target: 1000,
      title: pick('Modal Bengkel 1,000 ZER', 'Modal Bengkel 1.000 ZER', '1,000 ZER Club'),
      desc: pick(
        'Kumpul baki atau pendapatan 1,000 ZER',
        'Kumpulkan saldo atau pendapatan 1.000 ZER',
        'Reach 1,000 ZER balance or earnings',
      ),
      badgeText: `${Math.min(1000, peakZer)}/1000`,
    },
    {
      id: 'veteran_10',
      unlocked: career.totalRepairs >= 10,
      progress: Math.min(10, career.totalRepairs),
      target: 10,
      title: pick('Veteran Bengkel', 'Veteran Bengkel', 'Workshop Veteran'),
      desc: pick(
        'Selesaikan 10 pembaikan keseluruhan',
        'Selesaikan 10 perbaikan total',
        'Complete 10 total repairs',
      ),
      badgeText: `${Math.min(10, career.totalRepairs)}/10`,
    },
    {
      id: 'journal_keeper',
      unlocked: journalSessions.length >= 3,
      progress: Math.min(3, journalSessions.length),
      target: 3,
      title: pick('Dokumentasi Pro', 'Dokumentasi Pro', 'Journal Keeper'),
      desc: pick(
        'Rekod 3 sesi dalam Jurnal Servis',
        'Catat 3 sesi di Jurnal Servis',
        'Record 3 sessions in Repair Journal',
      ),
      badgeText: `${Math.min(3, journalSessions.length)}/3`,
    },
  ];

  return {
    xp,
    currentRank,
    nextRank,
    progressPct,
    uniqueDevicesCount,
    perfectRepairsCount,
    totalZerEarned,
    achievements,
    unlockedAchievementsCount: achievements.filter((a) => a.unlocked).length,
  };
}
