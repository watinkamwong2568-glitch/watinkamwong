import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { User as SupabaseUser } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import {
  ensureUserProfile,
  isSchemaMissingError,
  mapMemberRow,
  mapMovementRow,
  mapProductRow,
  mapStoreRow,
} from '../lib/inventoryService';
import type {
  AppUser,
  Product,
  StockMovement,
  Store,
  StoreMember,
  UserProfile,
} from '../types/inventory';

interface InventoryContextValue {
  authReady: boolean;
  user: AppUser | null;
  userProfile: UserProfile | null;
  activeStoreId: string | null;
  store: Store | null;
  members: StoreMember[];
  currentMember: StoreMember | null;
  products: Product[];
  movements: StockMovement[];
  loadingWorkspace: boolean;
  schemaMissing: boolean;
  authError: string | null;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (email: string, password: string, displayName: string) => Promise<{ needsConfirmation: boolean }>;
  signOutUser: () => Promise<void>;
  refreshWorkspace: () => Promise<void>;
}

const InventoryContext = createContext<InventoryContextValue | null>(null);

function toAppUser(su: SupabaseUser | null): AppUser | null {
  if (!su) return null;
  const meta = su.user_metadata as { display_name?: string; full_name?: string } | undefined;
  return {
    id: su.id,
    email: su.email || '',
    displayName: meta?.display_name || meta?.full_name || su.email?.split('@')[0] || 'พนักงาน',
  };
}

export function InventoryProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<AppUser | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [store, setStore] = useState<Store | null>(null);
  const [members, setMembers] = useState<StoreMember[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);
  const [schemaMissing, setSchemaMissing] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const loadProfileForUser = useCallback(async (appUser: AppUser) => {
    setLoadingWorkspace(true);
    try {
      const profile = await ensureUserProfile(appUser);
      setSchemaMissing(false);
      setUserProfile(profile);
    } catch (err) {
      if (isSchemaMissingError(err)) {
        setSchemaMissing(true);
      } else {
        console.error(err);
        setAuthError('ไม่สามารถโหลดข้อมูลบัญชีผู้ใช้ได้');
      }
    } finally {
      setLoadingWorkspace(false);
    }
  }, []);

  // 1. Supabase Auth session bootstrap & listener
  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      const appUser = toAppUser(data.session?.user ?? null);
      setUser(appUser);
      setAuthReady(true);
      if (appUser) {
        void loadProfileForUser(appUser);
      }
    });

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      const appUser = toAppUser(session?.user ?? null);
      setUser(appUser);
      setAuthError(null);
      if (appUser) {
        void loadProfileForUser(appUser);
      } else {
        setUserProfile(null);
        setStore(null);
        setMembers([]);
        setProducts([]);
        setMovements([]);
        setSchemaMissing(false);
      }
      setAuthReady(true);
    });

    return () => {
      mounted = false;
      authListener.subscription.unsubscribe();
    };
  }, [loadProfileForUser]);

  const activeStoreId = userProfile?.activeStoreId ?? null;

  const fetchStoreData = useCallback(async (storeId: string) => {
    setLoadingWorkspace(true);
    try {
      const [storeRes, membersRes, productsRes, movementsRes] = await Promise.all([
        supabase.from('stores').select('*').eq('id', storeId).maybeSingle(),
        supabase.from('store_members').select('*').eq('store_id', storeId),
        supabase
          .from('products')
          .select('*')
          .eq('store_id', storeId)
          .order('name', { ascending: true })
          .limit(500),
        supabase
          .from('stock_movements')
          .select('*')
          .eq('store_id', storeId)
          .order('created_at', { ascending: false })
          .limit(200),
      ]);

      if (storeRes.error) throw storeRes.error;
      if (membersRes.error) throw membersRes.error;
      if (productsRes.error) throw productsRes.error;
      if (movementsRes.error) throw movementsRes.error;

      setStore(storeRes.data ? mapStoreRow(storeRes.data) : null);
      setMembers((membersRes.data ?? []).map(mapMemberRow));
      setProducts((productsRes.data ?? []).map(mapProductRow));
      setMovements((movementsRes.data ?? []).map(mapMovementRow));
      setSchemaMissing(false);
    } catch (err) {
      if (isSchemaMissingError(err)) {
        setSchemaMissing(true);
      } else {
        console.error('Supabase fetchStoreData error:', err);
      }
    } finally {
      setLoadingWorkspace(false);
    }
  }, []);

  // 2. Real-time Supabase Postgres Changes subscription for active store
  useEffect(() => {
    if (!authReady || !user || !activeStoreId) {
      setStore(null);
      setMembers([]);
      setProducts([]);
      setMovements([]);
      return;
    }

    void fetchStoreData(activeStoreId);

    const channel = supabase
      .channel(`store-sync-${activeStoreId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'products',
          filter: `store_id=eq.${activeStoreId}`,
        },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const incoming = mapProductRow(payload.new);
            setProducts((prev) => {
              if (prev.some((p) => p.id === incoming.id)) return prev;
              return [...prev, incoming].sort((a, b) => a.name.localeCompare(b.name, 'th'));
            });
          } else if (payload.eventType === 'UPDATE') {
            const updated = mapProductRow(payload.new);
            setProducts((prev) =>
              prev
                .map((p) => (p.id === updated.id ? updated : p))
                .sort((a, b) => a.name.localeCompare(b.name, 'th'))
            );
          } else if (payload.eventType === 'DELETE') {
            const oldId = String(payload.old.id ?? '');
            setProducts((prev) => prev.filter((p) => p.id !== oldId));
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'stock_movements',
          filter: `store_id=eq.${activeStoreId}`,
        },
        (payload) => {
          const incoming = mapMovementRow(payload.new);
          setMovements((prev) => {
            if (prev.some((m) => m.id === incoming.id)) return prev;
            return [incoming, ...prev].slice(0, 200);
          });
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'store_members',
          filter: `store_id=eq.${activeStoreId}`,
        },
        () => {
          void supabase
            .from('store_members')
            .select('*')
            .eq('store_id', activeStoreId)
            .then(({ data }) => {
              if (data) setMembers(data.map(mapMemberRow));
            });
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'stores',
          filter: `id=eq.${activeStoreId}`,
        },
        (payload) => {
          setStore(mapStoreRow(payload.new));
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [authReady, user, activeStoreId, fetchStoreData]);

  // Listen to profile changes (e.g. active_store_id update)
  const refreshWorkspace = useCallback(async () => {
    if (!user) return;
    await loadProfileForUser(user);
  }, [user, loadProfileForUser]);

  const currentMember = useMemo(
    () => members.find((m) => m.uid === user?.id) ?? null,
    [members, user?.id]
  );

  const signInWithEmail = async (email: string, password: string) => {
    setAuthError(null);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      if (error.message.includes('Invalid login credentials')) {
        throw new Error('อีเมลหรือรหัสผ่านไม่ถูกต้อง');
      }
      if (error.message.includes('Email not confirmed')) {
        throw new Error('กรุณายืนยันอีเมลจากกล่องจดหมายก่อนเข้าสู่ระบบ');
      }
      throw new Error(error.message);
    }
  };

  const signUpWithEmail = async (email: string, password: string, displayName: string) => {
    setAuthError(null);
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { display_name: displayName.trim() },
      },
    });
    if (error) {
      throw new Error(error.message);
    }
    return { needsConfirmation: !data.session };
  };

  const signOutUser = async () => {
    await supabase.auth.signOut();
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
        schemaMissing,
        authError,
        signInWithEmail,
        signUpWithEmail,
        signOutUser,
        refreshWorkspace,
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
