import { useEffect, useMemo, useState } from 'react';
import {
  Banknote,
  CheckCircle2,
  QrCode,
  ScanLine,
  ShieldCheck,
  UserCheck,
  Volume2,
  Wrench,
  X,
} from 'lucide-react';
import { generateQrMatrix } from '../data/customers';
import { getPhoneModelSpec } from '../data/phoneModels';
import { repairAudio } from '../engine/audio';
import { getLocalizedDeviceCase, getLocalizedDifficultyLabel } from '../i18n/deviceLocalization';
import { getDifficultyProfiles } from '../i18n/translations';
import { AppLanguage, CustomerOrder } from '../types/repair';
import { CustomerPortrait } from './CustomerPortrait';
import { ZAmount, ZDollarIcon } from './ZCurrency';

interface CustomerCounterModalProps {
  order: CustomerOrder | null;
  language: AppLanguage;
  soundEnabled?: boolean;
  onAcceptOrder: (order: CustomerOrder) => void;
  onDeclineOrder: (orderId: string) => void;
  onClose: () => void;
}

const COUNTER_TEXT: Record<
  AppLanguage,
  {
    badge: string;
    complaintLabel: string;
    deviceLabel: string;
    paymentLabel: string;
    cashMethod: string;
    qrMethod: string;
    rewardLabel: string;
    bonusNote: string;
    acceptBtn: string;
    skipBtn: string;
    replayVoiceBtn: string;
    speakingLabel: string;
  }
> = {
  ms: {
    badge: 'Pelanggan di Kaunter',
    complaintLabel: 'Dialog Masalah Pelanggan',
    deviceLabel: 'Peranti & Tahap',
    paymentLabel: 'Kaedah Bayaran Pilihan',
    cashMethod: 'Tunai (Cash)',
    qrMethod: 'Online (Imbas QR Kedai)',
    rewardLabel: 'Anggaran Upah Servis',
    bonusNote: '+35 bonus K3 jika 0 kesilapan',
    acceptBtn: 'Terima & Duduk di Meja Kerja',
    skipBtn: 'Tolak / Pelanggan Seterusnya',
    replayVoiceBtn: 'Dengar Suara',
    speakingLabel: 'Sedang bercakap...',
  },
  id: {
    badge: 'Pelanggan di Konter',
    complaintLabel: 'Dialog Keluhan Pelanggan',
    deviceLabel: 'Perangkat & Level',
    paymentLabel: 'Metode Bayar Pilihan',
    cashMethod: 'Tunai (Cash)',
    qrMethod: 'Online (Scan QR Toko)',
    rewardLabel: 'Estimasi Jasa Servis',
    bonusNote: '+35 bonus K3 jika 0 kesalahan',
    acceptBtn: 'Terima & Duduk di Meja Kerja',
    skipBtn: 'Tolak / Pelanggan Berikutnya',
    replayVoiceBtn: 'Putar Suara',
    speakingLabel: 'Sedang berbicara...',
  },
  en: {
    badge: 'Customer at Counter',
    complaintLabel: 'Customer Issue Dialogue',
    deviceLabel: 'Device & Difficulty',
    paymentLabel: 'Preferred Payment',
    cashMethod: 'Cash at Counter',
    qrMethod: 'Online (Shop QR Code)',
    rewardLabel: 'Quoted Service Fee',
    bonusNote: '+35 safety bonus for 0 mistakes',
    acceptBtn: 'Accept & Sit at Workbench',
    skipBtn: 'Pass / Next Customer',
    replayVoiceBtn: 'Play Voice',
    speakingLabel: 'Speaking...',
  },
};

export function CustomerCounterModal({
  order,
  language,
  soundEnabled = true,
  onAcceptOrder,
  onDeclineOrder,
  onClose,
}: CustomerCounterModalProps) {
  const [isSpeaking, setIsSpeaking] = useState(false);

  useEffect(() => {
    if (!order || !soundEnabled) {
      setIsSpeaking(false);
      return;
    }
    repairAudio.unlock();
    repairAudio.playCustomerVoice(order.complaint, order.customerName, language, {
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
    });
    return () => {
      repairAudio.stopCustomerVoice();
      setIsSpeaking(false);
    };
  }, [order, language, soundEnabled]);

  if (!order) return null;
  const t = COUNTER_TEXT[language] ?? COUNTER_TEXT.ms;
  const deviceCase = getLocalizedDeviceCase(
    order.deviceId,
    language,
    order.phoneFault,
    order.phoneModelId,
  );
  const phoneSpec = order.phoneModelId
    ? getPhoneModelSpec(order.phoneModelId, order.deviceId)
    : null;
  const diffProfile = getDifficultyProfiles(language)[order.difficulty];

  const handleReplayVoice = () => {
    if (!soundEnabled) return;
    repairAudio.unlock();
    repairAudio.playCustomerVoice(order.complaint, order.customerName, language, {
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
    });
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-2.5 @[640px]:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="flex max-h-full w-full max-w-lg flex-col overflow-hidden rounded-xl border border-slate-700 bg-[#101723] text-slate-100 shadow-2xl">
        <div className="modal-scroll flex-1 min-h-0 overflow-y-auto p-4 @[640px]:p-5 space-y-3.5">
          {/* Customer Dialogue Card: Info Left + Portrait Right + Spoken Text Below */}
          <div className="rounded-xl border border-sky-500/45 bg-[#0c1422] p-3 @[640px]:p-3.5 space-y-2.5">
            <div className="flex items-start justify-between gap-3">
              {/* Left: Customer Name, Order Tag, Voice Replay */}
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-amber-400">
                  <span>{t.badge} · {order.serviceTag}</span>
                </div>
                <h2 className="font-display text-lg font-bold text-white truncate">
                  {order.customerName}
                </h2>
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={handleReplayVoice}
                    disabled={!soundEnabled}
                    className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors disabled:opacity-50 ${
                      isSpeaking
                        ? 'border-sky-400 bg-sky-500/25 text-sky-100'
                        : 'border-slate-700 bg-slate-800/90 text-sky-300 hover:bg-slate-700'
                    }`}
                  >
                    <Volume2 className="h-3.5 w-3.5 shrink-0" />
                    <span>{isSpeaking ? t.speakingLabel : t.replayVoiceBtn}</span>
                  </button>
                  <span className="text-[11px] font-medium text-slate-400">
                    {t.complaintLabel}
                  </span>
                </div>
              </div>

              {/* Right: Customer Portrait + Close Button */}
              <div className="flex items-start gap-1.5 shrink-0">
                <CustomerPortrait
                  customerName={order.customerName}
                  appearance={order.appearance}
                  isSpeaking={isSpeaking}
                  size="lg"
                />
                <button
                  onClick={onClose}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors"
                  aria-label="Close"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Spoken Complaint Dialogue Directly Below the Right-Side Portrait */}
            <div className="relative rounded-xl border border-slate-700/90 bg-[#080d16] px-3.5 py-2.5">
              <div className="absolute -top-1.5 right-11 h-3 w-3 rotate-45 border-t border-l border-slate-700/90 bg-[#080d16]" />
              <p className="text-xs @[640px]:text-sm text-slate-100 leading-relaxed">
                “{order.complaint}”
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-lg border border-slate-800 bg-[#0b1018] p-2.5 space-y-0.5">
              <div className="text-[10px] text-slate-400">{t.deviceLabel}</div>
              <div className="font-display font-bold text-slate-100 truncate">
                {phoneSpec ? phoneSpec.name : deviceCase.name}
              </div>
              <div className="text-[11px] text-sky-300 truncate">
                {phoneSpec
                  ? `${phoneSpec.socChip} · ${phoneSpec.batteryMah}mAh · ${diffProfile.name.split(' ')[0]}`
                  : `${diffProfile.name.split(' ')[0]} · ${getLocalizedDifficultyLabel(deviceCase.difficulty, language)}`}
              </div>
            </div>

            <div className="rounded-lg border border-slate-800 bg-[#0b1018] p-2.5 space-y-0.5">
              <div className="text-[10px] text-slate-400">{t.paymentLabel}</div>
              <div className="flex items-center gap-1.5 font-semibold text-slate-100">
                {order.paymentMethod === 'cash' ? (
                  <>
                    <Banknote className="h-4 w-4 text-emerald-400 shrink-0" />
                    <span>{t.cashMethod}</span>
                  </>
                ) : (
                  <>
                    <QrCode className="h-4 w-4 text-sky-400 shrink-0" />
                    <span>{t.qrMethod}</span>
                  </>
                )}
              </div>
              <div className="text-[11px] text-slate-400">{t.bonusNote}</div>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-lg border border-amber-500/35 bg-[#171812] px-3.5 py-2.5">
            <span className="text-xs font-semibold text-amber-200">{t.rewardLabel}</span>
            <ZAmount
              amount={order.quotedReward}
              className="text-base font-bold text-amber-300"
              iconClassName="h-4 w-4"
            />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            <button
              onClick={() => onDeclineOrder(order.id)}
              className="rounded-lg border border-slate-700 bg-slate-800/90 px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-700 transition-colors"
            >
              {t.skipBtn}
            </button>
            <button
              onClick={() => onAcceptOrder(order)}
              className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 transition-colors"
            >
              <Wrench className="h-3.5 w-3.5" />
              {t.acceptBtn}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface CustomerPaymentModalProps {
  open: boolean;
  order: CustomerOrder | null;
  basePay: number;
  safetyBonus: number;
  streakBonus?: number;
  dailyLoginBonus?: number;
  dailyLoginStreak?: number;
  totalEarned: number;
  language: AppLanguage;
  onCompletePayment: (method: 'cash' | 'online_qr') => void;
}

const PAY_TEXT: Record<
  AppLanguage,
  {
    title: string;
    subtitle: string;
    cashPrompt: string;
    cashCollectBtn: string;
    qrPrompt: string;
    qrShowBtn: string;
    qrScanning: string;
    qrVerified: string;
    qrConfirmBtn: string;
    baseFee: string;
    safetyBonus: string;
    totalDue: string;
    shopTitle: string;
  }
> = {
  ms: {
    title: 'Peranti Siap · Bayaran Pelanggan',
    subtitle: 'Servis berjaya diselesaikan dan lulus ujian kuasa.',
    cashPrompt: 'Pelanggan membayar secara TUNAI di kaunter.',
    cashCollectBtn: 'Terima Wang Tunai',
    qrPrompt: 'Pelanggan memilih bayaran ONLINE. Sila tunjukkan kod QR kedai anda!',
    qrShowBtn: 'Tunjukkan QR Kepada Pelanggan',
    qrScanning: 'Pelanggan sedang mengimbas QR kedai...',
    qrVerified: 'Transaksi Online QR disahkan!',
    qrConfirmBtn: 'Sahkan & Masuk ke Baki Bengkel',
    baseFee: 'Upah Servis',
    safetyBonus: 'Bonus K3 (0 Kesilapan)',
    totalDue: 'Jumlah Bayaran',
    shopTitle: 'restoration from zer0 · QR Pay',
  },
  id: {
    title: 'Perangkat Selesai · Pembayaran Pelanggan',
    subtitle: 'Servis berhasil diselesaikan dan lulus uji nyala.',
    cashPrompt: 'Pelanggan membayar dengan UANG TUNAI di konter.',
    cashCollectBtn: 'Terima Uang Tunai',
    qrPrompt: 'Pelanggan memilih bayar ONLINE. Silakan berikan kode QR toko Anda!',
    qrShowBtn: 'Tunjukkan QR ke Pelanggan',
    qrScanning: 'Pelanggan sedang memindai QR toko...',
    qrVerified: 'Pembayaran Online QR berhasil!',
    qrConfirmBtn: 'Konfirmasi & Masuk Saldo Bengkel',
    baseFee: 'Jasa Servis',
    safetyBonus: 'Bonus K3 (0 Kesalahan)',
    totalDue: 'Total Pembayaran',
    shopTitle: 'restoration from zer0 · QR Pay',
  },
  en: {
    title: 'Repair Ready · Customer Checkout',
    subtitle: 'Device passed diagnostics and power verification.',
    cashPrompt: 'Customer is paying in CASH at the counter.',
    cashCollectBtn: 'Collect Cash Payment',
    qrPrompt: 'Customer wants to pay ONLINE. Present your workshop QR code!',
    qrShowBtn: 'Show Shop QR Code',
    qrScanning: 'Customer scanning workshop QR code...',
    qrVerified: 'Online QR payment verified!',
    qrConfirmBtn: 'Confirm & Credit Balance',
    baseFee: 'Service Fee',
    safetyBonus: 'Safety Bonus (0 Mistakes)',
    totalDue: 'Total Payment',
    shopTitle: 'restoration from zer0 · QR Pay',
  },
};

export function CustomerPaymentModal({
  open,
  order,
  basePay,
  safetyBonus,
  streakBonus = 0,
  dailyLoginBonus = 0,
  dailyLoginStreak = 0,
  totalEarned,
  language,
  onCompletePayment,
}: CustomerPaymentModalProps) {
  const [qrStage, setQrStage] = useState<'prompt' | 'scanning' | 'verified'>('prompt');

  useEffect(() => {
    if (open) {
      setQrStage('prompt');
    }
  }, [open, order?.id]);

  useEffect(() => {
    if (qrStage !== 'scanning') return;
    const timer = window.setTimeout(() => {
      setQrStage('verified');
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [qrStage]);

  const qrMatrix = useMemo(
    () => generateQrMatrix(order?.qrReference ?? 'RFZ-DEFAULT', 21),
    [order?.qrReference],
  );

  if (!open || !order) return null;
  const t = PAY_TEXT[language] ?? PAY_TEXT.ms;

  const handleShowQr = () => {
    setQrStage('scanning');
  };

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-2.5 @[640px]:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="flex max-h-full w-full max-w-md flex-col overflow-hidden rounded-xl border border-emerald-500/45 bg-[#101824] text-slate-100 shadow-2xl">
        <div className="modal-scroll flex-1 min-h-0 overflow-y-auto p-4 @[640px]:p-5 space-y-3.5">
          <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-400 shrink-0">
            <UserCheck className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-semibold text-emerald-400 truncate">
              {order.customerName} ·{' '}
              {order.phoneModelId
                ? (getPhoneModelSpec(order.phoneModelId, order.deviceId)?.name ?? order.serviceTag)
                : order.serviceTag}
            </div>
            <h2 className="font-display text-base @[640px]:text-lg font-bold text-white">
              {t.title}
            </h2>
          </div>
        </div>

        {/* Receipt breakdown */}
        <div className="rounded-lg border border-slate-800 bg-[#0b1018] p-3 text-xs space-y-1.5">
          <div className="flex items-center justify-between text-slate-300">
            <span>{t.baseFee}</span>
            <ZAmount amount={basePay} />
          </div>
          {safetyBonus > 0 && (
            <div className="flex items-center justify-between text-emerald-300">
              <span className="flex items-center gap-1">
                <ShieldCheck className="h-3.5 w-3.5" />
                {t.safetyBonus}
              </span>
              <ZAmount amount={safetyBonus} showPlus />
            </div>
          )}
          {streakBonus > 0 && (
            <div className="flex items-center justify-between text-amber-300">
              <span className="flex items-center gap-1">
                <ShieldCheck className="h-3.5 w-3.5" />
                {language === 'en'
                  ? 'Streak Bonus (+15%)'
                  : language === 'id'
                    ? 'Bonus Streak (+15%)'
                    : 'Bonus Streak (+15%)'}
              </span>
              <ZAmount amount={streakBonus} showPlus />
            </div>
          )}
          {dailyLoginBonus > 0 && (
            <div className="flex items-center justify-between text-sky-300">
              <span className="flex items-center gap-1">
                <ShieldCheck className="h-3.5 w-3.5" />
                {language === 'en'
                  ? `Daily Streak Bonus (${dailyLoginStreak}d)`
                  : language === 'id'
                    ? `Bonus Login Harian (${dailyLoginStreak}h)`
                    : `Bonus Harian (${dailyLoginStreak}h)`}
              </span>
              <ZAmount amount={dailyLoginBonus} showPlus />
            </div>
          )}
          <div className="border-t border-slate-800 pt-1.5 flex items-center justify-between font-bold text-amber-300 text-sm">
            <span>{t.totalDue}</span>
            <ZAmount amount={totalEarned} iconClassName="h-4 w-4" />
          </div>
        </div>

        {/* Payment Method Interaction */}
        {order.paymentMethod === 'cash' ? (
          <div className="rounded-xl border border-emerald-500/35 bg-[#0d1f18] p-3.5 space-y-3 text-center">
            <p className="text-xs text-emerald-100">{t.cashPrompt}</p>
            <div className="flex items-center justify-center gap-2">
              {[0, 1, 2].map((idx) => (
                <div
                  key={idx}
                  className="flex h-11 w-24 items-center justify-center rounded-md border border-emerald-400/50 bg-emerald-900/50 text-emerald-200 font-mono-tabular text-xs font-bold shadow"
                >
                  <ZDollarIcon className="h-4 w-4 mr-0.5" />
                  <span>{idx === 0 ? Math.max(10, Math.round(totalEarned * 0.5)) : Math.max(5, Math.round(totalEarned * 0.25))} zer</span>
                </div>
              ))}
            </div>
            <button
              onClick={() => onCompletePayment('cash')}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 transition-colors"
            >
              <Banknote className="h-4 w-4" />
              {t.cashCollectBtn} (<ZAmount amount={totalEarned} iconClassName="h-3.5 w-3.5" />)
            </button>
          </div>
        ) : (
          <div className="rounded-xl border border-sky-500/35 bg-[#0c1828] p-3.5 space-y-3 text-center">
            <p className="text-xs text-sky-100">{t.qrPrompt}</p>

            {qrStage === 'prompt' ? (
              <button
                onClick={handleShowQr}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-sky-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-sky-400 transition-colors"
              >
                <QrCode className="h-4 w-4" />
                {t.qrShowBtn}
              </button>
            ) : (
              <div className="flex flex-col items-center gap-2.5">
                <div className="relative rounded-xl bg-white p-3 shadow-lg">
                  <div className="text-[10px] font-bold text-slate-900 mb-1.5 tracking-wide">
                    {t.shopTitle}
                  </div>
                  <svg
                    viewBox="0 0 21 21"
                    className="h-36 w-36"
                    shapeRendering="crispEdges"
                    aria-label="Workshop QR Payment Code"
                  >
                    <rect width="21" height="21" fill="#ffffff" />
                    {qrMatrix.map((row, r) =>
                      row.map((cell, c) =>
                        cell ? (
                          <rect key={`${r}-${c}`} x={c} y={r} width={1} height={1} fill="#0f172a" />
                        ) : null,
                      ),
                    )}
                  </svg>
                  {qrStage === 'scanning' && (
                    <div className="pointer-events-none absolute inset-x-3 top-8 bottom-8 flex items-center justify-center">
                      <div className="h-0.5 w-full bg-sky-500 shadow-[0_0_8px_#0ea5e9]" />
                    </div>
                  )}
                  <div className="mt-1.5 flex items-center justify-between text-[10px] font-mono-tabular font-bold text-slate-800">
                    <span>{order.qrReference}</span>
                    <span>Ƶ{totalEarned} zer</span>
                  </div>
                </div>

                {qrStage === 'scanning' ? (
                  <div className="flex items-center gap-1.5 text-xs font-medium text-sky-300">
                    <ScanLine className="h-4 w-4" />
                    <span>{t.qrScanning}</span>
                  </div>
                ) : (
                  <div className="w-full space-y-2">
                    <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-emerald-300">
                      <CheckCircle2 className="h-4 w-4" />
                      <span>{t.qrVerified}</span>
                    </div>
                    <button
                      onClick={() => onCompletePayment('online_qr')}
                      className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 transition-colors"
                    >
                      {t.qrConfirmBtn} (<ZAmount amount={totalEarned} iconClassName="h-3.5 w-3.5" />)
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
        </div>
      </div>
    </div>
  );
}
