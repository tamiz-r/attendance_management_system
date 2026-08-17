// src/contexts/AuthContext.tsx
import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { loginUser, logoutUser } from '../firebase/auth';
import type { UserRole } from '../types';
import { doc, getDoc, setDoc, updateDoc, onSnapshot, collection, query, where, getDocs } from 'firebase/firestore';
import { db, auth, isMock } from '../firebase/config';

interface AuthUser {
  uid: string;
  name: string;
  email: string;
  role: UserRole;
}

interface AuthContextType {
  user: AuthUser | null;
  firebaseUser: FirebaseUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  maintenanceMode: boolean;
  setMaintenanceModeInDB: (enabled: boolean) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [maintenanceMode, setMaintenanceMode] = useState(false);

  useEffect(() => {
    let unsubMaintenance: (() => void) | undefined;

    if (isMock) {
      const getLocalMode = () => localStorage.getItem('kalam_maintenance_mode') === 'true';
      setMaintenanceMode(getLocalMode());

      const handleStorage = (e: StorageEvent) => {
        if (e.key === 'kalam_maintenance_mode') {
          setMaintenanceMode(e.newValue === 'true');
        }
      };
      window.addEventListener('storage', handleStorage);
      unsubMaintenance = () => window.removeEventListener('storage', handleStorage);
    } else {
      try {
        unsubMaintenance = onSnapshot(doc(db, 'system', 'config'), (snap) => {
          if (snap.exists()) {
            setMaintenanceMode(!!snap.data().maintenanceMode);
          } else {
            setMaintenanceMode(false);
          }
        }, (err) => {
          console.warn("Failed to listen to system config, ignoring:", err);
        });
      } catch (err) {
        console.warn("Error subscribing to system config:", err);
      }
    }

    let unsub: (() => void) | undefined;
    try {
      unsub = onAuthStateChanged(auth, async (fbUser) => {
        setFirebaseUser(fbUser);
        if (fbUser) {
          try {
            // Read the role the user selected on the login screen
            const selectedRole = localStorage.getItem('kalam_selected_role') as UserRole | null;

            let finalUser: AuthUser | null = null;

            // 1. Try to fetch user by UID
            const snap = await getDoc(doc(db, 'users', fbUser.uid));
            if (snap.exists()) {
              finalUser = snap.data() as AuthUser;
            } else if (fbUser.email) {
              // 2. Try to fetch user by email (e.g. Google Auth UID mismatch)
              const q = query(collection(db, 'users'), where('email', '==', fbUser.email));
              const querySnap = await getDocs(q);
              if (!querySnap.empty) {
                const data = querySnap.docs[0].data() as AuthUser;
                finalUser = {
                  uid: fbUser.uid,
                  name: data.name,
                  email: fbUser.email,
                  role: data.role,
                };
                // Auto-create/link the new UID record with the existing role
                try {
                  await setDoc(doc(db, 'users', fbUser.uid), finalUser);
                } catch (e) {
                  console.warn('Could not auto-create linked user document in Firestore:', e);
                }
              }
            }

            if (finalUser) {
              // Enforce role match: if user selected a role on login, it must match.
              // Admin accounts are allowed to log in via 'teacher' selection, but not 'student'.
              const isAdminBypass = finalUser.role === 'admin' && selectedRole === 'teacher';
              if (selectedRole && finalUser.role !== selectedRole && !isAdminBypass) {
                // Role mismatch — sign out and flag the error
                localStorage.removeItem('kalam_selected_role');
                localStorage.setItem('kalam_login_error', 'role_mismatch');
                await logoutUser();
                setUser(null);
                setLoading(false);
                return;
              }

              // Trust the resolved user profile
              setUser(finalUser);
            } else {
              // New user — use the role they selected on the login page
              const role: UserRole = selectedRole || 'student';

              const name = fbUser.displayName || (role === 'admin' ? 'Admin' : (role === 'teacher' ? 'Staff Member' : 'User'));

              const newUser: AuthUser = {
                uid: fbUser.uid,
                name,
                email: fbUser.email || '',
                role,
              };

              // Auto-create user document in Firestore to persist this role
              try {
                await setDoc(doc(db, 'users', fbUser.uid), newUser);
              } catch (e) {
                console.warn('Could not auto-create user document in Firestore:', e);
              }

              setUser(newUser);
            }

            // Clean up localStorage after use
            localStorage.removeItem('kalam_selected_role');
          } catch (err) {
            console.error('Error in onAuthStateChanged:', err);
            setUser(null);
          }
        } else {
          setUser(null);
        }
        setLoading(false);
      }, () => {
        // Auth error (e.g. invalid project) — just set loading false
        setLoading(false);
      });
    } catch {
      setLoading(false);
    }
    return () => {
      if (unsub) unsub();
      if (unsubMaintenance) unsubMaintenance();
    };
  }, []);

  const login = async (email: string, password: string) => {
    await loginUser(email, password);
  };

  const logout = async () => {
    await logoutUser();
    setUser(null);
  };

  const setMaintenanceModeInDB = async (enabled: boolean) => {
    if (isMock) {
      localStorage.setItem('kalam_maintenance_mode', String(enabled));
      setMaintenanceMode(enabled);
      window.dispatchEvent(new Event('storage'));
    } else {
      const configRef = doc(db, 'system', 'config');
      try {
        const docSnap = await getDoc(configRef);
        if (docSnap.exists()) {
          await updateDoc(configRef, {
            maintenanceMode: enabled,
            updatedAt: new Date(),
            updatedBy: user?.uid || 'unknown',
          });
        } else {
          await setDoc(configRef, {
            maintenanceMode: enabled,
            updatedAt: new Date(),
            updatedBy: user?.uid || 'unknown',
          });
        }
      } catch (err) {
        console.error("Failed to update maintenance mode in firestore, attempting setDoc:", err);
        await setDoc(configRef, {
          maintenanceMode: enabled,
          updatedAt: new Date(),
          updatedBy: user?.uid || 'unknown',
        }, { merge: true });
      }
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        firebaseUser,
        loading,
        login,
        logout,
        maintenanceMode,
        setMaintenanceModeInDB,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be inside AuthProvider');
  return ctx;
};
