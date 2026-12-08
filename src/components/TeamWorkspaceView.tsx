import React, { useState } from 'react';
import { Check, Copy, LogIn, ShieldCheck, Trash2, Users } from 'lucide-react';
import { useInventory } from '../contexts/InventoryContext';
import {
  joinStoreByInviteCode,
  removeStoreMember,
  updateMemberRole,
  updateStoreDetails,
} from '../lib/inventoryService';
import type { MemberRole } from '../types/inventory';

interface TeamWorkspaceViewProps {
  onToast: (message: string) => void;
}

const ROLE_LABELS: Record<MemberRole, string> = {
  owner: 'เจ้าของร้าน',
  manager: 'ผู้จัดการคลัง',
  staff: 'พนักงาน',
};

export function TeamWorkspaceView({ onToast }: TeamWorkspaceViewProps) {
  const { store, members, currentMember, user } = useInventory();
  const [copied, setCopied] = useState(false);
  const [storeName, setStoreName] = useState(store?.name || '');
  const [branchCode, setBranchCode] = useState(store?.branchCode || '');
  const [savingStore, setSavingStore] = useState(false);
  const [switchCode, setSwitchCode] = useState('');
  const [joining, setJoining] = useState(false);

  if (!store || !user) return null;

  const isManagerOrOwner =
    currentMember?.role === 'owner' || currentMember?.role === 'manager';

  const handleCopyInvite = async () => {
    await navigator.clipboard.writeText(store.inviteCode);
    setCopied(true);
    onToast(`คัดลอกรหัสเชิญ ${store.inviteCode} แล้ว`);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSaveStore = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingStore(true);
    try {
      await updateStoreDetails(store, storeName, branchCode);
      onToast('บันทึกข้อมูลร้านค้าเรียบร้อยแล้ว');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'ไม่สามารถบันทึกข้อมูลได้');
    } finally {
      setSavingStore(false);
    }
  };

  const handleRoleChange = async (
    memberId: string,
    displayName: string,
    newRole: 'manager' | 'staff'
  ) => {
    try {
      await updateMemberRole(store.id, memberId, newRole, displayName);
      onToast(`อัปเดตสิทธิ์ของ ${displayName} แล้ว`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'ไม่สามารถอัปเดตสิทธิ์ได้');
    }
  };

  const handleRemoveMember = async (memberId: string, displayName: string) => {
    try {
      await removeStoreMember(store.id, memberId);
      onToast(`นำ ${displayName} ออกจากคลังสินค้าแล้ว`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'ไม่สามารถนำสมาชิกออกได้');
    }
  };

  const handleSwitchStore = async (e: React.FormEvent) => {
    e.preventDefault();
    setJoining(true);
    try {
      await joinStoreByInviteCode(user, switchCode);
      setSwitchCode('');
      onToast('สลับคลังสินค้าสำเร็จ');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'ไม่พบรหัสเชิญคลังสินค้านี้');
    } finally {
      setJoining(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Invite & Store Info */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="text-base font-semibold text-slate-900 mb-1">
              รหัสเชิญพนักงานเข้าร่วมคลังสินค้า
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed mb-4">
              ส่งรหัสนี้ให้พนักงานร้านค้ากรอกเมื่อเข้าสู่ระบบครั้งแรก เพื่อให้เห็นจำนวนสินค้าและอัปเดตสต็อกพร้อมกันแบบ Real-time
            </p>

            <div className="flex items-center justify-between gap-3 p-4 bg-slate-50 border border-slate-200 rounded-xl">
              <div>
                <p className="text-[11px] text-slate-500">Invite Code</p>
                <p className="text-xl font-mono font-bold tracking-widest text-slate-900">
                  {store.inviteCode}
                </p>
              </div>
              <button
                type="button"
                onClick={handleCopyInvite}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'คัดลอกแล้ว' : 'คัดลอกรหัส'}
              </button>
            </div>
          </div>

          {isManagerOrOwner && (
            <form
              onSubmit={handleSaveStore}
              className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
            >
              <h3 className="text-sm font-semibold text-slate-900">
                ตั้งค่าข้อมูลร้านค้าและสาขา
              </h3>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  ชื่อร้านค้า
                </label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  รหัสสาขา
                </label>
                <input
                  type="text"
                  required
                  maxLength={40}
                  value={branchCode}
                  onChange={(e) => setBranchCode(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>
              <button
                type="submit"
                disabled={savingStore}
                className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
              >
                {savingStore ? 'กำลังบันทึก...' : 'บันทึกการตั้งค่า'}
              </button>
            </form>
          )}

          <form
            onSubmit={handleSwitchStore}
            className="bg-white border border-slate-200 rounded-xl p-6 space-y-3"
          >
            <h3 className="text-sm font-semibold text-slate-900">
              สลับไปยังคลังสินค้าสาขาอื่น
            </h3>
            <p className="text-xs text-slate-500">
              กรอกรหัสเชิญของสาขาอื่นเพื่อเข้าดูและจัดการสต็อกของสาขานั้น
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                required
                value={switchCode}
                onChange={(e) => setSwitchCode(e.target.value.toUpperCase())}
                placeholder="กรอก Invite Code..."
                className="flex-1 px-3 py-2 text-sm font-mono uppercase border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
              <button
                type="submit"
                disabled={joining}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                เข้าร่วม
              </button>
            </div>
          </form>
        </div>

        {/* Team Members Table */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-slate-600" />
              <h2 className="text-sm font-semibold text-slate-900">
                รายชื่อพนักงานในคลังสินค้า ({members.length} คน)
              </h2>
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {members.map((member) => {
              const isSelf = member.uid === user.uid;
              const joinedText = member.joinedAt
                ? member.joinedAt.toDate().toLocaleDateString('th-TH')
                : '-';
              return (
                <div
                  key={member.id}
                  className="px-6 py-4 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {member.displayName}
                      </p>
                      {isSelf && (
                        <span className="text-xs text-blue-700 font-medium">(คุณ)</span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      เข้าร่วมเมื่อ {joinedText} · บทบาท: {ROLE_LABELS[member.role]}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {member.role === 'owner' ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700">
                        <ShieldCheck className="w-4 h-4" />
                        เจ้าของร้าน
                      </span>
                    ) : isManagerOrOwner && !isSelf ? (
                      <>
                        <select
                          value={member.role}
                          onChange={(e) =>
                            void handleRoleChange(
                              member.id,
                              member.displayName,
                              e.target.value as 'manager' | 'staff'
                            )
                          }
                          className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-700"
                        >
                          <option value="staff">พนักงาน</option>
                          <option value="manager">ผู้จัดการคลัง</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => void handleRemoveMember(member.id, member.displayName)}
                          title="นำออกจากทีม"
                          className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    ) : (
                      <span className="text-xs font-medium text-slate-600">
                        {ROLE_LABELS[member.role]}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
