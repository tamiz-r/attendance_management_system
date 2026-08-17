import { initializeApp, getApp, getApps } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore, initializeFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

// Check if variables are valid and not default placeholder strings
const isConfigValid = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.apiKey !== 'YOUR_API_KEY_HERE' &&
    firebaseConfig.authDomain &&
    firebaseConfig.projectId &&
    firebaseConfig.projectId !== 'YOUR_PROJECT_ID_HERE' &&
    firebaseConfig.appId
);

let app;
let auth: any = null;
let db: any = null;
let isMock = true;

if (isConfigValid) {
  try {
    app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
    auth = getAuth(app);
    // `initializeFirestore` may only run once per app. Reuse the existing
    // instance after a hot reload or when another module initialized it first.
    try {
      db = initializeFirestore(app, { ignoreUndefinedProperties: true });
    } catch {
      db = getFirestore(app);
    }
    isMock = false;
    console.log("🔥 Connected to Firebase successfully!");
  } catch (error) {
    console.error("❌ Firebase initialization failed. Falling back to Mock mode.", error);
    isMock = true;
  }
} else {
  console.warn(
    "⚠️ Firebase configuration environment variables are missing or set to placeholders.\n" +
    "🌐 The application will run in Simulated Mock Database Mode (backed by localStorage)."
  );
}

export { auth, db, isMock, firebaseConfig };

/** Throws a useful error instead of passing a null Firebase service to the SDK. */
export const requireFirebase = () => {
  if (!auth || !db) {
    throw new Error(
      'Firebase is not configured. Add the VITE_FIREBASE_* values to the environment used to build and deploy this app.'
    );
  }

  return { auth, db };
};
