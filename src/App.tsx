import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Boxes,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  PackagePlus,
  QrCode,
  Users,
  X,
} from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { InventoryProvider, useInventory } from './contexts/InventoryContext';
import { AuthScreen, SchemaSetupScreen, StoreOnboarding } from './components/AuthAndOnboarding';
import { OverviewView } from './components/OverviewView';
import { ProductsView } from './components/ProductsView';
import { ScannerView } from './components/ScannerView';
import { ReorderView } from './components/ReorderView';
import { MovementsView } from './components/MovementsView';
import { TeamWorkspaceView } from './components/TeamWorkspaceView';
import { ProductModal } from './components/ProductModal';
import { StockOperationModal } from './components/StockOperationModal';
import { BarcodeLabelModal } from './components/BarcodeLabelModal';
import { formatNumber, getStockStatus, type Product } from './types/inventory';

type NavTab = 'overview' | 'products' | 'scanner' | 'reorder' | 'movements' | 'team';

const TAB_TITLES: Record<NavTab, string> = {
  overview: 'ภาพรวมคลังสินค้า',
  products: 'รายการสินค้าคงเหลือ',
  scanner: 'สแกน Barcode / QR Code',
  reorder: 'แจ้งเตือนสินค้าใกล้หมดและสั่งซื้อ',
  movements: 'ประวัติรับเข้าและเบิกจ่ายสินค้า',
  team: 'ทีมงานและรหัสเชิญสาขา',
};

function WorkspaceShell() {
  const {
    authReady,
    user,
    activeStoreId,
    store,
    currentMember,
    products,
    schemaMissing,
    signOutUser,
  } = useInventory();

  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Modals
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [prefillBarcode, setPrefillBarcode] = useState<string | undefined>(undefined);

  const [stockOpTarget, setStockOpTarget] = useState<{
    product: Product;
    mode: 'IN' | 'OUT' | 'ADJUST';
    allowSelect?: boolean;
  } | null>(null);

  const [labelProduct, setLabelProduct] = useState<Product | null>(null);

  // Toast feedback
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  const lowStockCount = useMemo(
    () => products.filter((p) => getStockStatus(p) !== 'normal').length,
    [products]
  );

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center">
        <p className="text-sm text-slate-500">กำลังตรวจสอบสถานะการเข้าสู่ระบบ...</p>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  if (schemaMissing) {
    return <SchemaSetupScreen />;
  }

  if (!activeStoreId) {
    return <StoreOnboarding />;
  }

  const navItems: { key: NavTab; label: string; icon: React.ReactNode; count?: number }[] = [
    { key: 'overview', label: 'ภาพรวมสต็อก', icon: <LayoutDashboard className="w-4 h-4" /> },
    {
      key: 'products',
      label: 'รายการสินค้า',
      icon: <Boxes className="w-4 h-4" />,
      count: products.length,
    },
    { key: 'scanner', label: 'สแกน Barcode / QR', icon: <QrCode className="w-4 h-4" /> },
    {
      key: 'reorder',
      label: 'แจ้งเตือนสั่งซื้อ',
      icon: <AlertTriangle className="w-4 h-4" />,
      count: lowStockCount > 0 ? lowStockCount : undefined,
    },
    {
      key: 'movements',
      label: 'ประวัติรับเข้า-เบิกจ่าย',
      icon: <History className="w-4 h-4" />,
    },
    { key: 'team', label: 'ทีมงานและรหัสเชิญ', icon: <Users className="w-4 h-4" /> },
  ];

  const handleOpenAddProduct = (barcode?: string) => {
    setEditingProduct(null);
    setPrefillBarcode(barcode);
    setProductModalOpen(true);
  };

  const handleSelectTab = (tab: NavTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white border-r border-slate-200">
        <div className="h-16 px-5 border-b border-slate-200 flex items-center justify-between">
          <span className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
            StockFlow
          </span>
        </div>

        <div className="px-4 py-3 border-b border-slate-100">
          <p className="text-xs font-semibold text-slate-900 truncate">
            {store?.name || 'กำลังโหลดคลังสินค้า...'}
          </p>
          <p className="text-[11px] font-mono text-slate-500 mt-0.5">
            สาขา {store?.branchCode || '-'} · เชิญ {store?.inviteCode || '-'}
          </p>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => handleSelectTab(item.key)}
                className={`w-full flex items-center justify-between px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-blue-50 text-blue-700 font-semibold'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0 truncate">
                  {item.icon}
                  <span className="truncate">{item.label}</span>
                </span>
                {item.count !== undefined && (
                  <span
                    className={`text-xs font-mono tabular-nums ${
                      item.key === 'reorder'
                        ? 'text-amber-600 font-bold'
                        : active
                          ? 'text-blue-700'
                          : 'text-slate-400'
                    }`}
                  >
                    {formatNumber(item.count)}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200">
          <div className="mb-3">
            <p className="text-xs font-semibold text-slate-900 truncate">
              {currentMember?.displayName || user.displayName || 'พนักงาน'}
            </p>
            <p className="text-[11px] text-slate-500 truncate">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={signOutUser}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            ออกจากระบบ
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-white h-full flex flex-col border-r border-slate-200 z-10">
            <div className="h-14 px-4 border-b border-slate-200 flex items-center justify-between">
              <span className="text-base font-bold text-slate-900">StockFlow</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="px-4 py-3 border-b border-slate-100">
              <p className="text-xs font-semibold text-slate-900 truncate">{store?.name}</p>
              <p className="text-[11px] font-mono text-slate-500">
                สาขา {store?.branchCode}
              </p>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {navItems.map((item) => {
                const active = activeTab === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => handleSelectTab(item.key)}
                    className={`w-full flex items-center justify-between px-3 py-2.5 text-sm font-medium rounded-lg ${
                      active ? 'bg-blue-50 text-blue-700 font-semibold' : 'text-slate-700'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      {item.icon}
                      <span>{item.label}</span>
                    </span>
                    {item.count !== undefined && (
                      <span className="text-xs font-mono tabular-nums">{item.count}</span>
                    )}
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-200">
              <button
                type="button"
                onClick={signOutUser}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg"
              >
                <LogOut className="w-3.5 h-3.5" />
                ออกจากระบบ
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg"
              aria-label="เปิดเมนู"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 hidden sm:inline whitespace-nowrap">
                {store?.name || 'คลังสินค้า'}
              </span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <h1 className="font-semibold text-slate-900 truncate">
                {TAB_TITLES[activeTab]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => handleSelectTab('scanner')}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <QrCode className="w-3.5 h-3.5" />
              สแกนบาร์โค้ด
            </button>
            {products.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  setStockOpTarget({ product: products[0], mode: 'IN', allowSelect: true })
                }
                className="hidden md:inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
                รับเข้า / เบิกจ่ายด่วน
              </button>
            )}
            <button
              type="button"
              onClick={() => handleOpenAddProduct()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <PackagePlus className="w-3.5 h-3.5" />
              เพิ่มสินค้า
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          {activeTab === 'overview' && (
            <OverviewView
              onNavigate={(tab) => handleSelectTab(tab)}
              onQuickStockOp={(product, mode) => setStockOpTarget({ product, mode })}
              onOpenAddProduct={() => handleOpenAddProduct()}
              onToast={showToast}
            />
          )}

          {activeTab === 'products' && (
            <ProductsView
              onAddProduct={() => handleOpenAddProduct()}
              onEditProduct={(product) => {
                setEditingProduct(product);
                setPrefillBarcode(undefined);
                setProductModalOpen(true);
              }}
              onQuickStockOp={(product, mode) => setStockOpTarget({ product, mode })}
              onShowLabel={(product) => setLabelProduct(product)}
              onToast={showToast}
            />
          )}

          {activeTab === 'scanner' && (
            <ScannerView
              onCreateProductWithBarcode={(barcode) => handleOpenAddProduct(barcode)}
              onShowLabel={(product) => setLabelProduct(product)}
              onToast={showToast}
            />
          )}

          {activeTab === 'reorder' && (
            <ReorderView
              onQuickRestock={(product) => setStockOpTarget({ product, mode: 'IN' })}
              onToast={showToast}
            />
          )}

          {activeTab === 'movements' && <MovementsView onToast={showToast} />}

          {activeTab === 'team' && <TeamWorkspaceView onToast={showToast} />}
        </main>
      </div>

      {/* Modals */}
      <ProductModal
        open={productModalOpen}
        editingProduct={editingProduct}
        initialBarcode={prefillBarcode}
        onClose={() => setProductModalOpen(false)}
        onSaved={showToast}
      />

      <StockOperationModal
        product={stockOpTarget?.product ?? null}
        initialMode={stockOpTarget?.mode}
        allowProductSelect={Boolean(stockOpTarget?.allowSelect)}
        onClose={() => setStockOpTarget(null)}
        onSuccess={showToast}
      />

      <BarcodeLabelModal
        product={labelProduct}
        onClose={() => setLabelProduct(null)}
      />

      {/* Live Feedback Toast */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white px-4 py-3 rounded-xl shadow-lg text-xs font-medium max-w-sm">
          {toastMessage}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <InventoryProvider>
        <WorkspaceShell />
      </InventoryProvider>
    </ErrorBoundary>
  );
}
