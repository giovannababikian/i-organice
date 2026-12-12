import { RefreshCw, Settings, LogOut, Calendar, Eye, EyeOff, Sparkles, CheckCircle2, HelpCircle } from 'lucide-react';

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
}: HeaderProps) {
  const parsedSyncDate = lastSync ? new Date(lastSync) : null;
  const syncDate = parsedSyncDate && !isNaN(parsedSyncDate.getTime()) ? parsedSyncDate : null;

  return (
    <header
      className="bg-white/95 backdrop-blur-md px-3.5 py-3 sm:px-5 sm:py-3.5 rounded-2xl border border-slate-200/80 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-2.5"
      id="app-header"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-emerald-50/90 border border-emerald-100 flex items-center justify-center text-[#3d7a68] shrink-0 relative">
            <Calendar className="w-4.5 h-4.5" />
            <Sparkles className="w-3 h-3 text-amber-500 absolute -top-1 -right-1" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h1 className="font-display text-lg sm:text-xl font-black text-slate-900 tracking-tight leading-none">
                OrgaNice
              </h1>
              <span className="px-1.5 py-0.5 rounded-md text-[9px] font-extrabold tracking-wider bg-emerald-50 text-[#3d7a68] border border-emerald-200/60 uppercase">
                PRO
              </span>
              {isOfflineMode && (
                <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[9px] font-bold bg-amber-50 text-amber-700 border border-amber-200/80">
                  Local
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500 flex items-center gap-1.5 truncate mt-0.5" id="sync-info-text">
              {currentUserEmail && (
                <span className="font-medium text-slate-600 inline-flex items-center gap-1 truncate max-w-[190px] sm:max-w-none">
                  <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                  <span className="truncate">{currentUserEmail}</span>
                </span>
              )}
              {isCalendarMode ? (
                <span className="text-slate-400 hidden sm:inline">
                  · {totalEvents > 0 ? `${recognizedCount} plantões (${totalEvents} eventos) · ` : ''}
                  {isSyncing
                    ? 'Sincronizando...'
                    : syncDate
                    ? `Atualizado ${syncDate.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`
                    : 'Local'}
                </span>
              ) : (
                <span className="text-slate-400 shrink-0">
                  · {recognizedCount} no mês
                </span>
              )}
            </p>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1.5 justify-end flex-wrap">
        <button
          type="button"
          onClick={onOpenGuide}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-700 hover:text-[#3d7a68] hover:border-[#3d7a68] text-[11px] font-bold active:scale-95 transition cursor-pointer"
          title="Como usar o OrgaNice"
          id="header-guide-btn"
        >
          <HelpCircle className="w-3.5 h-3.5 text-[#3d7a68]" />
          <span>Como usar</span>
        </button>

        <button
          type="button"
          onClick={onTogglePrivacy}
          className={`flex items-center justify-center p-2 rounded-xl border text-xs font-bold transition cursor-pointer ${
            isPrivacyActive
              ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
              : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
          }`}
          title={isPrivacyActive ? 'Exibir valores (sair do modo privado)' : 'Ocultar valores (entrar no modo privado)'}
          id="header-privacy-btn"
        >
          {isPrivacyActive ? <EyeOff className="w-3.5 h-3.5 text-indigo-600" /> : <Eye className="w-3.5 h-3.5" />}
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          className="flex items-center gap-1.5 px-2.5 py-1.5 border border-slate-200 rounded-xl bg-white text-slate-700 hover:text-[#3d7a68] hover:border-[#3d7a68] text-[11px] font-bold active:scale-95 transition cursor-pointer"
          id="header-settings-btn"
        >
          <Settings className="w-3.5 h-3.5 text-slate-500" />
          <span>Regras</span>
        </button>

        {isCalendarMode && (
          <button
            type="button"
            onClick={onSync}
            disabled={isSyncing}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-[#3d7a68] hover:bg-[#326556] text-white rounded-xl text-[11px] font-bold active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed transition cursor-pointer"
            id="header-sync-btn"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>{isSyncing ? 'Atualizando...' : 'Sincronizar'}</span>
          </button>
        )}

        <button
          type="button"
          onClick={onLogout}
          className="flex items-center justify-center p-2 border border-slate-200 hover:border-red-200 hover:bg-red-50/80 text-slate-500 hover:text-red-600 rounded-xl transition cursor-pointer"
          title="Sair da conta"
          id="header-logout-btn"
        >
          <LogOut className="w-3.5 h-3.5" />
        </button>
      </div>
    </header>
  );
}
