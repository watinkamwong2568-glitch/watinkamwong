import React, { useState } from 'react';
import {
  ArrowRight,
  Barcode,
  BellRing,
  Building2,
  History,
  LogOut,
  PackageCheck,
  Users,
} from 'lucide-react';
import { useInventory } from '../contexts/InventoryContext';
import { createStoreWorkspace, joinStoreByInviteCode } from '../lib/inventoryService';

export function AuthScreen() {
  const { signInWithGoogle, authError } = useInventory();
  const [signingIn, setSigningIn] = useState(false);

  const handleLogin = async () => {
    setSigningIn(true);
    try {
      await signInWithGoogle();
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-between">
      <header className="border-b border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <span className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            StockFlow
          </span>
          <span className="text-sm text-slate-500 hidden sm:inline whitespace-nowrap shrink-0">
            ระบบจัดการสต็อกและคลังสินค้าสำหรับร้านค้าปลีก
          </span>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-center">
            <p className="text-sm font-medium text-blue-700 mb-3">
              บริหารสต็อกสินค้าแม่นยำ ตรวจสอบได้แบบ Real-time
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight leading-tight mb-4 [text-wrap:balance]">
              เปลี่ยนการจดสต็อกด้วยสมุด สู่ระบบคลังสินค้าที่พนักงานทุกคนเห็นข้อมูลตรงกันทันที
            </h1>
            <p className="text-base text-slate-600 leading-relaxed mb-8 max-w-xl">
              ลดปัญหาสินค้าขาดสต็อกและยอดไม่ตรงกับสินค้าจริง บันทึกการรับเข้า-เบิกจ่ายพร้อมชื่อผู้ทำรายการ
              สแกน Barcode และ QR Code ผ่านกล้องหรือเครื่องสแกนได้ทันที
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-white border border-slate-200 rounded-xl p-4">
                <PackageCheck className="w-5 h-5 text-blue-700 mb-2" />
                <h3 className="text-sm font-semibold text-slate-900 mb-1">
                  อัปเดตยอดคงเหลือ Real-time
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  เบิกจ่ายหรือรับเข้าจากเครื่องใด พนักงานทุกเครื่องเห็นยอดล่าสุดพร้อมกันทันที
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-4">
                <Barcode className="w-5 h-5 text-blue-700 mb-2" />
                <h3 className="text-sm font-semibold text-slate-900 mb-1">
                  สแกน Barcode และ QR Code
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  รองรับกล้องมือถือ เว็บแคม และเครื่องยิงบาร์โค้ด USB เพื่อค้นหาและตัดสต็อกเร็วขึ้น
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-4">
                <BellRing className="w-5 h-5 text-amber-600 mb-2" />
                <h3 className="text-sm font-semibold text-slate-900 mb-1">
                  แจ้งเตือนสินค้าใกล้หมดล่วงหน้า
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  คำนวณจุดสั่งซื้ออัตโนมัติและสรุปรายการสั่งซื้อแยกตามซัพพลายเออร์
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-4">
                <History className="w-5 h-5 text-emerald-600 mb-2" />
                <h3 className="text-sm font-semibold text-slate-900 mb-1">
                  ประวัติรับเข้า-เบิกจ่ายครบถ้วน
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  บันทึกวันเวลา เลขอ้างอิง ยอดก่อน-หลัง และชื่อพนักงานที่ดำเนินการทุกรายการ
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 flex items-center">
            <div className="w-full bg-white border border-slate-200 rounded-2xl p-8">
              <h2 className="text-xl font-bold text-slate-900 mb-2">
                เข้าสู่ระบบพนักงานร้านค้า
              </h2>
              <p className="text-sm text-slate-600 mb-6 leading-relaxed">
                ลงชื่อเข้าใช้ด้วยบัญชี Google เพื่อสร้างคลังสินค้าของร้าน หรือเข้าร่วมคลังสินค้าด้วยรหัสเชิญจากผู้จัดการร้าน
              </p>

              {authError && (
                <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                  {authError}
                </div>
              )}

              <button
                type="button"
                onClick={handleLogin}
                disabled={signingIn}
                className="w-full flex items-center justify-center gap-3 px-5 py-3 bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer"
              >
                <span>{signingIn ? 'กำลังเชื่อมต่อ...' : 'เข้าสู่ระบบด้วย Google'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <div className="mt-6 pt-5 border-t border-slate-100 text-xs text-slate-500 space-y-1.5">
                <p>• รองรับการใช้งานพร้อมกันหลายเครื่องแบบ Real-time</p>
                <p>• ส่งออกรายงานสต็อกและใบสั่งซื้อเป็นไฟล์ CSV ได้ทันที</p>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

export function StoreOnboarding() {
  const { user, signOutUser } = useInventory();
  const [storeName, setStoreName] = useState('');
  const [branchCode, setBranchCode] = useState('MAIN-01');
  const [inviteCode, setInviteCode] = useState('');
  const [submitting, setSubmitting] = useState<'create' | 'join' | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!user) return null;

  const handleCreateStore = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting('create');
    try {
      await createStoreWorkspace(user, storeName, branchCode);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถสร้างคลังสินค้าได้');
    } finally {
      setSubmitting(null);
    }
  };

  const handleJoinStore = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting('join');
    try {
      await joinStoreByInviteCode(user, inviteCode);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถเข้าร่วมคลังสินค้าได้');
    } finally {
      setSubmitting(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between gap-6">
          <span className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
            StockFlow
          </span>
          <div className="flex items-center gap-4">
            <span className="text-sm text-slate-600 truncate max-w-[200px]">
              {user.displayName || user.email}
            </span>
            <button
              type="button"
              onClick={signOutUser}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 border border-slate-200 rounded-lg bg-white hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              ออกจากระบบ
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-6 py-12">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-slate-900 mb-2">
            เริ่มต้นใช้งานคลังสินค้าร้านค้า
          </h1>
          <p className="text-sm text-slate-600">
            เลือกรูปแบบการเริ่มต้น: สร้างคลังสินค้าใหม่สำหรับร้านของคุณ หรือกรอกรหัสเชิญเพื่อเข้าร่วมคลังสินค้าที่มีอยู่แล้ว
          </p>
        </div>

        {errorMsg && (
          <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
            {errorMsg}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <form
            onSubmit={handleCreateStore}
            className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between"
          >
            <div>
              <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center mb-4">
                <Building2 className="w-5 h-5" />
              </div>
              <h2 className="text-lg font-semibold text-slate-900 mb-1">
                สร้างคลังสินค้าใหม่
              </h2>
              <p className="text-xs text-slate-600 mb-5 leading-relaxed">
                สำหรับเจ้าของร้านหรือผู้จัดการสาขา เพื่อสร้างฐานข้อมูลสินค้าและรับรหัสเชิญให้พนักงานคนอื่นเข้าร่วม
              </p>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    ชื่อร้านค้า / ชื่อคลังสินค้า
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={storeName}
                    onChange={(e) => setStoreName(e.target.value)}
                    placeholder="เช่น ร้านค้าปลีกสุขใจ สาขา 1"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    รหัสสาขา
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={40}
                    value={branchCode}
                    onChange={(e) => setBranchCode(e.target.value)}
                    placeholder="MAIN-01"
                    className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting !== null}
              className="mt-6 w-full px-4 py-2.5 bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
            >
              {submitting === 'create' ? 'กำลังสร้างคลังสินค้า...' : 'สร้างคลังสินค้า'}
            </button>
          </form>

          <form
            onSubmit={handleJoinStore}
            className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between"
          >
            <div>
              <div className="w-10 h-10 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center mb-4">
                <Users className="w-5 h-5" />
              </div>
              <h2 className="text-lg font-semibold text-slate-900 mb-1">
                เข้าร่วมคลังสินค้าที่มีอยู่
              </h2>
              <p className="text-xs text-slate-600 mb-5 leading-relaxed">
                สำหรับพนักงานหน้าร้านหรือพนักงานคลังสินค้า กรอกรหัสเชิญ 8 หลักที่ได้รับจากผู้ดูแลร้านเพื่อเชื่อมข้อมูลแบบ Real-time
              </p>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  รหัสเชิญคลังสินค้า (Invite Code)
                </label>
                <input
                  type="text"
                  required
                  maxLength={32}
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                  placeholder="เช่น SF4K9X2B"
                  className="w-full px-3.5 py-2.5 text-sm font-mono uppercase tracking-wider border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting !== null}
              className="mt-6 w-full px-4 py-2.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
            >
              {submitting === 'join' ? 'กำลังเชื่อมต่อคลังสินค้า...' : 'เข้าร่วมคลังสินค้า'}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
