import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  Coins,
  Filter,
  Minus,
  Package,
  Plus,
  ShoppingBag,
  Wrench,
  X,
  XCircle,
} from 'lucide-react';
import { DEVICE_CASES } from '../data/devices';
import {
  EMERGENCY_WORKSHOP_GRANT,
  formatRupiah,
  getDeviceRequiredSpareParts,
  SPARE_PART_CATALOG,
  SPARE_PART_CATEGORIES,
} from '../data/spareParts';
import {
  DeviceId,
  SparePartCategory,
  SparePartId,
  SparePartsInventoryState,
} from '../types/repair';

interface SparePartsModalProps {
  open: boolean;
  inventory: SparePartsInventoryState;
  focusDeviceId: DeviceId | null;
  highlightedPartId: SparePartId | null;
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
  onBuyPart,
  onRestockAllMinimum,
  onAdjustManualUse,
  onUpdateMinThreshold,
  onClaimEmergencyGrant,
  onClose,
}: SparePartsModalProps) {
  const [viewMode, setViewMode] = useState<'catalog' | 'ledger'>('catalog');
  const [categoryFilter, setCategoryFilter] = useState<SparePartCategory | 'all'>('all');
  const [onlyFocusDevice, setOnlyFocusDevice] = useState(false);

  useEffect(() => {
    if (!open) return;
    setViewMode('catalog');
    if (highlightedPartId) {
      setCategoryFilter('all');
      setOnlyFocusDevice(false);
    } else if (focusDeviceId) {
      setOnlyFocusDevice(true);
      setCategoryFilter('all');
    } else {
      setOnlyFocusDevice(false);
    }
  }, [open, focusDeviceId, highlightedPartId]);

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
  }, [categoryFilter, onlyFocusDevice, focusDeviceId, deviceRequiredMap, highlightedPartId]);

  if (!open) return null;

  const focusDeviceName = focusDeviceId ? DEVICE_CASES[focusDeviceId].name : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Inventori Spare Part dan Toko Komponen"
    >
      <div className="flex h-full max-h-[90dvh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-slate-700 bg-[#0e141f] text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-4 py-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-500/15 text-amber-400 shrink-0">
              <Package className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold leading-tight truncate">
                Inventori Spare Part &amp; Toko Komponen
              </h2>
              <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-slate-400">
                <span>Kelola stok kapasitor, resistor, sekring, dan bahan solder</span>
                {stockSummary.outCount > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-red-300 font-semibold font-mono-tabular">
                      {stockSummary.outCount} Habis
                    </span>
                  </>
                )}
                {stockSummary.lowCount > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-amber-300 font-semibold font-mono-tabular">
                      {stockSummary.lowCount} Menipis
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center gap-2 rounded-lg border border-slate-700 bg-[#121a28] px-3 py-1.5">
              <Coins className="h-4 w-4 text-amber-400 shrink-0" />
              <div className="text-right">
                <div className="text-[10px] text-slate-400 leading-none">Saldo Bengkel</div>
                <div className="font-mono-tabular text-xs sm:text-sm font-bold text-amber-300 leading-tight">
                  {formatRupiah(inventory.balance)}
                </div>
              </div>
            </div>

            {inventory.balance < 50000 && (
              <button
                onClick={onClaimEmergencyGrant}
                className="flex items-center gap-1.5 rounded-lg border border-emerald-500/50 bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 transition-colors whitespace-nowrap shrink-0"
                title="Klaim pinjaman modal kerja tanpa bunga agar bengkel tidak kehabisan dana"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Modal +{formatRupiah(EMERGENCY_WORKSHOP_GRANT)}</span>
              </button>
            )}

            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors"
              aria-label="Tutup inventori"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Sub-Toolbar: View Switcher + Filters + Batch Restock */}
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
              Katalog &amp; Stok ({SPARE_PART_CATALOG.length})
            </button>
            <button
              onClick={() => setViewMode('ledger')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'ledger'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Riwayat Mutasi ({inventory.transactions.length})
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
                  <span>Butuh untuk {focusDeviceName.split(' ')[0]}</span>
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
                  title={
                    inventory.balance < stockSummary.restockCost
                      ? 'Saldo belum cukup untuk mengisi seluruh stok minimum'
                      : 'Beli semua komponen yang stoknya di bawah batas minimum'
                  }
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

        {/* Category Filter Tabs (Catalog view only) */}
        {viewMode === 'catalog' && (
          <div className="flex items-center gap-1.5 overflow-x-auto border-b border-slate-800/80 bg-[#0d131d] px-4 py-2 shrink-0">
            <button
              onClick={() => setCategoryFilter('all')}
              className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                categoryFilter === 'all'
                  ? 'border-amber-500/60 bg-amber-500/20 text-amber-200'
                  : 'border-slate-800 bg-[#131b29] text-slate-300 hover:bg-slate-800'
              }`}
            >
              Semua Kategori
            </button>
            {SPARE_PART_CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => setCategoryFilter(cat)}
                className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  categoryFilter === cat
                    ? 'border-amber-500/60 bg-amber-500/20 text-amber-200'
                    : 'border-slate-800 bg-[#131b29] text-slate-300 hover:bg-slate-800'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        )}

        {/* Main Body */}
        {viewMode === 'catalog' ? (
          <div className="flex-1 min-h-0 overflow-y-auto p-3.5 sm:p-4">
            {highlightedPartId && (
              <div className="mb-3 flex items-center justify-between gap-3 rounded-xl border border-amber-500/50 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-100">
                <div className="flex items-center gap-2 min-w-0">
                  <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0" />
                  <span>
                    Komponen yang disorot di bawah habis di rak bengkel. Beli minimal 1 unit untuk
                    melanjutkan perbaikan 3D.
                  </span>
                </div>
              </div>
            )}

            {filteredItems.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center gap-2 text-slate-400">
                <Package className="h-8 w-8 text-slate-600" />
                <div className="text-sm font-semibold text-slate-200">
                  Tidak ada komponen di filter ini
                </div>
                <button
                  onClick={() => {
                    setCategoryFilter('all');
                    setOnlyFocusDevice(false);
                  }}
                  className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
                >
                  Tampilkan Semua Komponen
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {filteredItems.map((item) => {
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
                  const statusLabel = isOut ? 'Habis' : isLow ? 'Menipis' : 'Stok Siap';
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
                              <span className="font-sans">{item.category}</span>
                              {neededForFocus > 0 && focusDeviceName && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-sans text-sky-300 font-semibold">
                                    Butuh {neededForFocus}x ({focusDeviceName.split(' ')[0]})
                                  </span>
                                </>
                              )}
                            </div>
                          </div>

                          <div
                            className={`flex items-center gap-1 text-xs font-semibold shrink-0 ${statusTextClass}`}
                          >
                            <StatusIcon className="h-3.5 w-3.5" />
                            <span>{statusLabel}</span>
                          </div>
                        </div>

                        <div className="text-[11px] font-mono-tabular text-slate-300">
                          {item.specs}
                        </div>
                        <p className="text-[11px] text-slate-400 leading-relaxed">
                          {item.usageSummary}
                        </p>
                        <div className="text-[11px] text-slate-400">
                          Perangkat:{' '}
                          <span className="text-slate-200">
                            {item.compatibleDevices
                              .map((id) => DEVICE_CASES[id].name.split(' ')[0])
                              .join(' · ')}
                          </span>
                        </div>
                      </div>

                      {/* Stock Tracking & Purchase Controls */}
                      <div className="space-y-2.5 border-t border-slate-800/90 pt-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-3 font-mono-tabular">
                            <div>
                              <span className="text-slate-400">Stok: </span>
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
                              Terpakai: <span className="text-slate-200">{entry.totalUsed}</span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <div
                              className="flex items-center gap-1 text-[11px] text-slate-400"
                              title="Batas pengingat stok minimum"
                            >
                              <span>Min:</span>
                              <button
                                onClick={() =>
                                  onUpdateMinThreshold(item.id, Math.max(0, entry.minThreshold - 1))
                                }
                                className="flex h-6 w-6 items-center justify-center rounded border border-slate-700 bg-[#161f30] text-slate-300 hover:bg-slate-700"
                                aria-label={`Kurangi batas minimum ${item.name}`}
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
                                aria-label={`Tambah batas minimum ${item.name}`}
                              >
                                <Plus className="h-3 w-3" />
                              </button>
                            </div>

                            <button
                              onClick={() => onAdjustManualUse(item.id)}
                              disabled={entry.quantity === 0}
                              className="rounded border border-slate-700 bg-[#161f30] px-2 py-1 text-[11px] font-medium text-slate-300 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
                              title="Catat pemakaian manual di meja servis (-1 stok)"
                            >
                              Pakai -1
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
                            <span>Beli 1 pcs</span>
                            <span className="font-mono-tabular">{formatRupiah(item.unitPrice)}</span>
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
                            <span>Paket {item.bulkQty}</span>
                            <span className="font-mono-tabular">{formatRupiah(item.bulkPrice)}</span>
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          /* Ledger / Mutation History View */
          <div className="flex-1 min-h-0 overflow-y-auto p-4">
            {inventory.transactions.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center gap-2 text-slate-400">
                <Wrench className="h-8 w-8 text-slate-600" />
                <div className="text-sm font-semibold text-slate-200">
                  Belum Ada Mutasi Stok atau Transaksi
                </div>
                <p className="max-w-md text-xs text-slate-400">
                  Pembelian komponen, pemakaian spare part selama servis 3D, dan pendapatan jasa
                  servis akan tercatat otomatis di sini.
                </p>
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
                            {new Date(tx.timestamp).toLocaleTimeString('id-ID', {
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
