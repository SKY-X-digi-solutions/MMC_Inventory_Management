import { initializeApp, getApps, getApp, FirebaseApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { Firestore, getFirestore, initializeFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

export const FIREBASE_DATABASE_ID =
  process.env.NEXT_PUBLIC_FIREBASE_DATABASE_ID || "(default)";

export const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "AIzaSyAnHKW8C0WDtVPMRdN1OwtE470nI_3jLqA",
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || "maruthimotorsyamaha-15414.firebaseapp.com",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "maruthimotorsyamaha-15414",
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || "maruthimotorsyamaha-15414.firebasestorage.app",
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "135354775102",
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || "1:135354775102:web:63a87c297e23796aeec36f",
  measurementId: process.env.NEXT_PUBLIC_MeasurementId || "G-M01L6XNLZ4",
};

const app: FirebaseApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

function initDb(firebaseApp: FirebaseApp, databaseId: string): Firestore {
  try {
    return initializeFirestore(
      firebaseApp,
      { experimentalAutoDetectLongPolling: true },
      databaseId
    );
  } catch {
    return getFirestore(firebaseApp, databaseId);
  }
}

export const auth = getAuth(app);
export const db = initDb(app, FIREBASE_DATABASE_ID);
export const storage = getStorage(app);

export default app;

