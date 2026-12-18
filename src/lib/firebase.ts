import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  User,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  getDocFromServer,
  setDoc,
  collection,
  getDocs,
  query,
  where,
  deleteDoc,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '@/firebase-applet-config.json';
import { AppConfig, Gasto, ManualShift, Override, CalendarEvent } from '@/src/types';

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = firebaseConfig.firestoreDatabaseId
  ? getFirestore(app, firebaseConfig.firestoreDatabaseId)
  : getFirestore(app);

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

const provider = new GoogleAuthProvider();
// Google Calendar readonly scope is required to read calendar events
provider.addScope('https://www.googleapis.com/auth/calendar.readonly');
provider.setCustomParameters({ prompt: 'select_account' });

let cachedAccessToken: string | null = null;
let saveConfigTimeout: ReturnType<typeof setTimeout> | null = null;
let pendingConfigResolvers: Array<() => void> = [];

export const clearPendingSaves = () => {
  if (saveConfigTimeout) {
    clearTimeout(saveConfigTimeout);
    saveConfigTimeout = null;
  }
  if (pendingConfigResolvers.length > 0) {
    const resolvers = pendingConfigResolvers;
    pendingConfigResolvers = [];
    resolvers.forEach((resolve) => resolve());
  }
};

export const DEFAULT_CONFIG: AppConfig = {
  monthsBack: 15,
  monthsFwd: 3,
  dutyTypes: [
    {
      id: 'plantao-1',
      name: 'Plantão 1',
      keywords: 'plantão 1',
      payOffsetMonths: 1,
      payDay: 15,
      valueMode: 'rate',
      incomeType: 'liquido',
      rules: [{ id: 'r1', dayScope: 'any', periodStart: '00:00', periodEnd: '24:00', unitHours: 12, value: 1700 }],
    },
    {
      id: 'plantao-2',
      name: 'Plantão 2',
      keywords: 'plantão 2',
      payOffsetMonths: 1,
      payDay: 15,
      valueMode: 'rate',
      incomeType: 'liquido',
      rules: [{ id: 'r1', dayScope: 'any', periodStart: '00:00', periodEnd: '24:00', unitHours: 12, value: 1700 }],
    },
    {
      id: 'plantao-3',
      name: 'Plantão 3',
      keywords: 'plantão 3',
      payOffsetMonths: 1,
      payDay: 15,
      valueMode: 'rate',
      incomeType: 'liquido',
      rules: [{ id: 'r1', dayScope: 'any', periodStart: '00:00', periodEnd: '24:00', unitHours: 12, value: 1700 }],
    },
    {
      id: 'plantao-4',
      name: 'Plantão 4',
      keywords: 'plantão 4',
      payOffsetMonths: 2,
      payDay: 5,
      valueMode: 'rate',
      incomeType: 'liquido',
      rules: [
        { id: 'r1', dayScope: 'weekday', periodStart: '00:00', periodEnd: '24:00', unitHours: 12, value: 1650 },
        { id: 'r2', dayScope: 'weekend', periodStart: '00:00', periodEnd: '24:00', unitHours: 12, value: 1750 },
      ],
    },
    {
      id: 'plantao-5',
      name: 'Plantão 5 (exemplo de pacote mensal)',
      keywords: 'plantão 5',
      payOffsetMonths: 1,
      payDay: 15,
      valueMode: 'package',
      incomeType: 'liquido',
      packageValue: 5000,
      rules: [],
    },
    {
      id: 'plantao-6',
      name: 'Plantão 6 (exemplo por quantidade — ex.: Medcof)',
      keywords: 'medcof',
      payOffsetMonths: 1,
      payDay: 15,
      valueMode: 'tiered',
      unitLabel: 'questão',
      incomeType: 'bruto',
      tiers: [
        { id: 't1', minQty: 1, pricePerUnit: 90 },
        { id: 't2', minQty: 30, pricePerUnit: 100 },
      ],
    },
  ],
};

export const initAuth = (
  onAuthSuccess?: (user: User, token: string | null) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, async (user: User | null) => {
    if (user) {
      // Remove any legacy persisted OAuth token from localStorage; keep tokens in memory only
      localStorage.removeItem(`google_token_${user.uid}`);
      if (onAuthSuccess) onAuthSuccess(user, cachedAccessToken);
    } else {
      cachedAccessToken = null;
      if (onAuthFailure) onAuthFailure();
    }
  });
};

export const googleSignIn = async (): Promise<{ user: User; accessToken: string } | null> => {
  try {
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Falha ao obter o token de acesso do Firebase Auth');
    }
    cachedAccessToken = credential.accessToken;
    localStorage.removeItem(`google_token_${result.user.uid}`);
    return { user: result.user, accessToken: cachedAccessToken };
  } catch (error: any) {
    console.error('Sign in error:', error);
    throw error;
  }
};

export const isGoogleCalendarAccount = (user: User | null): boolean => {
  if (!user) return false;
  return Boolean(user.providerData?.some((p) => p.providerId === 'google.com'));
};

export const getFirebaseAuthErrorMessage = (error: any): string => {
  const code = error?.code || '';
  const msg = error?.message || String(error || '');
  const currentHost = typeof window !== 'undefined' ? window.location.hostname : '';

  switch (code) {
    case 'auth/invalid-email':
      return 'E-mail inválido. Verifique o endereço digitado.';
    case 'auth/user-disabled':
      return 'Esta conta foi desativada.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'E-mail ou senha incorretos.';
    case 'auth/email-already-in-use':
      return 'Já existe uma conta cadastrada com este e-mail.';
    case 'auth/weak-password':
      return 'A senha deve ter pelo menos 6 caracteres.';
    case 'auth/too-many-requests':
      return 'Muitas tentativas seguidas. Aguarde alguns instantes e tente novamente.';
    case 'auth/operation-not-allowed':
      return 'Este método de login ainda precisa ser ativado no Firebase Console (Authentication → Sign-in method).';
    case 'auth/unauthorized-domain':
      return currentHost
        ? `O domínio "${currentHost}" ainda não foi autorizado no Firebase Console. Vá em Authentication → Settings → Authorized domains, adicione "${currentHost}" e tente novamente.`
        : 'Este domínio ainda não foi autorizado no Firebase Console (Authentication → Settings → Authorized domains).';
    case 'auth/popup-blocked':
      return 'O navegador bloqueou a janela de login do Google. Libere pop-ups para este site ou use a opção "E-mail e senha".';
    case 'auth/web-storage-unsupported':
      return 'O armazenamento do navegador está bloqueado (ex.: aba anônima ou cookies restritos). Desative o bloqueio de cookies ou use outro navegador.';
    case 'auth/account-exists-with-different-credential':
      return 'Este e-mail já está cadastrado com outro método de login (Google ou E-mail e senha). Entre usando o método original.';
    case 'auth/network-request-failed':
      return 'Falha de conexão com a internet. Verifique sua rede e tente novamente.';
    case 'auth/popup-closed-by-user':
      return 'O login foi cancelado ou a janela foi fechada pelo usuário.';
    case 'auth/cancelled-popup-request':
      return 'Uma tentativa anterior de login ainda está em progresso ou foi cancelada.';
    case 'auth/missing-initial-state':
      return 'Erro de segurança do navegador (iframe detectado). Abra em uma nova aba para entrar com o Google.';
    default:
      if (msg.includes('unauthorized-domain')) {
        return currentHost
          ? `O domínio "${currentHost}" ainda não foi autorizado no Firebase Console (Authentication → Settings → Authorized domains).`
          : 'Este domínio ainda não foi autorizado no Firebase Console (Authentication → Settings → Authorized domains).';
      }
      if (msg.includes('popup-blocked')) {
        return 'O navegador bloqueou a janela de login do Google. Libere pop-ups para este site ou use a opção "E-mail e senha".';
      }
      if (msg.includes('popup-closed-by-user') || msg.includes('closed-by-user')) {
        return 'O login foi cancelado ou a janela foi fechada pelo usuário.';
      }
      if (msg.includes('missing initial state') || msg.includes('sessionStorage')) {
        return 'Erro de segurança do navegador (iframe detectado). Abra em uma nova aba para entrar com o Google.';
      }
      return `Não foi possível concluir a autenticação: ${msg}`;
  }
};

export const emailSignIn = async (email: string, password: string): Promise<User> => {
  const result = await signInWithEmailAndPassword(auth, email.trim(), password);
  cachedAccessToken = null;
  return result.user;
};

export const emailSignUp = async (email: string, password: string): Promise<User> => {
  const result = await createUserWithEmailAndPassword(auth, email.trim(), password);
  cachedAccessToken = null;
  return result.user;
};

export const sendNativePasswordReset = async (email: string): Promise<void> => {
  await sendPasswordResetEmail(auth, email.trim());
};

export const getAccessToken = async (): Promise<string | null> => {
  return cachedAccessToken;
};

export const logout = async () => {
  clearPendingSaves();
  const currentUid = auth.currentUser?.uid;
  await auth.signOut();
  if (currentUid) {
    localStorage.removeItem(`google_token_${currentUid}`);
    localStorage.removeItem(`config_${currentUid}`);
    localStorage.removeItem(`gastos_${currentUid}`);
    localStorage.removeItem(`manualShifts_${currentUid}`);
    localStorage.removeItem(`overrides_${currentUid}`);
    localStorage.removeItem(`events_${currentUid}`);
  }
  cachedAccessToken = null;
};

// --- Firestore Database operations ---

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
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
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): void {
  const errMsg = error instanceof Error ? error.message : String(error);
  const errCode = (error as any)?.code || '';
  const errInfo: FirestoreErrorInfo = {
    error: errMsg,
    authInfo: {
      userId: auth.currentUser?.uid,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
    },
    operationType,
    path
  };
  const serialized = JSON.stringify(errInfo);
  if (
    errCode === 'permission-denied' ||
    errMsg.includes('Missing or insufficient permissions') ||
    errMsg.includes('PERMISSION_DENIED')
  ) {
    console.error('Firestore Permission Error: ', serialized);
    throw new Error(serialized);
  }
  console.warn('Firestore Operation issue (falling back to localStorage cache):', serialized);
}

const UNSAFE_OBJECT_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function sanitizeForFirestore<T>(data: T): T {
  if (data === undefined) return null as any;
  if (data === null) return null as any;
  if (Array.isArray(data)) {
    return data.map(item => sanitizeForFirestore(item)) as any;
  }
  if (typeof data === 'object') {
    const res: any = {};
    for (const key in data) {
      if (Object.prototype.hasOwnProperty.call(data, key) && !UNSAFE_OBJECT_KEYS.has(key)) {
        const val = data[key];
        if (val !== undefined) {
          res[key] = sanitizeForFirestore(val);
        }
      }
    }
    return res;
  }
  return data;
}

export const fetchUserConfig = async (userId: string): Promise<AppConfig> => {
  const userRef = doc(db, 'users', userId);
  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      const data = snap.data();
      if (data.config) {
        const config = data.config as AppConfig;
        localStorage.setItem(`config_${userId}`, JSON.stringify(config));
        return config;
      }
    }
    // Initialize with DEFAULT_CONFIG if no configuration exists yet
    await setDoc(userRef, sanitizeForFirestore({ userId, config: DEFAULT_CONFIG }), { merge: true });
    localStorage.setItem(`config_${userId}`, JSON.stringify(DEFAULT_CONFIG));
    return DEFAULT_CONFIG;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `users/${userId}`);
    const cached = localStorage.getItem(`config_${userId}`);
    if (cached) {
      try {
        return JSON.parse(cached) as AppConfig;
      } catch (e) {
        // Fall back to DEFAULT_CONFIG
      }
    }
    return DEFAULT_CONFIG;
  }
};

export const saveUserConfig = async (userId: string, config: AppConfig): Promise<void> => {
  localStorage.setItem(`config_${userId}`, JSON.stringify(config));

  if (saveConfigTimeout) {
    clearTimeout(saveConfigTimeout);
    saveConfigTimeout = null;
  }

  return new Promise((resolve, reject) => {
    pendingConfigResolvers.push(resolve);
    saveConfigTimeout = setTimeout(async () => {
      saveConfigTimeout = null;
      const resolvers = pendingConfigResolvers;
      pendingConfigResolvers = [];

      if (auth.currentUser?.uid !== userId) {
        resolvers.forEach((r) => r());
        return;
      }
      const userRef = doc(db, 'users', userId);
      try {
        await setDoc(userRef, sanitizeForFirestore({ userId, config }), { merge: true });
        resolvers.forEach((r) => r());
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.WRITE, `users/${userId}`);
          resolvers.forEach((r) => r());
        } catch (permErr) {
          resolvers.forEach((r) => {
            if (r !== resolve) r();
          });
          reject(permErr);
        }
      }
    }, 1000);
  });
};

export const fetchUserGastos = async (userId: string): Promise<Gasto[]> => {
  try {
    const colRef = collection(db, 'gastos');
    const q = query(colRef, where('userId', '==', userId));
    const snap = await getDocs(q);
    const results: Gasto[] = [];
    snap.forEach((doc) => {
      results.push(doc.data() as Gasto);
    });
    localStorage.setItem(`gastos_${userId}`, JSON.stringify(results));
    return results;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'gastos');
    const cached = localStorage.getItem(`gastos_${userId}`);
    if (cached) {
      try {
        return JSON.parse(cached) as Gasto[];
      } catch (e) {}
    }
    return [];
  }
};

export const addUserGasto = async (userId: string, gasto: Gasto): Promise<void> => {
  const cached = localStorage.getItem(`gastos_${userId}`);
  let gastos: Gasto[] = [];
  if (cached) {
    try {
      gastos = JSON.parse(cached);
    } catch (e) {}
  }
  gastos = gastos.filter((g) => g.id !== gasto.id);
  gastos.push(gasto);
  localStorage.setItem(`gastos_${userId}`, JSON.stringify(gastos));

  const docRef = doc(db, 'gastos', gasto.id);
  try {
    await setDoc(docRef, sanitizeForFirestore({ ...gasto, userId }));
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `gastos/${gasto.id}`);
  }
};

export const deleteUserGasto = async (userId: string, gastoId: string): Promise<void> => {
  const cached = localStorage.getItem(`gastos_${userId}`);
  if (cached) {
    try {
      let gastos: Gasto[] = JSON.parse(cached);
      gastos = gastos.filter((g) => g.id !== gastoId);
      localStorage.setItem(`gastos_${userId}`, JSON.stringify(gastos));
    } catch (e) {}
  }

  const docRef = doc(db, 'gastos', gastoId);
  try {
    await deleteDoc(docRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `gastos/${gastoId}`);
  }
};

export const fetchUserManualShifts = async (userId: string): Promise<ManualShift[]> => {
  try {
    const colRef = collection(db, 'manualShifts');
    const q = query(colRef, where('userId', '==', userId));
    const snap = await getDocs(q);
    const results: ManualShift[] = [];
    snap.forEach((doc) => {
      results.push(doc.data() as ManualShift);
    });
    localStorage.setItem(`manualShifts_${userId}`, JSON.stringify(results));
    return results;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'manualShifts');
    const cached = localStorage.getItem(`manualShifts_${userId}`);
    if (cached) {
      try {
        return JSON.parse(cached) as ManualShift[];
      } catch (e) {}
    }
    return [];
  }
};

export const addUserManualShift = async (userId: string, shift: ManualShift): Promise<void> => {
  const cached = localStorage.getItem(`manualShifts_${userId}`);
  let shifts: ManualShift[] = [];
  if (cached) {
    try {
      shifts = JSON.parse(cached);
    } catch (e) {}
  }
  shifts = shifts.filter((s) => s.id !== shift.id);
  shifts.push(shift);
  localStorage.setItem(`manualShifts_${userId}`, JSON.stringify(shifts));

  const docRef = doc(db, 'manualShifts', shift.id);
  try {
    await setDoc(docRef, sanitizeForFirestore({ ...shift, userId }));
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `manualShifts/${shift.id}`);
  }
};

export const deleteUserManualShift = async (userId: string, shiftId: string): Promise<void> => {
  const cached = localStorage.getItem(`manualShifts_${userId}`);
  if (cached) {
    try {
      let shifts: ManualShift[] = JSON.parse(cached);
      shifts = shifts.filter((s) => s.id !== shiftId);
      localStorage.setItem(`manualShifts_${userId}`, JSON.stringify(shifts));
    } catch (e) {}
  }

  const docRef = doc(db, 'manualShifts', shiftId);
  try {
    await deleteDoc(docRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `manualShifts/${shiftId}`);
  }
};

export const fetchUserOverrides = async (userId: string): Promise<Record<string, Override>> => {
  try {
    const colRef = collection(db, 'overrides');
    const q = query(colRef, where('userId', '==', userId));
    const snap = await getDocs(q);
    const overrides: Record<string, Override> = {};
    snap.forEach((docSnap) => {
      const data = docSnap.data() as Override;
      const eventId = data.eventId || docSnap.id.replace(`${userId}_`, '');
      overrides[eventId] = { ...data, eventId };
    });
    localStorage.setItem(`overrides_${userId}`, JSON.stringify(overrides));
    return overrides;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'overrides');
    const cached = localStorage.getItem(`overrides_${userId}`);
    if (cached) {
      try {
        return JSON.parse(cached) as Record<string, Override>;
      } catch (e) {}
    }
    return {};
  }
};

export const getOverrideDocId = (userId: string, eventId: string) =>
  `${userId}_${eventId.replace(/[^a-zA-Z0-9_\-@.+]/g, '_').slice(0, 200)}`;

export const setUserOverride = async (
  userId: string,
  eventId: string,
  patch: Partial<Override>
): Promise<void> => {
  const safeDocId = getOverrideDocId(userId, eventId);

  const cached = localStorage.getItem(`overrides_${userId}`);
  let overrides: Record<string, Override> = {};
  if (cached) {
    try {
      overrides = JSON.parse(cached);
    } catch (e) {}
  }
  const currentLocal = overrides[eventId] || { id: safeDocId, userId, eventId };
  overrides[eventId] = { ...currentLocal, ...patch, id: safeDocId, userId, eventId };
  localStorage.setItem(`overrides_${userId}`, JSON.stringify(overrides));

  const docRef = doc(db, 'overrides', safeDocId);
  try {
    await setDoc(
      docRef,
      sanitizeForFirestore({ ...patch, userId, eventId, id: safeDocId }),
      { merge: true }
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `overrides/${safeDocId}`);
  }
};

export const saveUserGastosBatch = async (userId: string, totalGastos: Gasto[]): Promise<void> => {
  localStorage.setItem(`gastos_${userId}`, JSON.stringify(totalGastos));

  try {
    const chunks: Gasto[][] = [];
    for (let i = 0; i < totalGastos.length; i += 400) {
      chunks.push(totalGastos.slice(i, i + 400));
    }

    for (const chunk of chunks) {
      const b = writeBatch(db);
      chunk.forEach((g) => {
        const docRef = doc(db, 'gastos', g.id);
        b.set(docRef, sanitizeForFirestore({ ...g, userId }), { merge: true });
      });
      await b.commit();
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'gastos-batch');
    throw err;
  }
};

export const saveUserShiftsAndOverridesBatch = async (
  userId: string,
  manualShiftsList: ManualShift[],
  overridesRecord: Record<string, Override>
): Promise<void> => {
  localStorage.setItem(`manualShifts_${userId}`, JSON.stringify(manualShiftsList));
  localStorage.setItem(`overrides_${userId}`, JSON.stringify(overridesRecord));

  try {
    const docMap = new Map<string, { ref: any; data: any }>();

    (manualShiftsList || []).forEach((ms) => {
      if (!ms || !ms.id) return;
      const docRef = doc(db, 'manualShifts', ms.id);
      docMap.set(docRef.path, { ref: docRef, data: sanitizeForFirestore({ ...ms, userId }) });
    });

    Object.entries(overridesRecord || {}).forEach(([key, ov]) => {
      const eventId = ov?.eventId || key;
      if (!eventId) return;
      const docId = getOverrideDocId(userId, eventId);
      const docRef = doc(db, 'overrides', docId);
      docMap.set(docRef.path, {
        ref: docRef,
        data: sanitizeForFirestore({ ...ov, userId, eventId, id: docId }),
      });
    });

    const operations = Array.from(docMap.values());
    const chunks: typeof operations[] = [];
    for (let i = 0; i < operations.length; i += 400) {
      chunks.push(operations.slice(i, i + 400));
    }

    for (const chunk of chunks) {
      const b = writeBatch(db);
      chunk.forEach((op) => {
        b.set(op.ref, op.data, { merge: true });
      });
      await b.commit();
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'shifts-overrides-batch');
    // Fallback: save individually via setDoc with merge: true so a single problematic item does not discard all others
    try {
      const promises: Promise<any>[] = [];
      Object.entries(overridesRecord || {}).forEach(([key, ov]) => {
        const eventId = ov?.eventId || key;
        if (!eventId) return;
        const safeDocId = getOverrideDocId(userId, eventId);
        promises.push(
          setDoc(
            doc(db, 'overrides', safeDocId),
            sanitizeForFirestore({ ...ov, userId, eventId, id: safeDocId }),
            { merge: true }
          )
        );
      });
      (manualShiftsList || []).forEach((ms) => {
        if (!ms || !ms.id) return;
        promises.push(
          setDoc(doc(db, 'manualShifts', ms.id), sanitizeForFirestore({ ...ms, userId }), { merge: true })
        );
      });
      await Promise.allSettled(promises);
    } catch (fallbackErr) {
      console.warn('Fallback individual saves encountered error:', fallbackErr);
    }
  }
};

export const fetchUserCalendarEvents = async (userId: string): Promise<CalendarEvent[]> => {
  const userRef = doc(db, 'users', userId);
  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      const data = snap.data();
      if (data.calendarEvents) {
        localStorage.setItem(`events_${userId}`, JSON.stringify(data.calendarEvents));
        return data.calendarEvents as CalendarEvent[];
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `users/${userId}/calendarEvents`);
  }
  const cached = localStorage.getItem(`events_${userId}`);
  if (cached) {
    try {
      return JSON.parse(cached) as CalendarEvent[];
    } catch (e) {}
  }
  return [];
};

export const saveUserCalendarEventsBatch = async (userId: string, events: CalendarEvent[]): Promise<void> => {
  const safeEvents = (events || []).slice(0, 5000);
  localStorage.setItem(`events_${userId}`, JSON.stringify(safeEvents));
  const userRef = doc(db, 'users', userId);
  try {
    await setDoc(userRef, sanitizeForFirestore({ userId, calendarEvents: safeEvents }), { merge: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${userId}/calendarEvents`);
  }
};

// --- Legacy Project & JSON Backup Migration ---

const LEGACY_FIREBASE_CONFIG = {
  projectId: 'hidden-freedom-6l2lq',
  appId: '1:926335566663:web:7153cda55f9a8e3e280262',
  apiKey: 'AIzaSyCSD7n2v6NFUf7byTFw7239VjK3w7tUu7Q',
  authDomain: 'hidden-freedom-6l2lq.firebaseapp.com',
  firestoreDatabaseId: 'ai-studio-887ff8ee-c620-4e3a-9b7d-ddaa60c46211',
  storageBucket: 'hidden-freedom-6l2lq.firebasestorage.app',
  messagingSenderId: '926335566663',
};

export interface BackupPayload {
  version: number;
  exportedAt: string;
  sourceEmail?: string | null;
  config?: AppConfig | null;
  gastos: Gasto[];
  manualShifts: ManualShift[];
  overrides: Record<string, Override>;
  calendarEvents?: CalendarEvent[];
}

export const sanitizeImportedGasto = (g: any, targetUserId: string): Gasto | null => {
  if (!g || !g.id || !g.desc || typeof g.amount !== 'number' || !g.startMonth) return null;
  const safeId = String(g.id).replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 128);
  if (!safeId) return null;
  const result: Gasto = {
    id: safeId,
    userId: targetUserId,
    desc: String(g.desc).slice(0, 200),
    amount: Math.max(0, Number(g.amount) || 0),
    category: g.category ? String(g.category).slice(0, 100) : 'Outros',
    type: g.type === 'recorrente' ? 'recorrente' : 'unico',
    startMonth: String(g.startMonth).slice(0, 20),
    endMonth: g.endMonth ? String(g.endMonth).slice(0, 20) : null,
  };
  if (g.paymentDate !== undefined) result.paymentDate = g.paymentDate ? String(g.paymentDate).slice(0, 30) : null;
  if (g.paid !== undefined) result.paid = Boolean(g.paid);
  if (Array.isArray(g.paidMonths)) result.paidMonths = g.paidMonths.slice(0, 240).map(String);
  if (Array.isArray(g.exceptMonths)) result.exceptMonths = g.exceptMonths.slice(0, 240).map(String);
  return result;
};

export const sanitizeImportedManualShift = (ms: any, targetUserId: string): ManualShift | null => {
  if (!ms || !ms.id || !ms.dutyTypeId || !ms.date) return null;
  const safeId = String(ms.id).replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 128);
  if (!safeId) return null;
  const result: ManualShift = {
    id: safeId,
    userId: targetUserId,
    dutyTypeId: String(ms.dutyTypeId).slice(0, 128),
    date: String(ms.date).slice(0, 30),
    startTime: ms.startTime ? String(ms.startTime).slice(0, 20) : '07:00',
    hours: Math.min(744, Math.max(0, Number(ms.hours) || 0)),
    desc: ms.desc ? String(ms.desc).slice(0, 250) : '',
    quantity: ms.quantity !== undefined && ms.quantity !== null ? Math.max(0, Number(ms.quantity) || 0) : null,
  };
  if (ms.customDutyTypeName) result.customDutyTypeName = String(ms.customDutyTypeName).slice(0, 150);
  if (ms.incomeType === 'liquido' || ms.incomeType === 'bruto') result.incomeType = ms.incomeType;
  if (ms.isExtra !== undefined) result.isExtra = Boolean(ms.isExtra);
  if (ms.extraMode === 'package' || ms.extraMode === 'productivity' || ms.extraMode === 'hours') result.extraMode = ms.extraMode;
  if (ms.unitLabel) result.unitLabel = String(ms.unitLabel).slice(0, 60);
  if (ms.unitValue !== undefined && ms.unitValue !== null) result.unitValue = Math.max(0, Number(ms.unitValue) || 0);
  if (ms.received !== undefined) result.received = Boolean(ms.received);
  if (ms.valueOverride !== undefined && ms.valueOverride !== null) result.valueOverride = Math.max(0, Number(ms.valueOverride) || 0);
  if (ms.paymentDate) result.paymentDate = String(ms.paymentDate).slice(0, 30);
  if (ms.paymentMonthKey) result.paymentMonthKey = String(ms.paymentMonthKey).slice(0, 20);
  if (ms.budgetMonthKey) result.budgetMonthKey = String(ms.budgetMonthKey).slice(0, 20);
  return result;
};

export const sanitizeImportedOverride = (ov: any, eventIdKey: string, targetUserId: string): Override | null => {
  const eventId = String(ov?.eventId || eventIdKey || '').slice(0, 200);
  if (!eventId) return null;
  const docId = getOverrideDocId(targetUserId, eventId);
  const result: Override = {
    id: docId,
    userId: targetUserId,
    eventId,
  };
  if (ov.ignore !== undefined) result.ignore = Boolean(ov.ignore);
  if (ov.locationOverride !== undefined) result.locationOverride = ov.locationOverride ? String(ov.locationOverride).slice(0, 128) : null;
  if (ov.hoursOverride !== undefined && ov.hoursOverride !== null) result.hoursOverride = Math.min(744, Math.max(0, Number(ov.hoursOverride) || 0));
  if (ov.valueOverride !== undefined && ov.valueOverride !== null) result.valueOverride = Math.max(0, Number(ov.valueOverride) || 0);
  if (ov.hasValueOverride !== undefined) result.hasValueOverride = Boolean(ov.hasValueOverride);
  if (ov.received !== undefined) result.received = Boolean(ov.received);
  if (ov.budgetMonthKeyOverride !== undefined) result.budgetMonthKeyOverride = ov.budgetMonthKeyOverride ? String(ov.budgetMonthKeyOverride).slice(0, 20) : null;
  if (ov.budgetMonthKey !== undefined) result.budgetMonthKey = ov.budgetMonthKey ? String(ov.budgetMonthKey).slice(0, 20) : null;
  return result;
};

export const sanitizeImportedConfig = (raw: any): AppConfig | null => {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const cleaned = sanitizeForFirestore(raw) as Partial<AppConfig>;
  const clampNum = (v: unknown, min: number, max: number, fallback: number) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
  };
  const dutyTypes = Array.isArray(cleaned.dutyTypes) ? cleaned.dutyTypes.slice(0, 100) : DEFAULT_CONFIG.dutyTypes;
  const result: AppConfig = {
    ...DEFAULT_CONFIG,
    ...cleaned,
    monthsBack: Math.round(clampNum(cleaned.monthsBack, 1, 60, DEFAULT_CONFIG.monthsBack)),
    monthsFwd: Math.round(clampNum(cleaned.monthsFwd, 1, 36, DEFAULT_CONFIG.monthsFwd)),
    dutyTypes,
    hasSeenGuide: true,
  };
  if (cleaned.taxPercentage !== undefined) {
    result.taxPercentage = clampNum(cleaned.taxPercentage, 0, 100, 12);
  }
  if (cleaned.investmentSuggestionPercentage !== undefined) {
    result.investmentSuggestionPercentage = clampNum(cleaned.investmentSuggestionPercentage, 0, 100, 30);
  }
  if (Array.isArray(cleaned.expenseCategories)) {
    result.expenseCategories = cleaned.expenseCategories.slice(0, 50).map((c) => String(c).slice(0, 100)).filter(Boolean);
  }
  if (Array.isArray(cleaned.selectedCalendarIds)) {
    result.selectedCalendarIds = cleaned.selectedCalendarIds.slice(0, 100).map((id) => String(id).slice(0, 256)).filter(Boolean);
  }
  return result;
};

export const sanitizeImportedCalendarEvent = (ev: any): CalendarEvent | null => {
  if (!ev || typeof ev !== 'object' || !ev.id) return null;
  const id = String(ev.id).slice(0, 256);
  if (!id || !ev.start || (!ev.start.dateTime && !ev.start.date)) return null;
  return {
    id,
    summary: ev.summary ? String(ev.summary).slice(0, 500) : '',
    description: ev.description ? String(ev.description).slice(0, 2000) : '',
    location: ev.location ? String(ev.location).slice(0, 300) : '',
    start: {
      ...(ev.start.dateTime ? { dateTime: String(ev.start.dateTime).slice(0, 64) } : {}),
      ...(ev.start.date ? { date: String(ev.start.date).slice(0, 32) } : {}),
    },
    end: ev.end && typeof ev.end === 'object'
      ? {
          ...(ev.end.dateTime ? { dateTime: String(ev.end.dateTime).slice(0, 64) } : {}),
          ...(ev.end.date ? { date: String(ev.end.date).slice(0, 32) } : {}),
        }
      : {},
    ...(ev.calendarId ? { calendarId: String(ev.calendarId).slice(0, 256) } : {}),
    ...(ev.calendarSummary ? { calendarSummary: String(ev.calendarSummary).slice(0, 200) } : {}),
  };
};

export const fetchLegacyProjectBackup = async (): Promise<BackupPayload> => {
  const legacyApp =
    getApps().find((a) => a.name === 'legacy-migration') ||
    initializeApp(LEGACY_FIREBASE_CONFIG, 'legacy-migration');
  const legacyAuth = getAuth(legacyApp);
  const legacyDb = getFirestore(legacyApp, LEGACY_FIREBASE_CONFIG.firestoreDatabaseId);
  const legacyProvider = new GoogleAuthProvider();
  legacyProvider.setCustomParameters({ prompt: 'select_account' });

  try {
    const cred = await signInWithPopup(legacyAuth, legacyProvider);
    const legacyUid = cred.user.uid;
    const legacyEmail = cred.user.email;

    const userSnap = await getDoc(doc(legacyDb, 'users', legacyUid));
    const userData = userSnap.exists() ? userSnap.data() : {};

    const [gastosSnap, shiftsSnap, overridesSnap] = await Promise.all([
      getDocs(query(collection(legacyDb, 'gastos'), where('userId', '==', legacyUid))),
      getDocs(query(collection(legacyDb, 'manualShifts'), where('userId', '==', legacyUid))),
      getDocs(query(collection(legacyDb, 'overrides'), where('userId', '==', legacyUid))),
    ]);

    const gastosList: Gasto[] = [];
    gastosSnap.forEach((d) => {
      gastosList.push(d.data() as Gasto);
    });

    const shiftsList: ManualShift[] = [];
    shiftsSnap.forEach((d) => {
      shiftsList.push(d.data() as ManualShift);
    });

    const overridesRecord: Record<string, Override> = {};
    overridesSnap.forEach((d) => {
      const data = d.data() as Override;
      const eventId = data.eventId || d.id.replace(`${legacyUid}_`, '');
      overridesRecord[eventId] = { ...data, eventId };
    });

    return {
      version: 1,
      exportedAt: new Date().toISOString(),
      sourceEmail: legacyEmail,
      config: (userData.config as AppConfig) || null,
      calendarEvents: Array.isArray(userData.calendarEvents)
        ? (userData.calendarEvents as CalendarEvent[])
        : [],
      gastos: gastosList,
      manualShifts: shiftsList,
      overrides: overridesRecord,
    };
  } finally {
    try {
      await legacyAuth.signOut();
    } catch {
      // Ignore cleanup signout errors
    }
  }
};

