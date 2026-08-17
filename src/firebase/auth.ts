// src/firebase/auth.ts
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth';
import type { UserCredential } from 'firebase/auth';
import { doc, setDoc, getDoc, serverTimestamp } from 'firebase/firestore';
import { requireFirebase } from './config';
import type { UserRole } from '../types';

export const loginUser = (email: string, password: string): Promise<UserCredential> =>
  signInWithEmailAndPassword(requireFirebase().auth, email, password);

export const logoutUser = (): Promise<void> => signOut(requireFirebase().auth);

import { initializeApp, getApps } from 'firebase/app';
import { getAuth, signOut as secondarySignOut } from 'firebase/auth';
import { firebaseConfig } from './config';

export const createUser = async (
  email: string,
  password: string,
  name: string,
  role: UserRole,
  extraData?: Record<string, unknown>
): Promise<UserCredential> => {
  const { db: firestore } = requireFirebase();
  // Use a secondary Firebase App for user creation to avoid signing out the current admin
  const secondaryApp =
    getApps().find((app) => app.name === 'secondary') ||
    initializeApp(firebaseConfig, 'secondary');
  const secondaryAuth = getAuth(secondaryApp);

  const credential = await createUserWithEmailAndPassword(secondaryAuth, email, password);
  await updateProfile(credential.user, { displayName: name });

  await setDoc(doc(firestore, 'users', credential.user.uid), {
    uid: credential.user.uid,
    name,
    email,
    role,
    createdAt: serverTimestamp(),
  });

  if (role === 'teacher') {
    await setDoc(doc(firestore, 'teachers', credential.user.uid), {
      teacherId: credential.user.uid,
      name,
      email,
      subject: extraData?.subject || '',
      assignedClasses: [],
      phone: extraData?.phone || '',
    });
  }

  // Sign out the new user from the secondary auth instance so we don't leak anything
  await secondarySignOut(secondaryAuth);

  return credential;
};

export const getUserRole = async (uid: string): Promise<UserRole | null> => {
  const snap = await getDoc(doc(requireFirebase().db, 'users', uid));
  if (snap.exists()) return snap.data().role as UserRole;
  return null;
};
