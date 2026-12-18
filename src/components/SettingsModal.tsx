import { useState, useEffect, useRef, type ChangeEvent } from 'react';
import { X, Trash2, Plus, Copy, Calendar, BookOpen, SlidersHorizontal, ArrowLeft, DatabaseBackup, Download, Upload, RefreshCw, CheckCircle2, AlertTriangle, Check } from 'lucide-react';
import { AppConfig, DutyType, Rule, Tier, GoogleCalendarInfo } from '@/src/types';
import { BackupPayload } from '@/src/lib/firebase';

function hasDutyTypeValueChanged(oldDt: DutyType, newDt: DutyType): boolean {
  if (oldDt.valueMode !== newDt.valueMode) return true;
  if (newDt.valueMode === 'package') {
    return oldDt.packageValue !== newDt.packageValue;
  }
  if (newDt.valueMode === 'tiered') {
    const oldTiers = oldDt.tiers || [];
    const newTiers = newDt.tiers || [];
    if (oldTiers.length !== newTiers.length) return true;
    return newTiers.some(
      (nt, i) => nt.minQty !== oldTiers[i]?.minQty || nt.pricePerUnit !== oldTiers[i]?.pricePerUnit
    );
  }
  const oldRules = oldDt.rules || [];
  const newRules = newDt.rules || [];
  if (oldRules.length !== newRules.length) return true;
  return newRules.some(
    (nr, i) =>
      nr.value !== oldRules[i]?.value ||
      nr.unitHours !== oldRules[i]?.unitHours ||
      nr.dayScope !== oldRules[i]?.dayScope
  );
}

function formatDutyTypeValueSummary(dt: DutyType): string {
  if (dt.valueMode === 'package') {
    return `R$ ${dt.packageValue || 0} (fixo)`;
  }
  if (dt.valueMode === 'tiered') {
    return (dt.tiers || [])
      .map((t) => `${t.minQty}+ ${dt.unitLabel || 'un'}: R$ ${t.pricePerUnit}`)
      .join(', ');
  }
  return (dt.rules || [])
    .map((r) => `${r.unitHours}h: R$ ${r.value}`)
    .join(', ');
}

interface SettingsModalProps {
  config: AppConfig;
  isOpen: boolean;
  onClose: () => void;
  onSave: (newConfig: AppConfig) => void;
  currentUserEmail: string;
  isCalendarMode?: boolean;
  availableCalendars?: GoogleCalendarInfo[];
  onSyncCalendar?: () => void;
  isSyncing?: boolean;
  onExportBackup: () => void;
  onImportBackup: (payload: BackupPayload) => Promise<{
    gastosCount: number;
    shiftsCount: number;
    overridesCount: number;
    hasConfig: boolean;
  }>;
  onImportFromLegacyProject: () => Promise<{
    gastosCount: number;
    shiftsCount: number;
    overridesCount: number;
    hasConfig: boolean;
    sourceEmail?: string | null;
  }>;
}

export default function SettingsModal({
  config,
  isOpen,
  onClose,
  onSave,
  currentUserEmail,
  isCalendarMode = true,
  availableCalendars = [],
  onSyncCalendar,
  isSyncing = false,
  onExportBackup,
  onImportBackup,
  onImportFromLegacyProject,
}: SettingsModalProps) {
  const [localConfig, setLocalConfig] = useState<AppConfig | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const [showPromptDateModal, setShowPromptDateModal] = useState(false);
  const [modifiedDutyTypes, setModifiedDutyTypes] = useState<
    Array<{ oldDt: DutyType; newDt: DutyType }>
  >([]);
  const [selectedEffectiveMonth, setSelectedEffectiveMonth] = useState<string>(() => {
    const today = new Date();
    const y = today.getFullYear();
    const m = String(today.getMonth() + 1).padStart(2, '0');
    return `${y}-${m}`;
  });
  const [effectiveScope, setEffectiveScope] = useState<'from_month' | 'all'>('from_month');
  const [confirmDeleteDtId, setConfirmDeleteDtId] = useState<string | null>(null);
  const [settingsTab, setSettingsTab] = useState<'rules' | 'instructions' | 'migration'>('rules');
  const [isMigrating, setIsMigrating] = useState(false);
  const [migrationSuccess, setMigrationSuccess] = useState<string | null>(null);
  const [migrationError, setMigrationError] = useState<string | null>(null);
  const backupFileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen && config) {
      setLocalConfig(JSON.parse(JSON.stringify(config)));
      setSaveSuccess(false);
      setShowPromptDateModal(false);
      setConfirmDeleteDtId(null);
      setSettingsTab('rules');
      setMigrationSuccess(null);
      setMigrationError(null);
    }
  }, [isOpen, config]);

  const handleLegacyMigrationClick = async () => {
    setIsMigrating(true);
    setMigrationSuccess(null);
    setMigrationError(null);
    try {
      const summary = await onImportFromLegacyProject();
      setMigrationSuccess(
        `Migração concluída${summary.sourceEmail ? ` (${summary.sourceEmail})` : ''}: ${summary.gastosCount} gasto(s), ${summary.shiftsCount} plantão(ões) manual(is), ${summary.overridesCount} ajuste(s)${summary.hasConfig ? ' e todas as suas regras/investimentos' : ''} importados.`
      );
    } catch (err: any) {
      const msg = err?.message || String(err || '');
      const code = err?.code || '';
      if (code === 'auth/unauthorized-domain' || msg.includes('unauthorized-domain')) {
        const host = typeof window !== 'undefined' ? window.location.hostname : '';
        setMigrationError(
          `O domínio${host ? ` "${host}"` : ''} não tem permissão para abrir o projeto antigo diretamente. Abra o OrgaNice em uma nova aba pelo AI Studio, clique neste botão para migrar para a nuvem e depois use normalmente no Netlify.`
        );
      } else if (code === 'auth/popup-closed-by-user' || msg.includes('closed-by-user')) {
        setMigrationError('A janela de seleção da conta Google foi fechada antes de concluir.');
      } else if (msg.includes('missing initial state') || msg.includes('sessionStorage')) {
        setMigrationError(
          'O painel embutido (iframe) bloqueou o login do Google. Abra este app em uma nova aba e tente novamente.'
        );
      } else {
        setMigrationError(`Não foi possível importar os dados: ${msg}`);
      }
    } finally {
      setIsMigrating(false);
    }
  };

  const handleBackupFileSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setIsMigrating(true);
    setMigrationSuccess(null);
    setMigrationError(null);
    try {
      if (file.size > 10 * 1024 * 1024) {
        throw new Error('O arquivo de backup excede o limite de segurança de 10 MB.');
      }
      const text = await file.text();
      const parsed = JSON.parse(text) as BackupPayload;
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || (!parsed.config && !Array.isArray(parsed.gastos) && !Array.isArray(parsed.manualShifts))) {
        throw new Error('Arquivo de backup inválido ou incompatível com o OrgaNice.');
      }
      const summary = await onImportBackup(parsed);
      setMigrationSuccess(
        `Backup restaurado: ${summary.gastosCount} gasto(s), ${summary.shiftsCount} plantão(ões), ${summary.overridesCount} ajuste(s)${summary.hasConfig ? ' e suas configurações' : ''}.`
      );
    } catch (err: any) {
      setMigrationError(err?.message || 'Não foi possível ler o arquivo de backup.');
    } finally {
      setIsMigrating(false);
    }
  };

  if (!isOpen || !localConfig) return null;

  const handleAttemptSave = () => {
    if (!localConfig || !config) return;

    const modified: Array<{ oldDt: DutyType; newDt: DutyType }> = [];
    localConfig.dutyTypes.forEach((newDt) => {
      const oldDt = config.dutyTypes.find((d) => d.id === newDt.id);
      if (oldDt && hasDutyTypeValueChanged(oldDt, newDt)) {
        modified.push({ oldDt, newDt });
      }
    });

    if (modified.length > 0) {
      setModifiedDutyTypes(modified);
      setShowPromptDateModal(true);
    } else {
      executeSave(localConfig);
    }
  };

  const executeSave = (finalConfig: AppConfig) => {
    const sanitizedConfig: AppConfig = {
      ...finalConfig,
      monthsBack: Math.min(36, Math.max(1, Number(finalConfig.monthsBack) || 15)),
      monthsFwd: Math.min(12, Math.max(0, Number(finalConfig.monthsFwd) ?? 3)),
      taxPercentage: Math.min(100, Math.max(0, Number(finalConfig.taxPercentage) ?? 12)),
      investmentSuggestionPercentage: Math.min(100, Math.max(0, Number(finalConfig.investmentSuggestionPercentage) ?? 30)),
      dutyTypes: (finalConfig.dutyTypes || []).map((dt) => ({
        ...dt,
        payDay: Math.min(31, Math.max(1, Number(dt.payDay) || 1)),
        payOffsetMonths: Math.min(6, Math.max(0, Number(dt.payOffsetMonths) || 0)),
        considerationStartDay: Math.min(31, Math.max(1, Number(dt.considerationStartDay) || 1)),
        considerationEndDay: Math.min(31, Math.max(1, Number(dt.considerationEndDay) || 31)),
      })),
    };
    onSave(sanitizedConfig);
    setSaveSuccess(true);
    setTimeout(() => {
      setSaveSuccess(false);
      onClose();
    }, 1000);
  };

  const handleConfirmEffectiveDate = () => {
    if (!localConfig) return;

    const updatedDutyTypes = localConfig.dutyTypes.map((newDt) => {
      const item = modifiedDutyTypes.find((m) => m.newDt.id === newDt.id);
      if (item) {
        if (effectiveScope === 'all') {
          return {
            ...newDt,
            history: item.oldDt.history || [],
          };
        } else {
          const oldEff = item.oldDt.effectiveFromPaymentMonth || '1970-01';
          const filteredHistory = (item.oldDt.history || []).filter(
            (h) => (h.effectiveFromPaymentMonth || '1970-01') < selectedEffectiveMonth
          );
          if (oldEff < selectedEffectiveMonth) {
            filteredHistory.push({
              id: `h-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
              effectiveFromPaymentMonth: oldEff,
              packageValue: item.oldDt.packageValue,
              rules: item.oldDt.rules ? JSON.parse(JSON.stringify(item.oldDt.rules)) : undefined,
              tiers: item.oldDt.tiers ? JSON.parse(JSON.stringify(item.oldDt.tiers)) : undefined,
            });
          }
          return {
            ...newDt,
            effectiveFromPaymentMonth: selectedEffectiveMonth,
            history: filteredHistory,
          };
        }
      }
      return newDt;
    });

    const finalConfig = { ...localConfig, dutyTypes: updatedDutyTypes };
    setShowPromptDateModal(false);
    executeSave(finalConfig);
  };

  const handleFieldChange = (
    field: keyof AppConfig,
    value: any
  ) => {
    setLocalConfig((prev) => {
      if (!prev) return null;
      return { ...prev, [field]: value };
    });
  };

  const handleDutyTypeChange = (
    id: string,
    field: keyof DutyType,
    value: any
  ) => {
    setLocalConfig((prev) => {
      if (!prev) return null;
      const updatedTypes = prev.dutyTypes.map((dt) => {
        if (dt.id === id) {
          return { ...dt, [field]: value };
        }
        return dt;
      });
      return { ...prev, dutyTypes: updatedTypes };
    });
  };

  const handleAddDutyType = () => {
    const newId = `dt-${Date.now()}`;
    const newType: DutyType = {
      id: newId,
      name: 'Novo plantão',
      keywords: '',
      payOffsetMonths: 1,
      payDay: 15,
      budgetMonthOffset: 0,
      valueMode: 'rate',
      incomeType: 'liquido',
      considerationStartDay: 1,
      considerationEndDay: 31,
      rules: [
        {
          id: `r-${Date.now()}`,
          dayScope: 'any',
          periodStart: '00:00',
          periodEnd: '24:00',
          unitHours: 12,
          value: 0,
        },
      ],
    };
    setLocalConfig((prev) => {
      if (!prev) return null;
      return { ...prev, dutyTypes: [...prev.dutyTypes, newType] };
    });
  };

  const handleDuplicateDutyType = (id: string) => {
    setLocalConfig((prev) => {
      if (!prev) return null;
      const target = prev.dutyTypes.find((dt) => dt.id === id);
      if (!target) return prev;

      const duplicated: DutyType = JSON.parse(JSON.stringify(target));
      const now = Date.now();
      duplicated.id = `dt-${now}`;
      duplicated.name = `${target.name} (cópia)`;
      if (duplicated.rules) {
        duplicated.rules = duplicated.rules.map((r, idx) => ({ ...r, id: `r-${now}-${idx}` }));
      }
      if (duplicated.tiers) {
        duplicated.tiers = duplicated.tiers.map((t, idx) => ({ ...t, id: `t-${now}-${idx}` }));
      }

      const targetIndex = prev.dutyTypes.findIndex((dt) => dt.id === id);
      const updated = [...prev.dutyTypes];
      updated.splice(targetIndex + 1, 0, duplicated);

      return { ...prev, dutyTypes: updated };
    });
  };

  const handleDeleteDutyType = (id: string) => {
    setLocalConfig((prev) => {
      if (!prev) return null;
      const filtered = prev.dutyTypes.filter((dt) => dt.id !== id);
      return { ...prev, dutyTypes: filtered };
    });
    setConfirmDeleteDtId(null);
  };

  const handleValueModeChange = (id: string, mode: 'rate' | 'package' | 'tiered') => {
    setLocalConfig((prev) => {
      if (!prev) return null;
      const updatedTypes = prev.dutyTypes.map((dt) => {
        if (dt.id === id) {
          const updated = { ...dt, valueMode: mode };
          if (mode === 'package' && updated.packageValue === undefined) {
            updated.packageValue = 0;
          } else if (mode === 'tiered' && (!updated.tiers || !updated.tiers.length)) {
            updated.tiers = [{ id: `t-${Date.now()}`, minQty: 1, pricePerUnit: 0 }];
            updated.unitLabel = updated.unitLabel || 'unidade';
          } else if (mode === 'rate' && (!updated.rules || !updated.rules.length)) {
            updated.rules = [
              {
                id: `r-${Date.now()}`,
                dayScope: 'any',
                periodStart: '00:00',
                periodEnd: '24:00',
                unitHours: 12,
                value: 0,
              },
            ];
          }
          return updated;
        }
        return dt;
      });
      return { ...prev, dutyTypes: updatedTypes };
    });
  };

  const handleRuleChange = (
    dtId: string,
    ruleId: string,
    field: keyof Rule,
    value: any
  ) => {
    setLocalConfig((prev) => {
      if (!prev) return null;
      const updatedTypes = prev.dutyTypes.map((dt) => {
        if (dt.id === dtId) {
          const updatedRules = (dt.rules || []).map((r) => {
            if (r.id === ruleId) {
              return { ...r, [field]: value };
            }
            return r;
          });
          return { ...dt, rules: updatedRules };
        }
        return dt;
      });
      return { ...prev, dutyTypes: updatedTypes };
    });
  };

  const handleAddRule = (dtId: string) => {
    setLocalConfig((prev) => {
      if (!prev) return null;
      const updatedTypes = prev.dutyTypes.map((dt) => {
        if (dt.id === dtId) {
          const newRule: Rule = {
            id: `r-${Date.now()}`,
            dayScope: 'any',
            periodStart: '00:00',
            periodEnd: '24:00',
            unitHours: 12,
            value: 0,
          };
          return { ...dt, rules: [...(dt.rules || []), newRule] };
        }
        return dt;
      });
      return { ...prev, dutyTypes: updatedTypes };
    });
  };

  const handleDeleteRule = (dtId: string, ruleId: string) => {
    setLocalConfig((prev) => {
      if (!prev) return null;
      const updatedTypes = prev.dutyTypes.map((dt) => {
        if (dt.id === dtId) {
          const filtered = (dt.rules || []).filter((r) => r.id !== ruleId);
          return { ...dt, rules: filtered };
        }
        return dt;
      });
      return { ...prev, dutyTypes: updatedTypes };
    });
  };

  const handleTierChange = (
    dtId: string,
    tierId: string,
    field: keyof Tier,
    value: any
  ) => {
    setLocalConfig((prev) => {
      if (!prev) return null;
      const updatedTypes = prev.dutyTypes.map((dt) => {
        if (dt.id === dtId) {
          const updatedTiers = (dt.tiers || []).map((t) => {
            if (t.id === tierId) {
              return { ...t, [field]: value };
            }
            return t;
          });
          return { ...dt, tiers: updatedTiers };
        }
        return dt;
      });
      return { ...prev, dutyTypes: updatedTypes };
    });
  };

  const handleAddTier = (dtId: string) => {
    setLocalConfig((prev) => {
      if (!prev) return null;
      const updatedTypes = prev.dutyTypes.map((dt) => {
        if (dt.id === dtId) {
          const newTier: Tier = {
            id: `t-${Date.now()}`,
            minQty: 1,
            pricePerUnit: 0,
          };
          return { ...dt, tiers: [...(dt.tiers || []), newTier] };
        }
        return dt;
      });
      return { ...prev, dutyTypes: updatedTypes };
    });
  };

  const handleDeleteTier = (dtId: string, tierId: string) => {
    setLocalConfig((prev) => {
      if (!prev) return null;
      const updatedTypes = prev.dutyTypes.map((dt) => {
        if (dt.id === dtId) {
          const filtered = (dt.tiers || []).filter((t) => t.id !== tierId);
          return { ...dt, tiers: filtered };
        }
        return dt;
      });
      return { ...prev, dutyTypes: updatedTypes };
    });
  };

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center z-50 p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <div>
            <h2 className="font-display text-lg font-bold text-gray-900">Configurações privadas</h2>
            <p className="text-xs text-gray-400 mt-0.5">Conta: {currentUserEmail}</p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 hover:bg-gray-100 rounded-lg text-gray-400 hover:text-gray-600 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sub-tabs inside Regras */}
        <div className="px-6 py-2.5 border-b border-gray-100 bg-slate-50/70 flex items-center gap-2 overflow-x-auto" id="settings-modal-tabs">
          <button
            type="button"
            onClick={() => setSettingsTab('rules')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer whitespace-nowrap ${
              settingsTab === 'rules'
                ? 'bg-white text-[#3d7a68] shadow-2xs border border-slate-200/80'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
            }`}
            id="settings-tab-rules-btn"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Regras e Valores</span>
          </button>
          <button
            type="button"
            onClick={() => setSettingsTab('instructions')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer whitespace-nowrap ${
              settingsTab === 'instructions'
                ? 'bg-white text-[#3d7a68] shadow-2xs border border-slate-200/80'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
            }`}
            id="settings-tab-instructions-btn"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Instruções</span>
          </button>
          <button
            type="button"
            onClick={() => setSettingsTab('migration')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer whitespace-nowrap ${
              settingsTab === 'migration'
                ? 'bg-white text-[#3d7a68] shadow-2xs border border-slate-200/80'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
            }`}
            id="settings-tab-migration-btn"
          >
            <DatabaseBackup className="w-3.5 h-3.5" />
            <span>Backup &amp; Migração</span>
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {settingsTab === 'migration' ? (
            <div className="space-y-6 max-w-2xl" id="settings-migration-content">
              <div className="space-y-1">
                <h3 className="font-display text-base font-extrabold text-gray-900">
                  Importar dados do projeto anterior e Backup
                </h3>
                <p className="text-xs text-gray-500 leading-relaxed">
                  Traga suas Regras, Gastos, Plantões Manuais, Investimentos e marcações de Pago da versão anterior direto para a sua conta atual.
                </p>
              </div>

              {migrationSuccess && (
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span className="leading-relaxed font-medium">{migrationSuccess}</span>
                </div>
              )}

              {migrationError && (
                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <span className="leading-relaxed font-medium">{migrationError}</span>
                </div>
              )}

              {/* Legacy project 1-click import */}
              <div className="p-5 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3">
                <div className="space-y-1">
                  <h4 className="text-sm font-bold text-gray-900">
                    01. Migrar direto do projeto anterior (hidden-freedom-6l2lq)
                  </h4>
                  <p className="text-xs text-gray-600 leading-relaxed">
                    Clique abaixo, selecione a conta Google que você usava antes e o app copiará todos os seus dados para a nuvem do projeto atual.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleLegacyMigrationClick}
                  disabled={isMigrating}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#3d7a68] hover:bg-[#326556] text-white text-xs font-bold shadow-xs transition cursor-pointer disabled:opacity-60"
                  id="import-legacy-project-btn"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isMigrating ? 'animate-spin' : ''}`} />
                  <span>{isMigrating ? 'Importando dados...' : 'Importar dados do projeto anterior'}</span>
                </button>

                <p className="text-[11px] text-gray-500 leading-relaxed">
                  Importante: faça essa importação pela aba do AI Studio (fora do iframe). Assim que concluir, os dados já ficam salvos no seu banco novo para aparecerem também no Netlify.
                </p>
              </div>

              {/* Manual JSON Export / Import */}
              <div className="p-5 rounded-xl border border-slate-200 bg-white space-y-3">
                <div className="space-y-1">
                  <h4 className="text-sm font-bold text-gray-900">
                    02. Backup em arquivo (.json)
                  </h4>
                  <p className="text-xs text-gray-600 leading-relaxed">
                    Exporte uma cópia de segurança de tudo que está na sua conta ou restaure um arquivo salvo anteriormente.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={onExportBackup}
                    disabled={isMigrating}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 bg-white hover:border-[#3d7a68] hover:text-[#3d7a68] text-slate-700 text-xs font-bold transition cursor-pointer disabled:opacity-60"
                    id="export-json-backup-btn"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Exportar Backup (.json)</span>
                  </button>

                  <input
                    ref={backupFileInputRef}
                    type="file"
                    accept=".json,application/json"
                    onChange={handleBackupFileSelected}
                    className="hidden"
                  />

                  <button
                    type="button"
                    onClick={() => backupFileInputRef.current?.click()}
                    disabled={isMigrating}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 bg-white hover:border-[#3d7a68] hover:text-[#3d7a68] text-slate-700 text-xs font-bold transition cursor-pointer disabled:opacity-60"
                    id="import-json-backup-btn"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Importar Backup (.json)</span>
                  </button>
                </div>
              </div>
            </div>
          ) : settingsTab === 'instructions' ? (
            <div className="space-y-6 max-w-3xl" id="settings-instructions-content">
              <div className="space-y-1">
                <h3 className="font-display text-base font-extrabold text-gray-900">
                  Como preencher cada regra sem erros
                </h3>
                <p className="text-xs text-gray-500">
                  Resumo direto do que cada campo faz no cálculo dos seus plantões.
                </p>
              </div>

              <div className="space-y-3 border-t border-gray-100 pt-4">
                <h4 className="text-sm font-bold text-gray-900">01. Parâmetros gerais e impostos</h4>
                <div className="space-y-2 text-xs text-gray-600 leading-relaxed">
                  {isCalendarMode && (
                    <p>
                      <strong>Meses para trás e para frente:</strong> Define quantos meses passados e futuros o app lê da sua Google Agenda ao sincronizar.
                    </p>
                  )}
                  <p>
                    <strong>Início da semana na agenda:</strong> Define se o calendário começa no domingo ou na segunda-feira.
                  </p>
                  <p>
                    <strong>Dedução de impostos (%):</strong> Percentual descontado automaticamente apenas nos locais marcados como <em>Bruto</em>.
                  </p>
                  <p>
                    <strong>Sugestão de investimento (%):</strong> Meta mensal de aporte calculada sobre sua Renda Real.
                  </p>
                  <p>
                    <strong>Investimento prévio (R$):</strong> Valor que você já tinha investido antes de usar o OrgaNice.
                  </p>
                </div>
              </div>

              <div className="space-y-3 border-t border-gray-100 pt-4">
                <h4 className="text-sm font-bold text-gray-900">02. Cadastro de cada tipo de plantão</h4>
                <div className="space-y-2 text-xs text-gray-600 leading-relaxed">
                  <p>
                    <strong>Nome do plantão:</strong> Nome do hospital, clínica ou fonte de renda mostrado nos relatórios.
                  </p>
                  {isCalendarMode && (
                    <p>
                      <strong>Palavras-chave (Agenda):</strong> Termos separados por vírgula. Se o título ou local do evento na Google Agenda tiver um deles, o plantão é reconhecido sozinho.
                    </p>
                  )}
                  <p>
                    <strong>Modo de Cálculo — Por Hora:</strong> Multiplica a duração do plantão pelo valor/hora da regra de horário correspondente.
                  </p>
                  <p>
                    <strong>Modo de Cálculo — Pacote Mensal Fixo:</strong> Soma o valor fixo integral uma vez por mês em que houver plantão naquele local.
                  </p>
                  <p>
                    <strong>Modo de Cálculo — Por Quantidade:</strong> Multiplica a quantidade informada (ex.: questões, laudos) pelo valor da faixa atingida.
                  </p>
                  <p>
                    <strong>Tipo de Renda:</strong> Escolha <em>Líquido</em> se já cai sem descontos, ou <em>Bruto</em> para o app descontar a taxa de imposto na Renda Real.
                  </p>
                </div>
              </div>

              <div className="space-y-3 border-t border-gray-100 pt-4">
                <h4 className="text-sm font-bold text-gray-900">03. Ciclo, dia do pagamento e orçamento</h4>
                <div className="space-y-2 text-xs text-gray-600 leading-relaxed">
                  <p>
                    <strong>Início e Fim do Ciclo (Dia):</strong> Período de apuração do hospital. Exemplo: dia 1 ao dia 31, ou dia 16 ao dia 15 do mês seguinte.
                  </p>
                  <p>
                    <strong>Pgto (+X meses) e Dia Pgto:</strong> Quando o dinheiro cai na conta. Exemplo: +1 mês e dia 15 significa que o plantão de agosto cai em 15 de setembro.
                  </p>
                  <p>
                    <strong>Uso Orçamento:</strong> Define em qual mês o valor aparece para pagar contas. Use <em>Mês do Pgto (+0)</em> para gastar no mesmo mês ou <em>Mês Seguinte (+1)</em> se você recebe no fim do mês (ex.: dia 28) para pagar contas do mês seguinte.
                  </p>
                </div>
              </div>

              <div className="space-y-3 border-t border-gray-100 pt-4">
                <h4 className="text-sm font-bold text-gray-900">04. Reajuste de valores e plantões extras</h4>
                <div className="space-y-2 text-xs text-gray-600 leading-relaxed">
                  <p>
                    <strong>Alterar valor nas Regras:</strong> Ao salvar um novo valor, você escolhe se ele vale só a partir de um mês específico (mantendo o histórico anterior intacto) ou para todos os meses.
                  </p>
                  <p>
                    <strong>Edição pontual no Painel:</strong> Clicar em um plantão no Painel permite ajustar só aquele evento ou só aquele mês, sem mudar as regras fixas.
                  </p>
                  <p>
                    <strong>Plantão Extra:</strong> Ganhos avulsos lançados pelo botão <em>+ Plantão Extra</em> não alteram os valores padrão das suas regras.
                  </p>
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setSettingsTab('rules')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 bg-white hover:border-[#3d7a68] hover:text-[#3d7a68] text-slate-700 text-xs font-bold transition cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Voltar para Regras e Valores</span>
                </button>
              </div>
            </div>
          ) : (
            <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-gray-50/50 p-4 rounded-xl border border-gray-100">
            <div>
              <h3 className="font-sans text-sm font-semibold text-gray-700 mb-3">
                {isCalendarMode ? 'Parâmetros de sincronização' : 'Preferências da agenda'}
              </h3>
              <div className="space-y-4">
                {isCalendarMode && (
                  <>
                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs font-bold text-gray-500 uppercase">Meses para trás</label>
                      <input
                        type="number"
                        min="1"
                        max="36"
                        value={localConfig.monthsBack}
                        onChange={(e) => handleFieldChange('monthsBack', Number(e.target.value))}
                        className="px-3 py-2 border border-gray-200 rounded-lg bg-white font-medium text-gray-700 focus:outline-[#3d7a68] text-sm w-full"
                      />
                      <span className="text-[10px] text-gray-400">Tempo limite histórico para buscar eventos.</span>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs font-bold text-gray-500 uppercase">Meses para frente</label>
                      <input
                        type="number"
                        min="0"
                        max="12"
                        value={localConfig.monthsFwd}
                        onChange={(e) => handleFieldChange('monthsFwd', Number(e.target.value))}
                        className="px-3 py-2 border border-gray-200 rounded-lg bg-white font-medium text-gray-700 focus:outline-[#3d7a68] text-sm w-full"
                      />
                      <span className="text-[10px] text-gray-400">Margem futura de plantões.</span>
                    </div>
                  </>
                )}

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-gray-500 uppercase">Início da semana na agenda</label>
                  <select
                    value={localConfig.weekStartDay || 'sunday'}
                    onChange={(e) => handleFieldChange('weekStartDay', e.target.value as 'sunday' | 'monday')}
                    className="px-3 py-2 border border-gray-200 rounded-lg bg-white font-medium text-gray-700 focus:outline-[#3d7a68] text-sm w-full cursor-pointer"
                  >
                    <option value="sunday">Domingo</option>
                    <option value="monday">Segunda-feira</option>
                  </select>
                  <span className="text-[10px] text-gray-400">Primeiro dia exibido nas visões de mês e semana do calendário.</span>
                </div>

                {isCalendarMode && (() => {
                  const calList = availableCalendars.length > 0
                    ? availableCalendars
                    : (localConfig.availableCalendars || []);
                  const allIds = calList.map((c) => c.id);
                  const currentSelected =
                    localConfig.selectedCalendarIds !== undefined
                      ? localConfig.selectedCalendarIds
                      : allIds;
                  const isCalChecked = (cal: GoogleCalendarInfo) =>
                    currentSelected.includes(cal.id) ||
                    (Boolean(cal.primary) && currentSelected.includes('primary'));

                  return (
                    <div className="flex flex-col gap-2 pt-2 border-t border-gray-200/70">
                      <div className="flex items-center justify-between gap-2">
                        <label className="text-xs font-bold text-gray-500 uppercase">
                          Agendas do Google exibidas
                        </label>
                        {onSyncCalendar && (
                          <button
                            type="button"
                            onClick={onSyncCalendar}
                            disabled={isSyncing}
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-[#3d7a68] hover:underline cursor-pointer disabled:opacity-50"
                          >
                            <RefreshCw className={`w-3 h-3 ${isSyncing ? 'animate-spin' : ''}`} />
                            <span>{isSyncing ? 'Atualizando...' : 'Atualizar'}</span>
                          </button>
                        )}
                      </div>

                      {calList.length === 0 ? (
                        <p className="text-[11px] text-gray-500 bg-white border border-gray-200 rounded-lg p-2.5">
                          Clique em <strong>Atualizar</strong> ou em <strong>Sincronizar</strong> no topo para listar suas agendas do Google.
                        </p>
                      ) : (
                        <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                          {calList.map((cal) => {
                            const checked = isCalChecked(cal);
                            return (
                              <div
                                key={cal.id}
                                className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border text-xs transition ${
                                  checked
                                    ? 'bg-emerald-50/50 border-[#3d7a68]/40 text-gray-900'
                                    : 'bg-white border-gray-200 text-gray-600'
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() => {
                                    const next = checked
                                      ? currentSelected.filter((id) => id !== cal.id && !(cal.primary && id === 'primary'))
                                      : Array.from(new Set([...currentSelected, cal.id]));
                                    handleFieldChange('selectedCalendarIds', next);
                                  }}
                                  className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
                                >
                                  <span
                                    className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                                      checked
                                        ? 'bg-[#3d7a68] border-[#3d7a68] text-white'
                                        : 'bg-white border-gray-300 text-transparent'
                                    }`}
                                  >
                                    <Check className="w-2.5 h-2.5" strokeWidth={3} />
                                  </span>
                                  <span
                                    className="w-2 h-2 rounded-full shrink-0"
                                    style={{ backgroundColor: cal.backgroundColor || '#3d7a68' }}
                                  />
                                  <span className="truncate font-semibold">{cal.summary}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleFieldChange('selectedCalendarIds', [cal.id])}
                                  className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 hover:bg-emerald-100 text-slate-600 hover:text-[#3d7a68] cursor-pointer shrink-0"
                                >
                                  Só esta
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      )}
                      <span className="text-[10px] text-gray-400">
                        Selecione apenas as agendas com plantões para evitar reuniões e eventos pessoais.
                      </span>
                    </div>
                  );
                })()}
              </div>
            </div>

            <div>
              <h3 className="font-sans text-sm font-semibold text-gray-700 mb-3">Impostos e investimentos</h3>
              <div className="space-y-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-gray-500 uppercase">Dedução de impostos (%)</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={localConfig.taxPercentage !== undefined ? localConfig.taxPercentage : 12}
                    onChange={(e) => handleFieldChange('taxPercentage', Number(e.target.value))}
                    className="px-3 py-2 border border-gray-200 rounded-lg bg-white font-medium text-gray-700 focus:outline-[#3d7a68] text-sm w-full"
                  />
                  <span className="text-[10px] text-gray-400">Dedução aplicada sobre as receitas brutas para cálculo da Renda Real. (Padrão: 12%).</span>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-gray-500 uppercase">Sugestão de investimento (%)</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={localConfig.investmentSuggestionPercentage !== undefined ? localConfig.investmentSuggestionPercentage : 30}
                    onChange={(e) => handleFieldChange('investmentSuggestionPercentage', Number(e.target.value))}
                    className="px-3 py-2 border border-gray-200 rounded-lg bg-white font-medium text-gray-700 focus:outline-[#3d7a68] text-sm w-full"
                  />
                  <span className="text-[10px] text-gray-400">Porcentagem recomendada de aporte baseado na sua Renda Real. (Padrão: 30%).</span>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-gray-500 uppercase">Investimento prévio (R$)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={localConfig.investments?.initialInvested ?? 0}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setLocalConfig((prev) => {
                        if (!prev) return null;
                        const currentInv = prev.investments || {
                          yieldRate: 0,
                          yearlyGoal: 0,
                          contributions: {},
                          initialInvested: 0,
                          goals: [],
                          caixinhas: []
                        };
                        return {
                          ...prev,
                          investments: {
                            ...currentInv,
                            initialInvested: val
                          }
                        };
                      });
                    }}
                    className="px-3 py-2 border border-gray-200 rounded-lg bg-white font-medium text-gray-700 focus:outline-[#3d7a68] text-sm w-full"
                  />
                  <span className="text-[10px] text-gray-400">Seu patrimônio já investido antes de começar a lançar aportes por este app.</span>
                </div>
              </div>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-base font-bold text-gray-900">Tipos de plantão</h3>
              <button
                onClick={handleAddDutyType}
                className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-[#3d7a68] hover:bg-[#346959] rounded-lg cursor-pointer transition shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                Adicionar tipo
              </button>
            </div>

            <div className="space-y-4">
              {localConfig.dutyTypes.map((dt) => (
                <div
                  key={dt.id}
                  className="p-5 border border-gray-200 rounded-xl bg-white space-y-4 shadow-xs"
                >
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-gray-100">
                    <div className={`flex-1 grid grid-cols-1 ${isCalendarMode ? 'md:grid-cols-2' : ''} gap-3`}>
                      <div className="flex flex-col gap-1">
                        <label className="text-[10px] font-bold text-gray-400 uppercase">Nome do plantão</label>
                        <input
                          type="text"
                          value={dt.name}
                          onChange={(e) => handleDutyTypeChange(dt.id, 'name', e.target.value)}
                          placeholder="Ex: Plantão Sabará"
                          className="px-3 py-1.5 border border-gray-200 rounded-lg text-sm text-gray-800 focus:outline-[#3d7a68] font-semibold"
                        />
                      </div>
                      {isCalendarMode && (
                        <div className="flex flex-col gap-1">
                          <label className="text-[10px] font-bold text-gray-400 uppercase">Palavras-chave (Agenda)</label>
                          <input
                            type="text"
                            value={dt.keywords}
                            onChange={(e) => handleDutyTypeChange(dt.id, 'keywords', e.target.value)}
                            placeholder="Ex: sabará, plantão hospital"
                            className="px-3 py-1.5 border border-gray-200 rounded-lg text-sm text-gray-600 focus:outline-[#3d7a68]"
                          />
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-2 self-end md:self-auto">
                      <button
                        type="button"
                        onClick={() => handleDuplicateDutyType(dt.id)}
                        className="flex items-center gap-1.5 px-3 py-1.5 border border-gray-200 text-gray-700 hover:text-[#3d7a68] hover:border-[#3d7a68] rounded-lg text-xs font-semibold bg-white shadow-xs active:scale-95 transition cursor-pointer"
                        title="Duplicar tipo de plantão"
                      >
                        <Copy className="w-3.5 h-3.5 text-[#3d7a68]" />
                        <span>Duplicar</span>
                      </button>
                      {confirmDeleteDtId === dt.id ? (
                        <div className="flex items-center gap-1.5 bg-red-50 border border-red-200 rounded-lg px-2 py-1">
                          <span className="text-[10px] font-bold text-red-700">Excluir?</span>
                          <button
                            type="button"
                            onClick={() => handleDeleteDutyType(dt.id)}
                            className="px-2 py-0.5 bg-red-600 text-white rounded text-[10px] font-bold cursor-pointer hover:bg-red-700"
                          >
                            Sim
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteDtId(null)}
                            className="px-2 py-0.5 bg-white text-gray-600 border border-gray-200 rounded text-[10px] font-bold cursor-pointer hover:bg-gray-50"
                          >
                            Não
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteDtId(dt.id)}
                          className="p-1.5 border border-red-100 text-red-500 rounded-lg hover:bg-red-50 active:scale-95 transition cursor-pointer"
                          title="Excluir Tipo de Plantão"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Settings Grid for Duty Type */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-7 gap-3 bg-gray-50/50 p-3.5 rounded-xl border border-gray-100">
                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-bold text-gray-400 uppercase">Modo de Cálculo</label>
                      <select
                        value={dt.valueMode}
                        onChange={(e) =>
                          handleValueModeChange(dt.id, e.target.value as any)
                        }
                        className="px-2 py-1.5 border border-gray-200 rounded-lg text-xs text-gray-700 bg-white"
                      >
                        <option value="rate">Por Hora</option>
                        <option value="package">Pacote Mensal Fixo</option>
                        <option value="tiered">Por Quantidade</option>
                      </select>
                    </div>

                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-bold text-gray-400 uppercase">Tipo de Renda</label>
                      <select
                        value={dt.incomeType}
                        onChange={(e) =>
                          handleDutyTypeChange(dt.id, 'incomeType', e.target.value)
                        }
                        className="px-2 py-1.5 border border-gray-200 rounded-lg text-xs text-gray-700 bg-white"
                      >
                        <option value="liquido">Líquido (Sem descontos)</option>
                        <option value="bruto">Bruto (Com dedução de imposto)</option>
                      </select>
                    </div>

                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-bold text-[#3d7a68] uppercase">Início Ciclo (Dia)</label>
                      <input
                        type="number"
                        min="1"
                        max="31"
                        value={dt.considerationStartDay ?? 1}
                        onChange={(e) =>
                          handleDutyTypeChange(dt.id, 'considerationStartDay', Number(e.target.value))
                        }
                        className="px-2 py-1.5 border border-gray-200 rounded-lg text-xs text-gray-700 bg-white"
                      />
                    </div>

                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-bold text-[#3d7a68] uppercase">Fim Ciclo (Dia)</label>
                      <input
                        type="number"
                        min="1"
                        max="31"
                        value={dt.considerationEndDay ?? 31}
                        onChange={(e) =>
                          handleDutyTypeChange(dt.id, 'considerationEndDay', Number(e.target.value))
                        }
                        className="px-2 py-1.5 border border-[#3d7a68]/30 rounded-lg text-xs text-gray-700 bg-white focus:outline-[#3d7a68]"
                      />
                    </div>

                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-bold text-gray-400 uppercase">Pgto (+X meses)</label>
                      <input
                        type="number"
                        min="0"
                        max="6"
                        value={dt.payOffsetMonths}
                        onChange={(e) =>
                          handleDutyTypeChange(dt.id, 'payOffsetMonths', Number(e.target.value))
                        }
                        className="px-2 py-1.5 border border-gray-200 rounded-lg text-xs text-gray-700 bg-white"
                      />
                    </div>

                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-bold text-gray-400 uppercase">Dia Pgto</label>
                      <input
                        type="number"
                        min="1"
                        max="31"
                        value={dt.payDay}
                        onChange={(e) =>
                          handleDutyTypeChange(dt.id, 'payDay', Number(e.target.value))
                        }
                        className="px-2 py-1.5 border border-gray-200 rounded-lg text-xs text-gray-700 bg-white"
                      />
                    </div>

                    <div className="flex flex-col gap-1 sm:col-span-2 lg:col-span-1">
                      <label className="text-[10px] font-bold text-emerald-700 uppercase" title="Em qual mês este dinheiro deve entrar no orçamento/painel">Uso Orçamento</label>
                      <select
                        value={dt.budgetMonthOffset ?? 0}
                        onChange={(e) =>
                          handleDutyTypeChange(dt.id, 'budgetMonthOffset', Number(e.target.value))
                        }
                        className="px-2 py-1.5 border border-emerald-300 rounded-lg text-xs text-emerald-950 font-bold bg-emerald-50/50"
                      >
                        <option value={0}>Mês do Pgto (+0)</option>
                        <option value={1}>Mês Seguinte (+1)</option>
                        <option value={2}>+2 Meses</option>
                      </select>
                    </div>
                  </div>

                  {/* Flow helper note */}
                  <div className="px-3 py-2 bg-slate-50 border border-slate-200/70 rounded-lg text-[11px] text-slate-600 flex items-center justify-between flex-wrap gap-2">
                    <span className="font-medium">
                      🧭 <strong>Fluxo Financeiro:</strong> Plantão em <span className="text-gray-800 font-bold">Agosto</span> ➔ Depósito bancário dia <span className="text-gray-800 font-bold">{dt.payDay || 1}</span> {dt.payOffsetMonths === 0 ? 'de Agosto' : dt.payOffsetMonths === 1 ? 'de Setembro' : `(+${dt.payOffsetMonths} meses)`} ➔ Uso no Orçamento:{' '}
                      <span className="text-emerald-700 font-bold">
                        {dt.budgetMonthOffset === 1
                          ? (dt.payOffsetMonths === 0 ? 'Setembro (+1 mês)' : dt.payOffsetMonths === 1 ? 'Outubro (+1 mês)' : `+${(dt.payOffsetMonths || 0) + 1} meses`)
                          : dt.budgetMonthOffset === 2
                          ? `+${(dt.payOffsetMonths || 0) + 2} meses`
                          : (dt.payOffsetMonths === 0 ? 'Agosto (mesmo mês)' : dt.payOffsetMonths === 1 ? 'Setembro' : `+${dt.payOffsetMonths} meses`)}
                      </span>
                    </span>
                    {(dt.payDay || 1) >= 20 && (dt.budgetMonthOffset ?? 0) === 0 && (
                      <span className="text-amber-700 text-[10px] font-semibold bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                        💡 Dica: Se o pgto é no dia {dt.payDay || 28} para gastos do mês seguinte, mude "Uso Orçamento" para <strong>Mês Seguinte (+1)</strong>.
                      </span>
                    )}
                  </div>

                  {/* Rules section */}
                  {dt.valueMode === 'rate' && (
                    <div className="space-y-2 mt-2 pt-2 border-t border-gray-50">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-bold text-gray-500 uppercase">Regras de valor</h4>
                        <button
                          onClick={() => handleAddRule(dt.id)}
                          className="text-xs text-[#3d7a68] font-bold flex items-center gap-0.5 hover:underline cursor-pointer"
                        >
                          <Plus className="w-3 h-3" /> Adicionar regra
                        </button>
                      </div>

                      <div className="space-y-2">
                        {(dt.rules || []).map((r) => (
                          <div
                            key={r.id}
                            className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center p-2.5 border border-gray-100 rounded-lg bg-gray-50/50"
                          >
                            <div className="sm:col-span-3">
                              <select
                                value={r.dayScope}
                                onChange={(e) =>
                                  handleRuleChange(dt.id, r.id, 'dayScope', e.target.value)
                                }
                                className="w-full px-1.5 py-1 border border-gray-200 rounded-md text-xs bg-white text-gray-600"
                              >
                                <option value="any">Qualquer Dia</option>
                                <option value="weekday">Dias de Semana</option>
                                <option value="weekend">Finais de Semana</option>
                              </select>
                            </div>
                            <div className="flex items-center gap-1 sm:col-span-3">
                              <input
                                type="time"
                                value={r.periodStart}
                                onChange={(e) =>
                                  handleRuleChange(dt.id, r.id, 'periodStart', e.target.value)
                                }
                                className="w-full px-1 py-1 border border-gray-200 rounded-md text-xs bg-white text-center"
                              />
                              <span className="text-gray-400 text-xs">às</span>
                              <input
                                type="time"
                                value={r.periodEnd}
                                onChange={(e) =>
                                  handleRuleChange(dt.id, r.id, 'periodEnd', e.target.value)
                                }
                                className="w-full px-1 py-1 border border-gray-200 rounded-md text-xs bg-white text-center"
                              />
                            </div>
                            <div className="flex items-center gap-1.5 sm:col-span-5 bg-white px-2 py-1 border border-gray-200 rounded-md shadow-2xs">
                              <span className="text-gray-400 font-bold text-xs uppercase shrink-0">R$</span>
                              <input
                                type="number"
                                value={r.value}
                                onChange={(e) =>
                                  handleRuleChange(dt.id, r.id, 'value', Number(e.target.value))
                                }
                                placeholder="Valor"
                                className="w-full text-xs font-semibold text-[#3d7a68] focus:outline-hidden text-right border-0 p-0"
                              />
                              <span className="text-gray-300 text-xs shrink-0 select-none">/</span>
                              <input
                                type="number"
                                value={r.unitHours}
                                onChange={(e) =>
                                  handleRuleChange(dt.id, r.id, 'unitHours', Number(e.target.value))
                                }
                                className="w-10 text-xs text-center font-medium text-gray-600 focus:outline-hidden border-0 p-0"
                                title="Horas de referência"
                              />
                              <span className="text-gray-400 text-[10px] uppercase font-bold shrink-0">h</span>
                            </div>
                            <div className="flex justify-end sm:col-span-1">
                              <button
                                onClick={() => handleDeleteRule(dt.id, r.id)}
                                className="p-1 hover:bg-red-50 text-red-500 rounded-md transition cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Package Fixed Rate */}
                  {dt.valueMode === 'package' && (
                    <div className="pt-2 mt-2 border-t border-gray-50 flex items-center gap-2">
                      <label className="text-xs font-bold text-gray-500 uppercase">Valor Fixo do Pacote (R$)</label>
                      <input
                        type="number"
                        value={dt.packageValue || 0}
                        onChange={(e) =>
                          handleDutyTypeChange(dt.id, 'packageValue', Number(e.target.value))
                        }
                        className="px-3 py-1.5 border border-gray-200 rounded-lg text-sm text-[#3d7a68] font-bold w-40"
                      />
                      <span className="text-[10px] text-gray-400">Pago integralmente por mês trabalhado.</span>
                    </div>
                  )}

                  {/* Tiered Quantities */}
                  {dt.valueMode === 'tiered' && (
                    <div className="space-y-2 mt-2 pt-2 border-t border-gray-50">
                      <div className="flex items-center justify-between gap-4">
                        <div className="flex items-center gap-2">
                          <label className="text-xs font-bold text-gray-500 uppercase">Unidade Cobrada</label>
                          <input
                            type="text"
                            value={dt.unitLabel || 'unidade'}
                            onChange={(e) =>
                              handleDutyTypeChange(dt.id, 'unitLabel', e.target.value)
                            }
                            placeholder="Ex: questão, laudo"
                            className="px-3 py-1 border border-gray-200 rounded-lg text-xs"
                          />
                        </div>
                        <button
                          onClick={() => handleAddTier(dt.id)}
                          className="text-xs text-[#3d7a68] font-bold flex items-center gap-0.5 hover:underline cursor-pointer"
                        >
                          <Plus className="w-3 h-3" /> Adicionar faixa
                        </button>
                      </div>

                      <div className="space-y-2">
                        {(dt.tiers || []).map((t) => (
                          <div
                            key={t.id}
                            className="flex items-center gap-3 p-2 border border-gray-100 rounded-lg bg-gray-50/50"
                          >
                            <span className="text-xs text-gray-400">A partir de</span>
                            <input
                              type="number"
                              value={t.minQty}
                              onChange={(e) =>
                                handleTierChange(dt.id, t.id, 'minQty', Number(e.target.value))
                              }
                              className="w-20 px-2 py-1 border border-gray-200 rounded-md text-xs text-center"
                              min="0"
                            />
                            <span className="text-xs text-gray-400">{dt.unitLabel || 'unidade'}(s)</span>
                            <span className="text-xs text-gray-400">→</span>
                            <span className="text-xs text-gray-400">R$</span>
                            <input
                              type="number"
                              step="0.01"
                              value={t.pricePerUnit}
                              onChange={(e) =>
                                handleTierChange(dt.id, t.id, 'pricePerUnit', Number(e.target.value))
                              }
                              className="w-24 px-2 py-1 border border-gray-200 rounded-md text-xs font-bold text-[#3d7a68]"
                            />
                            <span className="text-xs text-gray-400">por {dt.unitLabel || 'unidade'}</span>
                            <button
                              onClick={() => handleDeleteTier(dt.id, t.id)}
                              className="p-1 hover:bg-red-50 text-red-500 rounded-md transition cursor-pointer ml-auto"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-gray-100 bg-gray-50 rounded-b-2xl">
          <div className="text-xs text-[#3d7a68] font-bold">
            {saveSuccess && (
              <span className="animate-fade-in">✓ Ajustes salvos com sucesso!</span>
            )}
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold text-gray-500 hover:text-gray-700 bg-white border border-gray-200 rounded-lg active:scale-95 transition cursor-pointer"
            >
              Cancelar
            </button>
            <button
              onClick={handleAttemptSave}
              className="px-5 py-2 text-xs font-bold text-white bg-[#3d7a68] hover:bg-[#346959] rounded-lg active:scale-95 transition cursor-pointer shadow-xs flex items-center gap-1"
            >
              Salvar Ajustes
            </button>
          </div>
        </div>
      </div>

      {/* Prompt Effective Payment Date Modal */}
      {showPromptDateModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-60 p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 space-y-5 shadow-2xl animate-in fade-in zoom-in-95">
            <div className="space-y-2">
              <div className="w-10 h-10 rounded-full bg-emerald-50 text-[#3d7a68] flex items-center justify-center font-black">
                <Calendar className="w-5 h-5" />
              </div>
              <h3 className="font-display text-base font-extrabold text-gray-900">
                A partir de qual mês de pagamento aplicar?
              </h3>
              <p className="text-xs text-gray-500 leading-relaxed">
                Foram identificadas alterações no valor do(s) seguinte(s) plantão(ões):
              </p>
              <div className="bg-gray-50 border border-gray-100 rounded-xl p-3 space-y-2 max-h-40 overflow-y-auto">
                {modifiedDutyTypes.map(({ oldDt, newDt }) => (
                  <div key={newDt.id} className="text-xs space-y-0.5">
                    <span className="font-bold text-gray-800 block">{newDt.name}</span>
                    <div className="text-[11px] text-gray-500 flex items-center gap-1.5">
                      <span className="line-through text-red-500/80">{formatDutyTypeValueSummary(oldDt)}</span>
                      <span>→</span>
                      <span className="font-bold text-[#3d7a68]">{formatDutyTypeValueSummary(newDt)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <label className="text-xs font-bold text-gray-700 block uppercase tracking-wider">
                A partir de quando o novo valor deve ser aplicado?
              </label>

              <div className="space-y-2">
                <label className={`flex items-start gap-2.5 p-2.5 rounded-xl border text-xs cursor-pointer transition ${effectiveScope === 'from_month' ? 'bg-emerald-50/50 border-[#3d7a68] text-gray-900' : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50'}`}>
                  <input
                    type="radio"
                    name="settingsScope"
                    checked={effectiveScope === 'from_month'}
                    onChange={() => setEffectiveScope('from_month')}
                    className="mt-0.5 text-[#3d7a68] focus:ring-[#3d7a68]"
                  />
                  <div className="flex-1 space-y-1.5">
                    <div className="font-bold flex items-center justify-between">
                      <span>A partir de um mês de pagamento em diante</span>
                      {effectiveScope === 'from_month' && (
                        <input
                          type="month"
                          value={selectedEffectiveMonth}
                          onChange={(e) => setSelectedEffectiveMonth(e.target.value)}
                          className="px-2 py-0.5 border border-emerald-300 rounded text-xs bg-white text-gray-900 font-bold"
                        />
                      )}
                    </div>
                    <p className="text-[10px] text-gray-500 leading-tight">
                      Preserva os cálculos dos meses anteriores intactos no histórico financeiro.
                    </p>
                  </div>
                </label>

                <label className={`flex items-start gap-2.5 p-2.5 rounded-xl border text-xs cursor-pointer transition ${effectiveScope === 'all' ? 'bg-emerald-50/50 border-[#3d7a68] text-gray-900' : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50'}`}>
                  <input
                    type="radio"
                    name="settingsScope"
                    checked={effectiveScope === 'all'}
                    onChange={() => setEffectiveScope('all')}
                    className="mt-0.5 text-[#3d7a68] focus:ring-[#3d7a68]"
                  />
                  <div className="flex-1">
                    <div className="font-bold">Em todos os meses (inclusive anteriores)</div>
                    <p className="text-[10px] text-gray-500 leading-tight">
                      Aplica o novo valor para todos os plantões já cadastrados (ideal para correção de erro de cadastro).
                    </p>
                  </div>
                </label>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => setShowPromptDateModal(false)}
                className="px-4 py-2 text-xs font-bold text-gray-500 hover:text-gray-700 bg-gray-100 rounded-xl active:scale-95 transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                onClick={handleConfirmEffectiveDate}
                className="px-5 py-2 text-xs font-bold text-white bg-[#3d7a68] hover:bg-[#346959] rounded-xl active:scale-95 transition cursor-pointer shadow-sm"
              >
                Aplicar e Salvar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
