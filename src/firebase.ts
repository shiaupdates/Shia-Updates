import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, type User } from 'firebase/auth';
import { getStorage } from 'firebase/storage';
import {
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);

function createFirestoreInstance(): Firestore {
  try {
    return initializeFirestore(
      app,
      {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
}

export const db = createFirestoreInstance();
export const auth = getAuth(app);
export const storage = getStorage(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export function isFirebaseUserVerified(user: User | null | undefined): boolean {
  return Boolean(user && (user.emailVerified || Boolean(user.phoneNumber)));
}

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

let firestoreQuotaNotified = false;

export function isFirestoreQuotaError(error: unknown): boolean {
  if (!error || typeof error !== 'object') {
    const text = String(error || '').toLowerCase();
    return (
      text.includes('resource-exhausted') ||
      text.includes('quota limit exceeded') ||
      text.includes('quota exceeded') ||
      text.includes('free daily read units')
    );
  }
  const code = String((error as { code?: unknown }).code || '').toLowerCase();
  const message = String((error as { message?: unknown }).message || '').toLowerCase();
  return (
    code === 'resource-exhausted' ||
    code === 'firestore/resource-exhausted' ||
    message.includes('resource-exhausted') ||
    message.includes('quota limit exceeded') ||
    message.includes('quota exceeded') ||
    message.includes('free daily read units')
  );
}

export function isFirestoreOfflineOrUnavailableError(error: unknown): boolean {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return true;
  }
  if (!error || typeof error !== 'object') return false;
  const code = String((error as { code?: unknown }).code || '').toLowerCase();
  const message = String((error as { message?: unknown }).message || '').toLowerCase();
  return (
    code === 'unavailable' ||
    code === 'firestore/unavailable' ||
    message.includes('the client is offline') ||
    message.includes('failed to get document because the client is offline')
  );
}

export function notifyFirestoreQuotaExceeded(error?: unknown): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('firestore-quota-exceeded', {
        detail: {
          message: error instanceof Error ? error.message : String(error || ''),
        },
      })
    );
  }
  if (!firestoreQuotaNotified) {
    firestoreQuotaNotified = true;
    console.warn(
      'Firestore daily read quota reached; falling back to locally cached or starter data.'
    );
  }
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  if (isFirestoreQuotaError(error)) {
    notifyFirestoreQuotaExceeded(error);
  }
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

const CONNECTION_CHECK_SESSION_KEY = 'shia_updates_firestore_conn_ok_v1';

export async function testFirestoreConnection(options?: { force?: boolean }): Promise<boolean> {
  const force = options?.force === true;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    console.error('Please check your Firebase configuration: client is offline.');
    return false;
  }

  if (!force && typeof window !== 'undefined') {
    try {
      if (window.sessionStorage.getItem(CONNECTION_CHECK_SESSION_KEY) === '1') {
        return true;
      }
    } catch {
      // Ignore storage access errors and fall through to probe
    }
  }

  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage.setItem(CONNECTION_CHECK_SESSION_KEY, '1');
      } catch {
        // Ignore storage write errors
      }
    }
    return true;
  } catch (error) {
    if (isFirestoreQuotaError(error)) {
      notifyFirestoreQuotaExceeded(error);
      if (typeof window !== 'undefined') {
        try {
          window.sessionStorage.removeItem(CONNECTION_CHECK_SESSION_KEY);
        } catch {
          // Ignore storage errors
        }
      }
      return false;
    }
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration: client is offline.');
      if (typeof window !== 'undefined') {
        try {
          window.sessionStorage.removeItem(CONNECTION_CHECK_SESSION_KEY);
        } catch {
          // Ignore storage errors
        }
      }
      return false;
    }
    // Missing test/connection doc or permission denied still proves server reachability.
    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage.setItem(CONNECTION_CHECK_SESSION_KEY, '1');
      } catch {
        // Ignore storage write errors
      }
    }
    return true;
  }
}

void testFirestoreConnection();
