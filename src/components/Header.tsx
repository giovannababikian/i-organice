import { RefreshCw, Settings, LogOut, Calendar, Eye, EyeOff, Sparkles, CheckCircle2, Plus, HelpCircle } from 'lucide-react';

interface HeaderProps {
  currentUserEmail: string;
  recognizedCount: number;
  totalEvents: number;
  lastSync: string | null;
  onOpenSettings: () => void;
  onOpenGuide: () => void;
  onSync: () => void;
  onLogout: () => void;
  isSyncing: boolean;
  isOfflineMode?: boolean;
  isPrivacyActive: boolean;
  onTogglePrivacy: () => void;
  isCalendarMode?: boolean;
  onAddManualShift?: () => void;
}

export default function Header({
  currentUserEmail,
  recognizedCount,
  totalEvents,
  lastSync,
  onOpenSettings,
  onOpenGuide,
  onSync,
  onLogout,
  isSyncing,
  isOfflineMode,
  isPrivacyActive,
  onTogglePrivacy,
  isCalendarMode = true,
  onAddManualShift,
}: HeaderProps) {
  const parsedSyncDate = lastSync ? new Date(lastSync) : null;
  const syncDate = parsedSyncDate && !isNaN(parsedSyncDate.getTime()) ? parsedSyncDate : null;

  return (
    <header className="bg-white/90 backdrop-blur-md p-4 sm:p-5 rounded-2xl border border-slate-150/80 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4" id="app-header">
      <div className="space-y-1.5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50/80 border border-emerald-100/80 flex items-center justify-center text-[#3d7a68] shadow-2xs relative group">
            <Calendar className="w-5 h-5 transition-transform group-hover:scale-110" />
            <Sparkles className="w-3.5 h-3.5 text-amber-500 absolute -top-1 -right-1 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display text-2xl font-black text-slate-900 tracking-tight">
                OrgaNice
              </h1>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold tracking-wider bg-emerald-50 text-[#3d7a68] border border-emerald-200/60 uppercase">
                PRO
              </span>
              {isOfflineMode && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200/80 animate-pulse">
                  Modo local
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5" id="sync-info-text">
              {currentUserEmail && (
                <span className="font-medium text-slate-700 flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3 text-emerald-600 inline" />
                  {currentUserEmail}
                </span>
              )}
              {isCalendarMode ? (
                <>
                  {totalEvents > 0 && (
                    <span className="text-slate-400">
                      · <span className="font-semibold text-slate-700">{recognizedCount}</span> plantões ({totalEvents} eventos)
                    </span>
                  )}
                  <span className="text-slate-400">
                    · {isSyncing ? 'Sincronizando...' : syncDate ? `Atualizado: ${syncDate.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : 'Dados locais carregados'}
                  </span>
                </>
              ) : (
                <span className="text-slate-400">
                  · <span className="font-semibold text-slate-700">{recognizedCount}</span> plantão(ões) no mês · <span className="font-semibold text-[#3d7a68]">Modo manual</span>
                </span>
              )}
            </p>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 self-end md:self-auto flex-wrap justify-end">
        <button
          type="button"
          onClick={onOpenGuide}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200/90 bg-white text-slate-700 hover:text-[#3d7a68] hover:border-[#3d7a68] text-xs font-bold shadow-2xs hover:shadow-xs active:scale-95 transition-all cursor-pointer"
          title="Como usar o OrgaNice"
          id="header-guide-btn"
        >
          <HelpCircle className="w-4 h-4 text-[#3d7a68]" />
          <span>Como usar</span>
        </button>

        <button
          onClick={onTogglePrivacy}
          className={`flex items-center justify-center p-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
            isPrivacyActive
              ? 'bg-indigo-50 text-indigo-700 border-indigo-200 shadow-2xs'
              : 'bg-white text-slate-700 border-slate-200/90 hover:bg-slate-50 hover:border-slate-300'
          }`}
          title={isPrivacyActive ? 'Exibir valores (sair do modo privado)' : 'Ocultar valores (entrar no modo privado)'}
          id="header-privacy-btn"
        >
          {isPrivacyActive ? <EyeOff className="w-4 h-4 text-indigo-600" /> : <Eye className="w-4 h-4 text-slate-600" />}
        </button>

        <button
          onClick={onOpenSettings}
          className="flex items-center gap-2 px-3.5 py-2 border border-slate-200/90 rounded-xl bg-white text-slate-700 hover:text-[#3d7a68] hover:border-[#3d7a68] text-xs font-bold shadow-2xs hover:shadow-xs active:scale-95 transition-all cursor-pointer"
          id="header-settings-btn"
        >
          <Settings className="w-4 h-4 text-slate-500" />
          <span>Regras</span>
        </button>

        {isCalendarMode ? (
          <button
            onClick={onSync}
            disabled={isSyncing}
            className="flex items-center gap-2 px-4 py-2 bg-[#3d7a68] hover:bg-[#326556] text-white rounded-xl text-xs font-bold shadow-2xs hover:shadow-xs active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed transition-all cursor-pointer"
            id="header-sync-btn"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>{isSyncing ? 'Atualizando...' : 'Sincronizar'}</span>
          </button>
        ) : (
          <button
            onClick={onAddManualShift}
            className="flex items-center gap-1.5 px-4 py-2 bg-[#3d7a68] hover:bg-[#326556] text-white rounded-xl text-xs font-bold shadow-2xs hover:shadow-xs active:scale-95 transition-all cursor-pointer"
            id="header-add-manual-btn"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Novo Plantão</span>
          </button>
        )}

        <button
          onClick={onLogout}
          className="flex items-center justify-center p-2.5 border border-slate-200/80 hover:border-red-200 hover:bg-red-50/80 text-slate-500 hover:text-red-600 rounded-xl text-xs font-bold transition-all cursor-pointer"
          title="Sair da conta"
          id="header-logout-btn"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
}

