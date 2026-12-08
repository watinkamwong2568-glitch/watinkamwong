import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowRight,
  ArrowUpFromLine,
  Boxes,
  PackagePlus,
  Sparkles,
} from 'lucide-react';
import { useInventory } from '../contexts/InventoryContext';
import { seedSampleRetailInventory } from '../lib/inventoryService';
import {
  formatCurrencyTHB,
  formatNumber,
  getStockStatus,
  type Product,
} from '../types/inventory';

interface OverviewViewProps {
  onNavigate: (tab: 'products' | 'scanner' | 'movements' | 'reorder') => void;
  onQuickStockOp: (product: Product, mode: 'IN' | 'OUT') => void;
  onOpenAddProduct: () => void;
  onToast: (message: string) => void;
}

export function OverviewView({
  onNavigate,
  onQuickStockOp,
  onOpenAddProduct,
  onToast,
}: OverviewViewProps) {
  const { activeStoreId, user, currentMember, products, movements, loadingWorkspace } =
    useInventory();
  const [seeding, setSeeding] = useState(false);

  const totalSkus = products.length;
  const totalUnits = products.reduce((sum, p) => sum + p.quantity, 0);
  const totalCostValue = products.reduce((sum, p) => sum + p.quantity * p.costPrice, 0);
  const lowAndOutProducts = products
    .filter((p) => getStockStatus(p) !== 'normal')
    .sort((a, b) => a.quantity - b.quantity);
  const outOfStockCount = products.filter((p) => getStockStatus(p) === 'out').length;

  const handleSeed = async () => {
    if (!activeStoreId || !user) return;
    setSeeding(true);
    const staffName = currentMember?.displayName || user.displayName || 'พนักงาน';
    try {
      await seedSampleRetailInventory(activeStoreId, user, staffName);
      onToast('เพิ่มข้อมูลสินค้าตัวอย่าง 8 รายการเรียบร้อยแล้ว');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'ไม่สามารถเพิ่มข้อมูลตัวอย่างได้');
    } finally {
      setSeeding(false);
    }
  };

  if (loadingWorkspace) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((idx) => (
            <div key={idx} className="h-28 bg-white border border-slate-200 rounded-xl animate-pulse" />
          ))}
        </div>
        <div className="h-72 bg-white border border-slate-200 rounded-xl animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Empty Store Onboarding Banner (only when catalog is empty) */}
      {products.length === 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 mb-1">
              คลังสินค้ายังไม่มีรายการสินค้า
            </h2>
            <p className="text-sm text-slate-600">
              เริ่มต้นโดยเพิ่มสินค้าชิ้นแรกของคุณ หรือนำเข้าสินค้าตัวอย่างร้านค้าปลีก 8 รายการเพื่อทดลองใช้งานทันที
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleSeed}
              disabled={seeding}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-blue-700" />
              {seeding ? 'กำลังเพิ่มข้อมูล...' : 'นำเข้าสินค้าตัวอย่าง (8 รายการ)'}
            </button>
            <button
              type="button"
              onClick={onOpenAddProduct}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <PackagePlus className="w-4 h-4" />
              เพิ่มสินค้าใหม่
            </button>
          </div>
        </div>
      )}

      {/* 4 KPI Summary Cards (Single Elevation, Tabular Numerals) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">รายการสินค้าทั้งหมด (SKU)</p>
          <p className="text-2xl font-mono font-bold text-slate-900 tabular-nums mt-2">
            {formatNumber(totalSkus)}
          </p>
          <p className="text-xs text-slate-500 mt-1">รายการในคลังสินค้า</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">จำนวนคงเหลือรวม</p>
          <p className="text-2xl font-mono font-bold text-slate-900 tabular-nums mt-2">
            {formatNumber(totalUnits)}
          </p>
          <p className="text-xs text-slate-500 mt-1">หน่วยนับรวมทุกหมวดหมู่</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">ต้องสั่งซื้อ / ใกล้หมด</p>
          <p
            className={`text-2xl font-mono font-bold tabular-nums mt-2 ${
              lowAndOutProducts.length > 0 ? 'text-amber-600' : 'text-emerald-700'
            }`}
          >
            {formatNumber(lowAndOutProducts.length)}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            หมดสต็อกแล้ว {formatNumber(outOfStockCount)} รายการ
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">มูลค่าสินค้าคงคลัง (ราคาทุน)</p>
          <p className="text-2xl font-mono font-bold text-slate-900 tabular-nums mt-2">
            {formatCurrencyTHB(totalCostValue)}
          </p>
          <p className="text-xs text-slate-500 mt-1">คำนวณจากยอดคงเหลือปัจจุบัน</p>
        </div>
      </div>

      {/* Main Split: Low Stock Action Queue + Recent Real-time Movements */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              <h2 className="text-sm font-semibold text-slate-900">
                สินค้าใกล้หมดและหมดสต็อก
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('reorder')}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap cursor-pointer"
            >
              วางแผนสั่งซื้อทั้งหมด
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {lowAndOutProducts.length === 0 ? (
            <div className="p-10 text-center">
              <Boxes className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-medium text-slate-700">
                สินค้าทุกรายการอยู่ในเกณฑ์ปกติ
              </p>
              <p className="text-xs text-slate-500 mt-1">
                ยังไม่มีสินค้าต่ำกว่าจุดแจ้งเตือนขั้นต่ำ
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {lowAndOutProducts.slice(0, 6).map((item) => {
                const status = getStockStatus(item);
                return (
                  <div
                    key={item.id}
                    className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">
                        {item.name}
                      </p>
                      <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
                        <span className="font-mono">{item.sku}</span>
                        <span aria-hidden="true">·</span>
                        <span>ขั้นต่ำ {formatNumber(item.minStock)} {item.unit}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            status === 'out'
                              ? 'font-semibold text-red-600'
                              : 'font-semibold text-amber-600'
                          }
                        >
                          {status === 'out' ? 'หมดสต็อก' : 'ใกล้หมด'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 shrink-0">
                      <span
                        className={`text-sm font-mono font-bold tabular-nums ${
                          status === 'out' ? 'text-red-600' : 'text-amber-600'
                        }`}
                      >
                        {formatNumber(item.quantity)} {item.unit}
                      </span>
                      <button
                        type="button"
                        onClick={() => onQuickStockOp(item, 'IN')}
                        className="px-3 py-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                      >
                        + รับเข้า
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <h2 className="text-sm font-semibold text-slate-900">
              ความเคลื่อนไหวล่าสุด (Real-time)
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('movements')}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap cursor-pointer"
            >
              ดูประวัติทั้งหมด
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {movements.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm text-slate-500">ยังไม่มีประวัติการรับเข้าหรือเบิกจ่าย</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {movements.slice(0, 7).map((mov) => {
                const isPositive = mov.delta > 0;
                const isNegative = mov.delta < 0;
                const timeStr = mov.createdAt
                  ? mov.createdAt.toDate().toLocaleString('th-TH', {
                      dateStyle: 'short',
                      timeStyle: 'short',
                    })
                  : 'เมื่อสักครู่';
                return (
                  <div key={mov.id} className="px-5 py-3 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        {isPositive ? (
                          <ArrowDownToLine className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        ) : isNegative ? (
                          <ArrowUpFromLine className="w-3.5 h-3.5 text-red-600 shrink-0" />
                        ) : null}
                        <p className="text-xs font-medium text-slate-900 truncate">
                          {mov.productName}
                        </p>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                        {mov.performedByName} · {timeStr}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <span
                        className={`text-xs font-mono font-bold tabular-nums ${
                          isPositive
                            ? 'text-emerald-700'
                            : isNegative
                              ? 'text-red-600'
                              : 'text-slate-700'
                        }`}
                      >
                        {isPositive ? `+${formatNumber(mov.delta)}` : formatNumber(mov.delta)}
                      </span>
                      <p className="text-[11px] font-mono text-slate-400 tabular-nums">
                        คงเหลือ {formatNumber(mov.newQuantity)}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
