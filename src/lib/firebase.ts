import { initializeApp, getApps, getApp, FirebaseApp } from "firebase/app";
import { getFirestore, Firestore } from "firebase/firestore";
import { getStorage, ref, uploadString, getDownloadURL, FirebaseStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "",
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || "",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "",
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || "",
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "",
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || "",
};

export function isFirebaseConfigured(): boolean {
  return Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);
}

let cachedApp: FirebaseApp | null = null;
let cachedDb: Firestore | null = null;
let cachedStorage: FirebaseStorage | null = null;

function getFirebaseApp(): FirebaseApp | null {
  if (!isFirebaseConfigured()) return null;
  if (cachedApp) return cachedApp;
  cachedApp = getApps().length ? getApp() : initializeApp(firebaseConfig);
  return cachedApp;
}

export function getFirebaseDb(): Firestore | null {
  if (cachedDb) return cachedDb;
  const app = getFirebaseApp();
  if (!app) return null;
  cachedDb = getFirestore(app);
  return cachedDb;
}

export function getFirebaseStorage(): FirebaseStorage | null {
  if (cachedStorage) return cachedStorage;
  if (!firebaseConfig.storageBucket) return null;
  const app = getFirebaseApp();
  if (!app) return null;
  cachedStorage = getStorage(app);
  return cachedStorage;
}

/**
 * Uploads a compressed base64 data URL image to Firebase Storage if enabled,
 * returning a permanent CDN HTTPS URL. If Storage is unavailable (e.g. free Spark plan
 * without Blaze enabled), safely falls back to the compressed data URL so Firestore
 * still syncs the image to all users immediately.
 */
export async function uploadImageToFirebase(
  imageInput: string,
  folder: "products" | "avatars" | "posts" = "products"
): Promise<string> {
  const trimmed = imageInput.trim();
  if (!trimmed.startsWith("data:image/")) return trimmed;

  const storage = getFirebaseStorage();
  if (!storage) return trimmed;

  try {
    const filename = `${folder}/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.jpg`;
    const storageRef = ref(storage, filename);
    await uploadString(storageRef, trimmed, "data_url");
    return await getDownloadURL(storageRef);
  } catch {
    // Graceful fallback for Spark plans where Firebase Storage is not enabled
    return trimmed;
  }
}
