import { useEffect, useMemo, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Clock,
  Download,
  History,
  Image as ImageIcon,
  ShieldAlert,
  Trash2,
  Wrench,
  X,
  XCircle,
} from 'lucide-react';
import { DEVICE_LIST } from '../data/devices';
import {
  DeviceId,
  DIFFICULTY_PROFILES,
  JournalMilestoneKind,
  RepairJournalEntry,
  RepairJournalSession,
} from '../types/repair';

interface JournalModalProps {
  open: boolean;
  sessions: RepairJournalSession[];
  activeDeviceId: DeviceId | null;
  activeSessionId: string | null;
  inWorkbench: boolean;
  onCaptureManualSnapshot?: () => void;
  onDeleteSession: (sessionId: string) => void;
  onClearDeviceSessions: (deviceId: DeviceId | 'all') => void;
  onClose: () => void;
}

const MILESTONE_META: Record<
  JournalMilestoneKind,
  { label: string; badgeClass: string }
> = {
  session_start: {
    label: 'Mulai Servis',
    badgeClass: 'border-slate-600 bg-slate-800/80 text-slate-200',
  },
  safety_secured: {
    label: 'K3 Aman',
    badgeClass: 'border-emerald-500/45 bg-emerald-500/15 text-emerald-200',
  },
  teardown: {
    label: 'Bongkar Casing',
    badgeClass: 'border-sky-500/45 bg-sky-500/15 text-sky-200',
  },
  diagnosis: {
    label: 'Diagnosa Ukur',
    badgeClass: 'border-amber-500/45 bg-amber-500/15 text-amber-200',
  },
  repair_action: {
    label: 'Perbaikan',
    badgeClass: 'border-purple-500/45 bg-purple-500/15 text-purple-200',
  },
  reassembly: {
    label: 'Rakit Ulang',
    badgeClass: 'border-cyan-500/45 bg-cyan-500/15 text-cyan-200',
  },
  power_test_pass: {
    label: 'Lulus Uji Nyala',
    badgeClass: 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200',
  },
  power_test_fail: {
    label: 'Litar Pintas',
    badgeClass: 'border-red-500/60 bg-red-500/20 text-red-200',
  },
  manual_snapshot: {
    label: 'Foto Manual',
    badgeClass: 'border-teal-500/45 bg-teal-500/15 text-teal-200',
  },
};

function formatElapsed(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function JournalModal({
  open,
  sessions,
  activeDeviceId,
  activeSessionId,
  inWorkbench,
  onCaptureManualSnapshot,
  onDeleteSession,
  onClearDeviceSessions,
  onClose,
}: JournalModalProps) {
  const [deviceFilter, setDeviceFilter] = useState<DeviceId | 'all'>(
    activeDeviceId ?? 'all',
  );
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(
    activeSessionId,
  );
  const [lightboxEntry, setLightboxEntry] = useState<RepairJournalEntry | null>(null);

  useEffect(() => {
    if (!open) {
      setLightboxEntry(null);
      return;
    }
    if (activeDeviceId) {
      setDeviceFilter(activeDeviceId);
    }
    if (activeSessionId) {
      setSelectedSessionId(activeSessionId);
    }
  }, [open, activeDeviceId, activeSessionId]);

  const filteredSessions = useMemo(() => {
    if (deviceFilter === 'all') return sessions;
    return sessions.filter((s) => s.deviceId === deviceFilter);
  }, [sessions, deviceFilter]);

  useEffect(() => {
    if (filteredSessions.length === 0) {
      setSelectedSessionId(null);
      return;
    }
    const stillExists = filteredSessions.some((s) => s.id === selectedSessionId);
    if (!stillExists) {
      setSelectedSessionId(filteredSessions[0].id);
    }
  }, [filteredSessions, selectedSessionId]);

  if (!open) return null;

  const selectedSession =
    filteredSessions.find((s) => s.id === selectedSessionId) ??
    filteredSessions[0] ??
    null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Jurnal Riwayat Perbaikan"
    >
      <div className="flex h-full max-h-[90dvh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-slate-700 bg-[#0e141f] text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-4 py-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/15 text-amber-400 shrink-0">
              <History className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold leading-tight truncate">
                Jurnal Servis &amp; Dokumentasi 3D
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                Log tonggak perbaikan &amp; tangkapan layar otomatis setiap tahap kritis
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {inWorkbench && onCaptureManualSnapshot && (
              <button
                onClick={onCaptureManualSnapshot}
                className="flex items-center gap-1.5 rounded-lg border border-teal-500/45 bg-teal-500/15 px-3 py-1.5 text-xs font-semibold text-teal-200 hover:bg-teal-500/25 transition-colors whitespace-nowrap"
              >
                <Camera className="h-3.5 w-3.5" />
                <span>Ambil Foto 3D</span>
              </button>
            )}
            {filteredSessions.length > 0 && (
              <button
                onClick={() => onClearDeviceSessions(deviceFilter)}
                className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/90 px-2.5 py-1.5 text-xs font-semibold text-slate-300 hover:bg-red-950/60 hover:border-red-500/40 hover:text-red-200 transition-colors whitespace-nowrap"
                title="Hapus semua riwayat pada filter aktif"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Bersihkan</span>
              </button>
            )}
            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors"
              aria-label="Tutup jurnal"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Device Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto border-b border-slate-800 bg-[#0b1018] px-4 py-2 shrink-0">
          <button
            onClick={() => setDeviceFilter('all')}
            className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              deviceFilter === 'all'
                ? 'border-amber-500/60 bg-amber-500/20 text-amber-200'
                : 'border-slate-800 bg-[#131b29] text-slate-300 hover:bg-slate-800'
            }`}
          >
            Semua ({sessions.length})
          </button>
          {DEVICE_LIST.map((dev) => {
            const count = sessions.filter((s) => s.deviceId === dev.id).length;
            const active = deviceFilter === dev.id;
            return (
              <button
                key={dev.id}
                onClick={() => setDeviceFilter(dev.id)}
                className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-amber-500/60 bg-amber-500/20 text-amber-200'
                    : 'border-slate-800 bg-[#131b29] text-slate-300 hover:bg-slate-800'
                }`}
              >
                {dev.name.split(' ')[0]} ({count})
              </button>
            );
          })}
        </div>

        {/* Main Content: Session List + Timeline Entries */}
        {filteredSessions.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-2.5 p-8 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-slate-800 bg-[#121a28] text-slate-500">
              <ImageIcon className="h-6 w-6" />
            </div>
            <div className="font-display text-sm font-bold text-slate-200">
              Belum Ada Riwayat Jurnal
            </div>
            <p className="max-w-md text-xs text-slate-400 leading-relaxed">
              Mulai servis perangkat di meja 3D. Setiap tonggak penting (pembukaan casing, langkah
              K3, diagnosa multimeter, penyolderan, hingga uji nyala) akan otomatis direkam
              beserta foto layarnya di sini.
            </p>
          </div>
        ) : (
          <div className="flex flex-1 min-h-0 flex-col md:flex-row">
            {/* Sessions List */}
            <aside className="w-full md:w-72 border-b md:border-b-0 md:border-r border-slate-800 bg-[#0b1018]/70 p-2.5 overflow-x-auto md:overflow-y-auto shrink-0">
              <div className="flex md:flex-col gap-2">
                {filteredSessions.map((session) => {
                  const selected = selectedSession?.id === session.id;
                  const diff = DIFFICULTY_PROFILES[session.difficulty];
                  const statusBadge =
                    session.outcome === 'completed'
                      ? {
                          label: 'Selesai',
                          icon: CheckCircle2,
                          cls: 'text-emerald-300 border-emerald-500/40 bg-emerald-500/15',
                        }
                      : session.outcome === 'failed'
                        ? {
                            label: 'Gagal',
                            icon: XCircle,
                            cls: 'text-red-300 border-red-500/40 bg-red-500/15',
                          }
                        : {
                            label: 'Berjalan',
                            icon: Wrench,
                            cls: 'text-sky-300 border-sky-500/40 bg-sky-500/15',
                          };
                  const StatusIcon = statusBadge.icon;

                  return (
                    <div
                      key={session.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => setSelectedSessionId(session.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedSessionId(session.id);
                        }
                      }}
                      className={`group relative flex flex-col gap-1.5 rounded-xl border p-2.5 text-left transition-colors cursor-pointer min-w-[210px] md:min-w-0 ${
                        selected
                          ? 'border-amber-500/60 bg-[#151e2e]'
                          : 'border-slate-800 bg-[#101723] hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="truncate text-xs font-bold text-slate-100">
                            {session.deviceName}
                          </div>
                          <div className="font-mono-tabular text-[10px] text-slate-400">
                            {formatDateTime(session.startedAt)}
                          </div>
                        </div>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteSession(session.id);
                          }}
                          className="rounded p-1 text-slate-500 opacity-70 hover:bg-slate-800 hover:text-red-400 hover:opacity-100 transition-colors shrink-0"
                          aria-label="Hapus sesi ini"
                          title="Hapus sesi"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                        <span
                          className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-semibold ${statusBadge.cls}`}
                        >
                          <StatusIcon className="h-2.5 w-2.5" />
                          {statusBadge.label}
                        </span>
                        <span className="rounded border border-slate-700 bg-slate-800/70 px-1.5 py-0.5 font-medium text-slate-300">
                          {diff.name.split(' ')[0]}
                        </span>
                        <span className="font-mono-tabular text-slate-400 ml-auto">
                          {session.entries.length} log
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </aside>

            {/* Selected Session Timeline + Screenshots */}
            <div className="flex-1 min-h-0 overflow-y-auto p-3.5 sm:p-4 space-y-3">
              {selectedSession && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#121a28] px-3.5 py-2.5">
                    <div>
                      <h3 className="font-display text-sm font-bold text-slate-100">
                        {selectedSession.deviceName}
                      </h3>
                      <div className="text-[11px] text-slate-400">
                        Dimulai {formatDateTime(selectedSession.startedAt)} · Kesulitan{' '}
                        {DIFFICULTY_PROFILES[selectedSession.difficulty].name}
                      </div>
                    </div>
                    <div className="flex items-center gap-3 text-xs font-mono-tabular">
                      <span className="flex items-center gap-1 text-slate-300">
                        <ShieldAlert className="h-3.5 w-3.5 text-amber-400" />
                        Salah: {selectedSession.mistakeCount}
                      </span>
                      <span className="flex items-center gap-1 text-slate-300">
                        <Camera className="h-3.5 w-3.5 text-sky-400" />
                        {selectedSession.entries.length} Tonggak
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {selectedSession.entries.map((entry) => {
                      const meta = MILESTONE_META[entry.milestoneKind];
                      return (
                        <article
                          key={entry.id}
                          className="flex flex-col overflow-hidden rounded-xl border border-slate-800 bg-[#111824] shadow-md"
                        >
                          {entry.screenshotDataUrl ? (
                            <button
                              onClick={() => setLightboxEntry(entry)}
                              className="group relative aspect-video w-full overflow-hidden bg-[#080c12] border-b border-slate-800 text-left"
                              title="Klik untuk memperbesar foto"
                            >
                              <img
                                src={entry.screenshotDataUrl}
                                alt={entry.stepTitle}
                                className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                              />
                              <span className="absolute bottom-2 right-2 rounded bg-black/75 px-1.5 py-0.5 font-mono-tabular text-[10px] text-slate-200">
                                +{formatElapsed(entry.elapsedSec)}
                              </span>
                            </button>
                          ) : (
                            <div className="flex aspect-video w-full items-center justify-center bg-[#090d14] border-b border-slate-800 text-slate-600">
                              <ImageIcon className="h-6 w-6" />
                            </div>
                          )}

                          <div className="p-3 space-y-1.5 flex-1 flex flex-col justify-between">
                            <div className="space-y-1">
                              <div className="flex items-center justify-between gap-2">
                                <span
                                  className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-bold ${meta.badgeClass}`}
                                >
                                  {meta.label}
                                </span>
                                <span className="flex items-center gap-1 font-mono-tabular text-[10px] text-slate-400">
                                  <Clock className="h-3 w-3" />
                                  {entry.toolLabel}
                                </span>
                              </div>
                              <h4 className="font-display text-xs sm:text-sm font-bold text-slate-100 leading-snug">
                                {entry.stepTitle}
                              </h4>
                              <p className="text-[11px] text-slate-300 leading-relaxed">
                                {entry.summary}
                              </p>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Lightbox Preview for Enlarged Screenshot */}
      {lightboxEntry && lightboxEntry.screenshotDataUrl && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90 p-4"
          onClick={() => setLightboxEntry(null)}
        >
          <div
            className="w-full max-w-3xl overflow-hidden rounded-xl border border-slate-700 bg-[#0e141f] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={lightboxEntry.screenshotDataUrl}
              alt={lightboxEntry.stepTitle}
              className="w-full aspect-video object-contain bg-black"
            />
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 px-4 py-3">
              <div className="min-w-0">
                <div className="font-display text-sm font-bold text-slate-100 truncate">
                  {lightboxEntry.stepTitle}
                </div>
                <div className="text-xs text-slate-400">{lightboxEntry.summary}</div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={lightboxEntry.screenshotDataUrl}
                  download={`journal-${lightboxEntry.milestoneKind}-${lightboxEntry.stepIndex + 1}.jpg`}
                  className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400 transition-colors"
                >
                  <Download className="h-3.5 w-3.5" />
                  Simpan Foto
                </a>
                <button
                  onClick={() => setLightboxEntry(null)}
                  className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
