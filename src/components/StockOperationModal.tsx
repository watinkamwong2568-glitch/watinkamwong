import React, { useEffect, useState } from 'react';
import { ArrowDownToLine, ArrowUpFromLine, SlidersHorizontal, X } from 'lucide-react';
import { useInventory } from '../contexts/InventoryContext';
import { recordStockMovement } from '../lib/inventoryService';
import { formatNumber, type Product } from '../types/inventory';

interface StockOperationModalProps {
  product: Product | null;
  initialMode?: 'IN' | 'OUT' | 'ADJUST';
  allowProductSelect?: boolean;
  onClose: () => void;
  onSuccess?: (message: string) => void;
}

export function StockOperationModal({
  product,
  initialMode = 'IN',
  allowProductSelect = false,
  onClose,
  onSuccess,
}: StockOperationModalProps) {
  const { activeStoreId, user, currentMember, products } = useInventory();
  const [selectedId, setSelectedId] = useState<string>(product?.id ?? '');
  const [mode, setMode] = useState<'IN' | 'OUT' | 'ADJUST'>(initialMode);
  const [amount, setAmount] = useState<number>(1);
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Always read the latest real-time quantity from Firestore subscription
  const liveProduct =
    products.find((p) => p.id === (allowProductSelect ? selectedId : product?.id)) ??
    product;

  useEffect(() => {
    if (!product) return;
    setSelectedId(product.id);
    setMode(initialMode);
    setAmount(initialMode === 'ADJUST' ? product.quantity : 1);
    setReference('');
    setNote('');
    setErrorMsg(null);
  }, [product, initialMode]);

  if (!liveProduct || !activeStoreId || !user) return null;

  const staffName = currentMember?.displayName || user.displayName || 'พนักงาน';

  const projectedQuantity =
    mode === 'IN'
      ? liveProduct.quantity + Math.max(0, amount)
      : mode === 'OUT'
        ? liveProduct.quantity - Math.max(0, amount)
        : Math.max(0, amount);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await recordStockMovement({
        storeId: activeStoreId,
        productId: liveProduct.id,
        type: mode,
        amount,
        reference,
        note,
        user,
        staffDisplayName: staffName,
      });
      const verb = mode === 'IN' ? 'รับเข้า' : mode === 'OUT' ? 'เบิกจ่าย' : 'ปรับยอด';
      onSuccess?.(
        `${verb} "${liveProduct.name}" สำเร็จ (คงเหลือ ${formatNumber(res.newQuantity)} ${liveProduct.unit})`
      );
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถบันทึกรายการได้');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="min-w-0">
            <p className="text-xs font-mono text-slate-500">
              {liveProduct.sku} · บาร์โค้ด {liveProduct.barcode}
            </p>
            <h3 className="text-base font-semibold text-slate-900 truncate">
              {liveProduct.name}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg shrink-0 cursor-pointer"
            aria-label="ปิด"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {allowProductSelect && products.length > 1 && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                เลือกสินค้าที่ต้องการทำรายการ
              </label>
              <select
                value={liveProduct.id}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setSelectedId(nextId);
                  const found = products.find((p) => p.id === nextId);
                  if (found && mode === 'ADJUST') {
                    setAmount(found.quantity);
                  }
                  setErrorMsg(null);
                }}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.sku} — {p.name} (คงเหลือ {formatNumber(p.quantity)} {p.unit})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Operation Segmented Switch */}
          <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => {
                setMode('IN');
                setAmount(1);
                setErrorMsg(null);
              }}
              className={`flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'IN'
                  ? 'bg-white text-emerald-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ArrowDownToLine className="w-3.5 h-3.5" />
              รับเข้าสต็อก
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('OUT');
                setAmount(1);
                setErrorMsg(null);
              }}
              className={`flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'OUT'
                  ? 'bg-white text-red-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ArrowUpFromLine className="w-3.5 h-3.5" />
              เบิกจ่ายออก
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('ADJUST');
                setAmount(liveProduct.quantity);
                setErrorMsg(null);
              }}
              className={`flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'ADJUST'
                  ? 'bg-white text-blue-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              ปรับยอดนับจริง
            </button>
          </div>

          {/* Live Stock Delta Preview */}
          <div className="grid grid-cols-2 gap-4 py-3 px-4 bg-slate-50 rounded-lg border border-slate-200">
            <div>
              <p className="text-xs text-slate-500 mb-0.5">คงเหลือปัจจุบัน (Real-time)</p>
              <p className="text-lg font-mono font-bold text-slate-900 tabular-nums">
                {formatNumber(liveProduct.quantity)} {liveProduct.unit}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 mb-0.5">ยอดหลังทำรายการ</p>
              <p
                className={`text-lg font-mono font-bold tabular-nums ${
                  projectedQuantity < 0
                    ? 'text-red-600'
                    : projectedQuantity <= liveProduct.minStock
                      ? 'text-amber-600'
                      : 'text-emerald-700'
                }`}
              >
                {formatNumber(projectedQuantity)} {liveProduct.unit}
              </p>
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {errorMsg}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              {mode === 'IN'
                ? `จำนวนที่รับเข้า (${liveProduct.unit})`
                : mode === 'OUT'
                  ? `จำนวนที่เบิกจ่าย (${liveProduct.unit})`
                  : `จำนวนที่นับได้จริงทั้งหมด (${liveProduct.unit})`}
            </label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                required
                min={mode === 'ADJUST' ? 0 : 1}
                step="1"
                value={amount}
                onChange={(e) => setAmount(Math.max(0, Number(e.target.value)))}
                className="flex-1 px-3.5 py-2.5 text-base font-mono font-semibold border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
              {mode !== 'ADJUST' && (
                <div className="flex items-center gap-1">
                  {[1, 5, 10, 24].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setAmount(preset)}
                      className="px-2.5 py-2 text-xs font-mono font-medium border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-700 cursor-pointer"
                    >
                      +{preset}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                เลขที่เอกสาร / อ้างอิง
              </label>
              <input
                type="text"
                maxLength={100}
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder={mode === 'IN' ? 'เช่น PO-2026-014' : 'เช่น SO-1029 / หน้าร้าน'}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                หมายเหตุ
              </label>
              <input
                type="text"
                maxLength={300}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={
                  mode === 'IN'
                    ? 'รับเข้าจากซัพพลายเออร์'
                    : mode === 'OUT'
                      ? 'เบิกเติมชั้นวาง / ขายหน้าร้าน'
                      : 'ตรวจนับสต็อกประจำวัน'
                }
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={submitting || (mode === 'OUT' && amount > liveProduct.quantity)}
              className={`px-5 py-2 text-sm font-semibold text-white rounded-lg transition-colors disabled:opacity-50 cursor-pointer ${
                mode === 'OUT'
                  ? 'bg-red-600 hover:bg-red-700'
                  : mode === 'IN'
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-blue-700 hover:bg-blue-800'
              }`}
            >
              {submitting
                ? 'กำลังบันทึก...'
                : mode === 'IN'
                  ? 'ยืนยันรับเข้าสต็อก'
                  : mode === 'OUT'
                    ? 'ยืนยันเบิกจ่ายออก'
                    : 'ยืนยันปรับยอดสต็อก'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
