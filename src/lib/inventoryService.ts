import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase';
import type {
  MemberRole,
  MovementType,
  Product,
  ProductInput,
  Store,
  UserProfile,
} from '../types/inventory';

function generateId(prefix: string): string {
  const random = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  return `${prefix}-${ts}-${random}`;
}

function generateInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = 'SF';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

export function sanitizeStr(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const userRef = doc(db, 'users', user.uid);
  const path = `users/${user.uid}`;
  try {
    const snap = await getDoc(userRef);
    const displayName = sanitizeStr(user.displayName || user.email?.split('@')[0] || 'พนักงาน', 120);
    const email = sanitizeStr(user.email || '', 254);

    if (!snap.exists()) {
      const payload = {
        uid: user.uid,
        displayName,
        email,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(userRef, payload);
      return {
        uid: user.uid,
        displayName,
        email,
      };
    }

    const data = snap.data() as UserProfile;
    return data;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function createStoreWorkspace(
  user: User,
  storeName: string,
  branchCode: string
): Promise<string> {
  const storeId = generateId('store');
  const inviteCode = generateInviteCode();
  const cleanName = sanitizeStr(storeName, 120);
  const cleanBranch = sanitizeStr(branchCode, 40);
  const displayName = sanitizeStr(user.displayName || user.email?.split('@')[0] || 'ผู้จัดการร้าน', 120);

  if (!cleanName || !cleanBranch) {
    throw new Error('กรุณากรอกชื่อร้านค้าและรหัสสาขาให้ครบถ้วน');
  }

  const batch = writeBatch(db);
  const storeRef = doc(db, 'stores', storeId);
  const memberRef = doc(db, 'stores', storeId, 'members', user.uid);
  const inviteRef = doc(db, 'store_invites', inviteCode);
  const userRef = doc(db, 'users', user.uid);

  batch.set(storeRef, {
    name: cleanName,
    branchCode: cleanBranch,
    ownerId: user.uid,
    inviteCode,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(memberRef, {
    uid: user.uid,
    displayName,
    role: 'owner' as MemberRole,
    joinedAt: serverTimestamp(),
  });

  batch.set(inviteRef, {
    storeId,
    storeName: cleanName,
    createdBy: user.uid,
    active: true,
    createdAt: serverTimestamp(),
  });

  batch.update(userRef, {
    activeStoreId: storeId,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return storeId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `stores/${storeId}`);
  }
}

export async function joinStoreByInviteCode(user: User, rawCode: string): Promise<string> {
  const inviteCode = rawCode.trim().toUpperCase();
  if (!/^[a-zA-Z0-9_-]{4,32}$/.test(inviteCode)) {
    throw new Error('รูปแบบรหัสเชิญไม่ถูกต้อง');
  }

  const inviteRef = doc(db, 'store_invites', inviteCode);
  let storeId = '';

  try {
    const inviteSnap = await getDoc(inviteRef);
    if (!inviteSnap.exists()) {
      throw new Error('ไม่พบรหัสเชิญคลังสินค้านี้ กรุณาตรวจสอบอีกครั้ง');
    }
    const inviteData = inviteSnap.data() as { storeId: string; active: boolean };
    if (!inviteData.active) {
      throw new Error('รหัสเชิญนี้ถูกปิดใช้งานแล้ว');
    }
    storeId = inviteData.storeId;
  } catch (error) {
    if (error instanceof Error && (error.message.includes('ไม่พบรหัสเชิญ') || error.message.includes('ถูกปิดใช้งาน'))) {
      throw error;
    }
    handleFirestoreError(error, OperationType.GET, `store_invites/${inviteCode}`);
  }

  const displayName = sanitizeStr(user.displayName || user.email?.split('@')[0] || 'พนักงาน', 120);
  const memberRef = doc(db, 'stores', storeId, 'members', user.uid);
  const userRef = doc(db, 'users', user.uid);

  try {
    const existingMember = await getDoc(memberRef);
    const batch = writeBatch(db);
    if (!existingMember.exists()) {
      batch.set(memberRef, {
        uid: user.uid,
        displayName,
        role: 'staff' as MemberRole,
        joinedAt: serverTimestamp(),
      });
    }
    batch.update(userRef, {
      activeStoreId: storeId,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return storeId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `stores/${storeId}/members/${user.uid}`);
  }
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
  const batch = writeBatch(db);
  batch.update(doc(db, 'stores', store.id), {
    name: cleanName,
    branchCode: cleanBranch,
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'store_invites', store.inviteCode), {
    storeName: cleanName,
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `stores/${store.id}`);
  }
}

export async function updateMemberRole(
  storeId: string,
  memberId: string,
  role: 'manager' | 'staff',
  displayName: string
): Promise<void> {
  const path = `stores/${storeId}/members/${memberId}`;
  try {
    await updateDoc(doc(db, 'stores', storeId, 'members', memberId), {
      role,
      displayName: sanitizeStr(displayName, 120),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeStoreMember(storeId: string, memberId: string): Promise<void> {
  const path = `stores/${storeId}/members/${memberId}`;
  try {
    await deleteDoc(doc(db, 'stores', storeId, 'members', memberId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createProductWithInitialStock(
  storeId: string,
  user: User,
  staffDisplayName: string,
  input: ProductInput
): Promise<string> {
  const productId = generateId('prod');
  const movementId = generateId('mov');

  const sku = sanitizeStr(input.sku, 64);
  const barcode = sanitizeStr(input.barcode, 128);
  const name = sanitizeStr(input.name, 180);
  const category = sanitizeStr(input.category, 80);
  const unit = sanitizeStr(input.unit, 32);
  const location = sanitizeStr(input.location, 64);
  const supplier = sanitizeStr(input.supplier, 120);
  const quantity = Math.max(0, Number(input.quantity) || 0);
  const minStock = Math.max(0, Number(input.minStock) || 0);
  const costPrice = Math.max(0, Number(input.costPrice) || 0);
  const sellPrice = Math.max(0, Number(input.sellPrice) || 0);

  if (!sku || !barcode || !name || !category || !unit) {
    throw new Error('กรุณากรอกข้อมูลสินค้าที่จำเป็นให้ครบถ้วน');
  }

  const batch = writeBatch(db);
  const productRef = doc(db, 'stores', storeId, 'products', productId);
  const movementRef = doc(db, 'stores', storeId, 'movements', movementId);

  batch.set(productRef, {
    sku,
    barcode,
    name,
    category,
    unit,
    quantity,
    minStock,
    costPrice,
    sellPrice,
    location,
    supplier,
    createdBy: user.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(movementRef, {
    productId,
    productSku: sku,
    productName: name,
    type: 'INITIAL' as MovementType,
    delta: quantity,
    previousQuantity: 0,
    newQuantity: quantity,
    reference: 'INITIAL-STOCK',
    note: 'บันทึกยอดตั้งต้นสินค้าใหม่เข้าระบบ',
    performedByUid: user.uid,
    performedByName: sanitizeStr(staffDisplayName, 120),
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return productId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `stores/${storeId}/products/${productId}`);
  }
}

export async function updateProductMetadata(
  storeId: string,
  productId: string,
  input: Omit<ProductInput, 'quantity'>
): Promise<void> {
  const path = `stores/${storeId}/products/${productId}`;
  try {
    await updateDoc(doc(db, 'stores', storeId, 'products', productId), {
      sku: sanitizeStr(input.sku, 64),
      barcode: sanitizeStr(input.barcode, 128),
      name: sanitizeStr(input.name, 180),
      category: sanitizeStr(input.category, 80),
      unit: sanitizeStr(input.unit, 32),
      minStock: Math.max(0, Number(input.minStock) || 0),
      costPrice: Math.max(0, Number(input.costPrice) || 0),
      sellPrice: Math.max(0, Number(input.sellPrice) || 0),
      location: sanitizeStr(input.location, 64),
      supplier: sanitizeStr(input.supplier, 120),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteProduct(storeId: string, productId: string): Promise<void> {
  const path = `stores/${storeId}/products/${productId}`;
  try {
    await deleteDoc(doc(db, 'stores', storeId, 'products', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function recordStockMovement(params: {
  storeId: string;
  productId: string;
  type: 'IN' | 'OUT' | 'ADJUST';
  amount: number; // For IN/OUT: positive magnitude; For ADJUST: target new quantity
  reference: string;
  note: string;
  user: User;
  staffDisplayName: string;
}): Promise<{ previousQuantity: number; newQuantity: number }> {
  const { storeId, productId, type, amount, reference, note, user, staffDisplayName } = params;
  const productRef = doc(db, 'stores', storeId, 'products', productId);
  const movementId = generateId('mov');
  const movementRef = doc(db, 'stores', storeId, 'movements', movementId);

  try {
    return await runTransaction(db, async (transaction) => {
      const productSnap = await transaction.get(productRef);
      if (!productSnap.exists()) {
        throw new Error('ไม่พบสินค้านี้ในคลังสินค้า');
      }

      const product = productSnap.data() as Product;
      const previousQuantity = Number(product.quantity) || 0;
      let delta = 0;
      let newQuantity = previousQuantity;

      if (type === 'IN') {
        if (amount <= 0) throw new Error('จำนวนรับเข้าต้องมากกว่า 0');
        delta = amount;
        newQuantity = previousQuantity + delta;
      } else if (type === 'OUT') {
        if (amount <= 0) throw new Error('จำนวนเบิกจ่ายต้องมากกว่า 0');
        if (amount > previousQuantity) {
          throw new Error(
            `สต็อกคงเหลือไม่เพียงพอ (คงเหลือ ${previousQuantity} ${product.unit})`
          );
        }
        delta = -amount;
        newQuantity = previousQuantity + delta;
      } else {
        if (amount < 0) throw new Error('จำนวนปรับยอดต้องไม่ติดลบ');
        delta = amount - previousQuantity;
        newQuantity = amount;
      }

      transaction.update(productRef, {
        quantity: newQuantity,
        updatedAt: serverTimestamp(),
      });

      transaction.set(movementRef, {
        productId,
        productSku: product.sku,
        productName: product.name,
        type,
        delta,
        previousQuantity,
        newQuantity,
        reference: sanitizeStr(reference, 100),
        note: sanitizeStr(note, 300),
        performedByUid: user.uid,
        performedByName: sanitizeStr(staffDisplayName, 120),
        createdAt: serverTimestamp(),
      });

      return { previousQuantity, newQuantity };
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('สต็อกคงเหลือไม่เพียงพอ') ||
        error.message.includes('ต้องมากกว่า') ||
        error.message.includes('ต้องไม่ติดลบ') ||
        error.message.includes('ไม่พบสินค้า'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `stores/${storeId}/products/${productId}`);
  }
}

export async function seedSampleRetailInventory(
  storeId: string,
  user: User,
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

  const batch = writeBatch(db);
  for (const item of samples) {
    const productId = generateId('prod');
    const movementId = generateId('mov');
    const productRef = doc(db, 'stores', storeId, 'products', productId);
    const movementRef = doc(db, 'stores', storeId, 'movements', movementId);

    batch.set(productRef, {
      ...item,
      createdBy: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(movementRef, {
      productId,
      productSku: item.sku,
      productName: item.name,
      type: 'INITIAL' as MovementType,
      delta: item.quantity,
      previousQuantity: 0,
      newQuantity: item.quantity,
      reference: 'DEMO-SEED',
      note: 'นำเข้าข้อมูลสินค้าตัวอย่างร้านค้าปลีก',
      performedByUid: user.uid,
      performedByName: sanitizeStr(staffDisplayName, 120),
      createdAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `stores/${storeId}/products`);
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
