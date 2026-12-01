import React, { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="flex items-center gap-1.5 rounded-lg border border-sky-400/50 bg-sky-500/20 px-3 py-1.5 font-display text-xs font-bold text-sky-200 hover:bg-sky-500/30 whitespace-nowrap shrink-0 cursor-pointer"
        title="Pasang sebagai Aplikasi Skrin Penuh"
      >
        <img
          src="/pwa-192x192.png"
          alt="Ikon Aplikasi"
          className="h-4 w-4 rounded-sm object-cover"
        />
        <Download className="h-3.5 w-3.5" />
        <span>Pasang App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="flex items-center gap-1.5 rounded-lg border border-sky-400/40 bg-sky-500/15 px-3 py-1.5 font-display text-xs font-semibold text-sky-200 hover:bg-sky-500/25 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <img
            src="/pwa-192x192.png"
            alt="Ikon Aplikasi"
            className="h-4 w-4 rounded-sm object-cover"
          />
          <Smartphone className="h-3.5 w-3.5" />
          <span>Pasang iOS</span>
        </button>

        {showIOSGuide && (
          <div
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowIOSGuide(false);
            }}
            className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          >
            <div className="modal-scroll max-h-full w-full max-w-sm overflow-y-auto rounded-xl border border-white/15 bg-[#0a0d14] p-5 text-slate-100 shadow-2xl">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <img
                    src="/pwa-192x192.png"
                    alt="Ikon Aplikasi"
                    className="h-10 w-10 rounded-lg border border-white/15 object-cover"
                  />
                  <h3 className="font-display text-base font-bold">
                    Pasang Tokyo Zer0 drift
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
                  aria-label="Tutup"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-slate-300">
                1. Tekan butang <strong>Kongsi (Share)</strong> pada bar Safari.<br />
                2. Tatal ke bawah dan tekan <strong>Tambah ke Skrin Utama (Add to Home Screen)</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full rounded-lg bg-sky-400 py-2 font-display text-xs font-bold text-slate-950 hover:bg-sky-300 cursor-pointer"
              >
                Faham
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="pointer-events-none fixed top-3 left-1/2 z-40 flex -translate-x-1/2 items-center gap-2 rounded-lg border border-amber-400/50 bg-[#171207]/95 px-3 py-1 text-[11px] font-semibold text-amber-200 shadow-lg">
      <WifiOff className="h-3.5 w-3.5 text-amber-400" />
      <span>Mod Luar Talian · Aset cache digunakan</span>
    </div>
  );
};
