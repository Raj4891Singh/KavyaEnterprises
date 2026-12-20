import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';
import {
  checkAdminStatus,
  fetchUserProfile,
  upsertOwnUserProfile,
} from '../lib/firestoreService';
import { UserProfile } from '../types';

export type PortalRole = 'customer' | 'admin';

const PORTAL_STORAGE_KEY = 'ke_portal_role';

function readStoredPortalRole(): PortalRole | null {
  try {
    const val = sessionStorage.getItem(PORTAL_STORAGE_KEY);
    return val === 'admin' || val === 'customer' ? val : null;
  } catch {
    return null;
  }
}

function writeStoredPortalRole(role: PortalRole | null) {
  try {
    if (role) {
      sessionStorage.setItem(PORTAL_STORAGE_KEY, role);
    } else {
      sessionStorage.removeItem(PORTAL_STORAGE_KEY);
    }
  } catch {
    // ignore storage restrictions
  }
}

interface AuthContextValue {
  user: User | null;
  userProfile: UserProfile | null;
  authReady: boolean;
  isAdmin: boolean;
  isAdminSession: boolean;
  portalRole: PortalRole | null;
  isApprovedWholesale: boolean;
  enterCustomerPortal: () => void;
  enterAdminPortal: () => boolean;
  signInWithGoogle: (portal?: PortalRole) => Promise<void>;
  loginWithEmail: (email: string, password: string, portal?: PortalRole) => Promise<void>;
  registerWithEmail: (params: {
    email: string;
    password: string;
    displayName: string;
    phone: string;
    businessName: string;
    city: string;
    requestWholesale: boolean;
  }) => Promise<{ needsVerification: boolean }>;
  sendResetPassword: (email: string) => Promise<void>;
  resendVerification: () => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [portalRole, setPortalRoleState] = useState<PortalRole | null>(() => readStoredPortalRole());

  const setPortalRole = useCallback((role: PortalRole | null) => {
    setPortalRoleState(role);
    writeStoredPortalRole(role);
  }, []);

  const loadAccountState = useCallback(
    async (firebaseUser: User | null): Promise<boolean> => {
      if (!firebaseUser) {
        setUserProfile(null);
        setIsAdmin(false);
        return false;
      }

      const adminFlag = await checkAdminStatus(
        firebaseUser.uid,
        firebaseUser.email,
        firebaseUser.emailVerified,
      );
      setIsAdmin(adminFlag);

      if (firebaseUser.emailVerified) {
        let profile = await fetchUserProfile(firebaseUser.uid);
        if (!profile) {
          let pending: {
            displayName?: string;
            phone?: string;
            businessName?: string;
            city?: string;
            requestWholesale?: boolean;
          } | null = null;
          try {
            const raw = sessionStorage.getItem(`ke_pending_reg_${firebaseUser.uid}`);
            if (raw) {
              pending = JSON.parse(raw);
              sessionStorage.removeItem(`ke_pending_reg_${firebaseUser.uid}`);
            }
          } catch {
            // ignore storage errors
          }

          profile = await upsertOwnUserProfile(
            firebaseUser.uid,
            {
              displayName:
                pending?.displayName ||
                firebaseUser.displayName ||
                firebaseUser.email?.split('@')[0] ||
                'Buyer',
              email: firebaseUser.email || '',
              phone: pending?.phone || '',
              businessName: pending?.businessName || '',
              city: pending?.city || '',
              address: '',
              gstNumber: '',
              businessType: 'Retailer',
              requestWholesale: Boolean(pending?.requestWholesale),
            },
            null,
          );
        }
        setUserProfile(profile);
      } else {
        setUserProfile(null);
      }

      return adminFlag;
    },
    [],
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      try {
        const adminFlag = await loadAccountState(firebaseUser);
        if (!firebaseUser) {
          setPortalRole(null);
        } else if (!adminFlag && readStoredPortalRole() === 'admin') {
          setPortalRole('customer');
        }
      } catch (err) {
        console.error('Error loading user profile:', err);
      } finally {
        setAuthReady(true);
      }
    });
    return unsubscribe;
  }, [loadAccountState, setPortalRole]);

  const enterCustomerPortal = useCallback(() => {
    setPortalRole('customer');
  }, [setPortalRole]);

  const enterAdminPortal = useCallback(() => {
    if (!user || !user.emailVerified || !isAdmin) {
      return false;
    }
    setPortalRole('admin');
    return true;
  }, [isAdmin, setPortalRole, user]);

  const signInWithGoogle = useCallback(
    async (portal: PortalRole = 'customer') => {
      const cred = await signInWithPopup(auth, googleProvider);
      const adminFlag = await loadAccountState(cred.user);
      if (portal === 'admin') {
        if (!adminFlag) {
          await signOut(auth);
          setUserProfile(null);
          setIsAdmin(false);
          setPortalRole(null);
          throw new Error(
            'This Google account is a customer account and cannot manage Kavya Enterprises products. Please use Customer Login instead.',
          );
        }
        setPortalRole('admin');
      } else {
        setPortalRole('customer');
      }
    },
    [loadAccountState, setPortalRole],
  );

  const loginWithEmail = useCallback(
    async (email: string, password: string, portal: PortalRole = 'customer') => {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      const adminFlag = await loadAccountState(cred.user);
      if (portal === 'admin') {
        if (!cred.user.emailVerified) {
          await signOut(auth);
          setUserProfile(null);
          setIsAdmin(false);
          setPortalRole(null);
          throw new Error('Please verify your admin email address before entering the Admin Console.');
        }
        if (!adminFlag) {
          await signOut(auth);
          setUserProfile(null);
          setIsAdmin(false);
          setPortalRole(null);
          throw new Error(
            'Customer accounts cannot sign in to Admin Login or manage Kavya Enterprises products. Please use Customer Login.',
          );
        }
        setPortalRole('admin');
      } else {
        setPortalRole('customer');
      }
    },
    [loadAccountState, setPortalRole],
  );

  const registerWithEmail = useCallback(
    async (params: {
      email: string;
      password: string;
      displayName: string;
      phone: string;
      businessName: string;
      city: string;
      requestWholesale: boolean;
    }) => {
      const cred = await createUserWithEmailAndPassword(auth, params.email.trim(), params.password);
      await updateProfile(cred.user, { displayName: params.displayName.trim() });
      setPortalRole('customer');
      if (!cred.user.emailVerified) {
        try {
          sessionStorage.setItem(
            `ke_pending_reg_${cred.user.uid}`,
            JSON.stringify({
              displayName: params.displayName.trim(),
              phone: params.phone.trim(),
              businessName: params.businessName.trim(),
              city: params.city.trim(),
              requestWholesale: params.requestWholesale,
            }),
          );
        } catch {
          // ignore storage errors
        }
        await sendEmailVerification(cred.user);
        return { needsVerification: true };
      }
      await upsertOwnUserProfile(
        cred.user.uid,
        {
          displayName: params.displayName,
          email: params.email,
          phone: params.phone,
          businessName: params.businessName,
          city: params.city,
          address: '',
          gstNumber: '',
          businessType: 'Retailer',
          requestWholesale: params.requestWholesale,
        },
        null,
      );
      await loadAccountState(cred.user);
      return { needsVerification: false };
    },
    [loadAccountState, setPortalRole],
  );

  const sendResetPassword = useCallback(async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  }, []);

  const resendVerification = useCallback(async () => {
    if (auth.currentUser && !auth.currentUser.emailVerified) {
      await sendEmailVerification(auth.currentUser);
    }
  }, []);

  const logout = useCallback(async () => {
    await signOut(auth);
    setUserProfile(null);
    setIsAdmin(false);
    setPortalRole(null);
  }, [setPortalRole]);

  const refreshProfile = useCallback(async () => {
    await loadAccountState(auth.currentUser);
  }, [loadAccountState]);

  const isAdminSession = Boolean(
    user && user.emailVerified && isAdmin && portalRole === 'admin',
  );

  const isApprovedWholesale = Boolean(
    userProfile &&
      userProfile.role === 'wholesale' &&
      userProfile.wholesaleStatus === 'approved' &&
      userProfile.accountStatus === 'active',
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        userProfile,
        authReady,
        isAdmin,
        isAdminSession,
        portalRole,
        isApprovedWholesale,
        enterCustomerPortal,
        enterAdminPortal,
        signInWithGoogle,
        loginWithEmail,
        registerWithEmail,
        sendResetPassword,
        resendVerification,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
