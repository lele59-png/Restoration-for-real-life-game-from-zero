import { useEffect, useRef, useState } from 'react';

interface Zer0SplashScreenProps {
  onFinished: () => void;
}

export function Zer0SplashScreen({ onFinished }: Zer0SplashScreenProps) {
  const [fadingOut, setFadingOut] = useState(false);
  const doneRef = useRef(false);

  useEffect(() => {
    const fadeTimer = window.setTimeout(() => {
      setFadingOut(true);
    }, 1050);

    const finishTimer = window.setTimeout(() => {
      if (!doneRef.current) {
        doneRef.current = true;
        onFinished();
      }
    }, 1280);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(finishTimer);
    };
  }, [onFinished]);

  return (
    <div
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#050507] px-4 select-none transition-opacity duration-200 ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      role="dialog"
      aria-label="zer0 splash screen"
    >
      {/* Crimson & black ambient backdrop glow */}
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_48%,rgba(220,38,38,0.22)_0%,rgba(69,10,10,0.28)_38%,rgba(5,5,7,1)_74%)]"
      />

      {/* Core animated lockup: Z appears center -> slides left -> er0 reveals to form "zer0" */}
      <div className="relative flex flex-col items-center">
        <div className="zer0-splash-lockup relative flex items-center justify-center">
          {/* Geometric Crimson Z Emblem */}
          <div className="zer0-splash-z flex items-center justify-center">
            <div className="relative flex h-14 w-14 sm:h-18 sm:w-18 items-center justify-center rounded-2xl border border-red-500/60 bg-gradient-to-br from-[#1b080b] to-[#080507] shadow-[0_0_28px_rgba(220,38,38,0.34)]">
              <svg
                viewBox="0 0 64 64"
                fill="none"
                className="h-9 w-9 sm:h-12 sm:w-12 text-red-500"
                aria-hidden="true"
              >
                <path
                  d="M14 16H50L16 48H50"
                  stroke="currentColor"
                  strokeWidth="6.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M20 16H50"
                  stroke="#fca5a5"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
              </svg>
            </div>
          </div>

          {/* Trailing "er0" wordmark that smoothly slides out beside Z */}
          <div className="zer0-splash-tail overflow-hidden flex items-baseline">
            <span className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-white leading-none pl-2">
              er<span className="text-red-500">0</span>
            </span>
          </div>
        </div>

        <p className="zer0-splash-sub mt-3 font-display text-[11px] sm:text-xs font-semibold tracking-[0.22em] text-red-200/90 uppercase">
          Develop by <span className="text-red-500 font-bold">Christ CJ7</span>
        </p>
      </div>
    </div>
  );
}
