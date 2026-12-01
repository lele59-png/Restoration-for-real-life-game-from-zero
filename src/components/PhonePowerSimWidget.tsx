import { useEffect, useRef, useState } from 'react';
import {
  BatteryCharging,
  Camera,
  CheckCircle2,
  Compass,
  Flashlight,
  FolderOpen,
  Image as ImageIcon,
  Lock,
  MessageSquare,
  Music,
  Palette,
  Phone,
  Power,
  RotateCw,
  Settings,
  ShieldCheck,
  Sparkles,
  Unlock,
  Wifi,
  X,
} from 'lucide-react';
import { getPhoneModelSpec } from '../data/phoneModels';
import { repairAudio } from '../engine/audio';
import {
  AppLanguage,
  DeviceId,
  PhoneModelId,
  PowerTestProgressState,
} from '../types/repair';

type ScreenPhase = 'off' | 'need_cable' | 'booting' | 'lock' | 'home';

interface PhonePowerSimWidgetProps {
  deviceId: DeviceId;
  phoneModelId?: PhoneModelId;
  language: AppLanguage;
  powerTestProgress?: PowerTestProgressState | null;
  devicePoweredOn: boolean;
  onTriggerPowerOn?: () => void;
  onPowerButtonClick?: () => void;
  onScreenAwakeChange?: (awake: boolean) => void;
  onClose?: () => void;
}

interface BrandOsTheme {
  osKind: 'android' | 'ios';
  osName: string;
  bootBrand: string;
  bootSub: string;
  notchKind: 'punch_hole' | 'waterdrop' | 'wide_notch' | 'dynamic_island';
  frameBorderClass: string;
  buttonBgClass: string;
  accentTextClass: string;
  iconRadiusClass: string;
  wallpapers: Array<{
    name: string;
    bgStyle: string;
    orb1Style: string;
    orb2Style: string;
  }>;
  apps: Array<{ label: string; bg: string; icon: 'phone' | 'msg' | 'cam' | 'photo' | 'settings' | 'browser' | 'sec' | 'theme' }>;
}

const BRAND_OS_THEMES: Record<PhoneModelId, BrandOsTheme> = {
  redmi_note_11: {
    osKind: 'android',
    osName: 'Xiaomi HyperOS · MIUI',
    bootBrand: 'Xiaomi',
    bootSub: 'Powered by Android',
    notchKind: 'punch_hole',
    frameBorderClass: 'border-sky-800/80 bg-[#0d192b]',
    buttonBgClass: 'bg-sky-400',
    accentTextClass: 'text-amber-300',
    iconRadiusClass: 'rounded-xl',
    wallpapers: [
      {
        name: 'Twilight Aurora',
        bgStyle: 'linear-gradient(155deg, #071426 0%, #1d4ed8 48%, #0c2340 100%)',
        orb1Style: 'radial-gradient(circle at 75% 28%, rgba(34,211,238,0.58), transparent 55%)',
        orb2Style: 'radial-gradient(circle at 22% 66%, rgba(251,146,60,0.48), transparent 58%)',
      },
      {
        name: 'HyperOS Crystal',
        bgStyle: 'linear-gradient(155deg, #0f172a 0%, #0369a1 52%, #1e1b4b 100%)',
        orb1Style: 'radial-gradient(circle at 30% 35%, rgba(56,189,248,0.52), transparent 52%)',
        orb2Style: 'radial-gradient(circle at 78% 72%, rgba(244,63,94,0.38), transparent 55%)',
      },
    ],
    apps: [
      { label: 'Telefon', bg: 'bg-emerald-500', icon: 'phone' },
      { label: 'Mesej', bg: 'bg-sky-500', icon: 'msg' },
      { label: 'Kamera', bg: 'bg-slate-700', icon: 'cam' },
      { label: 'Galeri', bg: 'bg-amber-500', icon: 'photo' },
      { label: 'Keselamatan', bg: 'bg-teal-500', icon: 'sec' },
      { label: 'Tema', bg: 'bg-orange-500', icon: 'theme' },
      { label: 'Chrome', bg: 'bg-indigo-500', icon: 'browser' },
      { label: 'Tetapan', bg: 'bg-slate-600', icon: 'settings' },
    ],
  },
  galaxy_a54: {
    osKind: 'android',
    osName: 'Samsung One UI 6',
    bootBrand: 'SAMSUNG',
    bootSub: 'Secured by Knox · Android',
    notchKind: 'punch_hole',
    frameBorderClass: 'border-violet-400/50 bg-[#23193b]',
    buttonBgClass: 'bg-violet-300',
    accentTextClass: 'text-fuchsia-200',
    iconRadiusClass: 'rounded-2xl',
    wallpapers: [
      {
        name: 'Awesome Violet',
        bgStyle: 'linear-gradient(160deg, #1e0b36 0%, #6d28d9 52%, #2e1065 100%)',
        orb1Style: 'radial-gradient(circle at 28% 36%, rgba(232,121,249,0.58), transparent 55%)',
        orb2Style: 'radial-gradient(circle at 78% 68%, rgba(192,132,252,0.5), transparent 56%)',
      },
      {
        name: 'One UI Lime Mist',
        bgStyle: 'linear-gradient(160deg, #062c22 0%, #0d9488 52%, #1e1b4b 100%)',
        orb1Style: 'radial-gradient(circle at 70% 30%, rgba(163,230,53,0.45), transparent 55%)',
        orb2Style: 'radial-gradient(circle at 24% 72%, rgba(56,189,248,0.42), transparent 56%)',
      },
    ],
    apps: [
      { label: 'Telefon', bg: 'bg-emerald-500', icon: 'phone' },
      { label: 'Mesej', bg: 'bg-blue-500', icon: 'msg' },
      { label: 'Kamera', bg: 'bg-rose-500', icon: 'cam' },
      { label: 'Galeri', bg: 'bg-pink-500', icon: 'photo' },
      { label: 'Internet', bg: 'bg-violet-500', icon: 'browser' },
      { label: 'Knox', bg: 'bg-sky-500', icon: 'sec' },
      { label: 'Tema', bg: 'bg-fuchsia-500', icon: 'theme' },
      { label: 'Tetapan', bg: 'bg-slate-600', icon: 'settings' },
    ],
  },
  oppo_a57: {
    osKind: 'android',
    osName: 'OPPO ColorOS 13',
    bootBrand: 'OPPO',
    bootSub: 'ColorOS · Powered by Android',
    notchKind: 'waterdrop',
    frameBorderClass: 'border-amber-500/60 bg-[#2b1e10]',
    buttonBgClass: 'bg-amber-300',
    accentTextClass: 'text-amber-200',
    iconRadiusClass: 'rounded-xl',
    wallpapers: [
      {
        name: 'Glowing Gold',
        bgStyle: 'linear-gradient(160deg, #361605 0%, #b45309 48%, #d97706 78%, #451a03 100%)',
        orb1Style: 'radial-gradient(circle at 50% 40%, rgba(253,224,71,0.62), transparent 52%)',
        orb2Style: 'radial-gradient(circle at 76% 74%, rgba(251,113,133,0.42), transparent 54%)',
      },
      {
        name: 'Aquamorphic Blue',
        bgStyle: 'linear-gradient(160deg, #06262f 0%, #0891b2 50%, #164e63 100%)',
        orb1Style: 'radial-gradient(circle at 35% 32%, rgba(103,232,249,0.52), transparent 55%)',
        orb2Style: 'radial-gradient(circle at 72% 72%, rgba(52,211,153,0.44), transparent 56%)',
      },
    ],
    apps: [
      { label: 'Telefon', bg: 'bg-emerald-500', icon: 'phone' },
      { label: 'Mesej', bg: 'bg-teal-500', icon: 'msg' },
      { label: 'Kamera', bg: 'bg-amber-600', icon: 'cam' },
      { label: 'Foto', bg: 'bg-rose-500', icon: 'photo' },
      { label: 'Theme', bg: 'bg-orange-500', icon: 'theme' },
      { label: 'Chrome', bg: 'bg-sky-500', icon: 'browser' },
      { label: 'Phone Mgr', bg: 'bg-green-600', icon: 'sec' },
      { label: 'Tetapan', bg: 'bg-slate-600', icon: 'settings' },
    ],
  },
  realme_c15: {
    osKind: 'android',
    osName: 'realme UI · Android',
    bootBrand: 'realme',
    bootSub: 'Dare to Leap · Android',
    notchKind: 'waterdrop',
    frameBorderClass: 'border-slate-700 bg-[#111b2a]',
    buttonBgClass: 'bg-yellow-400',
    accentTextClass: 'text-yellow-300',
    iconRadiusClass: 'rounded-full',
    wallpapers: [
      {
        name: 'Marine Cyber',
        bgStyle: 'linear-gradient(155deg, #042f2e 0%, #0f766e 55%, #022c22 100%)',
        orb1Style: 'linear-gradient(135deg, rgba(250,204,21,0.34) 0%, transparent 55%)',
        orb2Style: 'radial-gradient(circle at 74% 68%, rgba(45,212,191,0.48), transparent 55%)',
      },
      {
        name: 'realme Speed Yellow',
        bgStyle: 'linear-gradient(155deg, #18181b 0%, #ca8a04 52%, #0f172a 100%)',
        orb1Style: 'radial-gradient(circle at 30% 34%, rgba(250,204,21,0.52), transparent 52%)',
        orb2Style: 'radial-gradient(circle at 76% 74%, rgba(56,189,248,0.35), transparent 54%)',
      },
    ],
    apps: [
      { label: 'Telefon', bg: 'bg-emerald-500', icon: 'phone' },
      { label: 'Mesej', bg: 'bg-sky-500', icon: 'msg' },
      { label: 'Kamera', bg: 'bg-yellow-500', icon: 'cam' },
      { label: 'Foto', bg: 'bg-amber-500', icon: 'photo' },
      { label: 'Link', bg: 'bg-teal-500', icon: 'sec' },
      { label: 'Chrome', bg: 'bg-blue-500', icon: 'browser' },
      { label: 'Tema', bg: 'bg-orange-500', icon: 'theme' },
      { label: 'Tetapan', bg: 'bg-slate-600', icon: 'settings' },
    ],
  },
  iphone_xr: {
    osKind: 'ios',
    osName: 'iOS 17 · iPhone XR',
    bootBrand: 'Apple',
    bootSub: 'iPhone XR',
    notchKind: 'wide_notch',
    frameBorderClass: 'border-rose-500/70 bg-[#281214]',
    buttonBgClass: 'bg-rose-400',
    accentTextClass: 'text-rose-200',
    iconRadiusClass: 'rounded-[11px]',
    wallpapers: [
      {
        name: 'Coral Bubbles',
        bgStyle: 'linear-gradient(160deg, #450a0a 0%, #dc2626 48%, #7f1d1d 100%)',
        orb1Style: 'radial-gradient(circle at 32% 32%, rgba(253,186,116,0.82), rgba(251,113,133,0.38) 48%, transparent 64%)',
        orb2Style: 'radial-gradient(circle at 72% 66%, rgba(244,63,94,0.68), transparent 56%)',
      },
      {
        name: 'Liquid Azure',
        bgStyle: 'linear-gradient(160deg, #082f49 0%, #0284c7 52%, #172554 100%)',
        orb1Style: 'radial-gradient(circle at 65% 32%, rgba(125,211,252,0.75), transparent 55%)',
        orb2Style: 'radial-gradient(circle at 30% 68%, rgba(59,130,246,0.58), transparent 56%)',
      },
    ],
    apps: [
      { label: 'FaceTime', bg: 'bg-emerald-500', icon: 'phone' },
      { label: 'Messages', bg: 'bg-green-500', icon: 'msg' },
      { label: 'Kamera', bg: 'bg-slate-600', icon: 'cam' },
      { label: 'Foto', bg: 'bg-rose-500', icon: 'photo' },
      { label: 'Safari', bg: 'bg-sky-500', icon: 'browser' },
      { label: 'Nota', bg: 'bg-amber-400', icon: 'theme' },
      { label: 'App Store', bg: 'bg-blue-600', icon: 'sec' },
      { label: 'Settings', bg: 'bg-slate-500', icon: 'settings' },
    ],
  },
  iphone_15_pro: {
    osKind: 'ios',
    osName: 'iOS 17 · iPhone 15 Pro',
    bootBrand: 'Apple',
    bootSub: 'iPhone 15 Pro',
    notchKind: 'dynamic_island',
    frameBorderClass: 'border-stone-400/65 bg-[#1b1917]',
    buttonBgClass: 'bg-stone-300',
    accentTextClass: 'text-sky-200',
    iconRadiusClass: 'rounded-[11px]',
    wallpapers: [
      {
        name: 'Natural Titanium',
        bgStyle: 'linear-gradient(160deg, #0c0a09 0%, #292524 48%, #1c1917 100%)',
        orb1Style: 'radial-gradient(circle at 50% 42%, rgba(214,211,209,0.56), rgba(56,189,248,0.28) 45%, transparent 66%)',
        orb2Style: 'radial-gradient(circle at 26% 74%, rgba(168,162,158,0.28), transparent 54%)',
      },
      {
        name: 'Blue Titanium Wave',
        bgStyle: 'linear-gradient(160deg, #020617 0%, #1e3a8a 50%, #0f172a 100%)',
        orb1Style: 'radial-gradient(circle at 55% 40%, rgba(96,165,250,0.55), transparent 56%)',
        orb2Style: 'radial-gradient(circle at 24% 72%, rgba(148,163,184,0.34), transparent 56%)',
      },
    ],
    apps: [
      { label: 'FaceTime', bg: 'bg-emerald-500', icon: 'phone' },
      { label: 'Messages', bg: 'bg-green-500', icon: 'msg' },
      { label: 'Kamera', bg: 'bg-stone-600', icon: 'cam' },
      { label: 'Foto', bg: 'bg-rose-500', icon: 'photo' },
      { label: 'Safari', bg: 'bg-sky-500', icon: 'browser' },
      { label: 'Nota', bg: 'bg-amber-400', icon: 'theme' },
      { label: 'App Store', bg: 'bg-blue-600', icon: 'sec' },
      { label: 'Settings', bg: 'bg-slate-500', icon: 'settings' },
    ],
  },
};

function AppGlyph({ icon }: { icon: BrandOsTheme['apps'][number]['icon'] }) {
  switch (icon) {
    case 'phone':
      return <Phone className="h-3.5 w-3.5 text-white" />;
    case 'msg':
      return <MessageSquare className="h-3.5 w-3.5 text-white" />;
    case 'cam':
      return <Camera className="h-3.5 w-3.5 text-white" />;
    case 'photo':
      return <ImageIcon className="h-3.5 w-3.5 text-white" />;
    case 'browser':
      return <Compass className="h-3.5 w-3.5 text-white" />;
    case 'sec':
      return <ShieldCheck className="h-3.5 w-3.5 text-white" />;
    case 'theme':
      return <Palette className="h-3.5 w-3.5 text-white" />;
    default:
      return <Settings className="h-3.5 w-3.5 text-white" />;
  }
}

function AppleLogoSvg() {
  return (
    <svg viewBox="0 0 24 24" className="h-8 w-8 fill-white drop-shadow-[0_0_12px_rgba(255,255,255,0.45)]" aria-hidden="true">
      <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45z" />
    </svg>
  );
}

export function PhonePowerSimWidget({
  deviceId,
  phoneModelId,
  language,
  powerTestProgress,
  devicePoweredOn,
  onTriggerPowerOn,
  onPowerButtonClick,
  onScreenAwakeChange,
  onClose,
}: PhonePowerSimWidgetProps) {
  const modelSpec = getPhoneModelSpec(phoneModelId, deviceId);
  const resolvedId: PhoneModelId = modelSpec?.id ?? 'redmi_note_11';
  const theme = BRAND_OS_THEMES[resolvedId];

  const [screenPhase, setScreenPhase] = useState<ScreenPhase>(() =>
    powerTestProgress?.powerPressed || devicePoweredOn ? 'lock' : 'off',
  );
  const [wallpaperIdx, setWallpaperIdx] = useState(0);
  const [btnPressed, setBtnPressed] = useState(false);
  const bootTimerRef = useRef<number | null>(null);
  const holdTimerRef = useRef<number | null>(null);
  const needCableTimerRef = useRef<number | null>(null);
  const didLongHoldRef = useRef(false);

  const wallpaper = theme.wallpapers[wallpaperIdx % theme.wallpapers.length];

  const clearTimers = () => {
    if (bootTimerRef.current !== null) {
      window.clearTimeout(bootTimerRef.current);
      bootTimerRef.current = null;
    }
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    if (needCableTimerRef.current !== null) {
      window.clearTimeout(needCableTimerRef.current);
      needCableTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => clearTimers();
  }, []);

  // Sync if user clicked the 3D power button or overlay button externally
  useEffect(() => {
    if (powerTestProgress?.powerPressed && screenPhase === 'off') {
      setScreenPhase('booting');
      onScreenAwakeChange?.(true);
      bootTimerRef.current = window.setTimeout(() => {
        setScreenPhase('lock');
      }, 1350);
    }
  }, [powerTestProgress?.powerPressed]);

  const startBootSequence = () => {
    clearTimers();
    setScreenPhase('booting');
    onScreenAwakeChange?.(true);
    repairAudio.unlock();
    repairAudio.playPowerOnChime();
    bootTimerRef.current = window.setTimeout(() => {
      setScreenPhase('lock');
    }, 1350);
  };

  const handleSideButtonDown = () => {
    setBtnPressed(true);
    didLongHoldRef.current = false;
    onPowerButtonClick?.();
    if (holdTimerRef.current !== null) window.clearTimeout(holdTimerRef.current);
    holdTimerRef.current = window.setTimeout(() => {
      didLongHoldRef.current = true;
      if (powerTestProgress?.active && powerTestProgress.phase === 'connect_power') {
        setScreenPhase('need_cable');
        if (needCableTimerRef.current !== null) window.clearTimeout(needCableTimerRef.current);
        needCableTimerRef.current = window.setTimeout(() => setScreenPhase('off'), 1200);
        return;
      }
      if (powerTestProgress?.active && powerTestProgress.phase === 'press_power') {
        onTriggerPowerOn?.();
      }
      startBootSequence();
    }, 520);
  };

  const handleSideButtonUp = () => {
    setBtnPressed(false);
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    if (didLongHoldRef.current) return;

    // Short press behavior
    if (powerTestProgress?.active && powerTestProgress.phase === 'connect_power') {
      setScreenPhase('need_cable');
      if (needCableTimerRef.current !== null) window.clearTimeout(needCableTimerRef.current);
      needCableTimerRef.current = window.setTimeout(() => setScreenPhase('off'), 1200);
      return;
    }

    if (powerTestProgress?.active && powerTestProgress.phase === 'press_power') {
      onTriggerPowerOn?.();
      startBootSequence();
      return;
    }

    if (screenPhase === 'off') {
      if (devicePoweredOn || powerTestProgress?.powerPressed) {
        setScreenPhase('lock');
        onScreenAwakeChange?.(true);
      } else {
        startBootSequence();
      }
    } else if (screenPhase === 'lock' || screenPhase === 'home') {
      setScreenPhase('off');
      onScreenAwakeChange?.(false);
    }
  };

  const pressHint =
    language === 'en'
      ? screenPhase === 'off'
        ? 'Press side power button to wake / boot'
        : screenPhase === 'lock'
          ? 'Tap screen to unlock · Side button to sleep'
          : 'Side button to sleep · Hold to reboot'
      : language === 'id'
        ? screenPhase === 'off'
          ? 'Tekan tombol power di samping kanan'
          : screenPhase === 'lock'
            ? 'Ketuk layar untuk buka kunci'
            : 'Tombol samping untuk kunci / reboot'
        : screenPhase === 'off'
          ? 'Tekan butang kuasa di sisi kanan telefon'
          : screenPhase === 'lock'
            ? 'Ketuk buka kunci · Tekan sisi untuk tidur'
            : 'Tekan sisi untuk tidur · Tahan untuk reboot';

  const dateText =
    language === 'en' ? 'Monday, Dec 1' : language === 'id' ? 'Senin, 1 Desember' : 'Isnin, 1 Disember';
  const unlockText =
    language === 'en'
      ? theme.osKind === 'ios'
        ? 'Swipe up / Tap to unlock'
        : 'Tap fingerprint or swipe to open'
      : language === 'id'
        ? theme.osKind === 'ios'
          ? 'Gesek ke atas / Ketuk buka'
          : 'Sentuh sidik jari untuk buka'
        : theme.osKind === 'ios'
          ? 'Leret / Ketuk untuk buka iOS'
          : 'Sentuh cap jari untuk buka';

  const isAwaitPowerPress = powerTestProgress?.active && powerTestProgress.phase === 'press_power';

  return (
    <div className="pointer-events-auto flex flex-col items-center rounded-xl border border-slate-700/90 bg-[#0b1220]/96 p-2 shadow-2xl">
      {/* Top compact header */}
      <div className="mb-1.5 flex w-full items-center justify-between gap-2 px-0.5">
        <div className="min-w-0">
          <div className="truncate text-[10px] font-bold text-slate-100">
            {modelSpec?.name ?? 'Smartphone'}
          </div>
          <div className={`truncate text-[9px] font-semibold ${theme.accentTextClass}`}>
            {theme.osName}
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setWallpaperIdx((v) => v + 1)}
            title={`${wallpaper.name}`}
            className="flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800/90 px-1.5 py-0.5 text-[9px] font-semibold text-slate-200 hover:bg-slate-700 transition-colors"
          >
            <Sparkles className="h-2.5 w-2.5 text-amber-300" />
            <span className="hidden @[640px]:inline">{wallpaper.name}</span>
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-slate-700 bg-slate-800/90 p-0.5 text-slate-300 hover:text-white"
              aria-label="Close"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>

      {/* Physical Phone Frame + Interactive Side Power Button */}
      <div className="relative flex items-center justify-center px-2">
        {/* Left Volume Buttons */}
        <div className="absolute left-[4px] top-[24%] flex flex-col gap-1.5">
          <div className="h-6 w-[3px] rounded-l bg-slate-500/80" />
          <div className="h-6 w-[3px] rounded-l bg-slate-500/80" />
        </div>

        {/* Realistic Phone Body */}
        <div
          className={`relative h-[296px] @[640px]:h-[348px] w-[148px] @[640px]:w-[174px] overflow-hidden rounded-[22px] border-[3px] shadow-[0_12px_30px_rgba(0,0,0,0.65)] ${theme.frameBorderClass}`}
        >
          {/* Screen Content Layer */}
          <div
            className="relative flex h-full w-full flex-col justify-between overflow-hidden rounded-[19px] select-none"
            style={
              screenPhase === 'lock' || screenPhase === 'home'
                ? { background: wallpaper.bgStyle }
                : { backgroundColor: '#04060a' }
            }
          >
            {/* Wallpaper Ambient Glows */}
            {(screenPhase === 'lock' || screenPhase === 'home') && (
              <>
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{ background: wallpaper.orb1Style }}
                />
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{ background: wallpaper.orb2Style }}
                />
              </>
            )}

            {/* Camera Notch / Dynamic Island / Punch Hole */}
            <div className="relative z-20 flex w-full items-center justify-between px-2.5 pt-1.5 text-[8px] font-bold text-white">
              {theme.osKind === 'ios' ? (
                <span>12:45</span>
              ) : (
                <span>{resolvedId === 'realme_c15' ? '4G LTE' : '5G'}</span>
              )}

              {theme.notchKind === 'wide_notch' && (
                <div className="absolute left-1/2 top-0 h-3.5 w-16 -translate-x-1/2 rounded-b-xl bg-black flex items-center justify-center gap-1.5">
                  <div className="h-1 w-6 rounded-full bg-slate-800" />
                  <div className="h-1.5 w-1.5 rounded-full bg-blue-950" />
                </div>
              )}
              {theme.notchKind === 'dynamic_island' && (
                <div
                  className={`absolute left-1/2 top-1.5 -translate-x-1/2 rounded-full bg-black transition-all duration-300 flex items-center justify-center gap-1 ${
                    screenPhase === 'home' ? 'h-3.5 w-16 px-1.5' : 'h-3 w-12'
                  }`}
                >
                  <div className="h-1.5 w-1.5 rounded-full bg-sky-900/90" />
                  {screenPhase === 'home' && (
                    <span className="text-[6px] font-bold text-emerald-400">100%</span>
                  )}
                </div>
              )}
              {theme.notchKind === 'punch_hole' && (
                <div className="absolute left-1/2 top-1.5 h-2.5 w-2.5 -translate-x-1/2 rounded-full bg-black ring-1 ring-slate-800" />
              )}
              {theme.notchKind === 'waterdrop' && (
                <div className="absolute left-1/2 top-0 h-3 w-5 -translate-x-1/2 rounded-b-full bg-black flex items-center justify-center">
                  <div className="h-1.5 w-1.5 rounded-full bg-blue-950" />
                </div>
              )}

              <div className="flex items-center gap-1">
                <Wifi className="h-2.5 w-2.5" />
                <span className="text-emerald-300">100%</span>
              </div>
            </div>

            {/* SCREEN STATE: OFF */}
            {screenPhase === 'off' && (
              <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-3 text-center">
                <div className="mb-2 h-8 w-8 rounded-full border border-slate-800 bg-slate-900/80 flex items-center justify-center text-slate-500">
                  <Power className="h-4 w-4" />
                </div>
                <div className="text-[9px] font-semibold text-slate-400 leading-snug">
                  {language === 'en'
                    ? 'Screen Off'
                    : language === 'id'
                      ? 'Layar Mati'
                      : 'Skrin Padam'}
                </div>
              </div>
            )}

            {/* SCREEN STATE: NEED CABLE */}
            {screenPhase === 'need_cable' && (
              <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-3 text-center">
                <BatteryCharging className="h-8 w-8 text-red-400 mb-1.5" />
                <div className="text-[9px] font-bold text-red-300">
                  {language === 'en'
                    ? 'Connect Charger Cable First'
                    : language === 'id'
                      ? 'Colok Kabel Charger Dulu'
                      : 'Sambung Kabel Cas Dahulu'}
                </div>
              </div>
            )}

            {/* SCREEN STATE: BRAND BOOT LOGO */}
            {screenPhase === 'booting' && (
              <div className="relative z-10 flex flex-1 flex-col items-center justify-between py-10 px-3 text-center">
                <div />
                <div className="flex flex-col items-center gap-2">
                  {theme.osKind === 'ios' ? (
                    <AppleLogoSvg />
                  ) : resolvedId === 'redmi_note_11' ? (
                    <>
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-500 font-display text-base font-black text-white shadow-[0_0_20px_rgba(249,115,22,0.55)]">
                        mi
                      </div>
                      <div className="text-xs font-bold tracking-wide text-white">Xiaomi HyperOS</div>
                    </>
                  ) : resolvedId === 'realme_c15' ? (
                    <div className="font-display text-lg font-black tracking-tight text-yellow-400 drop-shadow-[0_0_12px_rgba(250,204,21,0.45)]">
                      realme
                    </div>
                  ) : (
                    <div className="font-display text-base font-black tracking-widest text-white drop-shadow-[0_0_12px_rgba(255,255,255,0.4)]">
                      {theme.bootBrand}
                    </div>
                  )}
                </div>
                <div className="space-y-1">
                  <div className="h-1 w-16 mx-auto overflow-hidden rounded-full bg-slate-800">
                    <div className="h-full w-full origin-left rounded-full bg-emerald-400" />
                  </div>
                  <div className="text-[8px] font-medium text-slate-400">{theme.bootSub}</div>
                </div>
              </div>
            )}

            {/* SCREEN STATE: LOCK SCREEN */}
            {screenPhase === 'lock' && (
              <div
                onClick={() => {
                  repairAudio.unlock();
                  repairAudio.playCoverSnap(deviceId, 'connector');
                  setScreenPhase('home');
                }}
                className="relative z-10 flex flex-1 cursor-pointer flex-col items-center justify-between px-2.5 pt-4 pb-2 text-center"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center justify-center gap-1 text-[8px] font-semibold text-white/85">
                    <Lock className="h-2.5 w-2.5" />
                    <span>{dateText}</span>
                  </div>
                  {resolvedId === 'redmi_note_11' ? (
                    <div className="font-display text-3xl font-black leading-none tracking-tight text-white">
                      <div>12</div>
                      <div className="text-amber-300">45</div>
                    </div>
                  ) : (
                    <div className="font-display text-3xl font-black tracking-tight text-white drop-shadow">
                      12:45
                    </div>
                  )}
                  <div className="inline-block rounded-full bg-black/55 px-2 py-0.5 text-[7px] font-bold text-white/95">
                    {theme.osName}
                  </div>
                </div>

                {/* Lock Screen Status Card / Widgets */}
                <div className="w-full rounded-xl border border-white/25 bg-black/60 p-1.5 space-y-1">
                  <div className="flex items-center justify-between text-[8px] font-bold text-emerald-300">
                    <span className="flex items-center gap-1">
                      <CheckCircle2 className="h-2.5 w-2.5" />
                      {theme.osKind === 'ios' ? 'iOS Ready' : 'Android OK'}
                    </span>
                    <span className="text-white/85">100% ⚡</span>
                  </div>
                  <div className="text-[7px] text-slate-200/90">
                    {modelSpec?.socChip} · 34°C Normal
                  </div>
                </div>

                {/* Bottom Unlock Action */}
                <div className="w-full space-y-1.5">
                  {theme.osKind === 'ios' ? (
                    <div className="flex items-center justify-between px-2">
                      <div className="flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-white">
                        <Flashlight className="h-3 w-3" />
                      </div>
                      <span className="rounded-full bg-black/50 px-2 py-0.5 text-[7px] font-bold text-white">
                        {unlockText}
                      </span>
                      <div className="flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-white">
                        <Camera className="h-3 w-3" />
                      </div>
                    </div>
                  ) : (
                    <div className="mx-auto flex w-fit items-center gap-1 rounded-full border border-white/30 bg-black/60 px-2.5 py-1 text-[8px] font-bold text-white shadow-lg">
                      <Unlock className="h-2.5 w-2.5 text-emerald-300" />
                      <span>{unlockText}</span>
                    </div>
                  )}
                  <div className="mx-auto h-1 w-14 rounded-full bg-white/85" />
                </div>
              </div>
            )}

            {/* SCREEN STATE: HOME SCREEN */}
            {screenPhase === 'home' && (
              <div className="relative z-10 flex flex-1 flex-col justify-between px-2.5 pt-3 pb-2">
                {/* Brand Home Top Widget */}
                <div className="space-y-1.5">
                  <div className="rounded-xl border border-white/25 bg-black/55 px-2 py-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-display text-sm font-black text-white">12:45</span>
                      <span className="rounded bg-emerald-500/25 px-1 py-0.5 text-[7px] font-bold text-emerald-300">
                        PASS
                      </span>
                    </div>
                    <div className="text-[7px] text-white/80 truncate">{theme.osName}</div>
                  </div>

                  {theme.osKind === 'android' && (
                    <div className="flex items-center gap-1 rounded-full bg-black/45 px-2 py-0.5 text-[7px] font-semibold text-white">
                      <span className="font-black text-amber-200">G</span>
                      <span className="truncate opacity-85">Google · {modelSpec?.brand}</span>
                    </div>
                  )}
                </div>

                {/* App Grid (4x2) */}
                <div className="grid grid-cols-4 gap-x-1.5 gap-y-2 py-1">
                  {theme.apps.map((app) => (
                    <button
                      key={app.label}
                      type="button"
                      onClick={() => repairAudio.playCoverSnap(deviceId, 'connector')}
                      className="flex flex-col items-center gap-0.5 group"
                    >
                      <div
                        className={`flex h-7 w-7 @[640px]:h-8 @[640px]:w-8 items-center justify-center shadow-md transition-transform group-active:scale-90 ${app.bg} ${theme.iconRadiusClass}`}
                      >
                        <AppGlyph icon={app.icon} />
                      </div>
                      <span className="max-w-full truncate text-[6px] font-semibold text-white drop-shadow">
                        {app.label}
                      </span>
                    </button>
                  ))}
                </div>

                {/* Frosted Bottom Dock & Home Bar */}
                <div className="space-y-1">
                  <div
                    className={`flex items-center justify-around rounded-2xl px-1.5 py-1.5 ${
                      theme.osKind === 'ios' ? 'bg-white/30' : 'bg-black/60'
                    }`}
                  >
                    <div className={`flex h-6 w-6 items-center justify-center bg-emerald-500 ${theme.iconRadiusClass}`}>
                      <Phone className="h-3 w-3 text-white" />
                    </div>
                    <div className={`flex h-6 w-6 items-center justify-center bg-sky-500 ${theme.iconRadiusClass}`}>
                      <Compass className="h-3 w-3 text-white" />
                    </div>
                    <div className={`flex h-6 w-6 items-center justify-center bg-amber-500 ${theme.iconRadiusClass}`}>
                      <FolderOpen className="h-3 w-3 text-white" />
                    </div>
                    <div className={`flex h-6 w-6 items-center justify-center bg-rose-500 ${theme.iconRadiusClass}`}>
                      <Music className="h-3 w-3 text-white" />
                    </div>
                  </div>
                  <div className="mx-auto h-1 w-14 rounded-full bg-white/85" />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Interactive Physical Side Power Button on Right Edge */}
        <button
          type="button"
          onPointerDown={handleSideButtonDown}
          onPointerUp={handleSideButtonUp}
          onPointerCancel={() => {
            setBtnPressed(false);
            clearTimers();
          }}
          title={pressHint}
          className={`absolute right-0 top-[30%] flex h-12 w-[9px] flex-col items-center justify-center rounded-r-md border border-l-0 border-white/30 shadow-lg transition-transform ${
            theme.buttonBgClass
          } ${btnPressed ? '-translate-x-[3px] brightness-90' : 'translate-x-0 hover:brightness-110'} ${
            isAwaitPowerPress ? 'ring-2 ring-amber-400' : ''
          }`}
          aria-label="Phone Power Button"
        />
      </div>

      {/* Tactile Power Button CTA & Tip */}
      <div className="mt-1.5 flex w-full items-center gap-1">
        <button
          type="button"
          onPointerDown={handleSideButtonDown}
          onPointerUp={handleSideButtonUp}
          onPointerCancel={() => {
            setBtnPressed(false);
            clearTimers();
          }}
          className={`flex flex-1 items-center justify-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold transition-colors ${
            isAwaitPowerPress
              ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
              : 'border border-slate-700 bg-slate-800/90 text-slate-100 hover:bg-slate-700'
          }`}
        >
          <Power className="h-3 w-3" />
          <span>
            {screenPhase === 'off'
              ? language === 'en'
                ? 'Press Power'
                : 'Tekan Hidup'
              : language === 'en'
                ? 'Sleep / Wake'
                : 'Kunci / Padam'}
          </span>
        </button>
        {(screenPhase === 'lock' || screenPhase === 'home') && (
          <button
            type="button"
            onClick={() => {
              onPowerButtonClick?.();
              startBootSequence();
            }}
            title={language === 'en' ? 'Reboot' : 'Mulakan Semula'}
            className="rounded-lg border border-slate-700 bg-slate-800/90 p-1 text-slate-300 hover:text-white"
          >
            <RotateCw className="h-3 w-3" />
          </button>
        )}
      </div>
      <div className="mt-1 max-w-[172px] text-center text-[8px] text-slate-400 leading-tight">
        {pressHint}
      </div>
    </div>
  );
}
