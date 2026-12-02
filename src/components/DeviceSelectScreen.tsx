import { useState } from 'react';
import {
  BatteryCharging,
  BookOpen,
  Cable,
  CheckCircle2,
  Cpu,
  Globe,
  History,
  Laptop,
  Monitor,
  MonitorCog,
  Package,
  Play,
  PlugZap,
  ShieldAlert,
  Shuffle,
  Smartphone,
  Speaker,
  X,
  Zap,
} from 'lucide-react';
import {
  getDeviceMissingPartsCount,
  SPARE_PART_CATALOG,
} from '../data/spareParts';
import { PHONE_FAULT_META, PHONE_FAULT_TYPES } from '../data/phoneFaults';
import { PHONE_MODEL_LIST, PHONE_MODELS } from '../data/phoneModels';
import { ZAmount } from './ZCurrency';
import {
  getLocalizedDeviceCase,
  getLocalizedDeviceList,
  getLocalizedDifficultyLabel,
} from '../i18n/deviceLocalization';
import { getDifficultyProfiles, getUiText, LANGUAGE_OPTIONS } from '../i18n/translations';
import {
  AppLanguage,
  CareerProgress,
  DeviceId,
  PhoneFaultType,
  PhoneModelId,
  RepairDifficulty,
  RepairJournalSession,
  RepairSettings,
  SparePartsInventoryState,
} from '../types/repair';
import { TechnicianProfileTrigger } from './TechnicianProfileOverlay';

interface DeviceSelectScreenProps {
  career: CareerProgress;
  settings: RepairSettings;
  difficulty: RepairDifficulty;
  journalSessions: RepairJournalSession[];
  inventory: SparePartsInventoryState;
  technicianAvatar?: string | null;
  onSelectDevice: (id: DeviceId, phoneModelId?: PhoneModelId, phoneFault?: PhoneFaultType) => void;
  onChangeLanguage: (lang: AppLanguage) => void;
  onOpenProfile?: () => void;
  onOpenDifficulty: () => void;
  onOpenJournal: (deviceId?: DeviceId) => void;
  onOpenInventory: (deviceId?: DeviceId) => void;
  onOpenSettings: () => void;
  onOpenGuide: () => void;
  onClose?: () => void;
}

const DEVICE_ICONS: Record<DeviceId, typeof Smartphone> = {
  smartphone_android: Smartphone,
  smartphone_4g: Smartphone,
  smartphone_ios: Smartphone,
  laptop: Laptop,
  psu: Zap,
  monitor: Monitor,
  amplifier: Speaker,
  powerbank: BatteryCharging,
  inverter: PlugZap,
  adapter: Cable,
};

export function DeviceSelectScreen({
  career,
  settings,
  difficulty,
  journalSessions,
  inventory,
  technicianAvatar,
  onSelectDevice,
  onChangeLanguage,
  onOpenProfile,
  onOpenDifficulty,
  onOpenJournal,
  onOpenInventory,
  onOpenSettings,
  onOpenGuide,
  onClose,
}: DeviceSelectScreenProps) {
  const [selectedModelId, setSelectedModelId] = useState<PhoneModelId>('redmi_note_11');
  const [selectedFault, setSelectedFault] = useState<PhoneFaultType>('swollen_battery');

  const lang = settings.language ?? 'ms';
  const ui = getUiText(lang);
  const t = ui.deviceSelect;
  const localizedList = getLocalizedDeviceList(lang);
  const nonPhoneDevices = localizedList.filter(
    (d) =>
      d.id !== 'smartphone_android' &&
      d.id !== 'smartphone_4g' &&
      d.id !== 'smartphone_ios',
  );
  const activePhoneSpec = PHONE_MODELS[selectedModelId];
  const selectedPhoneId = activePhoneSpec.baseDeviceId;
  const activePhone = getLocalizedDeviceCase(selectedPhoneId, lang, selectedFault, selectedModelId);

  const completedCount = Object.keys(career.completedDevices).length;
  const diffProfiles = getDifficultyProfiles(lang);
  const diffProfile = diffProfiles[difficulty];
  const lowOrOutCount = SPARE_PART_CATALOG.filter((item) => {
    const entry = inventory.stock[item.id];
    return !entry || entry.quantity === 0 || entry.quantity < entry.minThreshold;
  }).length;
  const diffColor =
    difficulty === 'expert'
      ? 'border-fuchsia-500/55 bg-fuchsia-500/15 text-fuchsia-200 hover:bg-fuchsia-500/25'
      : difficulty === 'hard'
        ? 'border-red-500/50 bg-red-500/15 text-red-200 hover:bg-red-500/25'
        : difficulty === 'easy'
          ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
          : 'border-amber-500/45 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25';

  const phoneRecord = career.completedDevices[selectedPhoneId];
  const phoneSessionCount = journalSessions.filter((s) => s.deviceId === selectedPhoneId).length;
  const phoneMissingParts = getDeviceMissingPartsCount(selectedPhoneId, inventory.stock, selectedFault);

  return (
    <div className="fixed inset-0 z-30 flex flex-col bg-[#0b0f17] text-slate-100 h-full overflow-hidden">
      {/* Compact 1-Row Top Bar */}
      <header className="safe-px flex items-center justify-between gap-2 border-b border-slate-800/90 py-1.5 @[840px]:py-2 max-w-7xl w-full mx-auto shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          {onOpenProfile && (
            <TechnicianProfileTrigger
              career={career}
              inventory={inventory}
              journalSessions={journalSessions}
              language={lang}
              avatarUrl={technicianAvatar}
              onOpen={onOpenProfile}
            />
          )}
          <div className="font-display text-sm @[640px]:text-base @[960px]:text-lg font-bold tracking-wide text-slate-100 whitespace-nowrap shrink-0">
            restoration from <span className="text-red-500">zer0</span>
          </div>
          <span className="hidden @[800px]:inline text-xs text-slate-400 truncate">
            {t.repairedBadge} {completedCount}/{localizedList.length} · {career.totalRepairs}x
          </span>
        </div>

        <div className="flex items-center gap-1 @[640px]:gap-1.5 shrink-0 overflow-x-auto">
          {/* Quick Language Switcher */}
          <div
            className="flex items-center rounded-lg border border-slate-700 bg-[#131b29] p-0.5 shrink-0"
            role="group"
            aria-label={ui.settings.languageLabel}
          >
            <Globe className="h-3 w-3 text-emerald-400 mx-1 hidden @[768px]:block shrink-0" />
            {LANGUAGE_OPTIONS.map((opt) => {
              const active = lang === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeLanguage(opt.id)}
                  title={opt.nativeName}
                  className={`rounded-md px-1.5 py-0.5 @[768px]:py-1 font-mono-tabular text-[10px] @[768px]:text-[11px] font-bold transition-colors ${
                    active
                      ? 'bg-emerald-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {opt.code}
                </button>
              );
            })}
          </div>

          <button
            onClick={() => onOpenInventory()}
            className={`flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] @[768px]:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              lowOrOutCount > 0
                ? 'border-amber-500/55 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                : 'border-slate-700 bg-[#131b29] text-slate-200 hover:bg-slate-800'
            }`}
            title={lowOrOutCount > 0 ? t.stockAlertTitle : t.partsRoomBtn}
          >
            <Package className="h-3.5 w-3.5 text-amber-400 shrink-0" />
            <span className="hidden @[860px]:inline">{t.partsRoomBtn}</span>
            <ZAmount amount={inventory.balance} className="text-amber-300" iconClassName="h-3 w-3" />
          </button>

          <button
            onClick={onOpenDifficulty}
            className={`flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] @[768px]:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${diffColor}`}
            title={ui.difficultyModal.subtitle}
          >
            <Shuffle className="h-3 w-3 shrink-0" />
            <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
            <span>{diffProfile.name.split(' ')[0]}</span>
            {(career.hardExpertStreak > 0 || career.streakBonusActive) && (
              <span
                className={`ml-0.5 rounded px-1 py-0.2 font-mono-tabular text-[9px] font-bold ${
                  career.streakBonusActive
                    ? 'bg-emerald-500/25 text-emerald-200'
                    : 'bg-amber-500/25 text-amber-200'
                }`}
              >
                {career.streakBonusActive ? '+15%' : `${career.hardExpertStreak}/3`}
              </span>
            )}
          </button>

          <button
            onClick={() => onOpenJournal()}
            className="flex items-center gap-1 rounded-lg border border-slate-700 bg-[#131b29] px-2 py-1 text-[11px] @[768px]:text-xs font-semibold text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <History className="h-3.5 w-3.5 text-amber-400" />
            <span className="hidden @[720px]:inline">
              {t.journalBtn}
              {journalSessions.length > 0 ? ` (${journalSessions.length})` : ''}
            </span>
          </button>

          <button
            onClick={onOpenGuide}
            className="flex items-center gap-1 rounded-lg border border-slate-700 bg-[#131b29] px-2 py-1 text-[11px] @[768px]:text-xs font-semibold text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <BookOpen className="h-3.5 w-3.5 text-sky-400" />
            <span className="hidden @[960px]:inline">{t.guideBtn}</span>
          </button>

          <button
            onClick={onOpenSettings}
            className="flex items-center gap-1 rounded-lg border border-slate-700 bg-[#131b29] px-2 py-1 text-[11px] @[768px]:text-xs font-semibold text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <MonitorCog className="h-3.5 w-3.5 text-amber-400" />
            <span className="font-mono-tabular">
              {settings.fpsLimit === 0 ? 'Max' : settings.fpsLimit} FPS
            </span>
          </button>

          {onClose && (
            <button
              onClick={onClose}
              className="flex items-center gap-1 rounded-lg border border-slate-600 bg-slate-800 px-2 py-1 text-xs font-semibold text-slate-200 hover:bg-slate-700 transition-colors shrink-0"
              aria-label="Close"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </header>

      {/* Main Content Fitted to Landscape Screen */}
      <main className="safe-px modal-scroll flex-1 min-h-0 w-full max-w-7xl mx-auto py-1.5 @[840px]:py-3 flex flex-col gap-1.5 @[840px]:gap-2.5 overflow-y-auto">
        <div className="flex items-baseline justify-between gap-2 shrink-0">
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 min-w-0">
            <h1 className="font-display text-sm @[640px]:text-base @[960px]:text-xl font-bold tracking-tight text-slate-50 whitespace-nowrap">
              {t.brandSub}
            </h1>
            <p className="hidden @[640px]:inline text-[11px] @[960px]:text-xs text-slate-400 truncate">
              {t.subtitle}
            </p>
          </div>
          <div className="flex items-center gap-2 text-[11px] text-slate-400 @[800px]:hidden shrink-0">
            <span className="font-mono-tabular text-slate-200 font-semibold">
              {completedCount}/{localizedList.length} {t.repairedBadge}
            </span>
          </div>
        </div>

        {/* Responsive Landscape Grid */}
        <div className="grid grid-cols-1 @[520px]:grid-cols-2 @[820px]:grid-cols-3 auto-rows-fr gap-1.5 @[640px]:gap-2 @[900px]:gap-3">
          {/* Card 1: Dual Smartphone Selector (Android 5G & iPhone iOS) */}
          <div className="flex flex-col justify-between rounded-xl border border-slate-700/90 bg-[#111824] p-2 @[768px]:p-3 hover:border-slate-500 transition-colors min-h-0 overflow-hidden">
            <div className="space-y-1 @[768px]:space-y-1.5 min-h-0">
              <div className="flex items-center justify-between gap-1.5">
                <div className="flex items-center gap-1.5 @[768px]:gap-2 min-w-0">
                  <div className="flex h-6 w-6 @[768px]:h-8 @[768px]:w-8 items-center justify-center rounded-lg bg-[#182234] text-amber-400 border border-slate-700/70 shrink-0">
                    <Smartphone className="h-3.5 w-3.5 @[768px]:h-4 @[768px]:w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="hidden @[768px]:block text-[9px] font-semibold uppercase tracking-wider text-sky-400 truncate leading-none mb-0.5">
                      {activePhoneSpec.brand} · {activePhoneSpec.socChip} · {activePhoneSpec.batteryMah}mAh
                    </div>
                    <h2 className="truncate font-display text-xs @[768px]:text-sm @[1024px]:text-base font-bold text-slate-100 leading-tight">
                      {activePhoneSpec.name}
                    </h2>
                  </div>
                </div>
                {phoneRecord && (
                  <CheckCircle2
                    className="h-3.5 w-3.5 @[768px]:h-4 @[768px]:w-4 text-emerald-400 shrink-0"
                    aria-label={t.repairedBadge}
                  />
                )}
              </div>

              {/* 6-Model Real-Life Smartphone Selector */}
              <div className="grid grid-cols-3 gap-1 rounded-lg border border-slate-800 bg-[#0b1018] p-1">
                {PHONE_MODEL_LIST.map((model) => {
                  const isActive = selectedModelId === model.id;
                  const swatchCss = `#${model.backFinishHex.toString(16).padStart(6, '0')}`;
                  return (
                    <button
                      key={model.id}
                      type="button"
                      onClick={() => setSelectedModelId(model.id)}
                      title={`${model.name} (${model.socChip})`}
                      className={`flex items-center justify-start gap-1 rounded-md px-1.5 py-0.5 text-[9px] @[768px]:text-[10px] font-bold transition-colors min-w-0 ${
                        isActive
                          ? 'bg-amber-500 text-slate-950'
                          : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                      }`}
                    >
                      <span
                        className="h-2 w-2 rounded-full border border-white/30 shrink-0"
                        style={{ backgroundColor: swatchCss }}
                      />
                      <span className="truncate">{model.name}</span>
                    </button>
                  );
                })}
              </div>

              {/* 5-Fault Smartphone Scenario Selector */}
              <div className="flex flex-wrap gap-1">
                {PHONE_FAULT_TYPES.map((faultKey) => {
                  const isFaultActive = selectedFault === faultKey;
                  const meta = PHONE_FAULT_META[faultKey];
                  return (
                    <button
                      key={faultKey}
                      type="button"
                      onClick={() => setSelectedFault(faultKey)}
                      className={`rounded-md border px-1.5 py-0.5 text-[9px] font-bold transition-colors ${
                        isFaultActive
                          ? 'border-rose-400 bg-rose-500/25 text-rose-100'
                          : 'border-slate-700/80 bg-[#0d1420] text-slate-300 hover:border-slate-500 hover:text-white'
                      }`}
                    >
                      {meta.label[lang]}
                    </button>
                  );
                })}
              </div>

              <div className="truncate text-[10px] @[768px]:text-[11px] text-slate-400">
                {getLocalizedDifficultyLabel(activePhone.difficulty, lang)} ·{' '}
                {activePhone.steps.length} {t.stepsSuffix} ·{' '}
                <span className={phoneMissingParts > 0 ? 'text-amber-300 font-medium' : 'text-emerald-300'}>
                  {phoneMissingParts > 0 ? `${t.missingPartsBadge} ${phoneMissingParts}` : 'OK'}
                </span>
              </div>

              <p className="line-clamp-1 text-[10px] @[768px]:text-[11px] text-sky-200/90 leading-snug">
                {activePhone.realLifeSymptom}
              </p>
              <p className="hidden @[920px]:line-clamp-1 text-[10px] text-slate-300 leading-snug">
                {activePhoneSpec.exteriorSummary[lang]}
              </p>
            </div>

            <div className="mt-1.5 @[768px]:mt-2 flex items-center gap-1 @[768px]:gap-1.5 shrink-0">
              <button
                onClick={() => onSelectDevice(selectedPhoneId, selectedModelId, selectedFault)}
                className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-amber-500 px-2 @[768px]:px-3 py-1 @[768px]:py-1.5 text-[11px] @[768px]:text-xs font-bold text-slate-950 hover:bg-amber-400 transition-colors"
              >
                <Play className="h-3 w-3 @[768px]:h-3.5 @[768px]:w-3.5 fill-current" />
                <span className="truncate">{t.startRepairBtn}</span>
              </button>
              <button
                onClick={() => onOpenInventory(selectedPhoneId)}
                className={`flex items-center justify-center rounded-lg border px-2 py-1 @[768px]:py-1.5 text-xs font-semibold transition-colors shrink-0 ${
                  phoneMissingParts > 0
                    ? 'border-amber-500/50 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                    : 'border-slate-700 bg-slate-800/80 text-slate-200 hover:bg-slate-700'
                }`}
                title={`${t.partsRoomBtn} · ${activePhone.name}`}
              >
                <Package className="h-3 w-3 @[768px]:h-3.5 @[768px]:w-3.5 text-amber-400" />
              </button>
              {phoneSessionCount > 0 && (
                <button
                  onClick={() => onOpenJournal(selectedPhoneId)}
                  className="flex items-center justify-center gap-0.5 rounded-lg border border-slate-700 bg-slate-800/80 px-1.5 @[768px]:px-2 py-1 @[768px]:py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700 transition-colors shrink-0"
                  title={`${t.journalBtn} · ${activePhone.name} (${phoneSessionCount})`}
                >
                  <History className="h-3 w-3 @[768px]:h-3.5 @[768px]:w-3.5 text-amber-400" />
                  <span className="font-mono-tabular text-[10px]">{phoneSessionCount}</span>
                </button>
              )}
            </div>
          </div>

          {/* Cards 2-5: Laptop, PSU, Monitor, Amplifier */}
          {nonPhoneDevices.map((device) => {
            const Icon = DEVICE_ICONS[device.id];
            const record = career.completedDevices[device.id];
            const deviceSessionCount = journalSessions.filter(
              (s) => s.deviceId === device.id,
            ).length;
            const missingParts = getDeviceMissingPartsCount(device.id, inventory.stock);

            return (
              <div
                key={device.id}
                className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#111824] p-2 @[768px]:p-3 hover:border-slate-600 transition-colors min-h-0 overflow-hidden"
              >
                <div className="space-y-1 @[768px]:space-y-1.5 min-h-0">
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5 @[768px]:gap-2 min-w-0">
                      <div className="flex h-6 w-6 @[768px]:h-8 @[768px]:w-8 items-center justify-center rounded-lg bg-[#182234] text-amber-400 border border-slate-700/70 shrink-0">
                        <Icon className="h-3.5 w-3.5 @[768px]:h-4 @[768px]:w-4" />
                      </div>
                      <div className="min-w-0">
                        <h2 className="truncate font-display text-xs @[768px]:text-sm @[1024px]:text-base font-bold text-slate-100 leading-tight">
                          {device.name}
                        </h2>
                        <div className="truncate text-[10px] @[768px]:text-[11px] text-slate-400">
                          {getLocalizedDifficultyLabel(device.difficulty, lang)} ·{' '}
                          {device.steps.length} {t.stepsSuffix} ·{' '}
                          <span className={missingParts > 0 ? 'text-amber-300 font-medium' : 'text-emerald-300'}>
                            {missingParts > 0 ? `${t.missingPartsBadge} ${missingParts}` : 'OK'}
                          </span>
                        </div>
                      </div>
                    </div>
                    {record && (
                      <CheckCircle2
                        className="h-3.5 w-3.5 @[768px]:h-4 @[768px]:w-4 text-emerald-400 shrink-0"
                        aria-label={t.repairedBadge}
                      />
                    )}
                  </div>

                  <p className="line-clamp-2 @[920px]:line-clamp-3 text-[10px] @[768px]:text-xs text-slate-300 leading-snug">
                    {device.realLifeSymptom}
                  </p>
                </div>

                <div className="mt-1.5 @[768px]:mt-2 flex items-center gap-1 @[768px]:gap-1.5 shrink-0">
                  <button
                    onClick={() => onSelectDevice(device.id)}
                    className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-amber-500 px-2 @[768px]:px-3 py-1 @[768px]:py-1.5 text-[11px] @[768px]:text-xs font-bold text-slate-950 hover:bg-amber-400 transition-colors"
                  >
                    <Play className="h-3 w-3 @[768px]:h-3.5 @[768px]:w-3.5 fill-current" />
                    <span className="truncate">{t.startRepairBtn}</span>
                  </button>
                  <button
                    onClick={() => onOpenInventory(device.id)}
                    className={`flex items-center justify-center rounded-lg border px-2 py-1 @[768px]:py-1.5 text-xs font-semibold transition-colors shrink-0 ${
                      missingParts > 0
                        ? 'border-amber-500/50 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                        : 'border-slate-700 bg-slate-800/80 text-slate-200 hover:bg-slate-700'
                    }`}
                    title={`${t.partsRoomBtn} · ${device.name}`}
                  >
                    <Package className="h-3 w-3 @[768px]:h-3.5 @[768px]:w-3.5 text-amber-400" />
                  </button>
                  {deviceSessionCount > 0 && (
                    <button
                      onClick={() => onOpenJournal(device.id)}
                      className="flex items-center justify-center gap-0.5 rounded-lg border border-slate-700 bg-slate-800/80 px-1.5 @[768px]:px-2 py-1 @[768px]:py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700 transition-colors shrink-0"
                      title={`${t.journalBtn} · ${device.name} (${deviceSessionCount})`}
                    >
                      <History className="h-3 w-3 @[768px]:h-3.5 @[768px]:w-3.5 text-amber-400" />
                      <span className="font-mono-tabular text-[10px]">{deviceSessionCount}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}

          {/* Card 6: Real-Life Technician Pocket Guide Card */}
          <div className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#0f1622] p-2 @[768px]:p-3 min-h-0 overflow-hidden">
            <div className="space-y-1 @[768px]:space-y-1.5 min-h-0">
              <div className="flex items-center gap-1.5 @[768px]:gap-2">
                <div className="flex h-6 w-6 @[768px]:h-8 @[768px]:w-8 items-center justify-center rounded-lg bg-[#162235] text-sky-400 border border-slate-700/70 shrink-0">
                  <Cpu className="h-3.5 w-3.5 @[768px]:h-4 @[768px]:w-4" />
                </div>
                <div className="min-w-0">
                  <h2 className="truncate font-display text-xs @[768px]:text-sm @[1024px]:text-base font-bold text-slate-100 leading-tight">
                    {t.pocketGuideTitle}
                  </h2>
                  <div className="truncate text-[10px] @[768px]:text-[11px] text-slate-400">
                    {t.pocketGuideBadge}
                  </div>
                </div>
              </div>
              <p className="line-clamp-2 @[920px]:line-clamp-3 text-[10px] @[768px]:text-xs text-slate-300 leading-snug">
                {t.pocketGuideBody}
              </p>
            </div>
            <button
              onClick={onOpenGuide}
              className="mt-1.5 @[768px]:mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-2 @[768px]:px-3 py-1 @[768px]:py-1.5 text-[11px] @[768px]:text-xs font-semibold text-slate-100 hover:bg-slate-700 transition-colors shrink-0"
            >
              <BookOpen className="h-3 w-3 @[768px]:h-3.5 @[768px]:w-3.5 text-sky-400" />
              <span className="truncate">{t.pocketGuideCta}</span>
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
