import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  LockOpen,
  RotateCcw,
  RotateCw,
  Search,
  Volume2,
} from 'lucide-react';
import { getVisualInspectionPoints } from '../data/visualInspection';
import { repairAudio } from '../engine/audio';
import {
  AppLanguage,
  CustomerOrder,
  DeviceId,
  PhoneFaultType,
  PhoneModelId,
  VisualCheckPoint,
} from '../types/repair';
import { CustomerPortrait } from './CustomerPortrait';

interface WorkbenchAnalysisPanelProps {
  deviceId: DeviceId;
  phoneModelId?: PhoneModelId;
  phoneFault?: PhoneFaultType;
  deviceSymptom: string;
  language: AppLanguage;
  soundEnabled?: boolean;
  isFlipped: boolean;
  activeCustomerOrder?: CustomerOrder | null;
  onFocusPoint: (point: VisualCheckPoint | null) => void;
  onToggleFlip: (flipped: boolean) => void;
  onResetCamera: () => void;
  onCompleteAnalysis: (summaryLines: string[]) => void;
}

const PANEL_TEXT: Record<
  AppLanguage,
  {
    phaseBadge: string;
    title: string;
    subtitle: string;
    flipToBack: string;
    flipToFront: string;
    howToCheck: string;
    finding: string;
    suspect: string;
    confirmBtn: string;
    confirmedBtn: string;
    finishReadyBtn: string;
    finishLockedBtn: (done: number, total: number) => string;
    symptomLabel: string;
    replayVoice: string;
  }
> = {
  ms: {
    phaseBadge: 'Fasa 1 · Analisis di Meja Kerja',
    title: 'Analisis Kerosakan Sebelum Bongkar',
    subtitle: 'Periksa setiap zon peranti di atas tikar ESD dahulu sebelum membuka casing.',
    flipToBack: 'Pusing Belakang',
    flipToFront: 'Pusing Depan',
    howToCheck: 'Cara Analisis',
    finding: 'Hasil Penemuan',
    suspect: 'Suspek Kerosakan',
    confirmBtn: 'Sahkan Semakan Zon Ini',
    confirmedBtn: 'Zon Telah Dianalisis',
    finishReadyBtn: 'Selesai Analisis · Mulakan Bongkar',
    finishLockedBtn: (done, total) => `Analisis ${done}/${total} Zon Dahulu`,
    symptomLabel: 'Simptom Awal',
    replayVoice: 'Dengar suara',
  },
  id: {
    phaseBadge: 'Tahap 1 · Analisis di Meja Kerja',
    title: 'Analisis Kerusakan Sebelum Bongkar',
    subtitle: 'Periksa semua area perangkat di atas matras ESD sebelum membongkar casing.',
    flipToBack: 'Putar Belakang',
    flipToFront: 'Putar Depan',
    howToCheck: 'Cara Analisis',
    finding: 'Hasil Pengamatan',
    suspect: 'Dugaan Komponen Rusak',
    confirmBtn: 'Konfirmasi Analisis Area Ini',
    confirmedBtn: 'Area Sudah Dianalisis',
    finishReadyBtn: 'Selesai Analisis · Mulai Bongkar',
    finishLockedBtn: (done, total) => `Analisis ${done}/${total} Area Dulu`,
    symptomLabel: 'Gejala Awal',
    replayVoice: 'Putar suara',
  },
  en: {
    phaseBadge: 'Phase 1 · Workbench Analysis',
    title: 'Analyze Damage Before Disassembly',
    subtitle: 'Inspect each zone on the ESD mat before opening the casing or removing parts.',
    flipToBack: 'Flip to Back',
    flipToFront: 'Flip to Front',
    howToCheck: 'How to Analyze',
    finding: 'Inspection Finding',
    suspect: 'Suspected Fault',
    confirmBtn: 'Confirm Zone Analysis',
    confirmedBtn: 'Zone Analyzed',
    finishReadyBtn: 'Finish Analysis · Start Disassembly',
    finishLockedBtn: (done, total) => `Analyze ${done}/${total} Zones First`,
    symptomLabel: 'Initial Symptom',
    replayVoice: 'Play voice',
  },
};

export function WorkbenchAnalysisPanel({
  deviceId,
  phoneModelId,
  phoneFault,
  deviceSymptom,
  language,
  soundEnabled = true,
  isFlipped,
  activeCustomerOrder,
  onFocusPoint,
  onToggleFlip,
  onResetCamera,
  onCompleteAnalysis,
}: WorkbenchAnalysisPanelProps) {
  const t = PANEL_TEXT[language] ?? PANEL_TEXT.ms;

  const points = useMemo(
    () => getVisualInspectionPoints(deviceId, language, phoneFault, phoneModelId),
    [deviceId, language, phoneFault, phoneModelId],
  );

  const [selectedIdx, setSelectedIdx] = useState(0);
  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const [isSpeaking, setIsSpeaking] = useState(false);

  // Reset checklist whenever device / fault changes
  useEffect(() => {
    setSelectedIdx(0);
    setCheckedIds([]);
    if (points[0]) {
      onFocusPoint(points[0]);
    }
    return () => {
      onFocusPoint(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deviceId, phoneFault, phoneModelId]);

  const activePoint = points[selectedIdx] ?? points[0] ?? null;
  const allChecked = points.length > 0 && checkedIds.length >= points.length;

  const handleSelectZone = (idx: number) => {
    setSelectedIdx(idx);
    const pt = points[idx];
    if (pt) {
      repairAudio.unlock();
      repairAudio.playMultimeterDialClick();
      onFocusPoint(pt);
    }
  };

  const handleConfirmZone = () => {
    if (!activePoint) return;
    repairAudio.unlock();
    repairAudio.playAnalysisConfirm();

    const nextChecked = checkedIds.includes(activePoint.id)
      ? checkedIds
      : [...checkedIds, activePoint.id];
    setCheckedIds(nextChecked);

    const nextUncheckedIdx = points.findIndex((pt) => !nextChecked.includes(pt.id));
    if (nextUncheckedIdx !== -1) {
      setSelectedIdx(nextUncheckedIdx);
      onFocusPoint(points[nextUncheckedIdx]);
    }
  };

  const handleFinish = () => {
    if (!allChecked) return;
    const summaryLines = points.map((pt) => `${pt.title}: ${pt.visualFinding}`);
    onCompleteAnalysis(summaryLines);
  };

  const handleReplayCustomerVoice = () => {
    if (!activeCustomerOrder || !soundEnabled) return;
    repairAudio.unlock();
    repairAudio.playCustomerVoice(
      activeCustomerOrder.complaint,
      activeCustomerOrder.customerName,
      language,
      {
        onStart: () => setIsSpeaking(true),
        onEnd: () => setIsSpeaking(false),
      },
    );
  };

  if (!activePoint) return null;

  const isActiveChecked = checkedIds.includes(activePoint.id);

  return (
    <aside className="pointer-events-auto w-72 @[640px]:w-80 rounded-xl border border-sky-500/50 bg-[#0d1522]/96 p-2.5 @[640px]:p-3 shadow-2xl space-y-2 text-slate-100">
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-sky-300">
            <Search className="h-3 w-3 shrink-0" />
            <span className="truncate">{t.phaseBadge}</span>
          </div>
          <h3 className="font-display text-xs @[640px]:text-sm font-bold text-white leading-tight mt-0.5">
            {t.title}
          </h3>
        </div>
        <span className="rounded-md border border-sky-500/45 bg-sky-500/15 px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold text-sky-200 shrink-0">
          {checkedIds.length}/{points.length}
        </span>
      </div>

      {/* Customer Dialogue Reminder (Portrait Right + Spoken Complaint Below) OR Initial Symptom */}
      {activeCustomerOrder ? (
        <div className="rounded-lg border border-slate-700/80 bg-[#080e18] p-2 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="truncate font-display text-[11px] font-bold text-amber-300">
                {activeCustomerOrder.customerName}
              </div>
              {soundEnabled && (
                <button
                  type="button"
                  onClick={handleReplayCustomerVoice}
                  className={`mt-0.5 inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[9px] font-semibold transition-colors ${
                    isSpeaking
                      ? 'border-sky-400 bg-sky-500/20 text-sky-100'
                      : 'border-slate-700 bg-slate-800 text-sky-300 hover:bg-slate-700'
                  }`}
                >
                  <Volume2 className="h-2.5 w-2.5" />
                  <span>{t.replayVoice}</span>
                </button>
              )}
            </div>
            <CustomerPortrait
              customerName={activeCustomerOrder.customerName}
              appearance={activeCustomerOrder.appearance}
              isSpeaking={isSpeaking}
              size="xs"
            />
          </div>
          <p className="text-[10px] leading-snug text-slate-200 border-t border-slate-800 pt-1">
            “{activeCustomerOrder.complaint}”
          </p>
        </div>
      ) : (
        <div className="rounded-lg border border-slate-800 bg-[#090f19] px-2.5 py-1.5 text-[10px] text-slate-300 leading-snug">
          <span className="font-semibold text-amber-300">{t.symptomLabel}: </span>
          {deviceSymptom}
        </div>
      )}

      {/* 3D Orientation Controls on ESD Mat */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => {
            repairAudio.unlock();
            repairAudio.playMultimeterDialClick();
            onToggleFlip(!isFlipped);
          }}
          className="flex flex-1 items-center justify-center gap-1 rounded-lg border border-slate-700 bg-[#141e2e] px-2 py-1 text-[10px] font-semibold text-slate-200 hover:bg-slate-800 transition-colors"
        >
          <RotateCw className="h-3 w-3 text-sky-400" />
          <span>{isFlipped ? t.flipToFront : t.flipToBack}</span>
        </button>
        <button
          type="button"
          onClick={onResetCamera}
          className="flex items-center justify-center gap-1 rounded-lg border border-slate-700 bg-[#141e2e] px-2 py-1 text-[10px] font-semibold text-slate-300 hover:bg-slate-800 transition-colors"
          title="Overview"
        >
          <RotateCcw className="h-3 w-3" />
        </button>
      </div>

      {/* 3 Analysis Zone Selectors */}
      <div className="grid grid-cols-3 gap-1">
        {points.map((pt, idx) => {
          const isChecked = checkedIds.includes(pt.id);
          const isSelected = idx === selectedIdx;
          return (
            <button
              key={pt.id}
              type="button"
              onClick={() => handleSelectZone(idx)}
              className={`flex flex-col items-start rounded-lg border px-1.5 py-1 text-left transition-colors ${
                isSelected
                  ? 'border-sky-400 bg-sky-500/20 text-white'
                  : isChecked
                    ? 'border-emerald-500/50 bg-emerald-500/12 text-emerald-200'
                    : 'border-slate-800 bg-[#121a28] text-slate-300 hover:bg-slate-800'
              }`}
            >
              <div className="flex w-full items-center justify-between gap-1 text-[9px] font-bold">
                <span className="font-mono-tabular">#{idx + 1}</span>
                {isChecked ? (
                  <CheckCircle2 className="h-3 w-3 text-emerald-400 shrink-0" />
                ) : (
                  <Eye className="h-2.5 w-2.5 text-sky-400 shrink-0" />
                )}
              </div>
              <span className="truncate w-full text-[9px] font-semibold leading-tight mt-0.5">
                {pt.title}
              </span>
            </button>
          );
        })}
      </div>

      {/* Active Checkpoint Inspection Details */}
      <div className="rounded-lg border border-slate-800 bg-[#080e18] p-2 space-y-1.5 text-[11px]">
        <div className="font-display font-bold text-sky-200 leading-tight">
          {activePoint.title}
        </div>
        <div>
          <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
            {t.howToCheck}:{' '}
          </span>
          <span className="text-slate-200 leading-snug">{activePoint.howToCheck}</span>
        </div>
        <div>
          <span className="text-[9px] font-bold uppercase tracking-wider text-amber-400">
            {t.finding}:{' '}
          </span>
          <span className="text-amber-100 leading-snug">{activePoint.visualFinding}</span>
        </div>
        <div className="text-[10px] text-rose-300 font-semibold">
          {t.suspect}: {activePoint.suspectedPart}
        </div>

        <button
          type="button"
          onClick={handleConfirmZone}
          disabled={isActiveChecked}
          className={`flex w-full items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition-colors ${
            isActiveChecked
              ? 'border border-emerald-500/50 bg-emerald-500/15 text-emerald-300 cursor-default'
              : 'bg-sky-500 text-slate-950 hover:bg-sky-400'
          }`}
        >
          <CheckCircle2 className="h-3.5 w-3.5" />
          <span>{isActiveChecked ? t.confirmedBtn : t.confirmBtn}</span>
        </button>
      </div>

      {/* Unlock Disassembly CTA */}
      <button
        type="button"
        disabled={!allChecked}
        onClick={handleFinish}
        className={`flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-colors ${
          allChecked
            ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400 shadow-lg'
            : 'border border-slate-700 bg-slate-800/80 text-slate-400 cursor-not-allowed'
        }`}
      >
        <LockOpen className="h-3.5 w-3.5 shrink-0" />
        <span>
          {allChecked ? t.finishReadyBtn : t.finishLockedBtn(checkedIds.length, points.length)}
        </span>
      </button>
    </aside>
  );
}
