import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Printer, X } from 'lucide-react';
import { formatCurrencyTHB, type Product } from '../types/inventory';

interface BarcodeLabelModalProps {
  product: Product | null;
  onClose: () => void;
}

function BarcodePatternSvg({ code }: { code: string }) {
  // Deterministic visual 1D barcode bars derived from characters for clean label printing
  const bars: { x: number; w: number }[] = [];
  let cursor = 4;
  // Guard start
  bars.push({ x: cursor, w: 2 }, { x: cursor + 4, w: 2 });
  cursor += 9;

  for (let i = 0; i < code.length; i++) {
    const charCode = code.charCodeAt(i);
    const w1 = (charCode % 3) + 1;
    const g1 = ((charCode >> 2) % 2) + 1.5;
    const w2 = ((charCode >> 4) % 2) + 1;
    const g2 = ((charCode >> 5) % 2) + 2;
    bars.push({ x: cursor, w: w1 });
    cursor += w1 + g1;
    bars.push({ x: cursor, w: w2 });
    cursor += w2 + g2;
  }

  // Guard end
  bars.push({ x: cursor, w: 2 }, { x: cursor + 4, w: 2 });
  const totalWidth = cursor + 10;

  return (
    <svg
      viewBox={`0 0 ${totalWidth} 48`}
      className="w-full max-w-[240px] h-12 mx-auto"
      aria-label={`บาร์โค้ด ${code}`}
    >
      <rect width={totalWidth} height="48" fill="#ffffff" />
      {bars.map((bar, idx) => (
        <rect key={idx} x={bar.x} y={2} width={bar.w} height={44} fill="#0F172A" />
      ))}
    </svg>
  );
}

export function BarcodeLabelModal({ product, onClose }: BarcodeLabelModalProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!product) return;
    let active = true;
    QRCode.toDataURL(product.barcode, {
      width: 180,
      margin: 1,
      color: { dark: '#0F172A', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch((err) => {
        console.error('QR generation failed:', err);
      });
    return () => {
      active = false;
    };
  }, [product]);

  if (!product) return null;

  const handleCopy = async () => {
    await navigator.clipboard.writeText(product.barcode);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-base font-semibold text-slate-900">
            ป้าย Barcode และ QR Code สินค้า
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6">
          <div className="print-label-area border border-slate-300 rounded-xl p-5 bg-white text-center">
            <p className="text-xs font-mono text-slate-500 mb-1">
              SKU: {product.sku} · ตำแหน่ง: {product.location || '-'}
            </p>
            <h4 className="text-base font-bold text-slate-900 mb-1">
              {product.name}
            </h4>
            <p className="text-sm font-mono font-semibold text-slate-900 mb-4">
              {formatCurrencyTHB(product.sellPrice)} / {product.unit}
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-5 py-3 border-t border-b border-slate-100">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt={`QR Code สำหรับ ${product.name}`}
                  className="w-28 h-28 border border-slate-200 rounded-lg p-1 bg-white"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="w-28 h-28 bg-slate-100 rounded-lg" />
              )}
              <div className="flex-1 w-full">
                <BarcodePatternSvg code={product.barcode} />
                <p className="text-xs font-mono tracking-widest text-slate-700 mt-2">
                  {product.barcode}
                </p>
              </div>
            </div>
          </div>

          <p className="text-xs text-slate-500 mt-3 text-center">
            สามารถใช้กล้องในเมนู &ldquo;สแกน Barcode / QR&rdquo; ส่อง QR Code นี้เพื่อทดสอบค้นหาและเบิก-รับสินค้าได้ทันที
          </p>
        </div>

        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'คัดลอกรหัสแล้ว' : 'คัดลอกรหัสบาร์โค้ด'}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            พิมพ์ป้ายสินค้า
          </button>
        </div>
      </div>
    </div>
  );
}
