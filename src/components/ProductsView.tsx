import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowUpFromLine,
  CheckCircle2,
  Download,
  Edit3,
  PackagePlus,
  QrCode,
  Search,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useInventory } from '../contexts/InventoryContext';
import { deleteProduct, exportCsvFile } from '../lib/inventoryService';
import {
  formatCurrencyTHB,
  formatNumber,
  getStockStatus,
  type Product,
  type StockStatus,
} from '../types/inventory';

interface ProductsViewProps {
  onAddProduct: () => void;
  onEditProduct: (product: Product) => void;
  onQuickStockOp: (product: Product, mode: 'IN' | 'OUT' | 'ADJUST') => void;
  onShowLabel: (product: Product) => void;
  onToast: (message: string) => void;
}

export function ProductsView({
  onAddProduct,
  onEditProduct,
  onQuickStockOp,
  onShowLabel,
  onToast,
}: ProductsViewProps) {
  const { activeStoreId, products, currentMember } = useInventory();
  const [searchText, setSearchText] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | StockStatus>('ALL');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const canDelete =
    currentMember?.role === 'owner' || currentMember?.role === 'manager';

  const categories = useMemo(() => {
    const set = new Set(products.map((p) => p.category));
    return Array.from(set).sort();
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return products.filter((p) => {
      const status = getStockStatus(p);
      if (statusFilter !== 'ALL' && status !== statusFilter) return false;
      if (categoryFilter !== 'ALL' && p.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q) ||
        p.supplier.toLowerCase().includes(q) ||
        p.location.toLowerCase().includes(q)
      );
    });
  }, [products, searchText, categoryFilter, statusFilter]);

  const handleExport = () => {
    exportCsvFile(
      `inventory-products-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'SKU',
        'Barcode',
        'ชื่อสินค้า',
        'หมวดหมู่',
        'คงเหลือ',
        'จุดสั่งซื้อขั้นต่ำ',
        'หน่วยนับ',
        'ราคาทุน',
        'ราคาขาย',
        'ตำแหน่ง',
        'ซัพพลายเออร์',
      ],
      filteredProducts.map((p) => [
        p.sku,
        p.barcode,
        p.name,
        p.category,
        p.quantity,
        p.minStock,
        p.unit,
        p.costPrice,
        p.sellPrice,
        p.location,
        p.supplier,
      ])
    );
    onToast('ส่งออกรายการสินค้าเป็นไฟล์ CSV แล้ว');
  };

  const handleDelete = async (product: Product) => {
    if (!activeStoreId) return;
    try {
      await deleteProduct(activeStoreId, product.id);
      setConfirmDeleteId(null);
      onToast(`ลบสินค้า "${product.name}" ออกจากระบบแล้ว`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'ไม่สามารถลบสินค้าได้');
    }
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="ค้นหาชื่อสินค้า, SKU, Barcode, ชั้นวาง..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
          >
            <option value="ALL">ทุกหมวดหมู่</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(
              [
                { key: 'ALL', label: 'ทั้งหมด' },
                { key: 'normal', label: 'ปกติ' },
                { key: 'low', label: 'ใกล้หมด' },
                { key: 'out', label: 'หมดสต็อก' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  statusFilter === tab.key
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExport}
            disabled={filteredProducts.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            ส่งออก CSV
          </button>
          <button
            type="button"
            onClick={onAddProduct}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <PackagePlus className="w-4 h-4" />
            เพิ่มสินค้าใหม่
          </button>
        </div>
      </div>

      {/* High-Density Inventory Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filteredProducts.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-slate-800 mb-1">
              ไม่พบรายการสินค้าที่ตรงกับเงื่อนไข
            </p>
            <p className="text-xs text-slate-500 mb-4">
              ลองเปลี่ยนคำค้นหา ตัวกรองสถานะ หรือเพิ่มสินค้าใหม่เข้าคลัง
            </p>
            <button
              type="button"
              onClick={onAddProduct}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer"
            >
              <PackagePlus className="w-4 h-4" />
              เพิ่มสินค้าใหม่
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4 whitespace-nowrap">รหัส SKU / บาร์โค้ด</th>
                  <th className="py-3 px-4">ชื่อสินค้า</th>
                  <th className="py-3 px-4 whitespace-nowrap">ชั้นวาง</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">คงเหลือ</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">ขั้นต่ำ</th>
                  <th className="py-3 px-4 whitespace-nowrap">สถานะ</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">ราคาขาย</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">จัดการสต็อก</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredProducts.map((product) => {
                  const status = getStockStatus(product);
                  return (
                    <tr
                      key={product.id}
                      className="hover:bg-slate-50/70 transition-colors"
                    >
                      <td className="py-3 px-4 align-middle whitespace-nowrap">
                        <div className="font-mono text-xs font-semibold text-slate-900">
                          {product.sku}
                        </div>
                        <div className="font-mono text-[11px] text-slate-500">
                          {product.barcode}
                        </div>
                      </td>
                      <td className="py-3 px-4 align-middle min-w-[220px]">
                        <div className="font-medium text-slate-900">{product.name}</div>
                        <div className="text-xs text-slate-500">
                          {product.category}
                          {product.supplier ? ` · ${product.supplier}` : ''}
                        </div>
                      </td>
                      <td className="py-3 px-4 align-middle font-mono text-xs text-slate-600 whitespace-nowrap">
                        {product.location || '-'}
                      </td>
                      <td className="py-3 px-4 align-middle text-right font-mono font-bold tabular-nums whitespace-nowrap">
                        <span
                          className={
                            status === 'out'
                              ? 'text-red-600'
                              : status === 'low'
                                ? 'text-amber-600'
                                : 'text-slate-900'
                          }
                        >
                          {formatNumber(product.quantity)}
                        </span>{' '}
                        <span className="text-xs font-sans font-normal text-slate-500">
                          {product.unit}
                        </span>
                      </td>
                      <td className="py-3 px-4 align-middle text-right font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                        {formatNumber(product.minStock)} {product.unit}
                      </td>
                      <td className="py-3 px-4 align-middle whitespace-nowrap">
                        {status === 'out' ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-600">
                            <XCircle className="w-3.5 h-3.5" />
                            หมดสต็อก
                          </span>
                        ) : status === 'low' ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-600">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            ใกล้หมด
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            ปกติ
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 align-middle text-right font-mono text-xs font-medium text-slate-900 tabular-nums whitespace-nowrap">
                        {formatCurrencyTHB(product.sellPrice)}
                      </td>
                      <td className="py-3 px-4 align-middle text-right whitespace-nowrap">
                        {confirmDeleteId === product.id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => void handleDelete(product)}
                              className="px-2.5 py-1 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded cursor-pointer"
                            >
                              ยืนยันลบ
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-200 rounded cursor-pointer"
                            >
                              ยกเลิก
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onQuickStockOp(product, 'IN')}
                              title="รับเข้าสต็อก"
                              className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-md transition-colors cursor-pointer"
                            >
                              <ArrowDownToLine className="w-3.5 h-3.5" />
                              รับ
                            </button>
                            <button
                              type="button"
                              onClick={() => onQuickStockOp(product, 'OUT')}
                              title="เบิกจ่ายออก"
                              disabled={product.quantity <= 0}
                              className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 disabled:opacity-40 rounded-md transition-colors cursor-pointer"
                            >
                              <ArrowUpFromLine className="w-3.5 h-3.5" />
                              เบิก
                            </button>
                            <button
                              type="button"
                              onClick={() => onShowLabel(product)}
                              title="ดูป้าย Barcode / QR"
                              className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                            >
                              <QrCode className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onEditProduct(product)}
                              title="แก้ไขข้อมูลสินค้า"
                              className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(product.id)}
                                title="ลบสินค้า"
                                className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        )}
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
