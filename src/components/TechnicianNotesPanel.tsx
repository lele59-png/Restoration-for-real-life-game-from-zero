import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ClipboardCheck,
  Copy,
  ListOrdered,
  NotebookPen,
  Plus,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import {
  DeviceCase,
  DeviceTechnicianNotebook,
  MultimeterProbeState,
  PartNoteStatus,
  PartSpec,
} from '../types/repair';

interface TechnicianNotesPanelProps {
  open: boolean;
  deviceCase: DeviceCase;
  notebook: DeviceTechnicianNotebook;
  selectedPart: PartSpec | null;
  multimeterProbe: MultimeterProbeState;
  onUpdateNotebook: (next: DeviceTechnicianNotebook) => void;
  onClose: () => void;
}

type NoteTab = 'parts' | 'sequence';

const STATUS_LABELS: Record<PartNoteStatus, string> = {
  rusak: 'Rusak',
  cek: 'Perlu Cek',
  diperbaiki: 'Selesai',
};

const STATUS_STYLE: Record<PartNoteStatus, string> = {
  rusak: 'border-red-500/45 bg-red-500/15 text-red-200',
  cek: 'border-amber-500/45 bg-amber-500/15 text-amber-200',
  diperbaiki: 'border-emerald-500/45 bg-emerald-500/15 text-emerald-200',
};

export function TechnicianNotesPanel({
  open,
  deviceCase,
  notebook,
  selectedPart,
  multimeterProbe,
  onUpdateNotebook,
  onClose,
}: TechnicianNotesPanelProps) {
  const [tab, setTab] = useState<NoteTab>('parts');
  const [partInput, setPartInput] = useState('');
  const [obsInput, setObsInput] = useState('');
  const [statusInput, setStatusInput] = useState<PartNoteStatus>('rusak');
  const [stepInput, setStepInput] = useState('');
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const touchUpdate = (patch: Partial<DeviceTechnicianNotebook>) => {
    onUpdateNotebook({
      ...notebook,
      ...patch,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleAddFaultyPart = () => {
    const cleanName = partInput.trim();
    if (!cleanName) return;
    const entry = {
      id: `part_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      partName: cleanName,
      observation: obsInput.trim() || 'Dicatat untuk pemeriksaan lanjutan',
      status: statusInput,
      createdAt: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
    };
    touchUpdate({ faultyParts: [entry, ...notebook.faultyParts] });
    setPartInput('');
    setObsInput('');
  };

  const handleQuickLogFromContext = () => {
    const probeReading = multimeterProbe.reading;
    const targetName =
      multimeterProbe.partName || selectedPart?.name || 'Komponen Terpilih';
    const obsText = probeReading
      ? `Ukur: ${probeReading.display} ${probeReading.unit} — ${probeReading.interpretation}`
      : selectedPart?.faultSymptom || selectedPart?.realLifeCheck || 'Temuan visual pada workbench';

    const autoStatus: PartNoteStatus =
      probeReading?.status === 'fault' || probeReading?.status === 'danger' ? 'rusak' : 'cek';

    const entry = {
      id: `part_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      partName: targetName,
      observation: obsText,
      status: autoStatus,
      createdAt: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
    };
    touchUpdate({ faultyParts: [entry, ...notebook.faultyParts] });
  };

  const handleCycleStatus = (id: string) => {
    const order: PartNoteStatus[] = ['rusak', 'cek', 'diperbaiki'];
    const nextParts = notebook.faultyParts.map((item) => {
      if (item.id !== id) return item;
      const nextStatus = order[(order.indexOf(item.status) + 1) % order.length];
      return { ...item, status: nextStatus };
    });
    touchUpdate({ faultyParts: nextParts });
  };

  const handleRemovePart = (id: string) => {
    touchUpdate({ faultyParts: notebook.faultyParts.filter((p) => p.id !== id) });
  };

  const handleAddSequenceStep = () => {
    const clean = stepInput.trim();
    if (!clean) return;
    touchUpdate({
      repairSequence: [
        ...notebook.repairSequence,
        { id: `seq_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, text: clean, done: false },
      ],
    });
    setStepInput('');
  };

  const handleToggleStep = (id: string) => {
    touchUpdate({
      repairSequence: notebook.repairSequence.map((s) =>
        s.id === id ? { ...s, done: !s.done } : s,
      ),
    });
  };

  const handleMoveStep = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= notebook.repairSequence.length) return;
    const copy = [...notebook.repairSequence];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    touchUpdate({ repairSequence: copy });
  };

  const handleDeleteStep = (id: string) => {
    touchUpdate({
      repairSequence: notebook.repairSequence.filter((s) => s.id !== id),
    });
  };

  const handleLoadStarterTemplate = () => {
    const starter = [
      '1. Putuskan daya & lakukan pengamanan ESD / Discharge',
      '2. Buka sekrup & penutup casing secara berurutan',
      '3. Ukur komponen dicurigai pakai Multimeter',
      '4. Ganti / bersihkan / solder ulang komponen rusak',
      '5. Rakit ulang & lakukan Uji Nyala akhir',
    ].map((text, idx) => ({
      id: `tpl_${Date.now()}_${idx}`,
      text,
      done: false,
    }));
    touchUpdate({ repairSequence: [...notebook.repairSequence, ...starter] });
  };

  const handleCopyAllNotes = async () => {
    const lines: string[] = [
      `CATATAN TEKNISI — ${deviceCase.name}`,
      `Gejala: ${deviceCase.realLifeSymptom}`,
      '',
      'KOMPONEN RUSAK / TEMUAN:',
      ...(notebook.faultyParts.length > 0
        ? notebook.faultyParts.map(
            (p) => `- [${STATUS_LABELS[p.status]}] ${p.partName}: ${p.observation}`,
          )
        : ['- (Belum ada temuan dicatat)']),
      '',
      'URUTAN PERBAIKAN:',
      ...(notebook.repairSequence.length > 0
        ? notebook.repairSequence.map(
            (s, i) => `${i + 1}. [${s.done ? 'x' : ' '}] ${s.text}`,
          )
        : ['- (Belum ada urutan langkah)']),
    ];

    if (notebook.memo.trim()) {
      lines.push('', 'CATATAN BEBAS:', notebook.memo.trim());
    }

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors in restricted iframes
    }
  };

  const canQuickLog = Boolean(selectedPart || multimeterProbe.partName);

  return (
    <aside
      className="pointer-events-auto fixed top-0 right-0 bottom-0 z-30 w-full max-w-[360px] sm:max-w-[390px] border-l border-slate-700/80 bg-[#0e141f] text-slate-100 shadow-2xl flex flex-col h-dvh"
      aria-label="Buku Catatan Digital Teknisi"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <NotebookPen className="h-4 w-4 text-red-400 shrink-0" />
          <div className="min-w-0">
            <h2 className="font-display text-sm font-bold tracking-wide text-slate-100 truncate">
              Buku Catatan Teknisi
            </h2>
            <div className="truncate text-[11px] text-slate-400">{deviceCase.name}</div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={handleCopyAllNotes}
            className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/90 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:bg-slate-700 transition-colors whitespace-nowrap"
            title="Salin seluruh catatan ke clipboard"
          >
            {copied ? (
              <>
                <ClipboardCheck className="h-3.5 w-3.5 text-emerald-400" />
                Tersalin
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-slate-300" />
                Salin
              </>
            )}
          </button>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors"
            aria-label="Tutup catatan teknisi"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-2 gap-1 border-b border-slate-800 bg-[#0b1018] p-2 shrink-0">
        <button
          onClick={() => setTab('parts')}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
            tab === 'parts'
              ? 'bg-red-500/20 text-red-200 border border-red-500/40'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/70'
          }`}
        >
          <Wrench className="h-3.5 w-3.5" />
          Komponen ({notebook.faultyParts.length})
        </button>
        <button
          onClick={() => setTab('sequence')}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
            tab === 'sequence'
              ? 'bg-red-500/20 text-red-200 border border-red-500/40'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/70'
          }`}
        >
          <ListOrdered className="h-3.5 w-3.5" />
          Urutan ({notebook.repairSequence.length})
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 min-h-0 overflow-y-auto p-3.5 space-y-3">
        {tab === 'parts' && (
          <>
            {/* Quick Capture from 3D Selection or Multimeter */}
            {canQuickLog && (
              <button
                onClick={handleQuickLogFromContext}
                className="flex w-full items-center justify-between gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-left text-xs text-amber-200 hover:bg-amber-500/20 transition-colors"
              >
                <div className="min-w-0">
                  <div className="font-semibold truncate">
                    + Catat Otomatis: {multimeterProbe.partName || selectedPart?.name}
                  </div>
                  <div className="text-[10px] text-amber-300/80 truncate">
                    {multimeterProbe.reading
                      ? `Nilai ukur: ${multimeterProbe.reading.display} ${multimeterProbe.reading.unit}`
                      : 'Ambil nama & gejala komponen terpilih'}
                  </div>
                </div>
                <Plus className="h-4 w-4 shrink-0" />
              </button>
            )}

            {/* Manual Damaged Component Form */}
            <div className="rounded-lg border border-slate-800 bg-[#121927] p-3 space-y-2">
              <input
                type="text"
                value={partInput}
                onChange={(e) => setPartInput(e.target.value)}
                placeholder="Nama komponen (mis. Elco C12 / Sekring F1)"
                className="w-full rounded-lg border border-slate-700 bg-[#0b1018] px-2.5 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:border-red-400 focus:outline-none"
              />
              <input
                type="text"
                value={obsInput}
                onChange={(e) => setObsInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleAddFaultyPart();
                }}
                placeholder="Gejala / hasil ukur (mis. Kembung, 145 µF)"
                className="w-full rounded-lg border border-slate-700 bg-[#0b1018] px-2.5 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:border-red-400 focus:outline-none"
              />
              <div className="flex items-center justify-between gap-2">
                <select
                  value={statusInput}
                  onChange={(e) => setStatusInput(e.target.value as PartNoteStatus)}
                  className="rounded-lg border border-slate-700 bg-[#0b1018] px-2.5 py-1.5 text-xs text-slate-200 focus:border-red-400 focus:outline-none"
                >
                  <option value="rusak">Status: Rusak</option>
                  <option value="cek">Status: Perlu Cek</option>
                  <option value="diperbaiki">Status: Selesai</option>
                </select>
                <button
                  onClick={handleAddFaultyPart}
                  disabled={!partInput.trim()}
                  className="flex items-center gap-1 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-500 disabled:opacity-40 transition-colors whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Tambah
                </button>
              </div>
            </div>

            {/* Faulty Parts List */}
            {notebook.faultyParts.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-800 p-4 text-center text-xs text-slate-400">
                Belum ada komponen dicatat. Klik komponen di model 3D atau tambah temuan kerusakan di
                atas.
              </div>
            ) : (
              <div className="space-y-2">
                {notebook.faultyParts.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-lg border border-slate-800 bg-[#121927] p-2.5 space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-100 leading-snug">
                          {item.partName}
                        </div>
                        <div className="font-mono-tabular text-[10px] text-slate-500">
                          Dicatat {item.createdAt}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() => handleCycleStatus(item.id)}
                          className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold transition-colors ${STATUS_STYLE[item.status]}`}
                          title="Klik untuk ubah status"
                        >
                          {STATUS_LABELS[item.status]}
                        </button>
                        <button
                          onClick={() => handleRemovePart(item.id)}
                          className="rounded-md p-1 text-slate-500 hover:bg-slate-800 hover:text-red-400 transition-colors"
                          aria-label="Hapus catatan komponen"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-300 leading-snug">{item.observation}</p>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {tab === 'sequence' && (
          <>
            {/* Add Repair Step Sequence */}
            <div className="flex gap-1.5">
              <input
                type="text"
                value={stepInput}
                onChange={(e) => setStepInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleAddSequenceStep();
                }}
                placeholder="Tulis langkah urutan perbaikan..."
                className="flex-1 min-w-0 rounded-lg border border-slate-700 bg-[#0b1018] px-2.5 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:border-red-400 focus:outline-none"
              />
              <button
                onClick={handleAddSequenceStep}
                disabled={!stepInput.trim()}
                className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-500 disabled:opacity-40 transition-colors shrink-0"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            {notebook.repairSequence.length === 0 && (
              <button
                onClick={handleLoadStarterTemplate}
                className="w-full rounded-lg border border-slate-700 bg-slate-800/70 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 transition-colors"
              >
                + Muat Kerangka Urutan Standar Teknisi
              </button>
            )}

            {/* Numbered Repair Sequence */}
            <div className="space-y-1.5">
              {notebook.repairSequence.map((step, idx) => (
                <div
                  key={step.id}
                  className="flex items-center gap-2 rounded-lg border border-slate-800 bg-[#121927] px-2.5 py-2"
                >
                  <button
                    onClick={() => handleToggleStep(step.id)}
                    className={`flex h-5 w-5 items-center justify-center rounded border transition-colors shrink-0 ${
                      step.done
                        ? 'border-emerald-500 bg-emerald-500 text-slate-950'
                        : 'border-slate-600 bg-[#0b1018] text-transparent hover:border-slate-400'
                    }`}
                    aria-label="Tandai langkah selesai"
                  >
                    <Check className="h-3.5 w-3.5" />
                  </button>

                  <span className="font-mono-tabular text-[11px] font-bold text-slate-500 w-4 shrink-0">
                    {idx + 1}.
                  </span>

                  <span
                    className={`flex-1 min-w-0 text-xs leading-snug ${
                      step.done ? 'text-slate-500 line-through' : 'text-slate-200'
                    }`}
                  >
                    {step.text}
                  </span>

                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      onClick={() => handleMoveStep(idx, -1)}
                      disabled={idx === 0}
                      className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-25"
                      aria-label="Geser ke atas"
                    >
                      <ArrowUp className="h-3 w-3" />
                    </button>
                    <button
                      onClick={() => handleMoveStep(idx, 1)}
                      disabled={idx === notebook.repairSequence.length - 1}
                      className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-25"
                      aria-label="Geser ke bawah"
                    >
                      <ArrowDown className="h-3 w-3" />
                    </button>
                    <button
                      onClick={() => handleDeleteStep(step.id)}
                      className="rounded p-1 text-slate-500 hover:bg-slate-800 hover:text-red-400"
                      aria-label="Hapus langkah"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Freeform Technician Memo */}
            <div className="pt-2 border-t border-slate-800 space-y-1.5">
              <label
                htmlFor="tech-freeform-memo"
                className="block text-[11px] font-semibold text-slate-300"
              >
                Catatan Bebas / Ukuran Sekrup &amp; Polaritas
              </label>
              <textarea
                id="tech-freeform-memo"
                rows={4}
                value={notebook.memo}
                onChange={(e) => touchUpdate({ memo: e.target.value })}
                placeholder="Tulis catatan posisi baut, kode IC pengganti, nilai resistor, atau pengingat penting..."
                className="w-full rounded-lg border border-slate-700 bg-[#0b1018] p-2.5 text-xs text-slate-100 placeholder-slate-500 focus:border-red-400 focus:outline-none resize-none"
              />
            </div>
          </>
        )}
      </div>

      {/* Footer Info */}
      <div className="border-t border-slate-800 bg-[#0b1018] px-4 py-2 text-[10px] text-slate-400 shrink-0">
        Tersimpan otomatis per perangkat di browser · Shortcut tombol N
      </div>
    </aside>
  );
}
