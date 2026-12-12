import { initializeApp } from 'firebase/app';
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

export const clearPendingSaves = () => {
  if (saveConfigTimeout) {
    clearTimeout(saveConfigTimeout);
    saveConfigTimeout = null;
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
      cachedAccessToken = localStorage.getItem(`google_token_${user.uid}`);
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
    localStorage.setItem(`google_token_${result.user.uid}`, cachedAccessToken);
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
      return 'O login por e-mail e senha ainda precisa ser ativado no Firebase Console (Authentication → Sign-in method → E-mail/senha).';
    case 'auth/unauthorized-domain':
      return 'Este domínio ainda não foi autorizado no Firebase Console (Authentication → Settings → Authorized domains).';
    case 'auth/network-request-failed':
      return 'Falha de conexão com a internet. Verifique sua rede e tente novamente.';
    case 'auth/popup-closed-by-user':
      return 'O login foi cancelado ou a janela foi fechada pelo usuário.';
    case 'auth/cancelled-popup-request':
      return 'Uma tentativa anterior de login ainda está em progresso ou foi cancelada.';
    case 'auth/missing-initial-state':
      return 'Erro de segurança do navegador (iframe detectado). Abra em uma nova aba para entrar com o Google.';
    default:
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
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map(p => ({
        providerId: p.providerId,
        email: p.email,
      })) || []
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

function sanitizeForFirestore<T>(data: T): T {
  if (data === undefined) return null as any;
  if (data === null) return null as any;
  if (Array.isArray(data)) {
    return data.map(item => sanitizeForFirestore(item)) as any;
  }
  if (typeof data === 'object') {
    const res: any = {};
    for (const key in data) {
      if (Object.prototype.hasOwnProperty.call(data, key)) {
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
  }

  return new Promise((resolve, reject) => {
    saveConfigTimeout = setTimeout(async () => {
      saveConfigTimeout = null;
      if (auth.currentUser?.uid !== userId) {
        resolve();
        return;
      }
      const userRef = doc(db, 'users', userId);
      try {
        await setDoc(userRef, sanitizeForFirestore({ userId, config }), { merge: true });
        resolve();
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.WRITE, `users/${userId}`);
          resolve();
        } catch (permErr) {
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
  `${userId}_${eventId.replace(/[^a-zA-Z0-9_\-@.+]/g, '_')}`;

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
  localStorage.setItem(`events_${userId}`, JSON.stringify(events));
  const userRef = doc(db, 'users', userId);
  try {
    await setDoc(userRef, sanitizeForFirestore({ userId, calendarEvents: events }), { merge: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${userId}/calendarEvents`);
  }
};
