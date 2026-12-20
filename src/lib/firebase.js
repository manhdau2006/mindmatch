import { initializeApp, getApps, getApp } from 'firebase/app';
import { connectAuthEmulator, getAuth } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';
import { getDatabase } from 'firebase/database';

export const useEmulators = import.meta.env.DEV && import.meta.env.VITE_USE_FIREBASE_EMULATORS === 'true';
const projectId = 'demo-mindmatch';

const firebaseConfig = useEmulators ? {
  apiKey: 'demo-api-key',
  projectId,
  databaseURL: `https://${projectId}-default-rtdb.firebaseio.com`,
} : {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || (import.meta.env.DEV && import.meta.env.VITE_BOOKING_DEMO === 'true' ? 'demo-mindmatch-key' : undefined),
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || (import.meta.env.DEV && import.meta.env.VITE_BOOKING_DEMO === 'true' ? 'demo-mindmatch' : undefined),
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL,
};

// Demo credentials initialize the SDK for Booking, but cannot authenticate real accounts.
const demoOnly = import.meta.env.DEV && import.meta.env.VITE_BOOKING_DEMO === 'true' && !useEmulators &&
  (!import.meta.env.VITE_FIREBASE_API_KEY || !import.meta.env.VITE_FIREBASE_PROJECT_ID);
export const firebaseConfigured = !demoOnly && Boolean(
  firebaseConfig.apiKey && firebaseConfig.apiKey !== 'your_firebase_api_key_here' &&
  firebaseConfig.projectId && firebaseConfig.projectId !== 'your_project_id',
);
const existingApp = getApps().length > 0;
const app = (firebaseConfigured || demoOnly) ? (existingApp ? getApp() : initializeApp(firebaseConfig)) : null;

export const auth = app ? getAuth(app) : null;
export const db = app ? getFirestore(app) : null;
export const rtdb = app && firebaseConfig.databaseURL ? getDatabase(app) : null;

if (useEmulators && !existingApp) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099');
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
}

export default app;
