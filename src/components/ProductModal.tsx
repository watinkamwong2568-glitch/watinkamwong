import React, { useEffect, useState } from 'react';
import { RefreshCw, X } from 'lucide-react';
import { useInventory } from '../contexts/InventoryContext';
import {
  createProductWithInitialStock,
  updateProductMetadata,
} from '../lib/inventoryService';
import type { Product, ProductInput } from '../types/inventory';

interface ProductModalProps {
  open: boolean;
  editingProduct: Product | null;
  initialBarcode?: string;
  onClose: () => void;
  onSaved?: (message: string) => void;
}

const DEFAULT_CATEGORIES = [
  'เครื่องดื่ม',
  'ขนมขบเคี้ยว',
  'ของแห้งและเครื่องปรุง',
  'ของใช้ในบ้าน',
  'ของใช้ส่วนตัว',
  'อุปกรณ์เบ็ดเตล็ด',
  'อื่นๆ',
];

const DEFAULT_UNITS = ['ชิ้น', 'กล่อง', 'แพ็ค', 'ขวด', 'ซอง', 'ถุง', 'กระป๋อง', 'กิโลกรัม'];

function generateRandomBarcode(): string {
  // 13-digit internal EAN-13 style numeric barcode starting with 885
  let digits = '885';
  for (let i = 0; i < 10; i++) {
    digits += Math.floor(Math.random() * 10).toString();
  }
  return digits;
}

export function ProductModal({
  open,
  editingProduct,
  initialBarcode,
  onClose,
  onSaved,
}: ProductModalProps) {
  const { activeStoreId, user, currentMember } = useInventory();

  const [form, setForm] = useState<ProductInput>({
    sku: '',
    barcode: '',
    name: '',
    category: 'เครื่องดื่ม',
    unit: 'ชิ้น',
    quantity: 0,
    minStock: 10,
    costPrice: 0,
    sellPrice: 0,
    location: '',
    supplier: '',
  });
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    if (editingProduct) {
      setForm({
        sku: editingProduct.sku,
        barcode: editingProduct.barcode,
        name: editingProduct.name,
        category: editingProduct.category,
        unit: editingProduct.unit,
        quantity: editingProduct.quantity,
        minStock: editingProduct.minStock,
        costPrice: editingProduct.costPrice,
        sellPrice: editingProduct.sellPrice,
        location: editingProduct.location,
        supplier: editingProduct.supplier,
      });
    } else {
      setForm({
        sku: `SKU-${Math.floor(1000 + Math.random() * 9000)}`,
        barcode: initialBarcode || generateRandomBarcode(),
        name: '',
        category: 'เครื่องดื่ม',
        unit: 'ชิ้น',
        quantity: 0,
        minStock: 10,
        costPrice: 0,
        sellPrice: 0,
        location: 'A-01',
        supplier: '',
      });
    }
  }, [open, editingProduct, initialBarcode]);

  if (!open || !activeStoreId || !user) return null;

  const staffName = currentMember?.displayName || user.displayName || 'พนักงาน';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSaving(true);
    try {
      if (editingProduct) {
        const { quantity: _ignored, ...rest } = form;
        await updateProductMetadata(activeStoreId, editingProduct.id, rest);
        onSaved?.(`อัปเดตข้อมูลสินค้า "${form.name}" แล้ว`);
      } else {
        await createProductWithInitialStock(activeStoreId, user, staffName, form);
        onSaved?.(`เพิ่มสินค้า "${form.name}" เข้าสู่คลังแล้ว`);
      }
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถบันทึกข้อมูลสินค้าได้');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-xl max-w-2xl w-full my-8 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-base font-semibold text-slate-900">
            {editingProduct ? 'แก้ไขข้อมูลสินค้า' : 'เพิ่มสินค้าใหม่เข้าคลัง'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
            aria-label="ปิด"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                รหัสสินค้า (SKU) *
              </label>
              <input
                type="text"
                required
                maxLength={64}
                value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                placeholder="เช่น DRK-001"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                รหัส Barcode / QR Code *
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  maxLength={128}
                  value={form.barcode}
                  onChange={(e) => setForm({ ...form, barcode: e.target.value })}
                  className="flex-1 px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  placeholder="885..."
                />
                <button
                  type="button"
                  onClick={() => setForm({ ...form, barcode: generateRandomBarcode() })}
                  title="สุ่มรหัสบาร์โค้ดใหม่"
                  className="px-2.5 py-2 border border-slate-200 rounded-lg text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              ชื่อสินค้า *
            </label>
            <input
              type="text"
              required
              maxLength={180}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              placeholder="ระบุชื่อสินค้า ขนาด หรือรุ่นให้ชัดเจน"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                หมวดหมู่ *
              </label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              >
                {DEFAULT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                หน่วยนับ *
              </label>
              <select
                value={form.unit}
                onChange={(e) => setForm({ ...form, unit: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              >
                {DEFAULT_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                ตำแหน่งชั้นวาง
              </label>
              <input
                type="text"
                maxLength={64}
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                placeholder="เช่น A-01"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                {editingProduct ? 'สต็อกปัจจุบัน' : 'จำนวนเริ่มต้น *'}
              </label>
              <input
                type="number"
                min={0}
                step="1"
                disabled={Boolean(editingProduct)}
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: Math.max(0, Number(e.target.value)) })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg disabled:bg-slate-100 disabled:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
              {editingProduct && (
                <p className="text-[11px] text-slate-500 mt-1">
                  ปรับยอดผ่านเมนูรับเข้า/เบิกจ่าย
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                จุดแจ้งเตือนต่ำสุด *
              </label>
              <input
                type="number"
                min={0}
                step="1"
                required
                value={form.minStock}
                onChange={(e) => setForm({ ...form, minStock: Math.max(0, Number(e.target.value)) })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                ราคาทุน (บาท)
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={form.costPrice}
                onChange={(e) => setForm({ ...form, costPrice: Math.max(0, Number(e.target.value)) })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                ราคาขาย (บาท)
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={form.sellPrice}
                onChange={(e) => setForm({ ...form, sellPrice: Math.max(0, Number(e.target.value)) })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              ผู้จัดจำหน่าย / ซัพพลายเออร์
            </label>
            <input
              type="text"
              maxLength={120}
              value={form.supplier}
              onChange={(e) => setForm({ ...form, supplier: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              placeholder="ชื่อบริษัทหรือร้านค้าส่ง"
            />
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
              disabled={saving}
              className="px-5 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
            >
              {saving ? 'กำลังบันทึก...' : editingProduct ? 'บันทึกการแก้ไข' : 'เพิ่มสินค้าเข้าคลัง'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
