import { useState, useEffect, useRef, useMemo, type FormEvent } from 'react';
import { User } from 'firebase/auth';
import { Calendar, RefreshCw, Lock, AlertTriangle, Sparkles, TrendingUp, Mail, ArrowLeft, Eye, EyeOff, CheckCircle2, KeyRound, Home, ClipboardList, Receipt, BarChart3 } from 'lucide-react';
import {
  auth,
  initAuth,
  googleSignIn,
  emailSignIn,
  emailSignUp,
  sendNativePasswordReset,
  isGoogleCalendarAccount,
  getFirebaseAuthErrorMessage,
  logout,
  getOverrideDocId,
  fetchUserConfig,
  saveUserConfig,
  fetchUserGastos,
  addUserGasto,
  deleteUserGasto,
  fetchUserManualShifts,
  addUserManualShift,
  deleteUserManualShift,
  fetchUserOverrides,
  setUserOverride,
  saveUserGastosBatch,
  saveUserShiftsAndOverridesBatch,
  fetchUserCalendarEvents,
  saveUserCalendarEventsBatch,
  fetchLegacyProjectBackup,
  sanitizeImportedGasto,
  sanitizeImportedManualShift,
  sanitizeImportedOverride,
  type BackupPayload,
} from './lib/firebase';
import { fetchCalendarEvents, resolveAvailableCalendars } from './lib/calendar';
import { getAllShifts, getMonthsList, todayKey, compareKeys, addMonthsToKey } from './lib/calculations';
import GSIButton from './components/GSIButton';
import Header from './components/Header';
import HistoricoView from './components/HistoricoView';
import EstatisticasView from './components/EstatisticasView';
import GastosView from './components/GastosView';
import SettingsModal from './components/SettingsModal';
import ManualShiftModal from './components/ManualShiftModal';
import Investments from './components/Investments';
import CalendarView from './components/CalendarView';
import GuideModal from './components/GuideModal';
import { AppConfig, Gasto, ManualShift, Override, CalendarEvent, DutyType, DutyTypeHistoryItem, GoogleCalendarInfo } from './types';
import { getMonthlySummary, getMonthlyExpenses } from './lib/calculationsHelper';

export default function App() {
  // Auth state
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [selectedAuthMode, setSelectedAuthMode] = useState<'choose' | 'google' | 'native'>('choose');
  const [nativeAuthAction, setNativeAuthAction] = useState<'login' | 'register' | 'reset'>('login');
  const [nativeEmail, setNativeEmail] = useState('');
  const [nativePassword, setNativePassword] = useState('');
  const [nativeConfirmPassword, setNativeConfirmPassword] = useState('');
  const [showNativePassword, setShowNativePassword] = useState(false);
  const [nativeInfoMessage, setNativeInfoMessage] = useState<string | null>(null);

  const isCalendarMode = isGoogleCalendarAccount(user);

  // App data state
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [rawEvents, setRawEvents] = useState<CalendarEvent[]>([]);
  const [gastos, setGastos] = useState<Gasto[]>([]);
  const [manualShifts, setManualShifts] = useState<ManualShift[]>([]);
  const [overrides, setOverrides] = useState<Record<string, Override>>({});
  const [selectedMonth, setSelectedMonth] = useState<string>(todayKey());
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [isOfflineMode, setIsOfflineMode] = useState(false);
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(null);

  // UI state
  const [activeTab, setActiveTab] = useState<'home' | 'historico' | 'estatisticas' | 'gastos' | 'investimentos'>('home');
  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const openGuideOnLoginRef = useRef(false);
  const [isPrivacyActive, setIsPrivacyActive] = useState<boolean>(() => {
    return localStorage.getItem('isPrivacyActive') === 'true';
  });
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [selectedManualShiftDutyType, setSelectedManualShiftDutyType] = useState<DutyType | null>(null);
  const [manualShiftDefaultDate, setManualShiftDefaultDate] = useState<string | undefined>(undefined);
  const [isManualShiftModalOpen, setIsManualShiftModalOpen] = useState(false);
  const [pendingIgnoreShiftId, setPendingIgnoreShiftId] = useState<string | null>(null);
  const [isInIframe, setIsInIframe] = useState(false);

  useEffect(() => {
    document.documentElement.classList.remove('dark');
    localStorage.removeItem('isDarkMode');
  }, []);

  const handleTogglePrivacy = () => {
    setIsPrivacyActive((prev) => {
      const next = !prev;
      localStorage.setItem('isPrivacyActive', String(next));
      return next;
    });
  };

  // Unified Calendar Sync Error Handler
  const handleSyncError = (err: any) => {
    const errMsg = err?.message || String(err || '');
    console.error('Unified sync error handler:', err);

    if (err?.code === 'auth/missing-initial-state' || errMsg.includes('missing initial state') || errMsg.includes('sessionStorage')) {
      setSyncError(
        'iframe_detected: Erro de segurança do navegador (Iframe detectado). Por favor, clique no botão "Abrir em nova aba" no canto superior direito para permitir que o navegador salve suas credenciais com segurança.'
      );
    } else if (err?.code === 'auth/popup-blocked' || errMsg.includes('popup-blocked')) {
      setSyncError(
        'popup_blocked: O navegador bloqueou a janela de reconexão do Google. Toque em "Reconectar conta do Google" abaixo para autorizar a sincronização.'
      );
    } else if (errMsg.includes('disabled') || errMsg.includes('has not been used')) {
      setSyncError(
        'google_api_disabled: A API do Google Agenda (Google Calendar API) não está ativada no projeto do Google Cloud associado a este app. Ative a API no console do desenvolvedor para permitir a leitura dos plantões.'
      );
    } else if (errMsg.includes('403') || errMsg.includes('permission') || errMsg.includes('forbidden') || errMsg.includes('Consent')) {
      setSyncError(
        'consent_missing: O acesso aos eventos da sua agenda foi negado ou não foi autorizado. Por favor, clique em "Reconectar Conta" abaixo e lembre-se de marcar a permissão para visualizar seus eventos do Google Agenda.'
      );
    } else if (errMsg.includes('401') || errMsg.includes('Unauthorized') || errMsg.includes('expired')) {
      setSyncError(
        'token_expired: Sua sessão de sincronização com o Google expirou ou as credenciais são inválidas. Clique em "Reconectar Conta" abaixo para renovar o acesso com segurança.'
      );
    } else if (errMsg.includes('Failed to fetch') || errMsg.includes('network')) {
      setSyncError(
        'network_error: Falha de conexão. Verifique sua conexão com a internet e tente sincronizar novamente.'
      );
    } else {
      setSyncError(
        `technical_error: Não foi possível carregar os dados da sua agenda Google. Detalhes técnicos: ${errMsg}`
      );
    }
  };

  // Initialize auth state
  useEffect(() => {
    setIsInIframe(window.self !== window.top);
    const unsubscribe = initAuth(
      (user, cachedToken) => {
        setUser(user);
        setToken(cachedToken);
        setNeedsAuth(false);
      },
      () => {
        setUser(null);
        setToken(null);
        setNeedsAuth(true);
      }
    );
    return () => unsubscribe();
  }, []);

  // Fetch private Firestore data once user is loaded (strictly scoped by UID)
  useEffect(() => {
    const uid = user?.uid;
    setConfig(null);
    setRawEvents([]);
    setGastos([]);
    setManualShifts([]);
    setOverrides({});
    setSyncError(null);
    setLastSyncAt(null);
    setIsSettingsOpen(false);
    setIsGuideOpen(false);
    setIsManualShiftModalOpen(false);
    setSelectedManualShiftDutyType(null);
    setManualShiftDefaultDate(undefined);
    setPendingIgnoreShiftId(null);
    setSelectedMonth(todayKey());

    if (uid) {
      loadUserData(uid, isGoogleCalendarAccount(user));
    }
  }, [user?.uid]);

  const loadUserData = async (uid: string, useGoogleCalendar: boolean) => {
    try {
      setSyncError(null);
      setIsOfflineMode(!navigator.onLine);

      // Carregar cache do localStorage imediatamente para carregamento instantâneo offline-first
      const cachedConfig = localStorage.getItem(`config_${uid}`);
      const cachedGastos = localStorage.getItem(`gastos_${uid}`);
      const cachedShifts = localStorage.getItem(`manualShifts_${uid}`);
      const cachedOverrides = localStorage.getItem(`overrides_${uid}`);
      const cachedEvents = useGoogleCalendar ? localStorage.getItem(`events_${uid}`) : null;

      if (cachedConfig) {
        try { setConfig(JSON.parse(cachedConfig)); } catch {}
      }
      if (cachedGastos) {
        try { setGastos(JSON.parse(cachedGastos)); } catch {}
      }
      if (cachedShifts) {
        try { setManualShifts(JSON.parse(cachedShifts)); } catch {}
      }
      if (cachedOverrides) {
        try { setOverrides(JSON.parse(cachedOverrides)); } catch {}
      }
      if (cachedEvents) {
        try { setRawEvents(JSON.parse(cachedEvents)); } catch {}
      }

      // Buscar configuração atualizada no Firestore
      const userConfig = await fetchUserConfig(uid);
      if (auth.currentUser?.uid !== uid) return;
      setConfig(userConfig);
      localStorage.setItem(`config_${uid}`, JSON.stringify(userConfig));

      const hasSeenGuide = Boolean(userConfig.hasSeenGuide || localStorage.getItem(`guide_seen_${uid}`) === 'true');
      if (openGuideOnLoginRef.current || !hasSeenGuide) {
        setIsGuideOpen(true);
      }
      openGuideOnLoginRef.current = false;

      // Buscar dados atualizados no Firestore (sem eventos Google Agenda no modo nativo/manual)
      const [userGastos, userManualShifts, userOverrides, userCalendarEvents] = await Promise.all([
        fetchUserGastos(uid),
        fetchUserManualShifts(uid),
        fetchUserOverrides(uid),
        useGoogleCalendar ? fetchUserCalendarEvents(uid) : Promise.resolve([]),
      ]);
      if (auth.currentUser?.uid !== uid) return;

      setGastos(userGastos);
      setManualShifts(userManualShifts);
      setOverrides(userOverrides);
      setRawEvents(useGoogleCalendar ? (userCalendarEvents || []) : []);

      localStorage.setItem(`gastos_${uid}`, JSON.stringify(userGastos));
      localStorage.setItem(`manualShifts_${uid}`, JSON.stringify(userManualShifts));
      localStorage.setItem(`overrides_${uid}`, JSON.stringify(userOverrides));
      if (useGoogleCalendar) {
        localStorage.setItem(`events_${uid}`, JSON.stringify(userCalendarEvents || []));
      }
      setLastSyncAt(new Date().toISOString());

      // Sincronizar Google Calendar apenas quando autenticado via Google Agenda
      if (useGoogleCalendar) {
        const activeToken = token || localStorage.getItem(`google_token_${uid}`);
        if (activeToken) {
          setIsSyncing(true);
          try {
            const { events, calendars } = await fetchCalendarEvents(
              activeToken,
              userConfig.monthsBack,
              userConfig.monthsFwd,
              userConfig.selectedCalendarIds
            );
            if (auth.currentUser?.uid !== uid) return;
            setRawEvents(events);
            await saveUserCalendarEventsBatch(uid, events);
            if (calendars.length > 0) {
              const primaryCal = calendars.find((c) => c.primary);
              const normalizedSelected = Array.isArray(userConfig.selectedCalendarIds)
                ? Array.from(
                    new Set(
                      userConfig.selectedCalendarIds.map((id) =>
                        id === 'primary' && primaryCal ? primaryCal.id : id
                      )
                    )
                  )
                : userConfig.selectedCalendarIds;
              const nextConfig: AppConfig = {
                ...userConfig,
                availableCalendars: calendars,
                ...(normalizedSelected !== undefined ? { selectedCalendarIds: normalizedSelected } : {}),
              };
              setConfig(nextConfig);
              localStorage.setItem(`config_${uid}`, JSON.stringify(nextConfig));
              saveUserConfig(uid, nextConfig).catch(console.error);
            }
            setLastSyncAt(new Date().toISOString());
          } catch (calErr: any) {
            console.log('Background calendar sync notification (using stored events):', calErr);
            localStorage.removeItem(`google_token_${uid}`);
            if (auth.currentUser?.uid === uid) {
              setToken(null);
            }
          } finally {
            if (auth.currentUser?.uid === uid) {
              setIsSyncing(false);
            }
          }
        }
      }
    } catch (err: any) {
      console.error('Error loading private user data:', err);
      if (auth.currentUser?.uid !== uid) return;
      setIsOfflineMode(true);
      setSyncError('Conectado no modo offline/local. Alguns dados salvos recentemente podem não estar sincronizados com a nuvem.');
    }
  };

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setLoginError(null);
    setNativeInfoMessage(null);
    setSyncError(null);
    try {
      const res = await googleSignIn();
      if (res) {
        openGuideOnLoginRef.current = true;
        setIsGuideOpen(true);
        setUser(res.user);
        setToken(res.accessToken);
        setNeedsAuth(false);
      }
    } catch (err: any) {
      console.error('Google Sign-In failed:', err);
      setLoginError(getFirebaseAuthErrorMessage(err));
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleNativeAuthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setNativeInfoMessage(null);

    const trimmedEmail = nativeEmail.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setLoginError('Informe um endereço de e-mail válido.');
      return;
    }

    if (nativeAuthAction === 'reset') {
      setIsLoggingIn(true);
      try {
        await sendNativePasswordReset(trimmedEmail);
        setNativeInfoMessage(
          `Se existir uma conta para ${trimmedEmail}, enviamos um link de redefinição de senha para o seu e-mail. Verifique também a caixa de spam.`
        );
      } catch (err: any) {
        setLoginError(getFirebaseAuthErrorMessage(err));
      } finally {
        setIsLoggingIn(false);
      }
      return;
    }

    if (!nativePassword || nativePassword.length < 6) {
      setLoginError('A senha deve ter pelo menos 6 caracteres.');
      return;
    }

    if (nativeAuthAction === 'register' && nativePassword !== nativeConfirmPassword) {
      setLoginError('As senhas digitadas não conferem.');
      return;
    }

    setIsLoggingIn(true);
    try {
      const isNewAccount = nativeAuthAction === 'register';
      const loggedUser = isNewAccount
        ? await emailSignUp(trimmedEmail, nativePassword)
        : await emailSignIn(trimmedEmail, nativePassword);
      if (isNewAccount) {
        openGuideOnLoginRef.current = true;
        setIsGuideOpen(true);
      }
      setUser(loggedUser);
      setToken(null);
      setNeedsAuth(false);
    } catch (err: any) {
      console.error('Native auth failed:', err);
      setLoginError(getFirebaseAuthErrorMessage(err));
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleDismissGuide = () => {
    setIsGuideOpen(false);
    if (!user) return;
    localStorage.setItem(`guide_seen_${user.uid}`, 'true');
    if (config && !config.hasSeenGuide) {
      handleSaveConfig({ ...config, hasSeenGuide: true });
    }
  };

  const handleLogout = async () => {
    try {
      await logout();
      setUser(null);
      setToken(null);
      setNeedsAuth(true);
      setActiveTab('home');
      setIsGuideOpen(false);
      openGuideOnLoginRef.current = false;
      setSelectedAuthMode('choose');
      setNativeAuthAction('login');
      setNativeEmail('');
      setNativePassword('');
      setNativeConfirmPassword('');
      setNativeInfoMessage(null);
      setRawEvents([]);
      setGastos([]);
      setManualShifts([]);
      setOverrides({});
      setConfig(null);
      setLastSyncAt(null);
      setSyncError(null);
      setLoginError(null);
      setIsSettingsOpen(false);
      setIsManualShiftModalOpen(false);
      setSelectedManualShiftDutyType(null);
      setManualShiftDefaultDate(undefined);
      setPendingIgnoreShiftId(null);
      setSelectedMonth(todayKey());
    } catch (err) {
      console.error('Logout error:', err);
    }
  };

  const syncCalendarWithIds = async (
    selectedIdsOverride?: string[],
    allowPopupSignIn = true,
    configOverride?: AppConfig
  ) => {
    const baseConfig = configOverride || config;
    if (!user || !baseConfig || !isCalendarMode) return;
    const targetSelectedIds = selectedIdsOverride !== undefined ? selectedIdsOverride : baseConfig.selectedCalendarIds;
    setIsSyncing(true);
    setSyncError(null);
    try {
      let activeToken = token || localStorage.getItem(`google_token_${user.uid}`);
      let syncResult: { events: CalendarEvent[]; calendars: GoogleCalendarInfo[] } | null = null;

      if (activeToken) {
        try {
          syncResult = await fetchCalendarEvents(
            activeToken,
            baseConfig.monthsBack,
            baseConfig.monthsFwd,
            targetSelectedIds
          );
        } catch (err: any) {
          activeToken = null;
          localStorage.removeItem(`google_token_${user.uid}`);
        }
      }

      if (!activeToken && allowPopupSignIn) {
        // Obter novo token do Google via Popup se o anterior tiver expirado
        const res = await googleSignIn();
        if (res) {
          setToken(res.accessToken);
          activeToken = res.accessToken;
          syncResult = await fetchCalendarEvents(
            activeToken,
            baseConfig.monthsBack,
            baseConfig.monthsFwd,
            targetSelectedIds
          );
        }
      }

      if (syncResult) {
        setRawEvents(syncResult.events);
        await saveUserCalendarEventsBatch(user.uid, syncResult.events);
        if (syncResult.calendars.length > 0) {
          const primaryCal = syncResult.calendars.find((c) => c.primary);
          const normalizedSelected = Array.isArray(targetSelectedIds)
            ? Array.from(
                new Set(
                  targetSelectedIds.map((id) =>
                    id === 'primary' && primaryCal ? primaryCal.id : id
                  )
                )
              )
            : targetSelectedIds;
          const updatedConfig: AppConfig = {
            ...baseConfig,
            availableCalendars: syncResult.calendars,
            ...(normalizedSelected !== undefined ? { selectedCalendarIds: normalizedSelected } : {}),
          };
          await handleSaveConfig(updatedConfig);
        }
        setLastSyncAt(new Date().toISOString());
      }
    } catch (err: any) {
      console.error('Manual Calendar sync failed:', err);
      if (allowPopupSignIn) {
        handleSyncError(err);
      }
    } finally {
      setIsSyncing(false);
    }
  };

  const handleSyncCalendar = async () => {
    await syncCalendarWithIds(undefined, true);
  };

  const handleSaveGastosAjustes = async () => {
    if (!user) return;
    try {
      await saveUserGastosBatch(user.uid, gastos);
    } catch (err) {
      console.error('Failed to save gastos adjustments:', err);
      throw err;
    }
  };

  const handleSaveManualShiftsAjustes = async () => {
    if (!user) return;
    try {
      await saveUserShiftsAndOverridesBatch(user.uid, manualShifts, overrides);
    } catch (err) {
      console.error('Failed to save manual shifts adjustments:', err);
      throw err;
    }
  };

  // State handlers for DB mutations (Optimistic updates + DB save)
  const handleSaveConfig = async (newConfig: AppConfig) => {
    if (!user) return;
    setConfig(newConfig); // Optimistic UI update
    localStorage.setItem(`config_${user.uid}`, JSON.stringify(newConfig));
    try {
      await saveUserConfig(user.uid, newConfig);
    } catch (err) {
      console.error('Failed to save config to Firestore:', err);
      setSyncError('Erro ao salvar suas configurações na nuvem. Verifique sua conexão e tente novamente.');
    }
  };

  const maybeSaveCustomCategory = (cat: string) => {
    if (!config) return;
    const trimmedCat = cat ? cat.trim() : '';
    if (!trimmedCat) return;

    const currentCats = config.expenseCategories || ['Aluguel', 'Mercado', 'Refeição', 'Saúde', 'Transporte', 'Lazer'];
    const exists = currentCats.some(c => c.toLowerCase() === trimmedCat.toLowerCase());

    if (!exists) {
      const updatedCats = [...currentCats, trimmedCat];
      const updatedConfig = {
        ...config,
        expenseCategories: updatedCats,
      };
      setConfig(updatedConfig);
      if (user) {
        saveUserConfig(user.uid, updatedConfig).catch(console.error);
      }
    }
  };

  const handleAddGasto = async (
    desc: string,
    amount: number,
    category: string,
    type: 'unico' | 'recorrente',
    endMonth: string | null,
    paymentDate?: string | null,
    paid?: boolean
  ) => {
    if (!user) return;

    maybeSaveCustomCategory(category);

    const newGasto: Gasto = {
      id: `g-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      userId: user.uid,
      desc,
      amount,
      category,
      type,
      startMonth: selectedMonth,
      endMonth,
      paymentDate: paymentDate || null,
      paid: paid || false,
      paidMonths: paid ? [selectedMonth] : [],
    };
    const updated = [...gastos, newGasto];
    setGastos(updated);
    localStorage.setItem(`gastos_${user.uid}`, JSON.stringify(updated));
    try {
      await addUserGasto(user.uid, newGasto);
    } catch (err) {
      console.error('Failed to save expense:', err);
      setSyncError('Erro ao salvar o gasto no banco de dados. Os dados foram mantidos localmente.');
    }
  };

  const handleUpdateGasto = async (
    id: string,
    updatedFields: Partial<Gasto>,
    scopeOrIsSingle: 'single' | 'from_month' | 'all' | boolean = 'from_month',
    effectiveFromMonth?: string
  ) => {
    if (!user) return;
    if (updatedFields.category) {
      maybeSaveCustomCategory(updatedFields.category);
    }
    const scope = typeof scopeOrIsSingle === 'boolean'
      ? (scopeOrIsSingle ? 'single' : 'all')
      : scopeOrIsSingle;

    const original = gastos.find((g) => g.id === id);
    if (!original) return;

    let updatedList = [...gastos];
    const toSave: Gasto[] = [];

    if (scope === 'single') {
      const exceptMonths = original.exceptMonths ? [...original.exceptMonths] : [];
      if (!exceptMonths.includes(selectedMonth)) {
        exceptMonths.push(selectedMonth);
      }
      const updatedOriginal: Gasto = {
        ...original,
        exceptMonths,
        paidMonths: (original.paidMonths || []).filter((m) => m !== selectedMonth),
      };

      const isPaidForMonth =
        updatedFields.paid !== undefined
          ? Boolean(updatedFields.paid)
          : Boolean(
              (updatedFields.paidMonths && updatedFields.paidMonths.includes(selectedMonth)) ||
                (original.paidMonths && original.paidMonths.includes(selectedMonth)) ||
                original.paid
            );

      const newGasto: Gasto = {
        id: `g-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        userId: user.uid,
        desc: updatedFields.desc !== undefined ? updatedFields.desc : original.desc,
        amount: updatedFields.amount !== undefined ? Number(updatedFields.amount) : original.amount,
        category: updatedFields.category !== undefined ? updatedFields.category : original.category,
        type: 'unico',
        startMonth: selectedMonth,
        endMonth: null,
        paymentDate: updatedFields.paymentDate !== undefined ? updatedFields.paymentDate : (original.paymentDate || null),
        paid: isPaidForMonth,
        paidMonths: isPaidForMonth ? [selectedMonth] : [],
      };
      updatedList = updatedList.map((g) => (g.id === original.id ? updatedOriginal : g));
      updatedList.push(newGasto);
      toSave.push(updatedOriginal, newGasto);
    } else if (scope === 'from_month' && original.type === 'recorrente') {
      const targetMonth = effectiveFromMonth || selectedMonth;
      if (compareKeys(targetMonth, original.startMonth) <= 0) {
        const updated: Gasto = { ...original, ...updatedFields };
        updatedList = updatedList.map((g) => (g.id === id ? updated : g));
        toSave.push(updated);
      } else {
        const prevMonth = addMonthsToKey(targetMonth, -1);
        const sourcePaidMonths = updatedFields.paidMonths ?? original.paidMonths ?? [];
        const updatedOriginal: Gasto = {
          ...original,
          endMonth: prevMonth,
          paidMonths: sourcePaidMonths.filter((m) => compareKeys(m, targetMonth) < 0),
        };

        const nextPaidMonths = sourcePaidMonths.filter((m) => compareKeys(m, targetMonth) >= 0);
        const newType = updatedFields.type || 'recorrente';
        const newRecurrentGasto: Gasto = {
          id: `g-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          userId: user.uid,
          desc: updatedFields.desc !== undefined ? updatedFields.desc : original.desc,
          amount: updatedFields.amount !== undefined ? Number(updatedFields.amount) : original.amount,
          category: updatedFields.category !== undefined ? updatedFields.category : original.category,
          type: newType,
          startMonth: targetMonth,
          endMonth: newType === 'recorrente' ? (updatedFields.endMonth !== undefined ? updatedFields.endMonth : original.endMonth) : null,
          paymentDate: updatedFields.paymentDate !== undefined ? updatedFields.paymentDate : (original.paymentDate || null),
          paid: newType === 'unico' ? Boolean(updatedFields.paid || nextPaidMonths.includes(targetMonth)) : false,
          paidMonths: nextPaidMonths,
        };

        updatedList = updatedList.map((g) => (g.id === original.id ? updatedOriginal : g));
        updatedList.push(newRecurrentGasto);
        toSave.push(updatedOriginal, newRecurrentGasto);
      }
    } else {
      const updated: Gasto = { ...original, ...updatedFields };
      updatedList = updatedList.map((g) => (g.id === id ? updated : g));
      toSave.push(updated);
    }

    setGastos(updatedList);
    localStorage.setItem(`gastos_${user.uid}`, JSON.stringify(updatedList));
    await Promise.all(toSave.map((item) => addUserGasto(user.uid, item).catch(console.error)));
  };

  const handleDeleteGastoFull = async (
    id: string,
    scope: 'single' | 'from_month' | 'all' | boolean
  ) => {
    if (!user) return;
    const normalizedScope: 'single' | 'from_month' | 'all' =
      typeof scope === 'boolean' ? (scope ? 'single' : 'all') : scope;

    const original = gastos.find((g) => g.id === id);
    if (!original) return;

    let updatedList = [...gastos];
    let itemToSave: Gasto | null = null;
    let idToDelete: string | null = null;

    if (normalizedScope === 'single') {
      if (original.type === 'recorrente') {
        const exceptMonths = original.exceptMonths ? [...original.exceptMonths] : [];
        if (!exceptMonths.includes(selectedMonth)) {
          exceptMonths.push(selectedMonth);
        }
        const updatedOriginal: Gasto = {
          ...original,
          exceptMonths,
        };
        updatedList = updatedList.map((g) => (g.id === original.id ? updatedOriginal : g));
        itemToSave = updatedOriginal;
      } else {
        updatedList = updatedList.filter((g) => g.id !== id);
        idToDelete = id;
      }
    } else if (normalizedScope === 'from_month') {
      if (original.type === 'recorrente') {
        if (compareKeys(selectedMonth, original.startMonth) <= 0) {
          updatedList = updatedList.filter((g) => g.id !== id);
          idToDelete = id;
        } else {
          const prevMonth = addMonthsToKey(selectedMonth, -1);
          const updatedOriginal: Gasto = {
            ...original,
            endMonth: prevMonth,
          };
          updatedList = updatedList.map((g) => (g.id === original.id ? updatedOriginal : g));
          itemToSave = updatedOriginal;
        }
      } else {
        updatedList = updatedList.filter((g) => g.id !== id);
        idToDelete = id;
      }
    } else {
      updatedList = updatedList.filter((g) => g.id !== id);
      idToDelete = id;
    }

    setGastos(updatedList);
    localStorage.setItem(`gastos_${user.uid}`, JSON.stringify(updatedList));
    if (itemToSave) {
      await addUserGasto(user.uid, itemToSave).catch(console.error);
    }
    if (idToDelete) {
      await deleteUserGasto(user.uid, idToDelete).catch(console.error);
    }
  };

  const handleUpdateShift = async (
    shiftId: string,
    patch: {
      date?: string;
      desc?: string;
      hours?: number;
      quantity?: number | null;
      valueOverride?: number | null;
      received?: boolean;
      paymentDate?: string | null;
      paymentMonthKey?: string | null;
      budgetMonthKey?: string | null;
    },
    isSingleOnly: boolean
  ) => {
    if (!user) return;
    const existingManual = manualShifts.find((m) => m.id === shiftId);
    const isManual = shiftId.startsWith('ms-') || Boolean(existingManual);
    if (isManual && existingManual) {
      const updatedShift: ManualShift = {
        ...existingManual,
        ...(patch.date !== undefined && { date: patch.date }),
        ...(patch.desc !== undefined && { desc: patch.desc }),
        ...(patch.hours !== undefined && { hours: patch.hours }),
        ...(patch.quantity !== undefined && { quantity: patch.quantity }),
        ...(patch.valueOverride !== undefined && {
          valueOverride: patch.valueOverride !== null ? Number(patch.valueOverride) : null,
        }),
        ...(patch.received !== undefined && { received: patch.received }),
        ...(patch.paymentDate !== undefined && { paymentDate: patch.paymentDate || undefined }),
        ...(patch.paymentMonthKey !== undefined && { paymentMonthKey: patch.paymentMonthKey || undefined }),
        ...(patch.budgetMonthKey !== undefined && { budgetMonthKey: patch.budgetMonthKey || undefined }),
      };
      const updatedList = manualShifts.map((ms) => (ms.id === shiftId ? updatedShift : ms));
      setManualShifts(updatedList);
      localStorage.setItem(`manualShifts_${user.uid}`, JSON.stringify(updatedList));
      try {
        await addUserManualShift(user.uid, updatedShift);
      } catch (err) {
        console.error('Failed to update manual shift:', err);
      }
    } else {
      const currentOverride = overrides[shiftId] || {};
      const newOverride: Override = {
        ...currentOverride,
        id: getOverrideDocId(user.uid, shiftId),
        eventId: shiftId,
        userId: user.uid,
        ...(patch.hours !== undefined && { hoursOverride: patch.hours }),
        ...(patch.valueOverride !== undefined && {
          valueOverride: patch.valueOverride !== null ? Number(patch.valueOverride) : null,
          hasValueOverride: patch.valueOverride !== null,
        }),
        ...(patch.received !== undefined && { received: patch.received }),
        ...(patch.budgetMonthKey !== undefined && {
          budgetMonthKey: patch.budgetMonthKey || null,
          budgetMonthKeyOverride: patch.budgetMonthKey || null,
        }),
        ...((patch as any).locationOverride !== undefined && { locationOverride: (patch as any).locationOverride }),
        ...((patch as any).ignore !== undefined && { ignore: (patch as any).ignore }),
      };
      const updatedOverrides = {
        ...overrides,
        [shiftId]: newOverride,
      };
      setOverrides(updatedOverrides);
      localStorage.setItem(`overrides_${user.uid}`, JSON.stringify(updatedOverrides));
      try {
        await setUserOverride(user.uid, shiftId, newOverride);
      } catch (err) {
        console.error('Failed to save shift override:', err);
      }
    }
  };

  const handleUpdateShiftScope = async (
    shiftId: string,
    patch: {
      date?: string;
      desc?: string;
      hours?: number;
      quantity?: number | null;
      valueOverride?: number | null;
      received?: boolean;
      paymentDate?: string | null;
      paymentMonthKey?: string | null;
      budgetMonthKey?: string | null;
    },
    scope: 'single' | 'this_month' | 'from_month' | 'all' = 'single',
    targetMonth?: string,
    dutyTypeId?: string
  ) => {
    if (!user) return;
    const month = targetMonth || selectedMonth;
    const val = patch.valueOverride;

    const existingManual = manualShifts.find((m) => m.id === shiftId);
    const isIndependentExtra =
      dutyTypeId === 'avulso' || Boolean(existingManual?.isExtra);

    if (scope === 'single' || isIndependentExtra) {
      await handleUpdateShift(shiftId, patch, true);
      return;
    }

    if (scope === 'this_month') {
      const targetDtId = dutyTypeId;
      const targetVal = val !== undefined && val !== null ? Number(val) : null;
      const targetHours = patch.hours;

      const dt = config?.dutyTypes.find((d) => d.id === targetDtId);
      const isPackage = dt?.valueMode === 'package';

      // 1. Google Calendar shifts matching dutyTypeId and month
      const updatedOverrides = { ...overrides };
      let overridesChanged = false;
      const modifiedOverrides: Record<string, Override> = {};

      // Filter all evaluated shifts matching this hospital and month
      const matchingCalShifts = allEvaluatedShifts
        .filter((s) => {
          const matchesLocation = targetDtId ? s.dutyTypeId === targetDtId : s.id === shiftId;
          const shiftMonth = s.budgetMonthKey || s.paymentMonthKey || (s.startDate ? s.startDate.slice(0, 7) : '');
          const matchesMonth = shiftMonth === month || s.budgetMonthKey === month || s.paymentMonthKey === month;
          return matchesLocation && matchesMonth && s.source === 'calendar';
        })
        .sort((a, b) => (a.startDate < b.startDate ? -1 : 1));

      matchingCalShifts.forEach((s, idx) => {
        overridesChanged = true;
        const currentOv = updatedOverrides[s.id] || {};
        // For monthly packages, the primary shift holds the overridden package value,
        // and extra shifts have valueOverride set to 0 to avoid duplicating the package
        const valToSet = isPackage ? (idx === 0 ? targetVal : 0) : targetVal;

        const newOv: Override = {
          ...currentOv,
          id: getOverrideDocId(user.uid, s.id),
          eventId: s.id,
          userId: user.uid,
          valueOverride: valToSet,
          hasValueOverride: valToSet !== null,
          ...(s.id === shiftId && targetHours !== undefined ? { hoursOverride: targetHours } : {}),
          ...(s.id === shiftId && patch.received !== undefined ? { received: patch.received } : {}),
          ...(s.id === shiftId && patch.budgetMonthKey !== undefined ? {
            budgetMonthKey: patch.budgetMonthKey || null,
            budgetMonthKeyOverride: patch.budgetMonthKey || null,
          } : {}),
        };
        updatedOverrides[s.id] = newOv;
        modifiedOverrides[s.id] = newOv;
      });

      // If no calendar shifts were matched through allEvaluatedShifts but shiftId is a calendar shift
      if (matchingCalShifts.length === 0 && !shiftId.startsWith('ms-')) {
        const currentOv = updatedOverrides[shiftId] || {};
        const newOv: Override = {
          ...currentOv,
          id: getOverrideDocId(user.uid, shiftId),
          eventId: shiftId,
          userId: user.uid,
          valueOverride: targetVal,
          hasValueOverride: targetVal !== null,
          ...(targetHours !== undefined ? { hoursOverride: targetHours } : {}),
          ...(patch.received !== undefined ? { received: patch.received } : {}),
          ...(patch.budgetMonthKey !== undefined ? {
            budgetMonthKey: patch.budgetMonthKey || null,
            budgetMonthKeyOverride: patch.budgetMonthKey || null,
          } : {}),
        };
        updatedOverrides[shiftId] = newOv;
        modifiedOverrides[shiftId] = newOv;
        overridesChanged = true;
      }

      if (overridesChanged) {
        setOverrides(updatedOverrides);
        localStorage.setItem(`overrides_${user.uid}`, JSON.stringify(updatedOverrides));
      }

      // 2. Manual shifts matching dutyTypeId and month
      let manualChanged = false;
      const modifiedManualList: ManualShift[] = [];
      const matchingManualShifts = manualShifts
        .filter((ms) => {
          const matchesLocation = targetDtId ? ms.dutyTypeId === targetDtId : ms.id === shiftId;
          const shiftMonth = ms.budgetMonthKey || ms.paymentMonthKey || (ms.date ? ms.date.slice(0, 7) : '');
          const matchesMonth = shiftMonth === month || ms.budgetMonthKey === month || ms.paymentMonthKey === month;
          return matchesLocation && matchesMonth;
        })
        .sort((a, b) => (a.date < b.date ? -1 : 1));

      const updatedManualShifts = manualShifts.map((ms) => {
        const mIdx = matchingManualShifts.findIndex((m) => m.id === ms.id);
        if (mIdx !== -1) {
          manualChanged = true;
          const valToSet = isPackage ? (mIdx === 0 && matchingCalShifts.length === 0 ? targetVal : 0) : targetVal;
          const updatedMS: ManualShift = {
            ...ms,
            valueOverride: valToSet,
            ...(ms.id === shiftId && targetHours !== undefined ? { hours: targetHours } : {}),
            ...(ms.id === shiftId && patch.received !== undefined ? { received: patch.received } : {}),
            ...(ms.id === shiftId && patch.budgetMonthKey !== undefined ? { budgetMonthKey: patch.budgetMonthKey || undefined } : {}),
          };
          modifiedManualList.push(updatedMS);
          return updatedMS;
        }
        return ms;
      });

      if (manualChanged) {
        setManualShifts(updatedManualShifts);
        localStorage.setItem(`manualShifts_${user.uid}`, JSON.stringify(updatedManualShifts));
      }

      // 3. Persist each modified shift directly to Firestore
      const savePromises: Promise<any>[] = [];
      for (const [id, ov] of Object.entries(modifiedOverrides)) {
        savePromises.push(setUserOverride(user.uid, id, ov));
      }
      for (const ms of modifiedManualList) {
        savePromises.push(addUserManualShift(user.uid, ms));
      }

      try {
        await Promise.allSettled(savePromises);
      } catch (err) {
        console.error('Error saving individual shift overrides:', err);
      }

      // Also sync full batch to keep storage & Firestore completely clean
      saveUserShiftsAndOverridesBatch(
        user.uid,
        manualChanged ? updatedManualShifts : manualShifts,
        overridesChanged ? updatedOverrides : overrides
      ).catch((err) => console.warn('Background batch sync:', err));

      return;
    }

    if (scope === 'from_month' || scope === 'all') {
      if (dutyTypeId && handleUpdateDutyTypeRule) {
        const targetShiftObj = allEvaluatedShifts.find((s) => s.id === shiftId);
        await handleUpdateDutyTypeRule(
          dutyTypeId,
          Number(val) || 0,
          scope,
          month,
          targetShiftObj?.isWeekend
        );
      }
      // For the specific shift, clear its individual valueOverride so it obeys the new base rule
      await handleUpdateShift(shiftId, {
        ...patch,
        valueOverride: null,
      }, false);
    }
  };

  const handleUpdateDutyTypeRule = async (
    dutyTypeId: string,
    newValue: number,
    scope: 'from_month' | 'all' = 'from_month',
    effectiveFromMonth?: string,
    isWeekend?: boolean
  ) => {
    if (!user || !config) return;
    const updatedDutyTypes = config.dutyTypes.map((dt) => {
      if (dt.id === dutyTypeId) {
        const copy: DutyType = JSON.parse(JSON.stringify(dt));
        if (scope === 'all') {
          // Retroactive: update for all time
          if (copy.valueMode === 'package') {
            copy.packageValue = newValue;
          } else if (copy.rules && copy.rules.length > 0) {
            let ruleIdx = -1;
            if (isWeekend !== undefined) {
              ruleIdx = copy.rules.findIndex((r) =>
                isWeekend ? r.dayScope === 'weekend' : (r.dayScope === 'weekday' || r.dayScope === 'any')
              );
            }
            if (ruleIdx === -1) ruleIdx = 0;
            copy.rules = copy.rules.map((rule, idx) => (idx === ruleIdx ? { ...rule, value: newValue } : rule));
          } else if (copy.tiers && copy.tiers.length > 0) {
            copy.tiers[0] = { ...copy.tiers[0], pricePerUnit: newValue };
          }
          return copy;
        } else {
          // Future from month: archive current version in history
          const fromMonth = effectiveFromMonth || selectedMonth || todayKey();
          const currentEff = copy.effectiveFromPaymentMonth || '1970-01';
          let history = copy.history ? [...copy.history] : [];

          // Remove any existing history items with effectiveFromPaymentMonth >= fromMonth to avoid duplicates
          history = history.filter((h) => (h.effectiveFromPaymentMonth || '1970-01') < fromMonth);

          if (currentEff < fromMonth) {
            const historyItem: DutyTypeHistoryItem = {
              id: `h-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
              effectiveFromPaymentMonth: currentEff,
              packageValue: copy.packageValue,
              rules: copy.rules ? JSON.parse(JSON.stringify(copy.rules)) : undefined,
              tiers: copy.tiers ? JSON.parse(JSON.stringify(copy.tiers)) : undefined,
            };
            history.push(historyItem);
          }

          copy.effectiveFromPaymentMonth = fromMonth;
          copy.history = history;

          if (copy.valueMode === 'package') {
            copy.packageValue = newValue;
          } else if (copy.rules && copy.rules.length > 0) {
            let ruleIdx = -1;
            if (isWeekend !== undefined) {
              ruleIdx = copy.rules.findIndex((r) =>
                isWeekend ? r.dayScope === 'weekend' : (r.dayScope === 'weekday' || r.dayScope === 'any')
              );
            }
            if (ruleIdx === -1) ruleIdx = 0;
            copy.rules = copy.rules.map((rule, idx) => (idx === ruleIdx ? { ...rule, value: newValue } : rule));
          } else if (copy.tiers && copy.tiers.length > 0) {
            copy.tiers[0] = { ...copy.tiers[0], pricePerUnit: newValue };
          }
          return copy;
        }
      }
      return dt;
    });
    const newConfig = { ...config, dutyTypes: updatedDutyTypes };
    await handleSaveConfig(newConfig);
  };

  const handleDeleteGasto = async (id: string) => {
    // Keep backward compatibility
    await handleDeleteGastoFull(id, false);
  };

  const handleToggleGastoPaid = async (id: string, monthKey: string) => {
    if (!user) return;
    const targetGasto = gastos.find((g) => g.id === id);
    if (!targetGasto) return;

    let updatedGasto: Gasto;
    if (targetGasto.type === 'unico') {
      const isCurrentlyPaid = Boolean(
        targetGasto.paid || (targetGasto.paidMonths && targetGasto.paidMonths.includes(monthKey))
      );
      const newPaid = !isCurrentlyPaid;
      updatedGasto = {
        ...targetGasto,
        paid: newPaid,
        paidMonths: newPaid ? [monthKey] : [],
      };
    } else {
      const paidMonths = targetGasto.paidMonths ? [...targetGasto.paidMonths] : [];
      const isCurrentlyPaid = paidMonths.includes(monthKey);
      const newPaidMonths = isCurrentlyPaid
        ? paidMonths.filter((m) => m !== monthKey)
        : [...paidMonths, monthKey];
      updatedGasto = {
        ...targetGasto,
        paidMonths: newPaidMonths,
      };
    }

    const updatedList = gastos.map((g) => (g.id === id ? updatedGasto : g));
    setGastos(updatedList);
    localStorage.setItem(`gastos_${user.uid}`, JSON.stringify(updatedList));

    try {
      await addUserGasto(user.uid, updatedGasto);
    } catch (err) {
      console.error('Failed to save gasto paid state:', err);
    }
  };

  const handleToggleReceived = async (id: string) => {
    if (!user) return;
    const isManual = id.startsWith('ms-') || manualShifts.some((m) => m.id === id);
    if (isManual) {
      const targetShift = manualShifts.find((ms) => ms.id === id);
      if (!targetShift) return;
      const updatedShift: ManualShift = { ...targetShift, received: !targetShift.received };
      setManualShifts((prev) => {
        const updated = prev.map((ms) => (ms.id === id ? updatedShift : ms));
        localStorage.setItem(`manualShifts_${user.uid}`, JSON.stringify(updated));
        return updated;
      });
      try {
        await addUserManualShift(user.uid, updatedShift);
      } catch (err) {
        console.error('Failed to save manual shift received state:', err);
      }
    } else {
      const currentOverride = overrides[id] || {};
      const currentVal = Boolean(currentOverride.received);
      const newReceived = !currentVal;

      const newOverride: Override = {
        ...currentOverride,
        id: getOverrideDocId(user.uid, id),
        eventId: id,
        userId: user.uid,
        received: newReceived,
      };
      const updated = {
        ...overrides,
        [id]: newOverride,
      };
      setOverrides(updated);
      localStorage.setItem(`overrides_${user.uid}`, JSON.stringify(updated));

      try {
        await setUserOverride(user.uid, id, { received: newReceived });
      } catch (err) {
        console.error('Failed to save override:', err);
      }
    }
  };

  const handleSetShiftsReceived = async (ids: string[], targetState: boolean) => {
    if (!user || ids.length === 0) return;
    const idSet = new Set(ids);

    const updatedManualList: ManualShift[] = [];
    const nextManualShifts = manualShifts.map((ms) => {
      if (idSet.has(ms.id) && Boolean(ms.received) !== targetState) {
        const upd = { ...ms, received: targetState };
        updatedManualList.push(upd);
        return upd;
      }
      return ms;
    });

    if (updatedManualList.length > 0) {
      setManualShifts(nextManualShifts);
      localStorage.setItem(`manualShifts_${user.uid}`, JSON.stringify(nextManualShifts));
    }

    const updatedOverridesMap: Record<string, Override> = { ...overrides };
    const modifiedOverrides: Array<{ id: string; ov: Override }> = [];
    ids.forEach((id) => {
      const isManual = id.startsWith('ms-') || manualShifts.some((m) => m.id === id);
      if (isManual) return;
      const currentOv: Partial<Override> = updatedOverridesMap[id] || {};
      if (Boolean(currentOv.received) !== targetState) {
        const newOv: Override = {
          ...currentOv,
          id: getOverrideDocId(user.uid, id),
          eventId: id,
          userId: user.uid,
          received: targetState,
        };
        updatedOverridesMap[id] = newOv;
        modifiedOverrides.push({ id, ov: newOv });
      }
    });

    if (modifiedOverrides.length > 0) {
      setOverrides(updatedOverridesMap);
      localStorage.setItem(`overrides_${user.uid}`, JSON.stringify(updatedOverridesMap));
    }

    if (updatedManualList.length > 0 || modifiedOverrides.length > 0) {
      try {
        await saveUserShiftsAndOverridesBatch(user.uid, nextManualShifts, updatedOverridesMap);
      } catch (err) {
        console.error('Failed to batch save received states:', err);
      }
    }
  };

  const handleIgnoreShift = (id: string) => {
    if (!user) return;
    setPendingIgnoreShiftId(id);
  };

  const handleConfirmIgnoreShift = async () => {
    if (!user || !pendingIgnoreShiftId) return;
    const id = pendingIgnoreShiftId;
    setPendingIgnoreShiftId(null);

    const isManual = id.startsWith('ms-') || manualShifts.some((m) => m.id === id);
    if (isManual) {
      const updated = manualShifts.filter((ms) => ms.id !== id);
      setManualShifts(updated);
      localStorage.setItem(`manualShifts_${user.uid}`, JSON.stringify(updated));
      try {
        await deleteUserManualShift(user.uid, id);
      } catch (err) {
        console.error('Failed to delete manual shift:', err);
      }
    } else {
      const newOverride: Override = {
        ...(overrides[id] || {}),
        id: getOverrideDocId(user.uid, id),
        eventId: id,
        userId: user.uid,
        ignore: true,
      };
      const updated = {
        ...overrides,
        [id]: newOverride,
      };
      setOverrides(updated);
      localStorage.setItem(`overrides_${user.uid}`, JSON.stringify(updated));
      try {
        await setUserOverride(user.uid, id, { ignore: true });
      } catch (err) {
        console.error('Failed to save ignore override:', err);
      }
    }
  };

  const handleAddManualShift = async (newMS: Omit<ManualShift, 'userId'>) => {
    if (!user) return;
    const shift: ManualShift = { ...newMS, userId: user.uid };
    const updated = [...manualShifts, shift];
    setManualShifts(updated);
    localStorage.setItem(`manualShifts_${user.uid}`, JSON.stringify(updated));
    try {
      await addUserManualShift(user.uid, shift);
    } catch (err) {
      console.error('Failed to add manual shift:', err);
    }
  };

  const handleOpenManualShiftModal = (dutyTypeId?: string | null, defaultDate?: string) => {
    if (dutyTypeId && dutyTypeId !== 'avulso') {
      const typeObj = config?.dutyTypes.find((d) => d.id === dutyTypeId) || null;
      setSelectedManualShiftDutyType(typeObj);
    } else {
      setSelectedManualShiftDutyType(null);
    }
    setManualShiftDefaultDate(defaultDate);
    setIsManualShiftModalOpen(true);
  };

  const handleExportCSV = () => {
    if (!config) return;
    const csvEscape = (val: unknown): string => {
      const str = String(val ?? '').replace(/"/g, '""');
      return `"${str}"`;
    };
    const monthShifts = allEvaluatedShifts.filter((s) => (s.budgetMonthKey || s.paymentMonthKey) === selectedMonth);
    let csv = '\uFEFF'; // UTF-8 BOM for Excel
    csv += 'Tipo,Data,Local/Descrição,Quantidade/Horas,Valor,Tipo de Renda\n';

    monthShifts.forEach((s) => {
      const dt = config.dutyTypes.find((d) => d.id === s.dutyTypeId);
      const isBruto = s.incomeType ? s.incomeType === 'bruto' : (dt?.incomeType === 'bruto');
      const incomeLabel = isBruto ? 'Bruto' : 'Líquido';
      const typeName = s.dutyTypeName || dt?.name || 'Plantão Avulso';
      csv += [
        csvEscape('Plantão'),
        csvEscape(s.startDate),
        csvEscape(`${typeName} - ${s.title}`),
        csvEscape(s.displayAmount),
        csvEscape(s.value.toFixed(2)),
        csvEscape(incomeLabel),
      ].join(',') + '\n';
    });

    const activeExpenses = getMonthlyExpenses(gastos, selectedMonth);

    activeExpenses.forEach((g) => {
      csv += [
        csvEscape('Gasto'),
        csvEscape(g.paymentDate || `${selectedMonth}-01`),
        csvEscape(g.desc),
        csvEscape(''),
        csvEscape((-g.amount).toFixed(2)),
        csvEscape(g.category || ''),
      ].join(',') + '\n';
    });

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `plantoes_${selectedMonth}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleExportBackup = () => {
    if (!user || !config) return;
    const payload: BackupPayload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      sourceEmail: user.email,
      config,
      gastos,
      manualShifts,
      overrides,
      calendarEvents: rawEvents,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `organice-backup-${new Date().toISOString().slice(0, 10)}.json`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleImportBackup = async (payload: BackupPayload) => {
    if (!user) {
      throw new Error('Usuário não autenticado.');
    }

    let hasConfig = false;
    if (payload.config && typeof payload.config === 'object') {
      const mergedConfig: AppConfig = {
        ...payload.config,
        hasSeenGuide: true,
      };
      hasConfig = true;
      await handleSaveConfig(mergedConfig);
    }

    // Merge Gastos
    const gastosMap = new Map<string, Gasto>(gastos.map((g) => [g.id, g]));
    let importedGastosCount = 0;
    (payload.gastos || []).forEach((item) => {
      const clean = sanitizeImportedGasto(item, user.uid);
      if (clean) {
        gastosMap.set(clean.id, clean);
        importedGastosCount += 1;
      }
    });
    const mergedGastos = Array.from(gastosMap.values());
    setGastos(mergedGastos);
    if (mergedGastos.length > 0) {
      await saveUserGastosBatch(user.uid, mergedGastos);
    }

    // Merge Manual Shifts
    const shiftsMap = new Map<string, ManualShift>(manualShifts.map((s) => [s.id, s]));
    let importedShiftsCount = 0;
    (payload.manualShifts || []).forEach((item) => {
      const clean = sanitizeImportedManualShift(item, user.uid);
      if (clean) {
        shiftsMap.set(clean.id, clean);
        importedShiftsCount += 1;
      }
    });
    const mergedShifts = Array.from(shiftsMap.values());
    setManualShifts(mergedShifts);

    // Merge Overrides (recomputing override document IDs for current UID)
    const mergedOverrides: Record<string, Override> = { ...overrides };
    let importedOverridesCount = 0;
    Object.entries(payload.overrides || {}).forEach(([key, ov]) => {
      const clean = sanitizeImportedOverride(ov, key, user.uid);
      if (clean) {
        mergedOverrides[clean.eventId] = clean;
        importedOverridesCount += 1;
      }
    });
    setOverrides(mergedOverrides);

    if (mergedShifts.length > 0 || Object.keys(mergedOverrides).length > 0) {
      await saveUserShiftsAndOverridesBatch(user.uid, mergedShifts, mergedOverrides);
    }

    // Merge Calendar Events if in Google Calendar mode
    if (isCalendarMode && Array.isArray(payload.calendarEvents) && payload.calendarEvents.length > 0) {
      const eventsMap = new Map<string, CalendarEvent>(rawEvents.map((ev) => [ev.id, ev]));
      payload.calendarEvents.forEach((ev) => {
        if (ev && ev.id) {
          eventsMap.set(ev.id, ev);
        }
      });
      const mergedEvents = Array.from(eventsMap.values());
      setRawEvents(mergedEvents);
      await saveUserCalendarEventsBatch(user.uid, mergedEvents);
    }

    return {
      gastosCount: importedGastosCount,
      shiftsCount: importedShiftsCount,
      overridesCount: importedOverridesCount,
      hasConfig,
      sourceEmail: payload.sourceEmail || null,
    };
  };

  const handleImportFromLegacyProject = async () => {
    const legacyBackup = await fetchLegacyProjectBackup();
    return handleImportBackup(legacyBackup);
  };

  const availableCalendars = useMemo(
    () => (isCalendarMode ? resolveAvailableCalendars(config?.availableCalendars, rawEvents) : []),
    [isCalendarMode, config?.availableCalendars, rawEvents]
  );

  const visibleRawEvents = useMemo(() => {
    if (!isCalendarMode) return [];
    if (!config || config.selectedCalendarIds === undefined) return rawEvents;
    const selectedSet = new Set(config.selectedCalendarIds);
    const primaryCalId = availableCalendars.find((c) => c.primary)?.id;
    return rawEvents.filter((ev) => {
      const evCalId = ev.calendarId || 'primary';
      if (selectedSet.has(evCalId)) return true;
      if (evCalId === 'primary' && primaryCalId && selectedSet.has(primaryCalId)) return true;
      if (primaryCalId && evCalId === primaryCalId && selectedSet.has('primary')) return true;
      return false;
    });
  }, [isCalendarMode, rawEvents, config?.selectedCalendarIds, availableCalendars]);

  const handleUpdateSelectedCalendars = async (nextSelectedIds: string[]) => {
    if (!user || !config) return;
    const nextConfig: AppConfig = {
      ...config,
      availableCalendars: availableCalendars.length > 0 ? availableCalendars : config.availableCalendars,
      selectedCalendarIds: nextSelectedIds,
    };
    await handleSaveConfig(nextConfig);

    // If newly enabled calendars have no cached events yet and a token is available, sync silently
    const primaryCalId = availableCalendars.find((c) => c.primary)?.id;
    const missingAnyEvents = nextSelectedIds.some((id) => {
      return !rawEvents.some((ev) => {
        const evCalId = ev.calendarId || 'primary';
        if (evCalId === id) return true;
        if (id === primaryCalId && evCalId === 'primary') return true;
        if (id === 'primary' && primaryCalId && evCalId === primaryCalId) return true;
        return false;
      });
    });

    const activeToken = token || localStorage.getItem(`google_token_${user.uid}`);
    if (missingAnyEvents && activeToken && nextSelectedIds.length > 0) {
      await syncCalendarWithIds(nextSelectedIds, false, nextConfig);
    }
  };

  const handleSaveSettingsConfig = async (newConfig: AppConfig) => {
    const prevMonthsBack = config?.monthsBack;
    const prevMonthsFwd = config?.monthsFwd;
    await handleSaveConfig(newConfig);

    if (!user || !isCalendarMode) return;
    const activeToken = token || localStorage.getItem(`google_token_${user.uid}`);
    if (!activeToken) return;

    const rangeChanged = prevMonthsBack !== newConfig.monthsBack || prevMonthsFwd !== newConfig.monthsFwd;
    const primaryCalId = availableCalendars.find((c) => c.primary)?.id;
    const targetIds = newConfig.selectedCalendarIds;
    const missingAnyEvents =
      Array.isArray(targetIds) &&
      targetIds.some((id) => {
        return !rawEvents.some((ev) => {
          const evCalId = ev.calendarId || 'primary';
          if (evCalId === id) return true;
          if (id === primaryCalId && evCalId === 'primary') return true;
          if (id === 'primary' && primaryCalId && evCalId === primaryCalId) return true;
          return false;
        });
      });

    if (rangeChanged || (missingAnyEvents && targetIds && targetIds.length > 0)) {
      await syncCalendarWithIds(targetIds, false, newConfig);
    }
  };

  // Evaluate final list of recognized shifts
  const allEvaluatedShifts = config
    ? getAllShifts(visibleRawEvents, manualShifts, overrides, config.dutyTypes)
    : [];

  const monthsList = config ? getMonthsList(allEvaluatedShifts, gastos, selectedMonth) : [selectedMonth];

  return (
    <div className="min-h-screen bg-slate-50/80 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-slate-50 via-slate-50 to-slate-100/70 text-slate-800 font-sans antialiased" id="app-root">
      {needsAuth ? (
        // Landing Page with pre-login mode selection
        <div className="flex flex-col items-center justify-center min-h-screen px-4 py-12" id="landing-page">
          <div className="w-full max-w-md bg-white p-7 sm:p-8 rounded-2xl border border-gray-100 shadow-xl space-y-6 flex flex-col items-center text-center">
            <div className="flex items-center justify-center gap-2.5">
              <div className="relative">
                <Calendar className="w-8 h-8 text-[#3d7a68]" />
                <Sparkles className="w-4 h-4 text-amber-500 absolute -top-1 -right-1 animate-pulse" />
              </div>
              <h1 className="font-display text-3xl font-extrabold text-gray-900 tracking-tight">
                OrgaNice
              </h1>
            </div>

            {selectedAuthMode === 'choose' && (
              <div className="w-full space-y-3 border-t border-gray-100 pt-5 text-center" id="auth-mode-selector">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedAuthMode('google');
                    setLoginError(null);
                    setNativeInfoMessage(null);
                  }}
                  className="w-full p-4 rounded-xl border border-gray-200 hover:border-[#3d7a68] hover:bg-emerald-50/40 transition-all text-center flex items-center justify-center gap-3 cursor-pointer group shadow-2xs"
                  id="choose-google-mode-btn"
                >
                  <div className="w-9 h-9 rounded-xl bg-emerald-50 text-[#3d7a68] border border-emerald-200/60 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                    <Calendar className="w-4.5 h-4.5" />
                  </div>
                  <span className="font-display font-extrabold text-sm text-gray-900">
                    Conectar ao Google Agenda
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedAuthMode('native');
                    setNativeAuthAction('login');
                    setLoginError(null);
                    setNativeInfoMessage(null);
                  }}
                  className="w-full p-4 rounded-xl border border-gray-200 hover:border-[#3d7a68] hover:bg-emerald-50/40 transition-all text-center flex items-center justify-center gap-3 cursor-pointer group shadow-2xs"
                  id="choose-native-mode-btn"
                >
                  <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-700 border border-slate-200/80 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                    <Mail className="w-4.5 h-4.5" />
                  </div>
                  <span className="font-display font-extrabold text-sm text-gray-900">
                    E-mail e senha
                  </span>
                </button>
              </div>
            )}

            {selectedAuthMode === 'google' && (
              <div className="w-full space-y-4 border-t border-gray-100 pt-5 flex flex-col items-center">
                <div className="w-full flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedAuthMode('choose');
                      setLoginError(null);
                    }}
                    className="inline-flex items-center gap-1 font-bold text-gray-500 hover:text-[#3d7a68] transition cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Voltar</span>
                  </button>
                  <span className="font-bold text-[#3d7a68] bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-100">
                    Modo Google Agenda
                  </span>
                </div>

                {isInIframe && (
                  <div className="p-4 bg-amber-50 text-amber-800 rounded-xl border border-amber-200 text-xs text-left space-y-2 leading-relaxed animate-fade-in" id="iframe-warning">
                    <div className="flex items-center gap-1.5 font-bold text-amber-900">
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>Visualização Restrita (Iframe)</span>
                    </div>
                    <p>
                      As regras de segurança do navegador (bloqueio de cookies de terceiros em iframes) impedem o login do Google dentro deste painel de pré-visualização.
                    </p>
                    <p className="font-semibold text-amber-900">
                      Para fazer login com o Google, abra em uma nova aba ou utilize a opção <strong>E-mail e senha</strong> na tela anterior.
                    </p>
                  </div>
                )}

                <GSIButton onClick={handleLogin} disabled={isLoggingIn} />
                {isLoggingIn && (
                  <span className="text-xs text-[#3d7a68] font-medium animate-pulse">
                    Conectando...
                  </span>
                )}
                {loginError && (
                  <p className="text-xs text-red-600 bg-red-50 p-2.5 rounded-xl border border-red-100 w-full leading-relaxed">
                    {loginError}
                  </p>
                )}
              </div>
            )}

            {selectedAuthMode === 'native' && (
              <div className="w-full space-y-4 border-t border-gray-100 pt-5 text-left">
                <div className="flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedAuthMode('choose');
                      setLoginError(null);
                      setNativeInfoMessage(null);
                    }}
                    className="inline-flex items-center gap-1 font-bold text-gray-500 hover:text-[#3d7a68] transition cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Voltar</span>
                  </button>
                  <span className="font-bold text-slate-700 bg-slate-100 px-2.5 py-1 rounded-lg border border-slate-200">
                    E-mail e senha
                  </span>
                </div>

                {nativeAuthAction !== 'reset' && (
                  <div className="grid grid-cols-2 gap-1 bg-slate-100 p-1 rounded-xl">
                    <button
                      type="button"
                      onClick={() => {
                        setNativeAuthAction('login');
                        setLoginError(null);
                        setNativeInfoMessage(null);
                      }}
                      className={`py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                        nativeAuthAction === 'login'
                          ? 'bg-white text-slate-900 shadow-2xs'
                          : 'text-gray-500 hover:text-gray-800'
                      }`}
                    >
                      Entrar
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setNativeAuthAction('register');
                        setLoginError(null);
                        setNativeInfoMessage(null);
                      }}
                      className={`py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                        nativeAuthAction === 'register'
                          ? 'bg-white text-slate-900 shadow-2xs'
                          : 'text-gray-500 hover:text-gray-800'
                      }`}
                    >
                      Criar conta
                    </button>
                  </div>
                )}

                <form onSubmit={handleNativeAuthSubmit} className="space-y-3">
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-bold text-gray-500 uppercase">E-mail</label>
                    <input
                      type="email"
                      required
                      value={nativeEmail}
                      onChange={(e) => setNativeEmail(e.target.value)}
                      placeholder="seu@email.com"
                      className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs text-gray-800 focus:outline-[#3d7a68] bg-white"
                      autoComplete="email"
                    />
                  </div>

                  {nativeAuthAction !== 'reset' && (
                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-bold text-gray-500 uppercase">Senha</label>
                      <div className="relative">
                        <input
                          type={showNativePassword ? 'text' : 'password'}
                          required
                          minLength={6}
                          value={nativePassword}
                          onChange={(e) => setNativePassword(e.target.value)}
                          placeholder="Mínimo de 6 caracteres"
                          className="w-full pl-3 pr-9 py-2 border border-gray-200 rounded-xl text-xs text-gray-800 focus:outline-[#3d7a68] bg-white"
                          autoComplete={nativeAuthAction === 'register' ? 'new-password' : 'current-password'}
                        />
                        <button
                          type="button"
                          onClick={() => setShowNativePassword((prev) => !prev)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
                          tabIndex={-1}
                        >
                          {showNativePassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                  )}

                  {nativeAuthAction === 'register' && (
                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-bold text-gray-500 uppercase">Confirmar senha</label>
                      <input
                        type={showNativePassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={nativeConfirmPassword}
                        onChange={(e) => setNativeConfirmPassword(e.target.value)}
                        placeholder="Repita a senha"
                        className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs text-gray-800 focus:outline-[#3d7a68] bg-white"
                        autoComplete="new-password"
                      />
                    </div>
                  )}

                  {loginError && (
                    <p className="text-xs text-red-600 bg-red-50 p-2.5 rounded-xl border border-red-100 leading-relaxed">
                      {loginError}
                    </p>
                  )}

                  {nativeInfoMessage && (
                    <div className="text-xs text-emerald-800 bg-emerald-50 p-3 rounded-xl border border-emerald-200 leading-relaxed flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{nativeInfoMessage}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isLoggingIn}
                    className="w-full py-2.5 bg-[#3d7a68] hover:bg-[#326556] text-white font-bold rounded-xl text-xs shadow-xs transition cursor-pointer disabled:opacity-60 flex items-center justify-center gap-1.5"
                  >
                    {nativeAuthAction === 'reset' && <KeyRound className="w-3.5 h-3.5" />}
                    <span>
                      {isLoggingIn
                        ? 'Processando...'
                        : nativeAuthAction === 'login'
                        ? 'Entrar'
                        : nativeAuthAction === 'register'
                        ? 'Criar conta e entrar'
                        : 'Enviar e-mail de recuperação'}
                    </span>
                  </button>

                  <div className="flex items-center justify-between pt-1 text-[11px]">
                    {nativeAuthAction === 'login' && (
                      <button
                        type="button"
                        onClick={() => {
                          setNativeAuthAction('reset');
                          setLoginError(null);
                          setNativeInfoMessage(null);
                        }}
                        className="font-semibold text-[#3d7a68] hover:underline cursor-pointer"
                      >
                        Esqueci minha senha
                      </button>
                    )}
                    {nativeAuthAction === 'reset' && (
                      <button
                        type="button"
                        onClick={() => {
                          setNativeAuthAction('login');
                          setLoginError(null);
                          setNativeInfoMessage(null);
                        }}
                        className="font-semibold text-[#3d7a68] hover:underline cursor-pointer"
                      >
                        Voltar para o login
                      </button>
                    )}
                  </div>
                </form>
              </div>
            )}

            <div className="flex items-center gap-1 text-[10px] text-gray-400 font-medium">
              <Lock className="w-3 h-3" />
              Sua privacidade é absoluta. O desenvolvedor não vê seus dados.
            </div>
          </div>
        </div>
      ) : (
        // Application Dashboard View
        <main className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 pt-[calc(0.75rem+env(safe-area-inset-top))] pb-[calc(6rem+env(safe-area-inset-bottom))] md:py-6 space-y-4" id="dashboard-view">
          {config && user ? (
            <>
              {syncError && (() => {
                const isIframe = syncError.startsWith('iframe_detected:');
                const isConsent = syncError.startsWith('consent_missing:');
                const isExpired = syncError.startsWith('token_expired:');
                const isPopupBlocked = syncError.startsWith('popup_blocked:');
                const isApiDisabled = syncError.startsWith('google_api_disabled:');
                
                // Extrair a mensagem limpa
                const cleanMsg = syncError.includes(':') 
                  ? syncError.substring(syncError.indexOf(':') + 1).trim() 
                  : syncError;

                return (
                  <div className="p-4 bg-amber-50 text-amber-800 rounded-xl border border-amber-200 text-xs leading-relaxed space-y-3 shadow-xs animate-fade-in" id="sync-error-banner">
                    <div className="flex items-start gap-2.5">
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <div className="flex-1 space-y-1">
                        <span className="font-bold text-amber-950 block">Sincronização interrompida</span>
                        <span className="text-amber-850 font-medium block">{cleanMsg}</span>
                      </div>
                    </div>
                    
                    <div className="flex flex-wrap gap-2 pt-1 pl-6">
                      {(isConsent || isExpired || isPopupBlocked) && (
                        <button
                          onClick={async () => {
                            setSyncError(null);
                            await handleLogin();
                          }}
                          className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg font-bold transition-all shadow-2xs hover:shadow-xs text-[11px] cursor-pointer"
                        >
                          Reconectar conta do Google
                        </button>
                      )}
                      
                      {isIframe && (
                        <a
                          href={window.location.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg font-bold transition-all shadow-2xs hover:shadow-xs text-[11px] cursor-pointer inline-flex items-center"
                        >
                          Abrir em nova aba ↗
                        </a>
                      )}

                      <button
                        onClick={handleSyncCalendar}
                        disabled={isSyncing}
                        className="px-3 py-1.5 bg-white border border-amber-200 text-amber-800 hover:bg-amber-100 rounded-lg font-bold transition-all text-[11px] disabled:opacity-50 cursor-pointer"
                      >
                        {isSyncing ? 'Sincronizando...' : 'Tentar novamente'}
                      </button>
                      
                      <button
                        onClick={() => setSyncError(null)}
                        className="px-3 py-1.5 text-amber-600 hover:text-amber-800 font-medium text-[11px] cursor-pointer"
                      >
                        Dispensar aviso
                      </button>
                    </div>
                  </div>
                );
              })()}

              <Header
                currentUserEmail={user.email || ''}
                lastSync={isSyncing ? null : lastSyncAt}
                onOpenSettings={() => setIsSettingsOpen(true)}
                onOpenGuide={() => setIsGuideOpen(true)}
                onSync={handleSyncCalendar}
                onLogout={handleLogout}
                isSyncing={isSyncing}
                isOfflineMode={isOfflineMode}
                isPrivacyActive={isPrivacyActive}
                onTogglePrivacy={handleTogglePrivacy}
                isCalendarMode={isCalendarMode}
              />

              {/* Desktop Horizontal Navigation */}
              <div className="hidden md:flex bg-slate-100/90 p-1.5 rounded-2xl border border-slate-200/80 items-center gap-1 overflow-x-auto" id="main-tab-switcher">
                <button
                  type="button"
                  onClick={() => setActiveTab('home')}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold transition-all whitespace-nowrap cursor-pointer ${
                    activeTab === 'home'
                      ? 'bg-white text-[#3d7a68] shadow-xs border border-slate-200/60'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
                  }`}
                >
                  <Calendar className="w-4 h-4" />
                  <span>Agenda</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('historico')}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold transition-all whitespace-nowrap cursor-pointer ${
                    activeTab === 'historico'
                      ? 'bg-white text-[#3d7a68] shadow-xs border border-slate-200/60'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
                  }`}
                >
                  <ClipboardList className="w-4 h-4" />
                  <span>Pagamentos</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('gastos')}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold transition-all whitespace-nowrap cursor-pointer ${
                    activeTab === 'gastos'
                      ? 'bg-white text-[#3d7a68] shadow-xs border border-slate-200/60'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
                  }`}
                >
                  <Receipt className="w-4 h-4" />
                  <span>Gastos</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('estatisticas')}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold transition-all whitespace-nowrap cursor-pointer ${
                    activeTab === 'estatisticas'
                      ? 'bg-white text-[#3d7a68] shadow-xs border border-slate-200/60'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
                  }`}
                >
                  <BarChart3 className="w-4 h-4" />
                  <span>Estatísticas</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('investimentos')}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold transition-all whitespace-nowrap cursor-pointer ${
                    activeTab === 'investimentos'
                      ? 'bg-white text-[#3d7a68] shadow-xs border border-slate-200/60'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
                  }`}
                >
                  <TrendingUp className="w-4 h-4" />
                  <span>Finanças</span>
                </button>
              </div>

              {activeTab === 'home' && (
                <CalendarView
                  shifts={allEvaluatedShifts}
                  rawEvents={visibleRawEvents}
                  dutyTypes={config.dutyTypes}
                  overrides={overrides}
                  isPrivacyActive={isPrivacyActive}
                  weekStartDay={config.weekStartDay}
                  onToggleReceived={handleToggleReceived}
                  onIgnoreShift={handleIgnoreShift}
                  onUpdateShift={handleUpdateShift}
                  onUpdateShiftScope={handleUpdateShiftScope}
                  onUpdateDutyTypeRule={handleUpdateDutyTypeRule}
                  onAddManualShiftTrigger={handleOpenManualShiftModal}
                  isCalendarMode={isCalendarMode}
                  availableCalendars={availableCalendars}
                  selectedCalendarIds={config.selectedCalendarIds}
                  onChangeSelectedCalendars={handleUpdateSelectedCalendars}
                  onSyncCalendar={handleSyncCalendar}
                  isSyncing={isSyncing}
                />
              )}

              {activeTab === 'historico' && (
                <HistoricoView
                  shifts={allEvaluatedShifts}
                  gastos={gastos}
                  dutyTypes={config.dutyTypes}
                  rawEvents={visibleRawEvents}
                  months={monthsList}
                  selectedMonth={selectedMonth}
                  onMonthChange={setSelectedMonth}
                  onUpdateShift={handleUpdateShift}
                  onUpdateShiftScope={handleUpdateShiftScope}
                  onUpdateDutyTypeRule={handleUpdateDutyTypeRule}
                  onToggleReceived={handleToggleReceived}
                  onSetShiftsReceived={handleSetShiftsReceived}
                  onIgnoreShift={handleIgnoreShift}
                  onAddManualShiftTrigger={handleOpenManualShiftModal}
                  onExportCSV={handleExportCSV}
                  taxPercentage={config.taxPercentage}
                  investmentSuggestionPercentage={config.investmentSuggestionPercentage}
                  isPrivacyActive={isPrivacyActive}
                  isCalendarMode={isCalendarMode}
                />
              )}

              {activeTab === 'estatisticas' && (
                <EstatisticasView
                  shifts={allEvaluatedShifts}
                  gastos={gastos}
                  dutyTypes={config.dutyTypes}
                  months={monthsList}
                  selectedMonth={selectedMonth}
                  onMonthChange={setSelectedMonth}
                  onExportCSV={handleExportCSV}
                  taxPercentage={config.taxPercentage}
                  investmentSuggestionPercentage={config.investmentSuggestionPercentage}
                  isPrivacyActive={isPrivacyActive}
                />
              )}

              {activeTab === 'gastos' && (
                <GastosView
                  gastos={gastos}
                  months={monthsList}
                  selectedMonth={selectedMonth}
                  onMonthChange={setSelectedMonth}
                  onAddGasto={handleAddGasto}
                  onDeleteGasto={handleDeleteGasto}
                  onDeleteGastoFull={handleDeleteGastoFull}
                  onUpdateGasto={handleUpdateGasto}
                  onToggleGastoPaid={handleToggleGastoPaid}
                  isPrivacyActive={isPrivacyActive}
                  expenseCategories={config?.expenseCategories || ['Aluguel', 'Mercado', 'Refeição', 'Saúde', 'Transporte', 'Lazer']}
                />
              )}

              {activeTab === 'investimentos' && (
                <Investments
                  config={config}
                  shifts={allEvaluatedShifts}
                  gastos={gastos}
                  months={monthsList}
                  selectedMonth={selectedMonth}
                  suggestedInvest={
                    (() => {
                      const { suggestedInvest } = getMonthlySummary(
                        allEvaluatedShifts,
                        gastos,
                        selectedMonth,
                        config.dutyTypes,
                        config.taxPercentage,
                        config.investmentSuggestionPercentage
                      );
                      return suggestedInvest;
                    })()
                  }
                  onSaveConfig={handleSaveConfig}
                  isPrivacyActive={isPrivacyActive}
                />
              )}

              {/* Mobile Fixed Bottom Navigation Bar */}
              <nav
                aria-label="Navegação principal"
                id="mobile-bottom-nav"
                className="md:hidden fixed bottom-0 inset-x-0 bg-white/95 backdrop-blur-md border-t border-slate-200 z-40 pb-[env(safe-area-inset-bottom)]"
              >
                <div className="grid grid-cols-5 h-14">
                  <button
                    type="button"
                    onClick={() => setActiveTab('home')}
                    className={`relative flex flex-col items-center justify-center gap-0.5 transition cursor-pointer ${
                      activeTab === 'home' ? 'text-slate-900' : 'text-slate-500'
                    }`}
                  >
                    {activeTab === 'home' && (
                      <span className="absolute top-0 left-2.5 right-2.5 h-[2.5px] bg-slate-900 rounded-b-full" />
                    )}
                    <Calendar className="w-5 h-5" strokeWidth={activeTab === 'home' ? 2.4 : 1.8} />
                    <span className={`text-[9.5px] sm:text-[10px] tracking-tight whitespace-nowrap ${activeTab === 'home' ? 'font-extrabold' : 'font-medium'}`}>
                      Agenda
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('historico')}
                    className={`relative flex flex-col items-center justify-center gap-0.5 transition cursor-pointer ${
                      activeTab === 'historico' ? 'text-slate-900' : 'text-slate-500'
                    }`}
                  >
                    {activeTab === 'historico' && (
                      <span className="absolute top-0 left-2.5 right-2.5 h-[2.5px] bg-slate-900 rounded-b-full" />
                    )}
                    <ClipboardList className="w-5 h-5" strokeWidth={activeTab === 'historico' ? 2.4 : 1.8} />
                    <span className={`text-[9.5px] sm:text-[10px] tracking-tight whitespace-nowrap ${activeTab === 'historico' ? 'font-extrabold' : 'font-medium'}`}>
                      Pagamentos
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('gastos')}
                    className={`relative flex flex-col items-center justify-center gap-0.5 transition cursor-pointer ${
                      activeTab === 'gastos' ? 'text-slate-900' : 'text-slate-500'
                    }`}
                  >
                    {activeTab === 'gastos' && (
                      <span className="absolute top-0 left-2.5 right-2.5 h-[2.5px] bg-slate-900 rounded-b-full" />
                    )}
                    <Receipt className="w-5 h-5" strokeWidth={activeTab === 'gastos' ? 2.4 : 1.8} />
                    <span className={`text-[9.5px] sm:text-[10px] tracking-tight whitespace-nowrap ${activeTab === 'gastos' ? 'font-extrabold' : 'font-medium'}`}>
                      Gastos
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('estatisticas')}
                    aria-label="Estatísticas"
                    className={`relative flex flex-col items-center justify-center gap-0.5 transition cursor-pointer ${
                      activeTab === 'estatisticas' ? 'text-slate-900' : 'text-slate-500'
                    }`}
                  >
                    {activeTab === 'estatisticas' && (
                      <span className="absolute top-0 left-2.5 right-2.5 h-[2.5px] bg-slate-900 rounded-b-full" />
                    )}
                    <BarChart3 className="w-5 h-5" strokeWidth={activeTab === 'estatisticas' ? 2.4 : 1.8} />
                    <span className={`text-[9.5px] sm:text-[10px] tracking-tight whitespace-nowrap ${activeTab === 'estatisticas' ? 'font-extrabold' : 'font-medium'}`}>
                      Estatísticas
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('investimentos')}
                    className={`relative flex flex-col items-center justify-center gap-0.5 transition cursor-pointer ${
                      activeTab === 'investimentos' ? 'text-slate-900' : 'text-slate-500'
                    }`}
                  >
                    {activeTab === 'investimentos' && (
                      <span className="absolute top-0 left-2.5 right-2.5 h-[2.5px] bg-slate-900 rounded-b-full" />
                    )}
                    <TrendingUp className="w-5 h-5" strokeWidth={activeTab === 'investimentos' ? 2.4 : 1.8} />
                    <span className={`text-[9.5px] sm:text-[10px] tracking-tight whitespace-nowrap ${activeTab === 'investimentos' ? 'font-extrabold' : 'font-medium'}`}>
                      Finanças
                    </span>
                  </button>
                </div>
              </nav>

              <GuideModal
                isOpen={isGuideOpen}
                isCalendarMode={isCalendarMode}
                isSyncing={isSyncing}
                onClose={handleDismissGuide}
                onOpenSettings={() => setIsSettingsOpen(true)}
                onSyncCalendar={handleSyncCalendar}
                onAddManualShift={() => handleOpenManualShiftModal()}
              />

              <SettingsModal
                config={config}
                isOpen={isSettingsOpen}
                onClose={() => setIsSettingsOpen(false)}
                onSave={handleSaveSettingsConfig}
                currentUserEmail={user.email || ''}
                isCalendarMode={isCalendarMode}
                availableCalendars={availableCalendars}
                onSyncCalendar={handleSyncCalendar}
                isSyncing={isSyncing}
                onExportBackup={handleExportBackup}
                onImportBackup={handleImportBackup}
                onImportFromLegacyProject={handleImportFromLegacyProject}
              />

              <ManualShiftModal
                dutyType={selectedManualShiftDutyType}
                dutyTypes={config.dutyTypes}
                defaultDate={manualShiftDefaultDate}
                isOpen={isManualShiftModalOpen}
                onClose={() => {
                  setIsManualShiftModalOpen(false);
                  setSelectedManualShiftDutyType(null);
                  setManualShiftDefaultDate(undefined);
                }}
                onSave={handleAddManualShift}
              />

              {pendingIgnoreShiftId && (() => {
                const isManualTarget =
                  pendingIgnoreShiftId.startsWith('ms-') ||
                  manualShifts.some((m) => m.id === pendingIgnoreShiftId);
                return (
                  <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 z-50 animate-fade-in">
                    <div className="bg-white rounded-t-3xl sm:rounded-2xl border-t sm:border border-gray-100 shadow-2xl max-w-sm w-full p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:p-6 space-y-4">
                      <div className="sm:hidden flex justify-center -mt-2 pb-1">
                        <span className="w-10 h-1 rounded-full bg-slate-300" />
                      </div>
                      <div className="flex items-start gap-3">
                        <div className="w-10 h-10 bg-red-50 rounded-xl flex items-center justify-center text-red-500 shrink-0">
                          <AlertTriangle className="w-5 h-5" />
                        </div>
                        <div className="space-y-1">
                          <h3 className="font-display font-extrabold text-base text-gray-900">
                            {isManualTarget ? 'Excluir plantão manual' : 'Ignorar evento da agenda'}
                          </h3>
                          <p className="text-xs text-gray-600 leading-relaxed">
                            {isManualTarget
                              ? 'Tem certeza que deseja excluir este plantão lançado manualmente? Esta ação não pode ser desfeita.'
                              : 'Deseja ignorar este evento da agenda na soma de plantões e nos relatórios?'}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
                        <button
                          type="button"
                          onClick={() => setPendingIgnoreShiftId(null)}
                          className="px-3.5 py-2 border border-gray-200 text-gray-600 font-bold hover:bg-gray-100 rounded-xl text-xs cursor-pointer transition"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          onClick={handleConfirmIgnoreShift}
                          className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl text-xs cursor-pointer transition"
                        >
                          {isManualTarget ? 'Excluir plantão' : 'Ignorar evento'}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </>
          ) : (
            // Loading Overlay when inside auth transition state
            <div className="flex flex-col items-center justify-center py-20 text-center gap-3">
              <RefreshCw className="w-8 h-8 text-[#3d7a68] animate-spin" />
              <span className="text-sm text-gray-500 font-semibold">Carregando seus dados...</span>
            </div>
          )}
        </main>
      )}
    </div>
  );
}
