import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  type User as FirebaseUser,
} from "firebase/auth";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  where,
} from "firebase/firestore";
import { COLLECTIONS } from "@/core/db/collections";
import { auth, db } from "@/core/db/firebase-client";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: string;
  showroom: string;
  authEmail?: string;
  branch?: string;
  companyId?: string;
  companyName?: string;
  phone?: string;
  status?: string;
}

interface FirestoreUserProfile {
  uid?: string;
  name?: string;
  email?: string;
  authEmail?: string;
  role?: string;
  branch?: string;
  companyId?: string;
  companyName?: string;
  phone?: string;
  status?: string;
}

const STORAGE_KEY = "mmc_inventory_auth_user";

function formatRoleLabel(rawRole?: string): string {
  const clean = (rawRole || "").trim();
  if (!clean) return "Staff";
  return clean
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function mapProfileToAuthUser(
  firebaseUser: FirebaseUser,
  profile: FirestoreUserProfile
): AuthUser {
  const branch = profile.branch?.trim() || undefined;
  const companyName = profile.companyName?.trim() || undefined;
  return {
    id: profile.uid?.trim() || firebaseUser.uid,
    name: profile.name?.trim() || firebaseUser.displayName || profile.email?.trim() || "MMC Staff",
    email: profile.email?.trim() || firebaseUser.email || "",
    authEmail: profile.authEmail?.trim() || firebaseUser.email || undefined,
    role: formatRoleLabel(profile.role),
    showroom: branch || companyName || "Maruthi Motors",
    branch,
    companyId: profile.companyId?.trim() || undefined,
    companyName,
    phone: profile.phone?.trim() || undefined,
    status: profile.status?.trim() || "active",
  };
}

function mapAuthErrorMessage(err: unknown): string {
  const code =
    typeof err === "object" && err !== null && "code" in err
      ? String((err as { code?: unknown }).code)
      : "";
  switch (code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Invalid email or password. Please verify the credentials created in your MMC Admin Panel.";
    case "auth/invalid-email":
      return "Please enter a valid email address.";
    case "auth/user-disabled":
      return "This account has been disabled in Firebase Authentication. Please contact your administrator.";
    case "auth/too-many-requests":
      return "Too many failed login attempts. Please wait a few minutes and try again.";
    case "auth/network-request-failed":
      return "Network error while signing in. Check your internet connection and try again.";
    case "permission-denied":
      return "Firestore permission denied while reading your user profile. Check Security Rules on (default)/users.";
    default:
      return err instanceof Error && err.message
        ? err.message
        : "Failed to sign in. Please check your credentials.";
  }
}

async function resolveAuthEmailByProfileEmail(email: string): Promise<string | null> {
  try {
    const q = query(
      collection(db, COLLECTIONS.USERS),
      where("email", "==", email),
      limit(1)
    );
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const data = snap.docs[0].data() as FirestoreUserProfile;
    const authEmail = data.authEmail?.trim().toLowerCase();
    if (authEmail && authEmail !== email) return authEmail;
    return null;
  } catch {
    // Unauthenticated reads on `users` may be blocked by Security Rules; ignore and let caller report invalid credentials.
    return null;
  }
}

async function loadAndValidateUserProfile(firebaseUser: FirebaseUser): Promise<AuthUser> {
  const userDocRef = doc(db, COLLECTIONS.USERS, firebaseUser.uid);
  const userSnap = await getDoc(userDocRef);

  if (!userSnap.exists()) {
    const deletedSnap = await getDoc(doc(db, "deleted_users", firebaseUser.uid)).catch(() => null);
    await signOut(auth).catch(() => undefined);
    if (deletedSnap?.exists()) {
      throw new Error("This account has been deleted. Please contact your administrator.");
    }
    throw new Error(
      "Account profile not found in users registry. Please ensure this user exists in your MMC Admin Panel."
    );
  }

  const profile = userSnap.data() as FirestoreUserProfile;
  const status = (profile.status || "active").trim().toLowerCase();
  if (status !== "active") {
    await signOut(auth).catch(() => undefined);
    throw new Error(
      `Your account status is "${profile.status}". Please contact your administrator to activate access.`
    );
  }

  const authUser = mapProfileToAuthUser(firebaseUser, profile);
  if (typeof window !== "undefined") {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(authUser));
  }
  return authUser;
}

function waitForFirebaseUser(): Promise<FirebaseUser | null> {
  return new Promise((resolve) => {
    const unsubscribe = onAuthStateChanged(
      auth,
      (user) => {
        unsubscribe();
        resolve(user);
      },
      () => {
        unsubscribe();
        resolve(null);
      }
    );
  });
}

export class AuthService {
  static getCurrentUser(): AuthUser | null {
    if (typeof window === "undefined") return null;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      return JSON.parse(raw) as AuthUser;
    } catch {
      return null;
    }
  }

  static isAuthenticated(): boolean {
    return this.getCurrentUser() !== null;
  }

  /**
   * Verifies the active Firebase Auth session against `(default)/users/{uid}`
   * and clears any legacy or disabled cached session.
   */
  static async verifySession(): Promise<AuthUser | null> {
    if (typeof window === "undefined") return null;
    const firebaseUser = auth.currentUser ?? (await waitForFirebaseUser());
    if (!firebaseUser) {
      localStorage.removeItem(STORAGE_KEY);
      return null;
    }

    try {
      return await loadAndValidateUserProfile(firebaseUser);
    } catch (err) {
      const code =
        typeof err === "object" && err !== null && "code" in err
          ? String((err as { code?: unknown }).code)
          : "";
      // Allow cached profile only on transient offline failures matching the signed-in UID.
      if (code === "unavailable" || code === "failed-precondition") {
        const cached = this.getCurrentUser();
        if (cached && cached.id === firebaseUser.uid) {
          return cached;
        }
      }
      localStorage.removeItem(STORAGE_KEY);
      return null;
    }
  }

  /**
   * Authenticates using Firebase Auth credentials created in the MMC Admin Panel.
   * Supports signing in with either `authEmail` directly or the user's `email` field
   * (when Firestore rules permit looking up `users.authEmail` by `users.email`).
   */
  static async login(identifier: string, password: string): Promise<AuthUser> {
    const cleanEmail = identifier.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes("@")) {
      throw new Error("Please enter a valid email address created in your MMC Admin Panel.");
    }
    if (!password) {
      throw new Error("Please enter your password.");
    }

    let firebaseUser: FirebaseUser | null = null;
    let initialAuthError: unknown = null;

    try {
      const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
      firebaseUser = cred.user;
    } catch (err) {
      initialAuthError = err;
      const code =
        typeof err === "object" && err !== null && "code" in err
          ? String((err as { code?: unknown }).code)
          : "";
      if (
        code === "auth/invalid-credential" ||
        code === "auth/user-not-found" ||
        code === "auth/wrong-password"
      ) {
        const mappedAuthEmail = await resolveAuthEmailByProfileEmail(cleanEmail);
        if (mappedAuthEmail) {
          try {
            const retryCred = await signInWithEmailAndPassword(
              auth,
              mappedAuthEmail,
              password
            );
            firebaseUser = retryCred.user;
          } catch (retryErr) {
            throw new Error(mapAuthErrorMessage(retryErr));
          }
        }
      }
    }

    if (!firebaseUser) {
      throw new Error(mapAuthErrorMessage(initialAuthError));
    }

    try {
      return await loadAndValidateUserProfile(firebaseUser);
    } catch (err) {
      throw new Error(mapAuthErrorMessage(err));
    }
  }

  static logout(): void {
    if (typeof window === "undefined") return;
    localStorage.removeItem(STORAGE_KEY);
    void signOut(auth)
      .catch(() => undefined)
      .finally(() => {
        window.location.href = "/login";
      });
  }
}
