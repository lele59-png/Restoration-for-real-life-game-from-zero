import { useState } from 'react';
import { BookOpen, Cpu, Gauge, ShieldAlert, X } from 'lucide-react';
import { DeviceCase } from '../types/repair';
import { MULTIMETER_REAL_LIFE_CHEATSHEET, REAL_LIFE_COMPONENT_GUIDE } from '../data/devices';

interface RealLifeGuideModalProps {
  open: boolean;
  deviceCase: DeviceCase;
  onClose: () => void;
}

type GuideTab = 'device' | 'multimeter' | 'components';

export function RealLifeGuideModal({ open, deviceCase, onClose }: RealLifeGuideModalProps) {
  const [tab, setTab] = useState<GuideTab>('device');

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="guide-title"
    >
      <div className="w-full max-w-3xl rounded-xl border border-slate-700/80 bg-[#111824] text-slate-100 shadow-2xl overflow-hidden max-h-[90dvh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <BookOpen className="h-5 w-5 text-sky-400" />
            <div>
              <h2 id="guide-title" className="font-display text-lg font-bold tracking-wide">
                Panduan Teknisi Real-Life
              </h2>
              <p className="text-xs text-slate-400">
                Referensi praktis untuk perbaikan perangkat elektronik nyata di meja servis
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-slate-100 transition-colors"
            aria-label="Tutup panduan"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1.5 border-b border-slate-800 bg-[#0d131d] px-5 py-2.5 overflow-x-auto">
          <button
            onClick={() => setTab('device')}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              tab === 'device'
                ? 'bg-sky-500/20 text-sky-200 border border-sky-500/40'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
            }`}
          >
            <Cpu className="h-3.5 w-3.5" />
            Panduan: {deviceCase.name}
          </button>
          <button
            onClick={() => setTab('multimeter')}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              tab === 'multimeter'
                ? 'bg-sky-500/20 text-sky-200 border border-sky-500/40'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
            }`}
          >
            <Gauge className="h-3.5 w-3.5" />
            Cara Ukur Pakai Multimeter
          </button>
          <button
            onClick={() => setTab('components')}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              tab === 'components'
                ? 'bg-sky-500/20 text-sky-200 border border-sky-500/40'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
            }`}
          >
            <ShieldAlert className="h-3.5 w-3.5" />
            Komponen &amp; Teknik Solder
          </button>
        </div>

        {/* Content */}
        <div className="overflow-y-auto px-5 py-5 space-y-5 text-sm leading-relaxed">
          {tab === 'device' && (
            <>
              <div className="rounded-lg border border-red-500/35 bg-red-500/10 p-4 space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-bold text-red-300">
                  <ShieldAlert className="h-4 w-4" />
                  <span>Peringatan Keselamatan Kerja (Wajib di Dunia Nyata)</span>
                </div>
                <p className="text-xs text-red-100/90 leading-relaxed">{deviceCase.safetyBrief}</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-lg border border-slate-800 bg-[#0d131d] p-4 space-y-1.5">
                  <div className="text-xs font-semibold text-slate-400">Gejala Nyata</div>
                  <p className="text-xs text-slate-200">{deviceCase.realLifeSymptom}</p>
                </div>
                <div className="rounded-lg border border-slate-800 bg-[#0d131d] p-4 space-y-1.5">
                  <div className="text-xs font-semibold text-slate-400">Akar Masalah Umum</div>
                  <p className="text-xs text-slate-200">{deviceCase.rootCause}</p>
                </div>
              </div>

              {deviceCase.realLifeGuide.map((sec) => (
                <section key={sec.title} className="space-y-2 border-t border-slate-800 pt-4">
                  <h3 className="font-display text-base font-bold text-amber-300">{sec.title}</h3>
                  <p className="text-xs text-slate-300">{sec.summary}</p>
                  <ul className="list-disc pl-5 space-y-1.5 text-xs text-slate-200">
                    {sec.bullets.map((b, i) => (
                      <li key={i}>{b}</li>
                    ))}
                  </ul>
                </section>
              ))}

              <section className="space-y-2.5 border-t border-slate-800 pt-4">
                <h3 className="font-display text-base font-bold text-slate-100">
                  Urutan Standar Operasional (SOP) Perbaikan
                </h3>
                <div className="space-y-2">
                  {deviceCase.steps.map((s, idx) => (
                    <div
                      key={s.id}
                      className="rounded-lg border border-slate-800 bg-[#0d131d] px-3.5 py-2.5 space-y-1"
                    >
                      <div className="text-xs font-bold text-sky-300">
                        {idx + 1}. {s.title}
                      </div>
                      <p className="text-xs text-slate-300">{s.realLifeTip}</p>
                    </div>
                  ))}
                </div>
              </section>
            </>
          )}

          {tab === 'multimeter' && (
            <div className="space-y-4">
              <p className="text-xs text-slate-300">
                Multimeter Digital adalah alat utama untuk membuktikan kerusakan sebelum membongkar
                atau mengganti komponen secara acak. Pelajari 4 mode pengukuran paling penting:
              </p>
              <div className="space-y-3">
                {MULTIMETER_REAL_LIFE_CHEATSHEET.map((item) => (
                  <div
                    key={item.mode}
                    className="rounded-lg border border-slate-800 bg-[#0d131d] p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-display text-sm font-bold text-amber-300">
                        {item.mode}
                      </span>
                      <span className="font-mono-tabular text-xs font-bold text-slate-300">
                        Selektor: {item.symbol}
                      </span>
                    </div>
                    <div className="text-xs text-slate-300">
                      <strong className="text-slate-100">Posisi Probe:</strong> {item.probeSetup}
                    </div>
                    <div className="text-xs text-slate-300">
                      <strong className="text-slate-100">Kegunaan:</strong> {item.howToUse}
                    </div>
                    <div className="text-xs text-emerald-300/90">
                      <strong className="text-emerald-200">Cara Baca Nilai:</strong>{' '}
                      {item.normalVsFault}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'components' && (
            <div className="space-y-3">
              <p className="text-xs text-slate-300">
                Mengenali tanda kerusakan fisik dan teknik menyolder yang benar mencegah kerusakan
                jalur tembaga PCB yang sulit diperbaiki:
              </p>
              {REAL_LIFE_COMPONENT_GUIDE.map((comp) => (
                <div
                  key={comp.name}
                  className="rounded-lg border border-slate-800 bg-[#0d131d] p-4 space-y-1.5"
                >
                  <h3 className="font-display text-sm font-bold text-sky-300">{comp.name}</h3>
                  <p className="text-xs text-slate-200 leading-relaxed">{comp.tips}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end border-t border-slate-800 bg-[#0d131d] px-5 py-3">
          <button
            onClick={onClose}
            className="rounded-lg bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-100 hover:bg-slate-700 transition-colors"
          >
            Tutup Panduan
          </button>
        </div>
      </div>
    </div>
  );
}
