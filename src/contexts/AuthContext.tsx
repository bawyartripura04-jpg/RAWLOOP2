import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  GoogleAuthProvider,
  RecaptchaVerifier,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPhoneNumber,
  signInWithPopup,
  signOut,
  updateProfile,
  type ConfirmationResult,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { clampString, stripUndefined } from '../lib/validation';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  type DriverProfile,
  type UserProfile,
  type UserRole,
} from '../types';

export interface RegistrationDetails {
  fullName: string;
  phone?: string;
  countryCode?: string;
  email: string;
  password: string;
  district: string;
  state: string;
  businessName?: string;
  farmName?: string;
  activeRole?: UserRole;
}

interface RegistrationResult {
  verificationSent: boolean;
}

interface SignInResult {
  verified: boolean;
}

interface AuthContextValue {
  authReady: boolean;
  user: User | null;
  profile: UserProfile | null;
  driverProfile: DriverProfile | null;
  isAdmin: boolean;
  isVerified: boolean;
  needsRoleSelection: boolean;
  unreadNotifications: number;
  clearNeedsRoleSelection: () => void;
  refreshProfile: () => Promise<void>;
  refreshUnreadCount: () => Promise<void>;
  refreshDriverProfile: () => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<SignInResult>;
  registerWithEmail: (details: RegistrationDetails) => Promise<RegistrationResult>;
  resetPassword: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  reloadAuthUser: () => Promise<boolean>;
  sendPhoneOtp: (fullPhone: string, containerId: string) => Promise<ConfirmationResult>;
  verifyPhoneOtp: (confirmation: ConfirmationResult, code: string) => Promise<void>;
  updateActiveRole: (role: UserRole) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const PENDING_PROFILE_PREFIX = 'rawloop_pending_profile_';

type PendingProfileData = Omit<Partial<RegistrationDetails>, 'password'>;

function savePendingProfile(uid: string, details: Partial<RegistrationDetails>): void {
  try {
    const safe: PendingProfileData = {
      fullName: details.fullName,
      phone: details.phone,
      countryCode: details.countryCode,
      email: details.email,
      district: details.district,
      state: details.state,
      businessName: details.businessName,
      farmName: details.farmName,
      activeRole: details.activeRole,
    };
    window.sessionStorage.setItem(`${PENDING_PROFILE_PREFIX}${uid}`, JSON.stringify(safe));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

function loadPendingProfile(uid: string): PendingProfileData | null {
  try {
    const raw = window.sessionStorage.getItem(`${PENDING_PROFILE_PREFIX}${uid}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PendingProfileData;
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

function clearPendingProfile(uid: string): void {
  try {
    window.sessionStorage.removeItem(`${PENDING_PROFILE_PREFIX}${uid}`);
  } catch {
    // Ignore storage errors
  }
}

function checkIsVerified(u: User | null): boolean {
  if (!u) return false;
  if (u.emailVerified) return true;
  return u.providerData.some(
    (p) => p.providerId === 'phone' || p.providerId === 'google.com'
  );
}

async function ensureFreshVerifiedToken(u: User): Promise<void> {
  if (!u.emailVerified) return;
  try {
    const tokenResult = await u.getIdTokenResult();
    if (tokenResult.claims.email_verified !== true) {
      await u.getIdToken(true);
    }
  } catch {
    try {
      await u.getIdToken(true);
    } catch {
      // Ignore transient network errors during token refresh
    }
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isVerified, setIsVerified] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [driverProfile, setDriverProfile] = useState<DriverProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [needsRoleSelection, setNeedsRoleSelection] = useState(false);
  const [unreadNotifications, setUnreadNotifications] = useState(0);

  const fetchAdminStatus = useCallback(async (u: User | null) => {
    if (!u) {
      setIsAdmin(false);
      return;
    }
    if (u.email === BOOTSTRAPPED_ADMIN_EMAIL && u.emailVerified) {
      setIsAdmin(true);
      return;
    }
    try {
      const adminSnap = await getDoc(doc(db, 'admins', u.uid));
      setIsAdmin(adminSnap.exists());
    } catch {
      setIsAdmin(false);
    }
  }, []);

  const refreshUnreadCount = useCallback(async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) {
      setUnreadNotifications(0);
      return;
    }
    try {
      const q = query(
        collection(db, 'notifications'),
        where('userId', '==', uid),
        where('read', '==', false),
        limit(50)
      );
      const snap = await getDocs(q);
      setUnreadNotifications(snap.size);
    } catch {
      // Quietly avoid blocking UI on notification badge lookup
    }
  }, []);

  const refreshDriverProfile = useCallback(async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) {
      setDriverProfile(null);
      return;
    }
    try {
      const snap = await getDoc(doc(db, 'drivers', uid));
      if (snap.exists()) {
        setDriverProfile({ id: snap.id, ...(snap.data() as Omit<DriverProfile, 'id'>) });
      } else {
        setDriverProfile(null);
      }
    } catch {
      setDriverProfile(null);
    }
  }, []);

  const loadOrCreateProfile = useCallback(
    async (u: User, fallbackDetails?: Partial<RegistrationDetails>, isNewUser = false) => {
      const userRef = doc(db, 'users', u.uid);
      try {
        const snap = await getDoc(userRef);
        if (snap.exists()) {
          const data = snap.data() as UserProfile;
          clearPendingProfile(u.uid);
          setProfile(data);
          return data;
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `users/${u.uid}`);
      }

      const pending = loadPendingProfile(u.uid);
      const merged: PendingProfileData = {
        fullName: fallbackDetails?.fullName || pending?.fullName,
        phone: fallbackDetails?.phone || pending?.phone,
        countryCode: fallbackDetails?.countryCode || pending?.countryCode,
        email: fallbackDetails?.email || pending?.email,
        district: fallbackDetails?.district || pending?.district,
        state: fallbackDetails?.state || pending?.state,
        businessName: fallbackDetails?.businessName || pending?.businessName,
        farmName: fallbackDetails?.farmName || pending?.farmName,
        activeRole: fallbackDetails?.activeRole || pending?.activeRole,
      };

      if (!checkIsVerified(u)) {
        // Keep a lightweight in-memory profile until email is verified so security rules aren't violated
        const draft: UserProfile = {
          uid: u.uid,
          fullName: clampString(merged.fullName || u.displayName || 'RawLoop Member', 120),
          email: u.email || merged.email || '',
          phone: merged.phone || u.phoneNumber || '',
          countryCode: merged.countryCode || '+91',
          businessName: merged.businessName || '',
          farmName: merged.farmName || '',
          district: merged.district || 'West Tripura',
          state: merged.state || 'Tripura',
          activeRole: merged.activeRole || 'buyer',
          notificationsEnabled: true,
          suspended: false,
        };
        setProfile(draft);
        return draft;
      }

      const newProfilePayload = stripUndefined({
        uid: u.uid,
        fullName: clampString(
          merged.fullName || u.displayName || u.phoneNumber || 'RawLoop Member',
          120
        ),
        email: u.email ? clampString(u.email, 200) : undefined,
        phone: merged.phone || u.phoneNumber || undefined,
        countryCode: merged.countryCode || '+91',
        businessName: merged.businessName ? clampString(merged.businessName, 120) : undefined,
        farmName: merged.farmName ? clampString(merged.farmName, 120) : undefined,
        district: merged.district || 'West Tripura',
        state: merged.state || 'Tripura',
        photoUrl: u.photoURL ? clampString(u.photoURL, 1000) : undefined,
        activeRole: merged.activeRole || 'buyer',
        notificationsEnabled: true,
        suspended: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      try {
        await setDoc(userRef, newProfilePayload);
        clearPendingProfile(u.uid);
        const created = await getDoc(userRef);
        const saved = created.data() as UserProfile;
        setProfile(saved);
        if (isNewUser || Boolean(pending) || !merged.activeRole) {
          setNeedsRoleSelection(true);
        }
        return saved;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `users/${u.uid}`);
      }
    },
    []
  );

  const refreshProfile = useCallback(async () => {
    const u = auth.currentUser;
    if (!u) return;
    await ensureFreshVerifiedToken(u);
    setIsVerified(checkIsVerified(u));
    await loadOrCreateProfile(u);
    await Promise.all([fetchAdminStatus(u), refreshUnreadCount(), refreshDriverProfile()]);
  }, [fetchAdminStatus, loadOrCreateProfile, refreshDriverProfile, refreshUnreadCount]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      setIsVerified(checkIsVerified(u));
      if (u) {
        if (u.emailVerified) {
          await ensureFreshVerifiedToken(u);
        }
        try {
          await loadOrCreateProfile(u);
        } catch {
          // Error already logged cleanly
        }
        await Promise.all([fetchAdminStatus(u), refreshUnreadCount(), refreshDriverProfile()]);
      } else {
        setProfile(null);
        setDriverProfile(null);
        setIsAdmin(false);
        setIsVerified(false);
        setUnreadNotifications(0);
        setNeedsRoleSelection(false);
      }
      setAuthReady(true);
    });
    return unsub;
  }, [fetchAdminStatus, loadOrCreateProfile, refreshDriverProfile, refreshUnreadCount]);

  const signInWithGoogle = async () => {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const cred = await signInWithPopup(auth, provider);
    setIsVerified(checkIsVerified(cred.user));
    const snap = await getDoc(doc(db, 'users', cred.user.uid));
    if (!snap.exists()) {
      await loadOrCreateProfile(cred.user, undefined, true);
    } else {
      setProfile(snap.data() as UserProfile);
    }
    await fetchAdminStatus(cred.user);
  };

  const signInWithEmail = async (email: string, password: string): Promise<SignInResult> => {
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    if (cred.user.emailVerified) {
      await ensureFreshVerifiedToken(cred.user);
    }
    const verified = checkIsVerified(cred.user);
    setUser(cred.user);
    setIsVerified(verified);
    await loadOrCreateProfile(cred.user);
    await Promise.all([
      fetchAdminStatus(cred.user),
      refreshUnreadCount(),
      refreshDriverProfile(),
    ]);
    return { verified };
  };

  const registerWithEmail = async (details: RegistrationDetails): Promise<RegistrationResult> => {
    const cred = await createUserWithEmailAndPassword(
      auth,
      details.email.trim(),
      details.password
    );
    savePendingProfile(cred.user.uid, details);
    try {
      await updateProfile(cred.user, { displayName: details.fullName.trim() });
    } catch {
      // Non-fatal: display name is still stored in pending profile
    }
    let verificationSent = false;
    try {
      await sendEmailVerification(cred.user);
      verificationSent = true;
    } catch {
      verificationSent = false;
    }
    setUser(cred.user);
    setIsVerified(checkIsVerified(cred.user));
    await loadOrCreateProfile(cred.user, details, true);
    return { verificationSent };
  };

  const resetPassword = async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  };

  const resendVerificationEmail = async () => {
    const u = auth.currentUser;
    if (!u) return;
    await u.reload();
    if (u.emailVerified) {
      await u.getIdToken(true);
      setIsVerified(true);
      await loadOrCreateProfile(u);
      await Promise.all([fetchAdminStatus(u), refreshUnreadCount(), refreshDriverProfile()]);
      return;
    }
    await sendEmailVerification(u);
  };

  const reloadAuthUser = async () => {
    const u = auth.currentUser;
    if (!u) return false;
    await u.reload();
    const verified = checkIsVerified(u);
    if (verified) {
      // Force-refresh ID token so Firestore security rules immediately observe email_verified == true
      try {
        await u.getIdToken(true);
      } catch {
        // Fallback to ensureFreshVerifiedToken on next action if offline
      }
      setUser(u);
      setIsVerified(true);
      const pending = loadPendingProfile(u.uid);
      await loadOrCreateProfile(u, pending ?? undefined, Boolean(pending));
      await Promise.all([fetchAdminStatus(u), refreshUnreadCount(), refreshDriverProfile()]);
    } else {
      setIsVerified(false);
    }
    return verified;
  };

  const sendPhoneOtp = async (fullPhone: string, containerId: string) => {
    const existingRecaptcha = (window as unknown as { rawloopRecaptcha?: RecaptchaVerifier })
      .rawloopRecaptcha;
    if (existingRecaptcha) {
      try {
        existingRecaptcha.clear();
      } catch {
        // ignore clear error
      }
    }
    const verifier = new RecaptchaVerifier(auth, containerId, { size: 'invisible' });
    (window as unknown as { rawloopRecaptcha?: RecaptchaVerifier }).rawloopRecaptcha = verifier;
    return signInWithPhoneNumber(auth, fullPhone, verifier);
  };

  const verifyPhoneOtp = async (confirmation: ConfirmationResult, code: string) => {
    const cred = await confirmation.confirm(code.trim());
    setIsVerified(checkIsVerified(cred.user));
    const snap = await getDoc(doc(db, 'users', cred.user.uid));
    if (!snap.exists()) {
      await loadOrCreateProfile(cred.user, undefined, true);
    } else {
      setProfile(snap.data() as UserProfile);
    }
  };

  const updateActiveRole = async (role: UserRole) => {
    const u = auth.currentUser;
    setProfile((prev) => (prev ? { ...prev, activeRole: role } : prev));
    setNeedsRoleSelection(false);
    if (!u || !checkIsVerified(u)) return;
    try {
      await ensureFreshVerifiedToken(u);
      const ref = doc(db, 'users', u.uid);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await updateDoc(ref, {
          activeRole: role,
          updatedAt: serverTimestamp(),
        });
      } else {
        await loadOrCreateProfile(u, { activeRole: role }, false);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${u.uid}`);
    }
  };

  const logout = async () => {
    await signOut(auth);
    setProfile(null);
    setDriverProfile(null);
    setIsAdmin(false);
    setIsVerified(false);
    setUnreadNotifications(0);
    setNeedsRoleSelection(false);
  };

  return (
    <AuthContext.Provider
      value={{
        authReady,
        user,
        profile,
        driverProfile,
        isAdmin,
        isVerified,
        needsRoleSelection,
        unreadNotifications,
        clearNeedsRoleSelection: () => setNeedsRoleSelection(false),
        refreshProfile,
        refreshUnreadCount,
        refreshDriverProfile,
        signInWithGoogle,
        signInWithEmail,
        registerWithEmail,
        resetPassword,
        resendVerificationEmail,
        reloadAuthUser,
        sendPhoneOtp,
        verifyPhoneOtp,
        updateActiveRole,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
