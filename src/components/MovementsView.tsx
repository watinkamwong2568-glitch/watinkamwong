import React, { useMemo, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Download,
  History,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { useInventory } from '../contexts/InventoryContext';
import { exportCsvFile } from '../lib/inventoryService';
import { formatNumber, type MovementType } from '../types/inventory';

interface MovementsViewProps {
  onToast: (message: string) => void;
}

const TYPE_LABELS: Record<MovementType, string> = {
  INITIAL: 'ตั้งต้น',
  IN: 'รับเข้า',
  OUT: 'เบิกจ่าย',
  ADJUST: 'ปรับยอด',
};

export function MovementsView({ onToast }: MovementsViewProps) {
  const { movements } = useInventory();
  const [searchText, setSearchText] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | MovementType>('ALL');

  const filtered = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return movements.filter((m) => {
      if (typeFilter !== 'ALL' && m.type !== typeFilter) return false;
      if (!q) return true;
      return (
        m.productName.toLowerCase().includes(q) ||
        m.productSku.toLowerCase().includes(q) ||
        m.performedByName.toLowerCase().includes(q) ||
        m.reference.toLowerCase().includes(q) ||
        m.note.toLowerCase().includes(q)
      );
    });
  }, [movements, searchText, typeFilter]);

  const handleExport = () => {
    exportCsvFile(
      `stock-movements-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'วันเวลา',
        'ประเภท',
        'รหัส SKU',
        'ชื่อสินค้า',
        'จำนวนเปลี่ยนแปลง',
        'ยอดก่อนหน้า',
        'ยอดหลังทำรายการ',
        'เลขอ้างอิง',
        'หมายเหตุ',
        'ผู้ดำเนินการ',
      ],
      filtered.map((m) => [
        m.createdAt ? m.createdAt.toDate().toLocaleString('th-TH') : '-',
        TYPE_LABELS[m.type],
        m.productSku,
        m.productName,
        m.delta,
        m.previousQuantity,
        m.newQuantity,
        m.reference || '-',
        m.note || '-',
        m.performedByName,
      ])
    );
    onToast('ส่งออกประวัติความเคลื่อนไหวสต็อกเป็น CSV แล้ว');
  };

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="ค้นหาสินค้า, SKU, ผู้ทำรายการ, เลขอ้างอิง..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(
              [
                { key: 'ALL', label: 'ทั้งหมด' },
                { key: 'IN', label: 'รับเข้า' },
                { key: 'OUT', label: 'เบิกจ่าย' },
                { key: 'ADJUST', label: 'ปรับยอด' },
                { key: 'INITIAL', label: 'ตั้งต้น' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setTypeFilter(tab.key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  typeFilter === tab.key
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={handleExport}
          disabled={filtered.length === 0}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          ส่งออกประวัติ CSV
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center">
            <History className="w-9 h-9 text-slate-300 mx-auto mb-3" />
            <p className="text-sm font-medium text-slate-800 mb-1">
              ไม่พบประวัติความเคลื่อนไหว
            </p>
            <p className="text-xs text-slate-500">
              ทุกการรับเข้า เบิกจ่าย หรือปรับยอดสต็อกจะถูกบันทึกไว้ที่นี่อัตโนมัติ
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4 whitespace-nowrap">วัน-เวลา</th>
                  <th className="py-3 px-4 whitespace-nowrap">ประเภท</th>
                  <th className="py-3 px-4">สินค้า</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">เปลี่ยนแปลง</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">ก่อน → หลัง</th>
                  <th className="py-3 px-4">อ้างอิง / หมายเหตุ</th>
                  <th className="py-3 px-4 whitespace-nowrap">ผู้ดำเนินการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((m) => {
                  const dateText = m.createdAt
                    ? m.createdAt.toDate().toLocaleString('th-TH', {
                        dateStyle: 'short',
                        timeStyle: 'short',
                      })
                    : 'เมื่อสักครู่';
                  return (
                    <tr key={m.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4 align-middle font-mono text-xs text-slate-600 whitespace-nowrap">
                        {dateText}
                      </td>
                      <td className="py-3 px-4 align-middle whitespace-nowrap">
                        {m.type === 'IN' || m.type === 'INITIAL' ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                            <ArrowDownToLine className="w-3.5 h-3.5" />
                            {TYPE_LABELS[m.type]}
                          </span>
                        ) : m.type === 'OUT' ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-600">
                            <ArrowUpFromLine className="w-3.5 h-3.5" />
                            {TYPE_LABELS[m.type]}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700">
                            <SlidersHorizontal className="w-3.5 h-3.5" />
                            {TYPE_LABELS[m.type]}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 align-middle">
                        <div className="font-medium text-slate-900">{m.productName}</div>
                        <div className="text-xs font-mono text-slate-500">{m.productSku}</div>
                      </td>
                      <td className="py-3 px-4 align-middle text-right font-mono font-bold tabular-nums whitespace-nowrap">
                        <span
                          className={
                            m.delta > 0
                              ? 'text-emerald-700'
                              : m.delta < 0
                                ? 'text-red-600'
                                : 'text-slate-600'
                          }
                        >
                          {m.delta > 0 ? `+${formatNumber(m.delta)}` : formatNumber(m.delta)}
                        </span>
                      </td>
                      <td className="py-3 px-4 align-middle text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                        {formatNumber(m.previousQuantity)} →{' '}
                        <span className="font-semibold text-slate-900">
                          {formatNumber(m.newQuantity)}
                        </span>
                      </td>
                      <td className="py-3 px-4 align-middle text-xs text-slate-600 max-w-xs">
                        {m.reference && (
                          <span className="font-mono text-slate-800 mr-1.5">
                            [{m.reference}]
                          </span>
                        )}
                        <span>{m.note || '-'}</span>
                      </td>
                      <td className="py-3 px-4 align-middle text-xs text-slate-700 whitespace-nowrap">
                        {m.performedByName}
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
