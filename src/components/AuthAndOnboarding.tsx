import React, { useState } from 'react';
import {
  ArrowRight,
  Barcode,
  BellRing,
  Building2,
  Check,
  Copy,
  Database,
  History,
  LogOut,
  PackageCheck,
  RefreshCw,
  Users,
} from 'lucide-react';
import { useInventory } from '../contexts/InventoryContext';
import { createStoreWorkspace, joinStoreByInviteCode } from '../lib/inventoryService';
import { SUPABASE_PROJECT_URL } from '../lib/supabase';
import schemaSql from '../../supabase/schema.sql?raw';

export function AuthScreen() {
  const { signInWithEmail, signUpWithEmail, authError } = useInventory();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setInfoMessage(null);
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await signInWithEmail(email.trim(), password);
      } else {
        const res = await signUpWithEmail(email.trim(), password, displayName);
        if (res.needsConfirmation) {
          setInfoMessage(
            'สมัครสมาชิกสำเร็จแล้ว กรุณาตรวจสอบอีเมลเพื่อยืนยันบัญชีก่อนเข้าสู่ระบบ'
          );
          setMode('login');
        }
      }
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'ไม่สามารถดำเนินการได้');
    } finally {
      setSubmitting(false);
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
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg mb-6">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setLocalError(null);
                  }}
                  className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                    mode === 'login'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  เข้าสู่ระบบ
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('signup');
                    setLocalError(null);
                  }}
                  className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                    mode === 'signup'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  สมัครพนักงานใหม่
                </button>
              </div>

              <h2 className="text-xl font-bold text-slate-900 mb-1">
                {mode === 'login' ? 'เข้าสู่ระบบพนักงานร้านค้า' : 'สร้างบัญชีพนักงานใหม่'}
              </h2>
              <p className="text-xs text-slate-600 mb-5 leading-relaxed">
                เชื่อมต่อฐานข้อมูล Supabase เพื่อจัดการสต็อกและอัปเดตข้อมูลแบบ Real-time
              </p>

              {(localError || authError) && (
                <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                  {localError || authError}
                </div>
              )}

              {infoMessage && (
                <div className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
                  {infoMessage}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                {mode === 'signup' && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      ชื่อ-นามสกุลพนักงาน
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={120}
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="เช่น สมชาย ใจดี"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    อีเมล
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="staff@yourstore.com"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    รหัสผ่าน {mode === 'signup' && '(อย่างน้อย 6 ตัวอักษร)'}
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full flex items-center justify-center gap-2 px-5 py-3 bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer"
                >
                  <span>
                    {submitting
                      ? 'กำลังดำเนินการ...'
                      : mode === 'login'
                        ? 'เข้าสู่ระบบ'
                        : 'สร้างบัญชีพนักงาน'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

export function SchemaSetupScreen() {
  const { refreshWorkspace, signOutUser } = useInventory();
  const [copied, setCopied] = useState(false);
  const [checking, setChecking] = useState(false);

  const projectRef = SUPABASE_PROJECT_URL.replace('https://', '').split('.')[0];
  const sqlEditorUrl = `https://supabase.com/dashboard/project/${projectRef}/sql/new`;

  const handleCopySql = async () => {
    await navigator.clipboard.writeText(schemaSql);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleRecheck = async () => {
    setChecking(true);
    try {
      await refreshWorkspace();
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between">
          <span className="text-lg font-bold tracking-tight text-slate-900">StockFlow</span>
          <button
            type="button"
            onClick={signOutUser}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            ออกจากระบบ
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-6 py-10 space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900">
                สร้างตารางฐานข้อมูลใน Supabase (ทำครั้งเดียว)
              </h1>
              <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                เชื่อมต่อกับ Supabase สำเร็จแล้ว แต่ยังไม่พบตารางสินค้าและสต็อกในฐานข้อมูล
                กรุณาคัดลอกคำสั่ง SQL ด้านล่างไปวางและกด Run ใน Supabase SQL Editor
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={handleCopySql}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copied ? 'คัดลอก SQL แล้ว' : '1. คัดลอก SQL Script'}
            </button>

            <a
              href={sqlEditorUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors"
            >
              2. เปิด Supabase SQL Editor
            </a>

            <button
              type="button"
              onClick={handleRecheck}
              disabled={checking}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-lg transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${checking ? 'animate-spin' : ''}`} />
              3. ตรวจสอบตารางและเข้าใช้งาน
            </button>
          </div>

          <pre className="bg-slate-900 text-slate-100 text-[11px] font-mono p-4 rounded-xl overflow-x-auto max-h-80 leading-relaxed">
            {schemaSql}
          </pre>
        </div>
      </main>
    </div>
  );
}

export function StoreOnboarding() {
  const { user, refreshWorkspace, signOutUser } = useInventory();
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
      await refreshWorkspace();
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
      await refreshWorkspace();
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
