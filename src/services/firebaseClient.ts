import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
testConnection();

export function subscribeAuth(callback: (user: User | null) => void) {
  return onAuthStateChanged(auth, callback);
}

export async function signInWithGoogle(): Promise<User> {
  const provider = new GoogleAuthProvider();
  const res = await signInWithPopup(auth, provider);
  return res.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export async function loadUserWorkspace(uid: string): Promise<Record<string, unknown> | null> {
  const path = `users/${uid}/workspaces/default`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'workspaces', 'default'));
    return snap.exists() ? (snap.data() as Record<string, unknown>) : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function saveUserWorkspace(
  uid: string,
  displayName: string,
  workspaceData: Record<string, unknown>,
): Promise<void> {
  const userPath = `users/${uid}`;
  const wsPath = `users/${uid}/workspaces/default`;
  try {
    const existingUser = await getDoc(doc(db, 'users', uid));
    if (!existingUser.exists()) {
      await setDoc(doc(db, 'users', uid), {
        uid,
        displayName: displayName.slice(0, 100) || 'Founder',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(
        doc(db, 'users', uid),
        {
          displayName: displayName.slice(0, 100) || 'Founder',
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
    }

    const existingWs = await getDoc(doc(db, 'users', uid, 'workspaces', 'default'));
    const basePayload = {
      ...workspaceData,
      ownerId: uid,
      updatedAt: serverTimestamp(),
    };
    if (!existingWs.exists()) {
      await setDoc(doc(db, 'users', uid, 'workspaces', 'default'), {
        ...basePayload,
        createdAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'users', uid, 'workspaces', 'default'), basePayload, { merge: true });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `${userPath} -> ${wsPath}`);
  }
}

export async function fetchPublicMarketplaceListings(): Promise<Record<string, unknown>[]> {
  const uid = auth.currentUser?.uid;
  if (!uid) return [];
  const path = 'marketplaceListings';
  try {
    const q = query(
      collection(db, path),
      where('visibility', '==', 'public'),
      limit(30),
    );
    const snaps = await getDocs(q);
    return snaps.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}
