import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownToLine,
  CheckCircle2,
  Download,
  XCircle,
} from 'lucide-react';
import { useInventory } from '../contexts/InventoryContext';
import { exportCsvFile } from '../lib/inventoryService';
import {
  formatCurrencyTHB,
  formatNumber,
  getStockStatus,
  type Product,
} from '../types/inventory';

interface ReorderViewProps {
  onQuickRestock: (product: Product) => void;
  onToast: (message: string) => void;
}

export function ReorderView({ onQuickRestock, onToast }: ReorderViewProps) {
  const { products } = useInventory();
  const [supplierFilter, setSupplierFilter] = useState('ALL');

  const alertItems = useMemo(() => {
    return products
      .filter((p) => getStockStatus(p) !== 'normal')
      .sort((a, b) => {
        if (a.quantity === 0 && b.quantity > 0) return -1;
        if (b.quantity === 0 && a.quantity > 0) return 1;
        return a.quantity - a.minStock - (b.quantity - b.minStock);
      });
  }, [products]);

  const suppliers = useMemo(() => {
    const set = new Set(alertItems.map((p) => p.supplier).filter(Boolean));
    return Array.from(set).sort();
  }, [alertItems]);

  const visibleItems = useMemo(() => {
    if (supplierFilter === 'ALL') return alertItems;
    return alertItems.filter((p) => p.supplier === supplierFilter);
  }, [alertItems, supplierFilter]);

  const totalEstimatedBudget = visibleItems.reduce((sum, p) => {
    const suggested = Math.max(p.minStock * 2 - p.quantity, p.minStock, 1);
    return sum + suggested * p.costPrice;
  }, 0);

  const handleExportPurchasePlan = () => {
    exportCsvFile(
      `reorder-plan-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'SKU',
        'ชื่อสินค้า',
        'ซัพพลายเออร์',
        'คงเหลือปัจจุบัน',
        'จุดสั่งซื้อขั้นต่ำ',
        'แนะนำให้สั่งเพิ่ม',
        'หน่วยนับ',
        'ราคาทุนต่อหน่วย',
        'งบประมาณโดยประมาณ',
      ],
      visibleItems.map((p) => {
        const suggested = Math.max(p.minStock * 2 - p.quantity, p.minStock, 1);
        return [
          p.sku,
          p.name,
          p.supplier || '-',
          p.quantity,
          p.minStock,
          suggested,
          p.unit,
          p.costPrice,
          suggested * p.costPrice,
        ];
      })
    );
    onToast('ส่งออกใบวางแผนสั่งซื้อสินค้าเป็น CSV แล้ว');
  };

  return (
    <div className="space-y-5">
      {/* Summary Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            รายการสินค้าใกล้หมดและวางแผนสั่งซื้อล่วงหน้า
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            ระบบคำนวณยอดสั่งซื้อแนะนำอัตโนมัติ (2 เท่าของจุดขั้นต่ำ หักยอดคงเหลือปัจจุบัน) เพื่อป้องกันสินค้าขาดสต็อก
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 shrink-0">
          <div className="text-left md:text-right">
            <p className="text-xs text-slate-500">งบสั่งซื้อประมาณการ</p>
            <p className="text-lg font-mono font-bold text-slate-900 tabular-nums">
              {formatCurrencyTHB(totalEstimatedBudget)}
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportPurchasePlan}
            disabled={visibleItems.length === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-4 h-4" />
            ส่งออกใบสั่งซื้อ (CSV)
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      {suppliers.length > 0 && (
        <div className="flex items-center gap-3">
          <label className="text-xs font-medium text-slate-600">
            กรองตามซัพพลายเออร์:
          </label>
          <select
            value={supplierFilter}
            onChange={(e) => setSupplierFilter(e.target.value)}
            className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-800"
          >
            <option value="ALL">ทุกซัพพลายเออร์ ({alertItems.length})</option>
            {suppliers.map((sup) => (
              <option key={sup} value={sup}>
                {sup}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Reorder Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {visibleItems.length === 0 ? (
          <div className="p-12 text-center">
            <CheckCircle2 className="w-9 h-9 text-emerald-600 mx-auto mb-3" />
            <h3 className="text-sm font-semibold text-slate-900 mb-1">
              ไม่มีสินค้าต่ำกว่าเกณฑ์ขั้นต่ำ
            </h3>
            <p className="text-xs text-slate-500">
              สินค้าทุกรายการในคลังมีปริมาณเพียงพอต่อการจำหน่าย
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4 whitespace-nowrap">ระดับความเร่งด่วน</th>
                  <th className="py-3 px-4">สินค้า / SKU</th>
                  <th className="py-3 px-4">ซัพพลายเออร์</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">คงเหลือ / ขั้นต่ำ</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">แนะนำสั่งซื้อ</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">งบประมาณ</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">ดำเนินการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {visibleItems.map((item) => {
                  const status = getStockStatus(item);
                  const suggested = Math.max(item.minStock * 2 - item.quantity, item.minStock, 1);
                  const estCost = suggested * item.costPrice;
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4 align-middle whitespace-nowrap">
                        {status === 'out' ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-600">
                            <XCircle className="w-4 h-4" />
                            หมดสต็อก (ด่วน)
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-600">
                            <AlertTriangle className="w-4 h-4" />
                            ใกล้หมด
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 align-middle">
                        <div className="font-medium text-slate-900">{item.name}</div>
                        <div className="text-xs font-mono text-slate-500">
                          {item.sku} · ชั้นวาง {item.location || '-'}
                        </div>
                      </td>
                      <td className="py-3 px-4 align-middle text-xs text-slate-700">
                        {item.supplier || '-'}
                      </td>
                      <td className="py-3 px-4 align-middle text-right font-mono tabular-nums whitespace-nowrap">
                        <span
                          className={`font-bold ${
                            status === 'out' ? 'text-red-600' : 'text-amber-600'
                          }`}
                        >
                          {formatNumber(item.quantity)}
                        </span>
                        <span className="text-slate-400"> / {formatNumber(item.minStock)}</span>{' '}
                        <span className="text-xs font-sans text-slate-500">{item.unit}</span>
                      </td>
                      <td className="py-3 px-4 align-middle text-right font-mono font-bold text-blue-700 tabular-nums whitespace-nowrap">
                        +{formatNumber(suggested)} {item.unit}
                      </td>
                      <td className="py-3 px-4 align-middle text-right font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                        {formatCurrencyTHB(estCost)}
                      </td>
                      <td className="py-3 px-4 align-middle text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onQuickRestock(item)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-lg transition-colors cursor-pointer"
                        >
                          <ArrowDownToLine className="w-3.5 h-3.5" />
                          รับเข้าสินค้า
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
