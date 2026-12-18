import { X, ArrowRight, Settings, RefreshCw, Plus } from 'lucide-react';

interface GuideModalProps {
  isOpen: boolean;
  isCalendarMode: boolean;
  isSyncing: boolean;
  onClose: () => void;
  onOpenSettings: () => void;
  onSyncCalendar: () => void;
  onAddManualShift: () => void;
}

export default function GuideModal({
  isOpen,
  isCalendarMode,
  isSyncing,
  onClose,
  onOpenSettings,
  onSyncCalendar,
  onAddManualShift,
}: GuideModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 bg-black/45 backdrop-blur-xs flex items-center justify-center z-50 p-4 overflow-y-auto"
      id="guide-modal-overlay"
    >
      <div
        className="bg-white rounded-2xl w-full max-w-3xl max-h-[90vh] flex flex-col shadow-2xl border border-slate-200/80 animate-in fade-in zoom-in-95 duration-150"
        id="guide-modal-card"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-slate-100">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-[#3d7a68]">
              {isCalendarMode ? 'Modo Google Agenda ativo' : 'Modo Manual ativo'}
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
              Como usar o OrgaNice em 4 passos
            </h2>
            <p className="text-xs sm:text-sm text-slate-500">
              {isCalendarMode
                ? 'O app lê seus plantões da Google Agenda, calcula quanto você vai receber e cruza com seus gastos.'
                : 'Você cadastra seus plantões diretamente no app, acompanha os recebimentos e controla seus gastos mensais.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-slate-600 transition cursor-pointer shrink-0"
            title="Fechar guia"
            id="guide-modal-close-btn"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* 4 Direct Steps */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl border border-slate-200/80 p-4 space-y-2 bg-slate-50/40">
              <h3 className="font-display text-sm font-extrabold text-slate-900">
                01. Configure suas Regras primeiro
              </h3>
              <div className="space-y-1 text-xs text-slate-600 leading-relaxed">
                <p>Toque no ícone de <strong>engrenagem</strong> no topo da tela para cadastrar cada local de trabalho.</p>
                <p>Defina o valor, se a renda é bruta ou líquida, o dia de fechamento e o dia do pagamento.</p>
                {isCalendarMode ? (
                  <p>Em <strong>Palavras-chave</strong>, escreva o termo usado no título do evento na sua Google Agenda.</p>
                ) : (
                  <p>Escolha se o cálculo é por hora, pacote mensal fixo ou por quantidade.</p>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200/80 p-4 space-y-2 bg-slate-50/40">
              <h3 className="font-display text-sm font-extrabold text-slate-900">
                {isCalendarMode ? '02. Sincronize sua Google Agenda' : '02. Lance seus plantões'}
              </h3>
              <div className="space-y-1 text-xs text-slate-600 leading-relaxed">
                {isCalendarMode ? (
                  <>
                    <p>Clique em <strong>Sincronizar</strong> no topo para importar os eventos da sua agenda.</p>
                    <p>Todo evento com uma palavra-chave cadastrada vira plantão automaticamente.</p>
                    <p>Para coberturas ou ganhos avulsos, toque no botão <strong>+</strong> na aba <strong>Agenda</strong>.</p>
                  </>
                ) : (
                  <>
                    <p>Toque no botão flutuante <strong>+</strong> na aba <strong>Agenda</strong> para registrar seus plantões.</p>
                    <p>O valor é calculado automaticamente conforme as regras do local selecionado.</p>
                    <p>Para ganhos avulsos fora das regras, escolha <strong>Plantão Extra</strong> ao adicionar.</p>
                  </>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200/80 p-4 space-y-2 bg-slate-50/40">
              <h3 className="font-display text-sm font-extrabold text-slate-900">
                03. Controle recebimentos e gastos
              </h3>
              <div className="space-y-1 text-xs text-slate-600 leading-relaxed">
                <p>Na aba <strong>Pagamentos</strong>, acompanhe renda bruta, renda real, saldo real, sugestão para investir e a listagem por local.</p>
                <p>Toque no ícone de <strong>lápis</strong> ou no plantão para marcar como <strong>Recebido</strong> ou editar o valor.</p>
                <p>Na aba <strong>Gastos</strong>, acompanhe o total do mês, o percentual pago e suas despesas fixas e variáveis.</p>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200/80 p-4 space-y-2 bg-slate-50/40">
              <h3 className="font-display text-sm font-extrabold text-slate-900">
                04. Acompanhe horas e Finanças
              </h3>
              <div className="space-y-1 text-xs text-slate-600 leading-relaxed">
                <p>Em <strong>Agenda</strong>, veja suas horas trabalhadas e a distribuição por local logo abaixo do calendário.</p>
                <p>Na aba <strong>Finanças</strong>, veja a tendência financeira, registre aportes e acompanhe suas metas.</p>
                <p>Use o botão de <strong>olho</strong> no topo para ocultar seus valores quando estiver em público.</p>
              </div>
            </div>
          </div>

          {/* Clear Reference Summary */}
          <div className="pt-4 border-t border-slate-100 space-y-3">
            <h3 className="font-display text-sm font-extrabold text-slate-900">
              Entenda os 3 valores do Painel
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-0.5">
                <h4 className="text-xs font-bold text-slate-900">Valor Bruto</h4>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Soma total dos plantões antes da dedução de impostos.
                </p>
              </div>
              <div className="space-y-0.5">
                <h4 className="text-xs font-bold text-slate-900">Renda Real (Líquida)</h4>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Desconta a taxa de imposto definida em Regras apenas nos locais marcados como Bruto.
                </p>
              </div>
              <div className="space-y-0.5">
                <h4 className="text-xs font-bold text-slate-900">Saldo Livre</h4>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Renda Real menos todos os gastos ativos naquele mês.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/80 rounded-b-2xl flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-500">
            Dúvida sobre algum campo? Abra <strong>Regras → aba Instruções</strong>.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSettings();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:border-[#3d7a68] hover:text-[#3d7a68] text-slate-700 text-xs font-bold transition cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5" />
              <span>Abrir Regras</span>
            </button>

            {isCalendarMode ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSyncCalendar();
                }}
                disabled={isSyncing}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:border-[#3d7a68] hover:text-[#3d7a68] text-slate-700 text-xs font-bold transition cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                <span>{isSyncing ? 'Sincronizando...' : 'Sincronizar agora'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onAddManualShift();
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:border-[#3d7a68] hover:text-[#3d7a68] text-slate-700 text-xs font-bold transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Lançar plantão</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#3d7a68] hover:bg-[#326556] text-white text-xs font-bold transition cursor-pointer shadow-xs"
              id="guide-go-dashboard-btn"
            >
              <span>Ir para o Painel</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
