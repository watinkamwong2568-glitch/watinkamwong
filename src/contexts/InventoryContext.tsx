import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../lib/firebase';
import { ensureUserProfile } from '../lib/inventoryService';
import type {
  Product,
  StockMovement,
  Store,
  StoreMember,
  UserProfile,
} from '../types/inventory';

interface InventoryContextValue {
  authReady: boolean;
  user: User | null;
  userProfile: UserProfile | null;
  activeStoreId: string | null;
  store: Store | null;
  members: StoreMember[];
  currentMember: StoreMember | null;
  products: Product[];
  movements: StockMovement[];
  loadingWorkspace: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
}

const InventoryContext = createContext<InventoryContextValue | null>(null);

export function InventoryProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [store, setStore] = useState<Store | null>(null);
  const [members, setMembers] = useState<StoreMember[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // 1. Auth state subscription
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthError(null);
      if (firebaseUser) {
        setLoadingWorkspace(true);
        try {
          const profile = await ensureUserProfile(firebaseUser);
          setUserProfile(profile);
        } catch (err) {
          console.error(err);
          setAuthError('ไม่สามารถโหลดข้อมูลบัญชีผู้ใช้ได้');
        } finally {
          setLoadingWorkspace(false);
        }
      } else {
        setUserProfile(null);
        setStore(null);
        setMembers([]);
        setProducts([]);
        setMovements([]);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  // 2. Live listener on user profile (tracks activeStoreId changes immediately)
  const uid = user?.uid ?? null;
  useEffect(() => {
    if (!authReady || !uid) return;
    const userPath = `users/${uid}`;
    const unsubscribe = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) {
          setUserProfile(snap.data() as UserProfile);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, userPath);
      }
    );
    return unsubscribe;
  }, [authReady, uid]);

  const activeStoreId = userProfile?.activeStoreId ?? null;

  // 3. Live listeners on active store, members, products, and movements
  useEffect(() => {
    if (!authReady || !uid || !activeStoreId) {
      setStore(null);
      setMembers([]);
      setProducts([]);
      setMovements([]);
      return;
    }

    setLoadingWorkspace(true);

    const storePath = `stores/${activeStoreId}`;
    const unsubStore = onSnapshot(
      doc(db, 'stores', activeStoreId),
      (snap) => {
        if (snap.exists()) {
          setStore({ id: snap.id, ...(snap.data() as Omit<Store, 'id'>) });
        } else {
          setStore(null);
        }
        setLoadingWorkspace(false);
      },
      (error) => {
        setLoadingWorkspace(false);
        handleFirestoreError(error, OperationType.GET, storePath);
      }
    );

    const membersPath = `stores/${activeStoreId}/members`;
    const membersQuery = query(collection(db, 'stores', activeStoreId, 'members'), limit(50));
    const unsubMembers = onSnapshot(
      membersQuery,
      (snapshot) => {
        const rows = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<StoreMember, 'id'>),
        }));
        setMembers(rows);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, membersPath);
      }
    );

    const productsPath = `stores/${activeStoreId}/products`;
    const productsQuery = query(
      collection(db, 'stores', activeStoreId, 'products'),
      orderBy('name', 'asc'),
      limit(300)
    );
    const unsubProducts = onSnapshot(
      productsQuery,
      (snapshot) => {
        const rows = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Product, 'id'>),
        }));
        setProducts(rows);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, productsPath);
      }
    );

    const movementsPath = `stores/${activeStoreId}/movements`;
    const movementsQuery = query(
      collection(db, 'stores', activeStoreId, 'movements'),
      orderBy('createdAt', 'desc'),
      limit(150)
    );
    const unsubMovements = onSnapshot(
      movementsQuery,
      (snapshot) => {
        const rows = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<StockMovement, 'id'>),
        }));
        setMovements(rows);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, movementsPath);
      }
    );

    return () => {
      unsubStore();
      unsubMembers();
      unsubProducts();
      unsubMovements();
    };
  }, [authReady, uid, activeStoreId]);

  const currentMember = useMemo(
    () => members.find((m) => m.uid === uid) ?? null,
    [members, uid]
  );

  const signInWithGoogle = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'เข้าสู่ระบบไม่สำเร็จ';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError('ไม่สามารถเข้าสู่ระบบด้วย Google ได้ กรุณาลองใหม่อีกครั้ง');
      }
    }
  };

  const signOutUser = async () => {
    await signOut(auth);
  };

  return (
    <InventoryContext.Provider
      value={{
        authReady,
        user,
        userProfile,
        activeStoreId,
        store,
        members,
        currentMember,
        products,
        movements,
        loadingWorkspace,
        authError,
        signInWithGoogle,
        signOutUser,
      }}
    >
      {children}
    </InventoryContext.Provider>
  );
}

export function useInventory() {
  const ctx = useContext(InventoryContext);
  if (!ctx) {
    throw new Error('useInventory must be used within InventoryProvider');
  }
  return ctx;
}
