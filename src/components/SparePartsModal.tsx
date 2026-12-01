import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  Coins,
  Cpu,
  Filter,
  Flame,
  Minus,
  Package,
  Plus,
  ShoppingBag,
  Sparkles,
  Wrench,
  X,
  XCircle,
} from 'lucide-react';
import {
  EMERGENCY_WORKSHOP_GRANT,
  formatRupiah,
  getDeviceRequiredSpareParts,
  getSupplySectionSummary,
  SPARE_PART_CATALOG,
  SPARE_PART_CATEGORIES,
  SUPPLY_SECTIONS,
} from '../data/spareParts';
import { getLocalizedDeviceCase, getLocalizedSparePart } from '../i18n/deviceLocalization';
import { getUiText } from '../i18n/translations';
import {
  AppLanguage,
  DeviceId,
  SparePartCategory,
  SparePartId,
  SparePartsInventoryState,
  SupplySection,
} from '../types/repair';
import { ZAmount, ZDollarIcon } from './ZCurrency';

const SUPPLY_SECTION_LABELS: Record<
  AppLanguage,
  Record<
    SupplySection | 'all',
    { title: string; short: string; desc: string }
  > & {
    checkBanner: string;
    unitsLabel: string;
    statusOk: string;
    statusLow: string;
    statusOut: string;
  }
> = {
  ms: {
    checkBanner: 'Semak Bekalan Bengkel (Check Supply)',
    unitsLabel: 'unit',
    statusOk: 'Cukup',
    statusLow: 'Rendah',
    statusOut: 'Habis',
    all: { title: 'Semua Bekalan', short: 'Semua', desc: 'Keseluruhan stok bengkel' },
    soldering: {
      title: 'Bahan Memateri',
      short: 'Memateri',
      desc: 'Timah pateri, fluks rosin, dawai serap timah & pes termal',
    },
    cleaning: {
      title: 'Bahan Pembersihan',
      short: 'Pembersihan',
      desc: 'Cecair IPA 99%, contact cleaner & berus ESD anti-statik',
    },
    components: {
      title: 'Komponen Elektronik',
      short: 'Komponen',
      desc: 'Bateri, kapasitor elco, fius kaca, perintang SMD & LED bar',
    },
  },
  id: {
    checkBanner: 'Cek Supply Bengkel',
    unitsLabel: 'unit',
    statusOk: 'Cukup',
    statusLow: 'Menipis',
    statusOut: 'Habis',
    all: { title: 'Semua Supply', short: 'Semua', desc: 'Seluruh stok bengkel' },
    soldering: {
      title: 'Bahan Memateri (Solder)',
      short: 'Solder',
      desc: 'Timah solder, flux rosin, solder wick & pasta termal',
    },
    cleaning: {
      title: 'Bahan Pembersihan',
      short: 'Pembersihan',
      desc: 'Cairan IPA 99%, contact cleaner & kuas ESD anti-statik',
    },
    components: {
      title: 'Komponen Elektronik',
      short: 'Komponen',
      desc: 'Baterai, kapasitor elco, sekering kaca, resistor SMD & LED bar',
    },
  },
  en: {
    checkBanner: 'Workshop Supply Check',
    unitsLabel: 'units',
    statusOk: 'Healthy',
    statusLow: 'Low',
    statusOut: 'Empty',
    all: { title: 'All Supplies', short: 'All', desc: 'Complete workshop inventory' },
    soldering: {
      title: 'Soldering Supplies',
      short: 'Soldering',
      desc: 'Solder wire, rosin flux, desoldering wick & thermal paste',
    },
    cleaning: {
      title: 'Cleaning Supplies',
      short: 'Cleaning',
      desc: '99% IPA cleaner, contact cleaner & ESD brushes/swabs',
    },
    components: {
      title: 'Electronic Components',
      short: 'Components',
      desc: 'Batteries, capacitors, fuses, SMD resistors & LED strips',
    },
  },
};

interface SparePartsModalProps {
  open: boolean;
  inventory: SparePartsInventoryState;
  focusDeviceId: DeviceId | null;
  highlightedPartId: SparePartId | null;
  initialSupplySection?: SupplySection | 'all';
  language?: AppLanguage;
  onBuyPart: (partId: SparePartId, quantity: number, price: number, isBulk?: boolean) => void;
  onRestockAllMinimum: () => void;
  onAdjustManualUse: (partId: SparePartId) => void;
  onUpdateMinThreshold: (partId: SparePartId, nextMin: number) => void;
  onClaimEmergencyGrant: () => void;
  onClose: () => void;
}

export function SparePartsModal({
  open,
  inventory,
  focusDeviceId,
  highlightedPartId,
  initialSupplySection = 'all',
  language = 'ms',
  onBuyPart,
  onRestockAllMinimum,
  onAdjustManualUse,
  onUpdateMinThreshold,
  onClaimEmergencyGrant,
  onClose,
}: SparePartsModalProps) {
  const [viewMode, setViewMode] = useState<'catalog' | 'ledger'>('catalog');
  const [supplyFilter, setSupplyFilter] = useState<SupplySection | 'all'>('all');
  const [categoryFilter, setCategoryFilter] = useState<SparePartCategory | 'all'>('all');
  const [onlyFocusDevice, setOnlyFocusDevice] = useState(false);

  const sp = getUiText(language).sparePartsModal;
  const sLabels = SUPPLY_SECTION_LABELS[language] ?? SUPPLY_SECTION_LABELS.ms;
  const closeLabel = getUiText(language).guideModal.closeBtn;

  useEffect(() => {
    if (!open) return;
    setViewMode('catalog');
    setSupplyFilter(initialSupplySection ?? 'all');
    if (highlightedPartId) {
      setCategoryFilter('all');
      setOnlyFocusDevice(false);
    } else if (focusDeviceId && initialSupplySection === 'all') {
      setOnlyFocusDevice(true);
      setCategoryFilter('all');
    } else {
      setOnlyFocusDevice(false);
      setCategoryFilter('all');
    }
  }, [open, focusDeviceId, highlightedPartId, initialSupplySection]);

  const deviceRequiredMap = useMemo(() => {
    if (!focusDeviceId) return new Map<SparePartId, number>();
    const map = new Map<SparePartId, number>();
    getDeviceRequiredSpareParts(focusDeviceId).forEach((entry) => {
      map.set(entry.part.id, entry.qtyNeeded);
    });
    return map;
  }, [focusDeviceId]);

  const stockSummary = useMemo(() => {
    let outCount = 0;
    let lowCount = 0;
    let restockCost = 0;
    let restockItems = 0;

    for (const item of SPARE_PART_CATALOG) {
      const entry = inventory.stock[item.id];
      const qty = entry?.quantity ?? 0;
      const min = entry?.minThreshold ?? item.defaultMinStock;
      if (qty === 0) {
        outCount++;
      } else if (qty < min) {
        lowCount++;
      }
      if (qty < min) {
        restockItems++;
        restockCost += (min - qty) * item.unitPrice;
      }
    }

    return { outCount, lowCount, restockCost, restockItems };
  }, [inventory.stock]);

  const filteredItems = useMemo(() => {
    const base = SPARE_PART_CATALOG.filter((item) => {
      if (supplyFilter !== 'all' && item.supplySection !== supplyFilter) {
        return false;
      }
      if (categoryFilter !== 'all' && item.category !== categoryFilter) {
        return false;
      }
      if (onlyFocusDevice && focusDeviceId) {
        return deviceRequiredMap.has(item.id);
      }
      return true;
    });

    if (highlightedPartId) {
      return [...base].sort((a, b) => {
        if (a.id === highlightedPartId) return -1;
        if (b.id === highlightedPartId) return 1;
        return 0;
      });
    }
    return base;
  }, [supplyFilter, categoryFilter, onlyFocusDevice, focusDeviceId, deviceRequiredMap, highlightedPartId]);

  if (!open) return null;

  const focusDeviceName = focusDeviceId
    ? getLocalizedDeviceCase(focusDeviceId, language).name
    : null;

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-2 @[640px]:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={sp.title}
    >
      <div className="flex max-h-full w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-slate-700 bg-[#0e141f] text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-3.5 py-2.5 @[640px]:px-4 @[640px]:py-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="flex h-8 w-8 @[640px]:h-9 @[640px]:w-9 items-center justify-center rounded-lg bg-amber-500/15 text-amber-400 shrink-0">
              <Package className="h-4 w-4 @[640px]:h-4.5 @[640px]:w-4.5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-sm @[640px]:text-lg font-bold leading-tight truncate">
                {sp.title}
              </h2>
              <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-slate-400">
                <span className="truncate">{sp.subtitle}</span>
                {(stockSummary.outCount > 0 || stockSummary.lowCount > 0) && (
                  <span className="text-amber-300 font-semibold font-mono-tabular">
                    · {stockSummary.outCount + stockSummary.lowCount} {sp.lowStockLabel}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center gap-2 rounded-lg border border-slate-700 bg-[#121a28] px-2.5 py-1 @[640px]:px-3 @[640px]:py-1.5">
              <Coins className="h-4 w-4 text-amber-400 shrink-0" />
              <div className="text-right">
                <div className="text-[10px] text-slate-400 leading-none">{sp.balanceLabel}</div>
                <ZAmount
                  amount={inventory.balance}
                  className="text-xs @[640px]:text-sm font-bold text-amber-300 leading-tight"
                  iconClassName="h-3.5 w-3.5"
                />
              </div>
            </div>

            {inventory.balance < 80 && (
              <button
                onClick={onClaimEmergencyGrant}
                className="flex items-center gap-1.5 rounded-lg border border-emerald-500/50 bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 transition-colors whitespace-nowrap shrink-0"
                title={sp.grantTooltip}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{sp.grantBtn} (+{formatRupiah(EMERGENCY_WORKSHOP_GRANT)})</span>
              </button>
            )}

            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors"
              aria-label={closeLabel}
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Sub-Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-[#0b1018] px-4 py-2 shrink-0">
          <div className="flex items-center gap-1 rounded-lg bg-[#131b29] p-1">
            <button
              onClick={() => setViewMode('catalog')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'catalog'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {sp.tabCatalog} ({SPARE_PART_CATALOG.length})
            </button>
            <button
              onClick={() => setViewMode('ledger')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'ledger'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {sp.tabHistory} ({inventory.transactions.length})
            </button>
          </div>

          {viewMode === 'catalog' && (
            <div className="flex flex-wrap items-center gap-1.5">
              {focusDeviceId && focusDeviceName && (
                <button
                  onClick={() => setOnlyFocusDevice((v) => !v)}
                  className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    onlyFocusDevice
                      ? 'border-sky-500/60 bg-sky-500/20 text-sky-200'
                      : 'border-slate-700 bg-[#131b29] text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <Filter className="h-3.5 w-3.5" />
                  <span>{focusDeviceName.split(' ')[0]}</span>
                </button>
              )}

              {stockSummary.restockItems > 0 && (
                <button
                  onClick={onRestockAllMinimum}
                  disabled={inventory.balance < stockSummary.restockCost}
                  className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    inventory.balance >= stockSummary.restockCost
                      ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                      : 'border-slate-800 bg-slate-900 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <ShoppingBag className="h-3.5 w-3.5" />
                  <span>
                    Restock Min ({stockSummary.restockItems} · {formatRupiah(stockSummary.restockCost)})
                  </span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Check Supply 3-Zone Summary Cards (Soldering · Cleaning · Components) */}
        {viewMode === 'catalog' && (
          <div className="border-b border-slate-800/80 bg-[#0b1018] px-3.5 py-2.5 shrink-0">
            <div className="grid grid-cols-2 @[680px]:grid-cols-4 gap-2">
              <button
                type="button"
                onClick={() => {
                  setSupplyFilter('all');
                  setCategoryFilter('all');
                }}
                className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left transition-colors ${
                  supplyFilter === 'all'
                    ? 'border-amber-400/70 bg-amber-500/15 text-amber-100'
                    : 'border-slate-800 bg-[#121926] text-slate-300 hover:bg-slate-800/80'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-[11px] font-bold truncate">{sLabels.all.title}</div>
                  <div className="text-[10px] text-slate-400 font-mono-tabular">
                    {SPARE_PART_CATALOG.length} item ·{' '}
                    {getSupplySectionSummary(inventory.stock, 'all').totalUnits} {sLabels.unitsLabel}
                  </div>
                </div>
                <Package className="h-4 w-4 text-amber-400 shrink-0" />
              </button>

              {SUPPLY_SECTIONS.map((sec) => {
                const sum = getSupplySectionSummary(inventory.stock, sec);
                const hasIssue = sum.outCount > 0 || sum.lowCount > 0;
                const active = supplyFilter === sec;
                const Icon = sec === 'soldering' ? Flame : sec === 'cleaning' ? Sparkles : Cpu;
                const accent =
                  sec === 'soldering'
                    ? active
                      ? 'border-amber-400 bg-amber-500/20 text-amber-100'
                      : 'border-slate-800 bg-[#121926] text-slate-200 hover:border-amber-500/40'
                    : sec === 'cleaning'
                      ? active
                        ? 'border-teal-400 bg-teal-500/20 text-teal-100'
                        : 'border-slate-800 bg-[#121926] text-slate-200 hover:border-teal-500/40'
                      : active
                        ? 'border-sky-400 bg-sky-500/20 text-sky-100'
                        : 'border-slate-800 bg-[#121926] text-slate-200 hover:border-sky-500/40';

                return (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => {
                      setSupplyFilter(sec);
                      setCategoryFilter('all');
                      setOnlyFocusDevice(false);
                    }}
                    className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left transition-colors ${accent}`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] font-bold truncate">
                          {sLabels[sec].title}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 text-[10px] font-mono-tabular">
                        <span className="text-slate-300">
                          {sum.totalUnits} {sLabels.unitsLabel}
                        </span>
                        <span
                          className={`font-semibold ${
                            sum.outCount > 0
                              ? 'text-red-300'
                              : sum.lowCount > 0
                                ? 'text-amber-300'
                                : 'text-emerald-300'
                          }`}
                        >
                          ·{' '}
                          {sum.outCount > 0
                            ? `${sum.outCount} ${sLabels.statusOut}`
                            : sum.lowCount > 0
                              ? `${sum.lowCount} ${sLabels.statusLow}`
                              : sLabels.statusOk}
                        </span>
                      </div>
                    </div>
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        hasIssue
                          ? 'text-amber-300'
                          : sec === 'soldering'
                            ? 'text-amber-400'
                            : sec === 'cleaning'
                              ? 'text-teal-400'
                              : 'text-sky-400'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Category Filter Tabs */}
        {viewMode === 'catalog' && (supplyFilter === 'all' || supplyFilter === 'components') && (
          <div className="flex items-center gap-1.5 overflow-x-auto border-b border-slate-800/80 bg-[#0d131d] px-4 py-2 shrink-0">
            <button
              onClick={() => setCategoryFilter('all')}
              className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                categoryFilter === 'all'
                  ? 'border-amber-500/60 bg-amber-500/20 text-amber-200'
                  : 'border-slate-800 bg-[#131b29] text-slate-300 hover:bg-slate-800'
              }`}
            >
              {sp.allCategories}
            </button>
            {SPARE_PART_CATEGORIES.filter((cat) =>
              supplyFilter === 'components' ? cat !== 'Termal & Solder' : true,
            ).map((cat) => (
              <button
                key={cat}
                onClick={() => setCategoryFilter(cat)}
                className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  categoryFilter === cat
                    ? 'border-amber-500/60 bg-amber-500/20 text-amber-200'
                    : 'border-slate-800 bg-[#131b29] text-slate-300 hover:bg-slate-800'
                }`}
              >
                {sp.categoryLabels[cat] ?? cat}
              </button>
            ))}
          </div>
        )}

        {/* Main Body */}
        {viewMode === 'catalog' ? (
          <div className="modal-scroll flex-1 min-h-0 overflow-y-auto p-2.5 @[640px]:p-3.5">
            <div className="grid grid-cols-1 @[560px]:grid-cols-2 gap-2.5 @[640px]:gap-3">
              {filteredItems.map((rawItem) => {
                const item = getLocalizedSparePart(rawItem, language);
                const entry = inventory.stock[item.id] ?? {
                  quantity: item.defaultStock,
                  minThreshold: item.defaultMinStock,
                  totalUsed: 0,
                };
                const isHighlighted = item.id === highlightedPartId;
                const neededForFocus = deviceRequiredMap.get(item.id) ?? 0;
                const isOut = entry.quantity === 0;
                const isLow = entry.quantity > 0 && entry.quantity < entry.minThreshold;
                const canAffordOne = inventory.balance >= item.unitPrice;
                const canAffordBulk = inventory.balance >= item.bulkPrice;

                const StatusIcon = isOut ? XCircle : isLow ? AlertTriangle : CheckCircle2;
                const statusTextClass = isOut
                  ? 'text-red-300'
                  : isLow
                    ? 'text-amber-300'
                    : 'text-emerald-300';

                return (
                  <article
                    key={item.id}
                    className={`flex flex-col justify-between gap-3 rounded-xl border p-3.5 transition-colors ${
                      isHighlighted
                        ? 'border-amber-400 bg-[#171d2c]'
                        : isOut
                          ? 'border-red-500/35 bg-[#14141d]'
                          : 'border-slate-800 bg-[#111824]'
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="font-display text-sm font-bold text-slate-100 leading-snug">
                            {item.name}
                          </h3>
                          <div className="flex flex-wrap items-center gap-x-1.5 text-[11px] text-slate-400 font-mono-tabular">
                            <span>{item.sku}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-sans">{sp.categoryLabels[item.category] ?? item.category}</span>
                            {neededForFocus > 0 && focusDeviceName && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-sans text-sky-300 font-semibold">
                                  {neededForFocus}× ({focusDeviceName.split(' ')[0]})
                                </span>
                              </>
                            )}
                          </div>
                        </div>

                        <div
                          className={`flex items-center gap-1 text-xs font-semibold shrink-0 ${statusTextClass}`}
                        >
                          <StatusIcon className="h-3.5 w-3.5" />
                        </div>
                      </div>

                      <div className="text-[11px] font-mono-tabular text-slate-300">
                        {item.specs}
                      </div>
                      <p className="text-[11px] text-slate-400 leading-relaxed">
                        {item.usageSummary}
                      </p>
                      <div className="text-[11px] text-slate-400">
                        {sp.compatiblePrefix}{' '}
                        <span className="text-slate-200">
                          {item.compatibleDevices
                            .map((id) => getLocalizedDeviceCase(id, language).name.split(' ')[0])
                            .join(' · ')}
                        </span>
                      </div>
                    </div>

                    {/* Stock Tracking & Purchase Controls */}
                    <div className="space-y-2.5 border-t border-slate-800/90 pt-2.5">
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                            item.supplySection === 'soldering'
                              ? 'border-amber-500/40 bg-amber-500/15 text-amber-200'
                              : item.supplySection === 'cleaning'
                                ? 'border-teal-500/40 bg-teal-500/15 text-teal-200'
                                : 'border-sky-500/40 bg-sky-500/15 text-sky-200'
                          }`}
                        >
                          {sLabels[item.supplySection].short}
                        </span>
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-800">
                          <div
                            className={`h-full transition-all ${
                              isOut ? 'bg-red-500' : isLow ? 'bg-amber-400' : 'bg-emerald-500'
                            }`}
                            style={{
                              width: `${Math.min(
                                100,
                                Math.round(
                                  (entry.quantity / Math.max(1, entry.minThreshold * 2)) * 100,
                                ),
                              )}%`,
                            }}
                          />
                        </div>
                        <span className={`text-[10px] font-bold ${statusTextClass}`}>
                          {isOut ? sLabels.statusOut : isLow ? sLabels.statusLow : sLabels.statusOk}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-3 font-mono-tabular">
                          <div>
                            <span className="text-slate-400">{sp.stockLabel} </span>
                            <span
                              className={`font-bold ${
                                isOut
                                  ? 'text-red-300'
                                  : isLow
                                    ? 'text-amber-300'
                                    : 'text-slate-100'
                              }`}
                            >
                              {entry.quantity} pcs
                            </span>
                          </div>
                          <span className="text-slate-600" aria-hidden="true">
                            ·
                          </span>
                          <div className="text-slate-400">
                            {sp.usedLabel} <span className="text-slate-200">{entry.totalUsed}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <div className="flex items-center gap-1 text-[11px] text-slate-400">
                            <span>{sp.minLabel}</span>
                            <button
                              onClick={() =>
                                onUpdateMinThreshold(item.id, Math.max(0, entry.minThreshold - 1))
                              }
                              className="flex h-6 w-6 items-center justify-center rounded border border-slate-700 bg-[#161f30] text-slate-300 hover:bg-slate-700"
                              aria-label="-"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="w-5 text-center font-mono-tabular text-slate-200">
                              {entry.minThreshold}
                            </span>
                            <button
                              onClick={() =>
                                onUpdateMinThreshold(item.id, Math.min(20, entry.minThreshold + 1))
                              }
                              className="flex h-6 w-6 items-center justify-center rounded border border-slate-700 bg-[#161f30] text-slate-300 hover:bg-slate-700"
                              aria-label="+"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>

                          <button
                            onClick={() => onAdjustManualUse(item.id)}
                            disabled={entry.quantity === 0}
                            className="rounded border border-slate-700 bg-[#161f30] px-2 py-1 text-[11px] font-medium text-slate-300 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
                          >
                            -1
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          onClick={() => onBuyPart(item.id, 1, item.unitPrice, false)}
                          disabled={!canAffordOne}
                          className={`flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs font-bold transition-colors ${
                            canAffordOne
                              ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                              : 'border border-slate-800 bg-slate-900 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          <span>{sp.buyOne}</span>
                          <span className="inline-flex items-center gap-0.5 font-mono-tabular">
                            <ZDollarIcon className="h-3.5 w-3.5" />
                            {item.unitPrice}
                            <span className="text-[0.82em] opacity-90 ml-0.5">zer</span>
                          </span>
                        </button>

                        <button
                          onClick={() => onBuyPart(item.id, item.bulkQty, item.bulkPrice, true)}
                          disabled={!canAffordBulk}
                          className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                            canAffordBulk
                              ? 'border-slate-600 bg-[#182235] text-slate-100 hover:bg-slate-700'
                              : 'border-slate-800 bg-slate-900 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          <span>
                            {sp.buyBulk} {item.bulkQty}
                          </span>
                          <span className="inline-flex items-center gap-0.5 font-mono-tabular">
                            <ZDollarIcon className="h-3.5 w-3.5" />
                            {item.bulkPrice}
                            <span className="text-[0.82em] opacity-90 ml-0.5">zer</span>
                          </span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        ) : (
          /* Ledger / Mutation History View */
          <div className="modal-scroll flex-1 min-h-0 overflow-y-auto p-4">
            {inventory.transactions.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center gap-2 text-slate-400">
                <Wrench className="h-8 w-8 text-slate-600" />
                <div className="text-sm font-semibold text-slate-200">{sp.noHistory}</div>
              </div>
            ) : (
              <div className="rounded-xl border border-slate-800 bg-[#111824] divide-y divide-slate-800">
                {inventory.transactions.map((tx) => {
                  const isIncome = tx.amountDelta > 0;
                  const isExpense = tx.amountDelta < 0;
                  return (
                    <div
                      key={tx.id}
                      className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`flex h-7 w-7 items-center justify-center rounded-lg shrink-0 ${
                            isIncome
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : isExpense
                                ? 'bg-amber-500/15 text-amber-300'
                                : 'bg-slate-800 text-sky-300'
                          }`}
                        >
                          {isIncome ? (
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          ) : isExpense ? (
                            <ArrowDownRight className="h-3.5 w-3.5" />
                          ) : (
                            <Wrench className="h-3.5 w-3.5" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-100 truncate">{tx.title}</div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {tx.detail} ·{' '}
                            {new Date(tx.timestamp).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </div>
                        </div>
                      </div>

                      <div className="text-right font-mono-tabular shrink-0">
                        {tx.amountDelta !== 0 && (
                          <div
                            className={`font-bold ${
                              isIncome ? 'text-emerald-300' : 'text-amber-300'
                            }`}
                          >
                            {isIncome ? `+${formatRupiah(tx.amountDelta)}` : formatRupiah(tx.amountDelta)}
                          </div>
                        )}
                        {tx.stockDelta && (
                          <div className="text-[11px] text-slate-400">
                            {tx.stockDelta.qty > 0
                              ? `+${tx.stockDelta.qty} pcs`
                              : `${tx.stockDelta.qty} pcs`}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
