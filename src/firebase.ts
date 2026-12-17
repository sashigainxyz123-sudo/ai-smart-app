import { type FirebaseApp, getApps, initializeApp } from "firebase/app";
import {
  type Auth,
  GoogleAuthProvider,
  type User,
  getAuth,
  getRedirectResult,
  signInWithPopup,
  signInWithRedirect,
  signOut,
} from "firebase/auth";

const firebaseConfig = {
  apiKey: (import.meta.env.VITE_FIREBASE_API_KEY || "").trim(),
  authDomain: (import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "").trim(),
  projectId: (import.meta.env.VITE_FIREBASE_PROJECT_ID || "").trim(),
  appId: (import.meta.env.VITE_FIREBASE_APP_ID || "").trim(),
};

function hasRealValue(val: string): boolean {
  return (
    val.length > 0 &&
    !val.startsWith("YOUR_") &&
    !val.startsWith("MY_")
  );
}

export const isFirebaseConfigured: boolean =
  hasRealValue(firebaseConfig.apiKey) &&
  hasRealValue(firebaseConfig.authDomain) &&
  hasRealValue(firebaseConfig.projectId) &&
  hasRealValue(firebaseConfig.appId);

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;

function getFirebaseAuthInstance(): Auth {
  if (!isFirebaseConfigured) {
    throw new Error("FIREBASE_NOT_CONFIGURED");
  }
  if (!cachedApp) {
    cachedApp =
      getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
  }
  if (!cachedAuth) {
    cachedAuth = getAuth(cachedApp);
  }
  return cachedAuth;
}

function isStandaloneMobileWebView(): boolean {
  if (typeof window === "undefined") return false;
  const ua = navigator.userAgent.toLowerCase();
  const isCapacitor = Boolean(
    (window as unknown as { Capacitor?: unknown }).Capacitor
  );
  const isAndroidWV = /\bwv\b/.test(ua) && /android/.test(ua);
  const isStandalone = window.matchMedia("(display-mode: standalone)").matches;
  return isCapacitor || isAndroidWV || isStandalone;
}

export interface GoogleAuthResult {
  status: "signed_in" | "redirected";
  user?: User;
}

export async function signInWithGoogle(): Promise<GoogleAuthResult> {
  const auth = getFirebaseAuthInstance();
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });

  // Inside native Android WebView / Capacitor APK, redirect flow avoids popup blocking
  if (isStandaloneMobileWebView()) {
    await signInWithRedirect(auth, provider);
    return { status: "redirected" };
  }

  try {
    const result = await signInWithPopup(auth, provider);
    return { status: "signed_in", user: result.user };
  } catch (err: unknown) {
    const code =
      typeof err === "object" && err !== null && "code" in err
        ? String((err as { code?: unknown }).code)
        : "";
    if (
      code === "auth/popup-blocked" ||
      code === "auth/operation-not-supported-in-this-environment"
    ) {
      await signInWithRedirect(auth, provider);
      return { status: "redirected" };
    }
    throw err;
  }
}

export async function checkGoogleRedirectResult(): Promise<User | null> {
  if (!isFirebaseConfigured) return null;
  try {
    const auth = getFirebaseAuthInstance();
    const res = await getRedirectResult(auth);
    return res?.user ?? null;
  } catch {
    return null;
  }
}

export async function signOutFirebase(): Promise<void> {
  if (!isFirebaseConfigured) return;
  try {
    const auth = getFirebaseAuthInstance();
    await signOut(auth);
  } catch {
    // Ignore sign-out errors if session already cleared
  }
}

export function formatFirebaseAuthError(err: unknown): string {
  const code =
    typeof err === "object" && err !== null && "code" in err
      ? String((err as { code?: unknown }).code)
      : "";

  switch (code) {
    case "auth/popup-closed-by-user":
    case "auth/cancelled-popup-request":
      return "Google sign-in was cancelled. Please try again.";
    case "auth/unauthorized-domain":
      return "This app domain is not yet authorized in Firebase Console > Authentication > Settings > Authorized domains.";
    case "auth/network-request-failed":
      return "Network error during Google sign-in. Check your connection and retry.";
    case "auth/invalid-api-key":
      return "The configured Firebase API key is invalid. Please verify your .env keys.";
    default:
      return err instanceof Error && err.message === "FIREBASE_NOT_CONFIGURED"
        ? "Firebase configuration is missing."
        : "Google sign-in could not be completed. Please try again.";
  }
}
