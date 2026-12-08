import { supabase } from './supabase';
import type {
  AppUser,
  MemberRole,
  Product,
  ProductInput,
  StockMovement,
  Store,
  StoreMember,
  UserProfile,
} from '../types/inventory';

export function sanitizeStr(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

export function isSchemaMissingError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { code?: string; message?: string };
  return (
    e.code === 'PGRST205' ||
    e.code === '42P01' ||
    Boolean(e.message && e.message.includes('schema cache')) ||
    Boolean(e.message && e.message.includes('does not exist'))
  );
}

export function mapProductRow(row: Record<string, unknown>): Product {
  return {
    id: String(row.id),
    sku: String(row.sku ?? ''),
    barcode: String(row.barcode ?? ''),
    name: String(row.name ?? ''),
    category: String(row.category ?? ''),
    unit: String(row.unit ?? ''),
    quantity: Number(row.quantity ?? 0),
    minStock: Number(row.min_stock ?? 0),
    costPrice: Number(row.cost_price ?? 0),
    sellPrice: Number(row.sell_price ?? 0),
    location: String(row.location ?? ''),
    supplier: String(row.supplier ?? ''),
    createdBy: String(row.created_by ?? ''),
    createdAt: row.created_at ? String(row.created_at) : undefined,
    updatedAt: row.updated_at ? String(row.updated_at) : undefined,
  };
}

export function mapMovementRow(row: Record<string, unknown>): StockMovement {
  return {
    id: String(row.id),
    productId: String(row.product_id),
    productSku: String(row.product_sku ?? ''),
    productName: String(row.product_name ?? ''),
    type: (row.type as StockMovement['type']) || 'IN',
    delta: Number(row.delta ?? 0),
    previousQuantity: Number(row.previous_quantity ?? 0),
    newQuantity: Number(row.new_quantity ?? 0),
    reference: String(row.reference ?? ''),
    note: String(row.note ?? ''),
    performedByUid: String(row.performed_by_uid ?? ''),
    performedByName: String(row.performed_by_name ?? ''),
    createdAt: row.created_at ? String(row.created_at) : undefined,
  };
}

export function mapStoreRow(row: Record<string, unknown>): Store {
  return {
    id: String(row.id),
    name: String(row.name ?? ''),
    branchCode: String(row.branch_code ?? ''),
    ownerId: String(row.owner_id ?? ''),
    inviteCode: String(row.invite_code ?? ''),
    createdAt: row.created_at ? String(row.created_at) : undefined,
    updatedAt: row.updated_at ? String(row.updated_at) : undefined,
  };
}

export function mapMemberRow(row: Record<string, unknown>): StoreMember {
  const uid = String(row.user_id ?? '');
  return {
    id: uid,
    uid,
    displayName: String(row.display_name ?? ''),
    role: (row.role as MemberRole) || 'staff',
    joinedAt: row.joined_at ? String(row.joined_at) : undefined,
  };
}

export async function ensureUserProfile(user: AppUser): Promise<UserProfile> {
  const { data: existing, error: selectErr } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle();

  if (selectErr) throw selectErr;

  if (existing) {
    return {
      id: existing.id,
      displayName: existing.display_name,
      email: existing.email,
      activeStoreId: existing.active_store_id,
      createdAt: existing.created_at,
      updatedAt: existing.updated_at,
    };
  }

  const displayName = sanitizeStr(user.displayName || user.email.split('@')[0] || 'พนักงาน', 120);
  const email = sanitizeStr(user.email, 254);

  const { data: inserted, error: insertErr } = await supabase
    .from('profiles')
    .insert({
      id: user.id,
      display_name: displayName,
      email,
    })
    .select()
    .single();

  if (insertErr) throw insertErr;

  return {
    id: inserted.id,
    displayName: inserted.display_name,
    email: inserted.email,
    activeStoreId: inserted.active_store_id,
    createdAt: inserted.created_at,
    updatedAt: inserted.updated_at,
  };
}

export async function createStoreWorkspace(
  user: AppUser,
  storeName: string,
  branchCode: string
): Promise<string> {
  const cleanName = sanitizeStr(storeName, 120);
  const cleanBranch = sanitizeStr(branchCode, 40);
  const displayName = sanitizeStr(user.displayName || user.email.split('@')[0] || 'ผู้จัดการร้าน', 120);

  if (!cleanName || !cleanBranch) {
    throw new Error('กรุณากรอกชื่อร้านค้าและรหัสสาขาให้ครบถ้วน');
  }

  const { data, error } = await supabase.rpc('create_store_workspace', {
    p_name: cleanName,
    p_branch_code: cleanBranch,
    p_display_name: displayName,
  });

  if (error) throw new Error(error.message);
  return String(data);
}

export async function joinStoreByInviteCode(user: AppUser, rawCode: string): Promise<string> {
  const inviteCode = rawCode.trim().toUpperCase();
  if (!/^[a-zA-Z0-9_-]{4,32}$/.test(inviteCode)) {
    throw new Error('รูปแบบรหัสเชิญไม่ถูกต้อง');
  }

  const displayName = sanitizeStr(user.displayName || user.email.split('@')[0] || 'พนักงาน', 120);

  const { data, error } = await supabase.rpc('join_store_by_invite', {
    p_invite_code: inviteCode,
    p_display_name: displayName,
  });

  if (error) throw new Error(error.message);
  return String(data);
}

export async function updateStoreDetails(
  store: Store,
  name: string,
  branchCode: string
): Promise<void> {
  const cleanName = sanitizeStr(name, 120);
  const cleanBranch = sanitizeStr(branchCode, 40);
  if (!cleanName || !cleanBranch) {
    throw new Error('กรุณากรอกข้อมูลร้านค้าให้ครบถ้วน');
  }

  const { error } = await supabase
    .from('stores')
    .update({
      name: cleanName,
      branch_code: cleanBranch,
      updated_at: new Date().toISOString(),
    })
    .eq('id', store.id);

  if (error) throw new Error(error.message);
}

export async function updateMemberRole(
  storeId: string,
  memberId: string,
  role: 'manager' | 'staff',
  displayName: string
): Promise<void> {
  const { error } = await supabase
    .from('store_members')
    .update({
      role,
      display_name: sanitizeStr(displayName, 120),
    })
    .eq('store_id', storeId)
    .eq('user_id', memberId);

  if (error) throw new Error(error.message);
}

export async function removeStoreMember(storeId: string, memberId: string): Promise<void> {
  const { error } = await supabase
    .from('store_members')
    .delete()
    .eq('store_id', storeId)
    .eq('user_id', memberId);

  if (error) throw new Error(error.message);
}

export async function createProductWithInitialStock(
  storeId: string,
  _user: AppUser,
  staffDisplayName: string,
  input: ProductInput
): Promise<string> {
  const sku = sanitizeStr(input.sku, 64);
  const barcode = sanitizeStr(input.barcode, 128);
  const name = sanitizeStr(input.name, 180);
  const category = sanitizeStr(input.category, 80);
  const unit = sanitizeStr(input.unit, 32);

  if (!sku || !barcode || !name || !category || !unit) {
    throw new Error('กรุณากรอกข้อมูลสินค้าที่จำเป็นให้ครบถ้วน');
  }

  const { data, error } = await supabase.rpc('create_product_with_initial_stock', {
    p_store_id: storeId,
    p_sku: sku,
    p_barcode: barcode,
    p_name: name,
    p_category: category,
    p_unit: unit,
    p_quantity: Math.max(0, Number(input.quantity) || 0),
    p_min_stock: Math.max(0, Number(input.minStock) || 0),
    p_cost_price: Math.max(0, Number(input.costPrice) || 0),
    p_sell_price: Math.max(0, Number(input.sellPrice) || 0),
    p_location: sanitizeStr(input.location, 64),
    p_supplier: sanitizeStr(input.supplier, 120),
    p_staff_name: sanitizeStr(staffDisplayName, 120),
  });

  if (error) throw new Error(error.message);
  return String(data);
}

export async function updateProductMetadata(
  storeId: string,
  productId: string,
  input: Omit<ProductInput, 'quantity'>
): Promise<void> {
  const { error } = await supabase
    .from('products')
    .update({
      sku: sanitizeStr(input.sku, 64),
      barcode: sanitizeStr(input.barcode, 128),
      name: sanitizeStr(input.name, 180),
      category: sanitizeStr(input.category, 80),
      unit: sanitizeStr(input.unit, 32),
      min_stock: Math.max(0, Number(input.minStock) || 0),
      cost_price: Math.max(0, Number(input.costPrice) || 0),
      sell_price: Math.max(0, Number(input.sellPrice) || 0),
      location: sanitizeStr(input.location, 64),
      supplier: sanitizeStr(input.supplier, 120),
      updated_at: new Date().toISOString(),
    })
    .eq('id', productId)
    .eq('store_id', storeId);

  if (error) throw new Error(error.message);
}

export async function deleteProduct(storeId: string, productId: string): Promise<void> {
  const { error } = await supabase
    .from('products')
    .delete()
    .eq('id', productId)
    .eq('store_id', storeId);

  if (error) throw new Error(error.message);
}

export async function recordStockMovement(params: {
  storeId: string;
  productId: string;
  type: 'IN' | 'OUT' | 'ADJUST';
  amount: number;
  reference: string;
  note: string;
  user: AppUser;
  staffDisplayName: string;
}): Promise<{ previousQuantity: number; newQuantity: number }> {
  const { storeId, productId, type, amount, reference, note, staffDisplayName } = params;

  const { data, error } = await supabase.rpc('record_stock_movement', {
    p_store_id: storeId,
    p_product_id: productId,
    p_type: type,
    p_amount: amount,
    p_reference: sanitizeStr(reference, 100),
    p_note: sanitizeStr(note, 300),
    p_staff_name: sanitizeStr(staffDisplayName, 120),
  });

  if (error) throw new Error(error.message);

  const res = data as { previousQuantity: number; newQuantity: number };
  return {
    previousQuantity: Number(res.previousQuantity ?? 0),
    newQuantity: Number(res.newQuantity ?? 0),
  };
}

export async function seedSampleRetailInventory(
  storeId: string,
  user: AppUser,
  staffDisplayName: string
): Promise<void> {
  const samples: ProductInput[] = [
    {
      sku: 'DRK-001',
      barcode: '8851959132012',
      name: 'น้ำดื่มบริสุทธิ์ 600 มล. (แพ็ค 12 ขวด)',
      category: 'เครื่องดื่ม',
      unit: 'แพ็ค',
      quantity: 48,
      minStock: 15,
      costPrice: 42,
      sellPrice: 60,
      location: 'A-01',
      supplier: 'บจก. สยามเบฟเวอเรจ',
    },
    {
      sku: 'SNK-014',
      barcode: '8850123456789',
      name: 'มันฝรั่งทอดกรอบ รสดั้งเดิม 75 กรัม',
      category: 'ขนมขบเคี้ยว',
      unit: 'ซอง',
      quantity: 8,
      minStock: 20,
      costPrice: 14,
      sellPrice: 20,
      location: 'B-04',
      supplier: 'บจก. ฟู้ดส์สยาม',
    },
    {
      sku: 'DRY-102',
      barcode: '8852008401122',
      name: 'ข้าวหอมมะลิคัดพิเศษ 5 กก.',
      category: 'ของแห้งและเครื่องปรุง',
      unit: 'ถุง',
      quantity: 22,
      minStock: 10,
      costPrice: 145,
      sellPrice: 189,
      location: 'C-01',
      supplier: 'สหกรณ์โรงสีทุ่งกุลาร้องไห้',
    },
    {
      sku: 'HHD-008',
      barcode: '8850002831105',
      name: 'น้ำยาล้างจานสูตรเข้มข้น 500 มล.',
      category: 'ของใช้ในบ้าน',
      unit: 'ขวด',
      quantity: 0,
      minStock: 12,
      costPrice: 26,
      sellPrice: 39,
      location: 'D-02',
      supplier: 'บมจ. ไทยคลีนซัพพลาย',
    },
    {
      sku: 'COF-021',
      barcode: '8858705600451',
      name: 'กาแฟปรุงสำเร็จ 3in1 (ถุง 27 ซอง)',
      category: 'เครื่องดื่ม',
      unit: 'ถุง',
      quantity: 5,
      minStock: 12,
      costPrice: 92,
      sellPrice: 119,
      location: 'A-03',
      supplier: 'บจก. สยามเบฟเวอเรจ',
    },
    {
      sku: 'PER-033',
      barcode: '8851123210984',
      name: 'กระดาษทิชชู่เช็ดหน้า 150 แผ่น (แพ็ค 4)',
      category: 'ของใช้ส่วนตัว',
      unit: 'แพ็ค',
      quantity: 31,
      minStock: 12,
      costPrice: 54,
      sellPrice: 79,
      location: 'D-05',
      supplier: 'บมจ. ไทยคลีนซัพพลาย',
    },
    {
      sku: 'OIL-009',
      barcode: '8850210001187',
      name: 'น้ำมันพืชถั่วเหลือง 1 ลิตร',
      category: 'ของแห้งและเครื่องปรุง',
      unit: 'ขวด',
      quantity: 7,
      minStock: 18,
      costPrice: 48,
      sellPrice: 62,
      location: 'C-02',
      supplier: 'บจก. เกษตรรุ่งเรือง',
    },
    {
      sku: 'STN-005',
      barcode: '8859123400556',
      name: 'ถ่านอัลคาไลน์ AA (แพ็ค 4 ก้อน)',
      category: 'อุปกรณ์เบ็ดเตล็ด',
      unit: 'แพ็ค',
      quantity: 19,
      minStock: 8,
      costPrice: 45,
      sellPrice: 69,
      location: 'E-01',
      supplier: 'บจก. อิเล็กโทรพาร์ท',
    },
  ];

  for (const item of samples) {
    await createProductWithInitialStock(storeId, user, staffDisplayName, item);
  }
}

export function exportCsvFile(filename: string, headers: string[], rows: (string | number)[][]): void {
  const escapeCell = (cell: string | number) => {
    const str = String(cell ?? '');
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvContent =
    '\uFEFF' +
    [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
