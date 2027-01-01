// ============================================================================
// Noor Calligraphy - Firebase Configuration (Modular SDK v10 via CDN)
// ============================================================================
// Replace the placeholder values below with your own Firebase project config
// from: Firebase Console -> Project Settings -> Your apps -> Web app (</>).
// ============================================================================

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { getStorage } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";

const firebaseConfig = {
  apiKey: "AIzaSyA1-yTump2X5TFwwxchTobYggauPLiu7ZM",
  authDomain: "noor-calligraphy.firebaseapp.com",
  projectId: "noor-calligraphy",
  storageBucket: "noor-calligraphy.firebasestorage.app",
  messagingSenderId: "521913700027",
  appId: "1:521913700027:web:0dd9578b798f83a36de39e",
  measurementId: "G-9T4RPVF2JZ"
};

// Store WhatsApp number in international format without '+' (e.g. 923001234567)
export const STORE_WHATSAPP_NUMBER = "923001234567";

// Shared product categories used across Storefront and Admin Dashboard
export const PRODUCT_CATEGORIES = [
  "Ayat & Quranic",
  "Asma-ul-Husna",
  "Thuluth Classics",
  "Modern Kufic",
  "Names & Custom",
  "Gold Leaf Canvas"
];

/**
 * Checks whether the Firebase config placeholders have been replaced.
 * @returns {boolean}
 */
export function isFirebaseConfigured() {
  return Boolean(
    firebaseConfig.apiKey &&
      !firebaseConfig.apiKey.startsWith("YOUR_") &&
      firebaseConfig.projectId &&
      !firebaseConfig.projectId.startsWith("YOUR_")
  );
}

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const storage = getStorage(app);

export { app, auth, db, storage };
