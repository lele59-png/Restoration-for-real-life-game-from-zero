import { useEffect, useRef, useState } from 'react';
import { AppLanguage } from '../types/repair';

interface Zer0SplashScreenProps {
  language: AppLanguage;
  onUserGesture?: () => void;
  onFinished: () => void;
}

export function Zer0SplashScreen({
  language,
  onUserGesture,
  onFinished,
}: Zer0SplashScreenProps) {
  const [fadingOut, setFadingOut] = useState(false);
  const doneRef = useRef(false);
  const canSkipRef = useRef(false);

  useEffect(() => {
    const skipGate = window.setTimeout(() => {
      canSkipRef.current = true;
    }, 1100);

    const fadeTimer = window.setTimeout(() => {
      setFadingOut(true);
    }, 2450);

    const finishTimer = window.setTimeout(() => {
      if (!doneRef.current) {
        doneRef.current = true;
        onFinished();
      }
    }, 2900);

    return () => {
      window.clearTimeout(skipGate);
      window.clearTimeout(fadeTimer);
      window.clearTimeout(finishTimer);
    };
  }, [onFinished]);

  const handleTap = () => {
    onUserGesture?.();
    if (canSkipRef.current && !doneRef.current) {
      setFadingOut(true);
      window.setTimeout(() => {
        if (!doneRef.current) {
          doneRef.current = true;
          onFinished();
        }
      }, 280);
    }
  };

  const skipHint =
    language === 'en'
      ? 'Tap anywhere to continue'
      : language === 'id'
        ? 'Ketuk layar untuk lanjut'
        : 'Ketuk skrin untuk teruskan';

  return (
    <div
      onClick={handleTap}
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#050507] select-none transition-opacity duration-450 ${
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
            <div className="relative flex h-16 w-16 sm:h-20 sm:w-20 items-center justify-center rounded-2xl border border-red-500/60 bg-gradient-to-br from-[#1b080b] to-[#080507] shadow-[0_0_34px_rgba(220,38,38,0.34)]">
              <svg
                viewBox="0 0 64 64"
                fill="none"
                className="h-11 w-11 sm:h-13 sm:w-13 text-red-500"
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
            <span className="font-display text-5xl sm:text-6xl font-bold tracking-tight text-white leading-none pl-2">
              er<span className="text-red-500">0</span>
            </span>
          </div>
        </div>

        <p className="zer0-splash-sub mt-4 font-display text-xs sm:text-sm font-semibold tracking-[0.22em] text-red-200/90 uppercase">
          Develop by <span className="text-red-500 font-bold">Christ CJ7</span>
        </p>
      </div>

      <p className="zer0-splash-hint absolute bottom-6 text-[11px] font-medium text-neutral-500">
        {skipHint}
      </p>
    </div>
  );
}
