import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Camera,
  CameraOff,
  MapPin,
  PackagePlus,
  QrCode,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { useInventory } from '../contexts/InventoryContext';
import { recordStockMovement } from '../lib/inventoryService';
import {
  formatCurrencyTHB,
  formatNumber,
  getStockStatus,
  type Product,
} from '../types/inventory';

interface ScannerViewProps {
  onCreateProductWithBarcode: (barcode: string) => void;
  onShowLabel: (product: Product) => void;
  onToast: (message: string) => void;
}

function playScanBeep() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1040, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.12);
  } catch {
    // ignore audio restrictions
  }
}

export function ScannerView({
  onCreateProductWithBarcode,
  onShowLabel,
  onToast,
}: ScannerViewProps) {
  const { activeStoreId, user, currentMember, products } = useInventory();
  const [scanInput, setScanInput] = useState('');
  const [lastScannedCode, setLastScannedCode] = useState<string>('');
  const [matchedProductId, setMatchedProductId] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  // Inline quick movement state
  const [opMode, setOpMode] = useState<'IN' | 'OUT' | 'ADJUST'>('OUT');
  const [opQty, setOpQty] = useState<number>(1);
  const [opNote, setOpNote] = useState('');
  const [submittingOp, setSubmittingOp] = useState(false);
  const [opError, setOpError] = useState<string | null>(null);

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const productsRef = useRef(products);
  productsRef.current = products;

  const matchedProduct =
    products.find((p) => p.id === matchedProductId) ??
    (lastScannedCode
      ? products.find(
          (p) =>
            p.barcode.toLowerCase() === lastScannedCode.toLowerCase() ||
            p.sku.toLowerCase() === lastScannedCode.toLowerCase()
        ) ?? null
      : null);

  const handleCodeDetected = (rawCode: string) => {
    const code = rawCode.trim();
    if (!code) return;
    playScanBeep();
    setLastScannedCode(code);
    setScanInput(code);
    setOpError(null);

    const found = productsRef.current.find(
      (p) =>
        p.barcode.toLowerCase() === code.toLowerCase() ||
        p.sku.toLowerCase() === code.toLowerCase()
    );

    if (found) {
      setMatchedProductId(found.id);
      setOpQty(opMode === 'ADJUST' ? found.quantity : 1);
    } else {
      setMatchedProductId(null);
    }
  };

  const stopCamera = async () => {
    if (scannerRef.current) {
      try {
        if (scannerRef.current.isScanning) {
          await scannerRef.current.stop();
        }
        await scannerRef.current.clear();
      } catch {
        // ignore cleanup errors
      }
      scannerRef.current = null;
    }
    setCameraActive(false);
  };

  const startCamera = async () => {
    setCameraError(null);
    try {
      await stopCamera();
      const html5Qr = new Html5Qrcode('stockflow-qr-reader', {
        formatsToSupport: [
          Html5QrcodeSupportedFormats.QR_CODE,
          Html5QrcodeSupportedFormats.EAN_13,
          Html5QrcodeSupportedFormats.EAN_8,
          Html5QrcodeSupportedFormats.CODE_128,
          Html5QrcodeSupportedFormats.CODE_39,
          Html5QrcodeSupportedFormats.UPC_A,
        ],
        verbose: false,
      });
      scannerRef.current = html5Qr;
      setCameraActive(true);

      await html5Qr.start(
        { facingMode: 'environment' },
        {
          fps: 10,
          qrbox: { width: 240, height: 160 },
          aspectRatio: 1.5,
        },
        (decodedText) => {
          handleCodeDetected(decodedText);
        },
        () => {
          // frame decode miss is normal
        }
      );
    } catch (err) {
      setCameraActive(false);
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('notallowed')) {
        setCameraError(
          'เบราว์เซอร์ไม่ได้รับอนุญาตให้ใช้กล้อง กรุณาอนุญาตสิทธิ์กล้องหรือใช้ช่องสแกนบาร์โค้ด USB / พิมพ์รหัสด้านขวาแทน'
        );
      } else {
        setCameraError(
          'ไม่พบอุปกรณ์กล้องบนเครื่องนี้ คุณสามารถใช้เครื่องสแกนบาร์โค้ด USB หรือกรอกรหัส Barcode/SKU ได้ทันที'
        );
      }
    }
  };

  useEffect(() => {
    return () => {
      void stopCamera();
    };
  }, []);

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleCodeDetected(scanInput);
  };

  const handleQuickCommit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!matchedProduct || !activeStoreId || !user) return;
    setOpError(null);
    setSubmittingOp(true);
    const staffName = currentMember?.displayName || user.displayName || 'พนักงาน';
    try {
      const res = await recordStockMovement({
        storeId: activeStoreId,
        productId: matchedProduct.id,
        type: opMode,
        amount: opQty,
        reference: 'SCANNER',
        note: opNote || 'ดำเนินการผ่านเครื่องสแกน Barcode/QR',
        user,
        staffDisplayName: staffName,
      });
      onToast(
        `อัปเดต "${matchedProduct.name}" แล้ว (คงเหลือ ${formatNumber(res.newQuantity)} ${matchedProduct.unit})`
      );
      setOpNote('');
      if (opMode !== 'ADJUST') setOpQty(1);
    } catch (err) {
      setOpError(err instanceof Error ? err.message : 'ไม่สามารถบันทึกยอดได้');
    } finally {
      setSubmittingOp(false);
    }
  };

  const status = matchedProduct ? getStockStatus(matchedProduct) : null;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Camera + USB Scanner Input */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                สแกนผ่านกล้องหรือเครื่องยิงบาร์โค้ด
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                รองรับ QR Code, EAN-13, EAN-8, Code-128 และ UPC-A
              </p>
            </div>
            {cameraActive ? (
              <button
                type="button"
                onClick={() => void stopCamera()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <CameraOff className="w-4 h-4" />
                ปิดกล้อง
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void startCamera()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Camera className="w-4 h-4" />
                เปิดกล้องสแกน
              </button>
            )}
          </div>

          <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-900 min-h-[240px] flex items-center justify-center">
            <div id="stockflow-qr-reader" className="w-full" />
            {!cameraActive && (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-slate-50">
                <QrCode className="w-10 h-10 text-slate-400 mb-3" />
                <p className="text-sm font-medium text-slate-700 mb-1">
                  กล้องยังไม่เปิดใช้งาน
                </p>
                <p className="text-xs text-slate-500 max-w-xs">
                  กดปุ่ม &ldquo;เปิดกล้องสแกน&rdquo; ด้านบน หรือใช้เครื่องสแกนบาร์โค้ด USB ยิงลงในช่องค้นหาด้านล่าง
                </p>
              </div>
            )}
          </div>

          {cameraError && (
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800">
              {cameraError}
            </div>
          )}

          <form onSubmit={handleManualSubmit} className="pt-2 border-t border-slate-100">
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              ช่องรับรหัสจากเครื่องยิงบาร์โค้ด USB / ค้นหาด้วยรหัสด้วยตนเอง
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  ref={inputRef}
                  type="text"
                  autoFocus
                  value={scanInput}
                  onChange={(e) => setScanInput(e.target.value)}
                  placeholder="ยิง Barcode หรือพิมพ์ SKU แล้วกด Enter..."
                  className="w-full pl-9 pr-3 py-2.5 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2.5 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                ค้นหา
              </button>
            </div>
          </form>

          {products.length > 0 && (
            <div className="pt-2 border-t border-slate-100">
              <p className="text-xs font-medium text-slate-600 mb-2">
                เลือกสินค้าเพื่อทดสอบการสแกนทันที:
              </p>
              <div className="flex flex-wrap gap-2">
                {products.slice(0, 5).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleCodeDetected(p.barcode)}
                    className="px-2.5 py-1.5 text-xs font-mono text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-md transition-colors truncate max-w-[200px] cursor-pointer"
                  >
                    {p.sku} · {p.barcode}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right: Matched Product & Instant Stock Action */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6">
          {!lastScannedCode ? (
            <div className="py-16 text-center">
              <QrCode className="w-10 h-10 text-slate-300 mx-auto mb-3" />
              <h3 className="text-sm font-semibold text-slate-900 mb-1">
                รอรับรหัส Barcode / QR Code
              </h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
                เมื่อสแกนสินค้าสำเร็จ ระบบจะแสดงยอดคงเหลือปัจจุบัน ตำแหน่งชั้นวาง และปุ่มรับเข้า-เบิกจ่ายทันที
              </p>
            </div>
          ) : !matchedProduct ? (
            <div className="py-12 text-center">
              <p className="text-xs font-mono text-slate-500 mb-2">
                รหัสที่สแกน: {lastScannedCode}
              </p>
              <h3 className="text-base font-semibold text-slate-900 mb-2">
                ไม่พบสินค้าที่มีรหัสนี้ในคลัง
              </h3>
              <p className="text-xs text-slate-600 mb-6 max-w-sm mx-auto">
                ต้องการลงทะเบียนสินค้าใหม่โดยใช้รหัสบาร์โค้ดนี้เข้าคลังสินค้าหรือไม่
              </p>
              <button
                type="button"
                onClick={() => onCreateProductWithBarcode(lastScannedCode)}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer"
              >
                <PackagePlus className="w-4 h-4" />
                เพิ่มสินค้าใหม่ด้วยรหัสนี้
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-100">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
                    <span className="font-mono">{matchedProduct.sku}</span>
                    <span aria-hidden="true">·</span>
                    <span>{matchedProduct.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3 h-3" />
                      ชั้นวาง {matchedProduct.location || '-'}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-slate-900">
                    {matchedProduct.name}
                  </h3>
                  <p className="text-xs font-mono text-slate-500 mt-1">
                    Barcode: {matchedProduct.barcode} · ราคาขาย {formatCurrencyTHB(matchedProduct.sellPrice)}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onShowLabel(matchedProduct)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg shrink-0 whitespace-nowrap cursor-pointer"
                >
                  ดูป้าย QR
                </button>
              </div>

              <div className="grid grid-cols-3 gap-4 py-3 px-4 bg-slate-50 rounded-lg border border-slate-200">
                <div>
                  <p className="text-xs text-slate-500">คงเหลือล่าสุด</p>
                  <p className="text-xl font-mono font-bold text-slate-900 tabular-nums mt-0.5">
                    {formatNumber(matchedProduct.quantity)}{' '}
                    <span className="text-xs font-sans font-normal text-slate-600">
                      {matchedProduct.unit}
                    </span>
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">จุดสั่งซื้อขั้นต่ำ</p>
                  <p className="text-base font-mono font-semibold text-slate-700 tabular-nums mt-1">
                    {formatNumber(matchedProduct.minStock)} {matchedProduct.unit}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">สถานะสต็อก</p>
                  <p
                    className={`text-sm font-semibold mt-1 ${
                      status === 'out'
                        ? 'text-red-600'
                        : status === 'low'
                          ? 'text-amber-600'
                          : 'text-emerald-700'
                    }`}
                  >
                    {status === 'out'
                      ? 'หมดสต็อก'
                      : status === 'low'
                        ? 'ใกล้หมด'
                        : 'ปกติ'}
                  </p>
                </div>
              </div>

              <form onSubmit={handleQuickCommit} className="space-y-4">
                <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
                  <button
                    type="button"
                    onClick={() => {
                      setOpMode('IN');
                      setOpQty(1);
                      setOpError(null);
                    }}
                    className={`flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      opMode === 'IN'
                        ? 'bg-white text-emerald-700 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <ArrowDownToLine className="w-3.5 h-3.5" />
                    รับเข้า
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOpMode('OUT');
                      setOpQty(1);
                      setOpError(null);
                    }}
                    className={`flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      opMode === 'OUT'
                        ? 'bg-white text-red-700 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <ArrowUpFromLine className="w-3.5 h-3.5" />
                    เบิกจ่าย
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOpMode('ADJUST');
                      setOpQty(matchedProduct.quantity);
                      setOpError(null);
                    }}
                    className={`flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      opMode === 'ADJUST'
                        ? 'bg-white text-blue-700 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    ปรับยอด
                  </button>
                </div>

                {opError && (
                  <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                    {opError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      {opMode === 'ADJUST' ? 'ยอดนับได้จริง' : 'จำนวน'} ({matchedProduct.unit})
                    </label>
                    <input
                      type="number"
                      min={opMode === 'ADJUST' ? 0 : 1}
                      required
                      value={opQty}
                      onChange={(e) => setOpQty(Math.max(0, Number(e.target.value)))}
                      className="w-full px-3 py-2 text-sm font-mono font-semibold border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      หมายเหตุ
                    </label>
                    <input
                      type="text"
                      maxLength={300}
                      value={opNote}
                      onChange={(e) => setOpNote(e.target.value)}
                      placeholder="เช่น ขายหน้าร้าน / เติมเชลฟ์"
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submittingOp || (opMode === 'OUT' && opQty > matchedProduct.quantity)}
                  className={`w-full py-2.5 text-sm font-semibold text-white rounded-lg transition-colors disabled:opacity-50 cursor-pointer ${
                    opMode === 'OUT'
                      ? 'bg-red-600 hover:bg-red-700'
                      : opMode === 'IN'
                        ? 'bg-emerald-600 hover:bg-emerald-700'
                        : 'bg-blue-700 hover:bg-blue-800'
                  }`}
                >
                  {submittingOp
                    ? 'กำลังบันทึก...'
                    : opMode === 'IN'
                      ? `บันทึกรับเข้า +${opQty} ${matchedProduct.unit}`
                      : opMode === 'OUT'
                        ? `บันทึกเบิกจ่าย -${opQty} ${matchedProduct.unit}`
                        : `ยืนยันปรับยอดเป็น ${opQty} ${matchedProduct.unit}`}
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
