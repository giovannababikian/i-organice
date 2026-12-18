import React, { useState, useMemo } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  Pencil,
  Receipt,
  Calendar,
  AlertTriangle,
  X,
  Repeat,
  Zap,
} from 'lucide-react';
import { Gasto, Shift, DutyType } from '@/src/types';
import {
  fmtBRL as originalFmtBRL,
  getMonthlyExpenses,
  getMonthlySummary,
  isGastoPaid,
} from '@/src/lib/calculationsHelper';

interface GastosViewProps {
  gastos: Gasto[];
  months: string[];
  selectedMonth: string;
  onMonthChange: (month: string) => void;
  onAddGasto: (
    desc: string,
    amount: number,
    category: string,
    type: 'unico' | 'recorrente',
    endMonth: string | null,
    paymentDate?: string | null,
    paid?: boolean
  ) => void;
  onDeleteGasto: (id: string) => void;
  onDeleteGastoFull?: (id: string, scope: 'single' | 'from_month' | 'all') => void;
  onUpdateGasto?: (
    id: string,
    patch: Partial<Gasto>,
    scopeOrIsSingle: 'single' | 'from_month' | 'all' | boolean,
    effectiveFromMonth?: string
  ) => void;
  onToggleGastoPaid?: (id: string, monthKey: string) => void;
  isPrivacyActive?: boolean;
  expenseCategories?: string[];
  shifts?: Shift[];
  dutyTypes?: DutyType[];
  taxPercentage?: number;
  investmentSuggestionPercentage?: number;
}

export default function GastosView({
  gastos,
  months,
  selectedMonth,
  onMonthChange,
  onAddGasto,
  onDeleteGasto,
  onDeleteGastoFull,
  onUpdateGasto,
  onToggleGastoPaid,
  isPrivacyActive = false,
  expenseCategories = ['Aluguel', 'Mercado', 'Refeição', 'Saúde', 'Transporte', 'Lazer'],
  shifts = [],
  dutyTypes = [],
  taxPercentage = 12,
  investmentSuggestionPercentage = 30,
}: GastosViewProps) {
  const [subTab, setSubTab] = useState<'fixos' | 'variaveis'>('fixos');

  // Add Expense Bottom Sheet State
  const [isAddSheetOpen, setIsAddSheetOpen] = useState(false);
  const [gDesc, setGDesc] = useState('');
  const [gValor, setGValor] = useState('');
  const [gCat, setGCat] = useState('');
  const [gTipo, setGTipo] = useState<'unico' | 'recorrente'>('recorrente');
  const [gEnd, setGEnd] = useState('');
  const [gPaymentDate, setGPaymentDate] = useState('');
  const [gPaid, setGPaid] = useState(false);
  const [expenseFormError, setExpenseFormError] = useState<string | null>(null);

  // Edit Gasto Bottom Sheet State
  const [editingGasto, setEditingGasto] = useState<Gasto | null>(null);
  const [editGDesc, setEditGDesc] = useState('');
  const [editGValor, setEditGValor] = useState('');
  const [editGCat, setEditGCat] = useState('');
  const [editGTipo, setEditGTipo] = useState<'unico' | 'recorrente'>('unico');
  const [editGEnd, setEditGEnd] = useState('');
  const [editGPaymentDate, setEditGPaymentDate] = useState('');
  const [editGPaid, setEditGPaid] = useState(false);
  const [editGScope, setEditGScope] = useState<'single' | 'from_month' | 'all'>('from_month');
  const [editGEffectiveMonth, setEditGEffectiveMonth] = useState('');
  const [editGastoError, setEditGastoError] = useState<string | null>(null);

  // Delete Gasto Bottom Sheet State
  const [deletingGasto, setDeletingGasto] = useState<Gasto | null>(null);

  const fmtBRL = (v: number) => {
    if (isPrivacyActive) return 'R$ ••••';
    return originalFmtBRL(v);
  };

  const labelForMonth = (key: string) => {
    const [y, m] = key.split('-').map(Number);
    const meses = [
      'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
      'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
    ];
    return `${meses[m - 1]} / ${y}`;
  };

  const handlePrevMonth = () => {
    const idx = months.indexOf(selectedMonth);
    if (idx > 0) onMonthChange(months[idx - 1]);
  };

  const handleNextMonth = () => {
    const idx = months.indexOf(selectedMonth);
    if (idx >= 0 && idx < months.length - 1) onMonthChange(months[idx + 1]);
  };

  const currentExpenses = useMemo(() => getMonthlyExpenses(gastos, selectedMonth), [gastos, selectedMonth]);
  const fixedExpenses = useMemo(() => currentExpenses.filter((g) => g.type === 'recorrente'), [currentExpenses]);
  const variableExpenses = useMemo(() => currentExpenses.filter((g) => g.type !== 'recorrente'), [currentExpenses]);

  const displayedExpenses = subTab === 'fixos' ? fixedExpenses : variableExpenses;

  const totalExpenses = useMemo(() => currentExpenses.reduce((sum, g) => sum + g.amount, 0), [currentExpenses]);
  const fixedTotal = useMemo(() => fixedExpenses.reduce((sum, g) => sum + g.amount, 0), [fixedExpenses]);
  const variableTotal = useMemo(() => variableExpenses.reduce((sum, g) => sum + g.amount, 0), [variableExpenses]);
  const paidTotal = useMemo(
    () => currentExpenses.filter((g) => isGastoPaid(g, selectedMonth)).reduce((sum, g) => sum + g.amount, 0),
    [currentExpenses, selectedMonth]
  );
  const pendingTotal = totalExpenses - paidTotal;

  const { totalIncome } = useMemo(
    () => getMonthlySummary(shifts, gastos, selectedMonth, dutyTypes, taxPercentage, investmentSuggestionPercentage),
    [shifts, gastos, selectedMonth, dutyTypes, taxPercentage, investmentSuggestionPercentage]
  );

  const expenseRatio = totalIncome > 0 ? Math.min(100, Math.round((totalExpenses / totalIncome) * 100)) : 0;
  const savingsRate = totalIncome > 0 ? Math.max(0, Math.min(100, Math.round(((totalIncome - totalExpenses) / totalIncome) * 100))) : 0;
  const paidRatio = totalExpenses > 0 ? Math.min(100, Math.round((paidTotal / totalExpenses) * 100)) : 0;

  const handleOpenAddSheet = () => {
    setGDesc('');
    setGValor('');
    setGCat('');
    setGTipo(subTab === 'fixos' ? 'recorrente' : 'unico');
    setGEnd('');
    setGPaymentDate('');
    setGPaid(false);
    setExpenseFormError(null);
    setIsAddSheetOpen(true);
  };

  const handleExpenseSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFloat(gValor.toString().replace(',', '.'));
    if (!gDesc.trim() || isNaN(amount) || amount <= 0) {
      setExpenseFormError('Preencha a descrição e um valor maior que zero.');
      return;
    }
    const trimmedEnd = gTipo === 'recorrente' && gEnd ? gEnd.slice(0, 7) : null;
    if (trimmedEnd && trimmedEnd < selectedMonth) {
      setExpenseFormError('O mês final da recorrência não pode ser anterior ao mês inicial.');
      return;
    }
    setExpenseFormError(null);
    onAddGasto(
      gDesc.trim().slice(0, 200),
      amount,
      gCat.trim().slice(0, 100),
      gTipo,
      trimmedEnd,
      gPaymentDate || null,
      gPaid
    );
    setSubTab(gTipo === 'recorrente' ? 'fixos' : 'variaveis');
    setIsAddSheetOpen(false);
  };

  const openEditGasto = (g: Gasto) => {
    setEditingGasto(g);
    setEditGDesc(g.desc);
    setEditGValor(g.amount.toString());
    setEditGCat(g.category || '');
    setEditGTipo(g.type);
    setEditGEnd(g.endMonth ? g.endMonth.slice(0, 7) : '');
    setEditGPaymentDate(g.paymentDate || '');
    setEditGPaid(isGastoPaid(g, selectedMonth));
    setEditGScope(g.type === 'recorrente' ? 'from_month' : 'all');
    setEditGEffectiveMonth(selectedMonth || g.startMonth);
    setEditGastoError(null);
  };

  const handleSaveEditGasto = () => {
    if (!editingGasto || !onUpdateGasto) return;
    const amount = parseFloat(editGValor.toString().replace(',', '.'));
    if (!editGDesc.trim() || isNaN(amount) || amount <= 0) {
      setEditGastoError('Preencha a descrição e um valor maior que zero.');
      return;
    }
    const trimmedEnd = editGTipo === 'recorrente' && editGEnd ? editGEnd.slice(0, 7) : null;
    const baseStart = editingGasto.type === 'recorrente' && editGScope === 'from_month'
      ? (editGEffectiveMonth || selectedMonth)
      : editingGasto.startMonth;
    if (trimmedEnd && trimmedEnd < baseStart) {
      setEditGastoError('O mês final da recorrência não pode ser anterior ao mês de início.');
      return;
    }
    setEditGastoError(null);
    const wasRecurrent = editingGasto.type === 'recorrente';
    const isRecurrentResult = editGTipo === 'recorrente';
    let updatedPaid = editingGasto.paid;
    let updatedPaidMonths = editingGasto.paidMonths ? [...editingGasto.paidMonths] : [];
    if (!isRecurrentResult) {
      updatedPaid = editGPaid;
      updatedPaidMonths = editGPaid ? [selectedMonth] : [];
    } else {
      if (editGPaid) {
        if (!updatedPaidMonths.includes(selectedMonth)) updatedPaidMonths.push(selectedMonth);
      } else {
        updatedPaidMonths = updatedPaidMonths.filter((m) => m !== selectedMonth);
      }
    }

    onUpdateGasto(
      editingGasto.id,
      {
        desc: editGDesc.trim().slice(0, 200),
        amount,
        category: editGCat.trim().slice(0, 100),
        type: editGTipo,
        endMonth: trimmedEnd,
        paymentDate: editGPaymentDate || null,
        paid: updatedPaid,
        paidMonths: updatedPaidMonths,
      },
      wasRecurrent ? editGScope : 'all',
      editGEffectiveMonth
    );
    setEditingGasto(null);
  };

  const handleConfirmDeleteGasto = (scope: 'single' | 'from_month' | 'all') => {
    if (!deletingGasto) return;
    if (onDeleteGastoFull) {
      onDeleteGastoFull(deletingGasto.id, scope);
    } else {
      onDeleteGasto(deletingGasto.id);
    }
    setDeletingGasto(null);
  };

  return (
    <div className="space-y-4" id="gastos-view">
      {/* Top Bar: Month Selector + Summary Pills + Horizontal Sub-tabs */}
      <div className="bg-white border border-slate-200/80 rounded-2xl shadow-2xs p-3 sm:p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          {/* Month Nav */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handlePrevMonth}
              disabled={months.indexOf(selectedMonth) <= 0}
              className="p-1.5 hover:bg-slate-50 border border-slate-200 rounded-xl text-slate-600 hover:text-[#3d7a68] disabled:opacity-40 cursor-pointer transition"
              title="Mês anterior"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <select
              value={selectedMonth}
              onChange={(e) => onMonthChange(e.target.value)}
              className="px-3 py-1.5 border border-slate-200 rounded-xl text-xs sm:text-sm font-bold text-slate-800 bg-white focus:outline-[#3d7a68] cursor-pointer"
            >
              {months.map((m) => (
                <option key={m} value={m}>
                  {labelForMonth(m)}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleNextMonth}
              disabled={months.indexOf(selectedMonth) === months.length - 1}
              className="p-1.5 hover:bg-slate-50 border border-slate-200 rounded-xl text-slate-600 hover:text-[#3d7a68] disabled:opacity-40 cursor-pointer transition"
              title="Próximo mês"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Summary Badges */}
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
            <span className="px-2.5 py-1 rounded-xl bg-slate-100 text-slate-700 tabular-nums">
              Total: {fmtBRL(totalExpenses)}
            </span>
            <span className="px-2.5 py-1 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200/70 tabular-nums">
              Pago: {fmtBRL(paidTotal)}
            </span>
            <span className="px-2.5 py-1 rounded-xl bg-amber-50 text-amber-800 border border-amber-200/70 tabular-nums">
              Pendente: {fmtBRL(pendingTotal)}
            </span>
          </div>
        </div>

        {/* Horizontal Sub-tabs: Gastos Fixos | Gastos Variáveis */}
        <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-xl border border-slate-200/70">
          <button
            type="button"
            onClick={() => setSubTab('fixos')}
            className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-extrabold transition cursor-pointer ${
              subTab === 'fixos'
                ? 'bg-white text-[#3d7a68] shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Repeat className="w-3.5 h-3.5" />
            <span>Gastos Fixos ({fixedExpenses.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('variaveis')}
            className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-extrabold transition cursor-pointer ${
              subTab === 'variaveis'
                ? 'bg-white text-[#3d7a68] shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            <span>Gastos Variáveis ({variableExpenses.length})</span>
          </button>
        </div>
      </div>

      {/* Minimalist Month Indicators */}
      <section className="bg-white border border-slate-200/80 rounded-2xl shadow-2xs p-4 space-y-3" id="gastos-indicators-card">
        <h2 className="font-display text-xs sm:text-sm font-extrabold text-slate-900">
          Indicadores de {labelForMonth(selectedMonth)}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-500 font-semibold">Comprometimento</span>
              <span className="font-display font-extrabold text-slate-800 tabular-nums">
                {isPrivacyActive ? '••%' : `${expenseRatio}%`}
              </span>
            </div>
            <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
              <div className="h-full bg-rose-500 rounded-full transition-all duration-300" style={{ width: `${expenseRatio}%` }} />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-500 font-semibold">Taxa de poupança</span>
              <span className="font-display font-extrabold text-[#3d7a68] tabular-nums">
                {isPrivacyActive ? '••%' : `${savingsRate}%`}
              </span>
            </div>
            <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
              <div className="h-full bg-[#3d7a68] rounded-full transition-all duration-300" style={{ width: `${savingsRate}%` }} />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-500 font-semibold">Contas quitadas</span>
              <span className="font-display font-extrabold text-indigo-600 tabular-nums">
                {isPrivacyActive ? '••%' : `${paidRatio}%`}
              </span>
            </div>
            <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
              <div className="h-full bg-indigo-500 rounded-full transition-all duration-300" style={{ width: `${paidRatio}%` }} />
            </div>
          </div>
        </div>
      </section>

      {/* Expense List for Active Tab */}
      <section className="bg-white border border-slate-200/80 rounded-2xl shadow-2xs overflow-hidden" id="gastos-list-section">
        <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
          <span className="text-xs font-extrabold text-slate-700">
            {subTab === 'fixos' ? 'Despesas Fixas / Recorrentes' : 'Despesas Variáveis / Pontuais'}
          </span>
          <span className="font-display text-xs sm:text-sm font-extrabold text-rose-600 tabular-nums">
            {fmtBRL(subTab === 'fixos' ? fixedTotal : variableTotal)}
          </span>
        </div>

        {displayedExpenses.length > 0 ? (
          <div className="divide-y divide-slate-100">
            {displayedExpenses.map((g) => {
              const isPaid = isGastoPaid(g, selectedMonth);
              return (
                <div
                  key={g.id}
                  className={`px-3.5 py-3 sm:px-4 flex items-center justify-between gap-2.5 hover:bg-slate-50/70 transition ${
                    isPaid ? 'bg-emerald-50/20' : ''
                  }`}
                >
                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                    <input
                      type="checkbox"
                      checked={isPaid}
                      onChange={() => onToggleGastoPaid?.(g.id, selectedMonth)}
                      className="mt-1 w-4 h-4 rounded text-[#3d7a68] border-slate-300 focus:ring-[#3d7a68] cursor-pointer shrink-0"
                      title={isPaid ? 'Marcar como pendente' : 'Marcar como pago'}
                    />

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className={`text-xs sm:text-sm font-bold ${isPaid ? 'line-through text-slate-400' : 'text-slate-900'}`}>
                          {g.desc}
                        </span>
                        {g.category && (
                          <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600">
                            {g.category}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                        <span
                          className={`font-bold px-1.5 py-0.5 rounded ${
                            isPaid ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          {isPaid ? 'Pago' : 'Pendente'}
                        </span>
                        {g.paymentDate && (
                          <span className="text-slate-500 font-medium tabular-nums">
                            Venc: {g.paymentDate.split('-').reverse().join('/')}
                          </span>
                        )}
                        {g.type === 'recorrente' && g.endMonth && (
                          <span className="text-blue-600 font-semibold">
                            Até {g.endMonth.slice(0, 7).split('-').reverse().join('/')}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                    <span className={`font-display font-extrabold text-xs sm:text-sm tabular-nums ${isPaid ? 'text-emerald-600' : 'text-rose-600'}`}>
                      {fmtBRL(g.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => openEditGasto(g)}
                      className="p-2 rounded-xl border border-slate-200 bg-white text-slate-600 hover:text-[#3d7a68] hover:border-[#3d7a68] active:scale-95 transition cursor-pointer"
                      title="Editar gasto"
                      aria-label="Editar gasto"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingGasto(g)}
                      className="p-2 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 transition cursor-pointer"
                      title="Excluir gasto"
                      aria-label="Excluir gasto"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="py-12 px-4 text-center space-y-2.5">
            <div className="w-10 h-10 bg-slate-50 rounded-xl flex items-center justify-center text-slate-400 border border-slate-100 mx-auto">
              <Receipt className="w-5 h-5" />
            </div>
            <p className="text-xs font-semibold text-slate-600">
              {subTab === 'fixos'
                ? 'Nenhum gasto fixo neste mês.'
                : 'Nenhum gasto variável neste mês.'}
            </p>
            <p className="text-[11px] text-slate-400">
              Toque no botão <strong>+</strong> no canto inferior direito para cadastrar.
            </p>
          </div>
        )}
      </section>

      {/* FLOATING + BUTTON FOR NEW EXPENSE */}
      <button
        type="button"
        onClick={handleOpenAddSheet}
        aria-label="Adicionar novo gasto"
        title="Adicionar novo gasto"
        id="gastos-fab-add"
        className="fixed bottom-20 right-4 md:bottom-8 md:right-8 z-30 w-14 h-14 rounded-full bg-[#3d7a68] hover:bg-[#326455] text-white shadow-lg shadow-emerald-950/20 flex items-center justify-center active:scale-95 transition cursor-pointer"
      >
        <Plus className="w-6 h-6" />
      </button>

      {/* BOTTOM SHEET: ADICIONAR NOVO GASTO */}
      {isAddSheetOpen && (
        <div
          className="fixed inset-0 bg-slate-900/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 z-50"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsAddSheetOpen(false);
          }}
        >
          <form
            onSubmit={handleExpenseSubmit}
            className="bg-white rounded-t-3xl sm:rounded-2xl border-t sm:border border-slate-200 shadow-2xl max-w-md w-full overflow-hidden max-h-[92vh] flex flex-col"
          >
            <div className="sm:hidden flex justify-center pt-2.5 pb-1 bg-slate-50/70">
              <span className="w-10 h-1 rounded-full bg-slate-300" />
            </div>

            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100 bg-slate-50/70">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-emerald-100 text-[#3d7a68]">
                  <Receipt className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-display font-extrabold text-sm text-slate-900">Novo Gasto</h3>
                  <p className="text-[11px] text-slate-500">{labelForMonth(selectedMonth)}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsAddSheetOpen(false)}
                className="p-1.5 hover:bg-slate-200/60 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-3.5 overflow-y-auto flex-1">
              {expenseFormError && (
                <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
                  {expenseFormError}
                </div>
              )}

              {/* Segmented Type Selector */}
              <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-xl border border-slate-200/60">
                <button
                  type="button"
                  onClick={() => setGTipo('recorrente')}
                  className={`py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    gTipo === 'recorrente' ? 'bg-white text-[#3d7a68] shadow-2xs' : 'text-slate-600'
                  }`}
                >
                  Gasto Fixo
                </button>
                <button
                  type="button"
                  onClick={() => setGTipo('unico')}
                  className={`py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    gTipo === 'unico' ? 'bg-white text-[#3d7a68] shadow-2xs' : 'text-slate-600'
                  }`}
                >
                  Gasto Variável
                </button>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase">Descrição</label>
                <input
                  type="text"
                  maxLength={200}
                  value={gDesc}
                  onChange={(e) => setGDesc(e.target.value)}
                  placeholder="Ex: Aluguel, Supermercado, Internet"
                  className="px-3 py-2 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-[#3d7a68]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">Valor (R$)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={gValor}
                    onChange={(e) => setGValor(e.target.value)}
                    placeholder="0,00"
                    className="px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-[#3d7a68]"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">Data pagamento</label>
                  <input
                    type="date"
                    value={gPaymentDate}
                    onChange={(e) => setGPaymentDate(e.target.value)}
                    className="px-3 py-2 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-[#3d7a68]"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase">Categoria</label>
                <input
                  type="text"
                  value={gCat}
                  onChange={(e) => setGCat(e.target.value)}
                  placeholder="Ex: Moradia, Alimentação, Saúde"
                  className="px-3 py-2 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-[#3d7a68]"
                />
                <div className="flex flex-wrap gap-1.5 mt-1">
                  {expenseCategories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setGCat(cat)}
                      className={`px-2 py-0.5 rounded-lg text-[10px] font-semibold transition cursor-pointer border ${
                        gCat === cat
                          ? 'bg-[#3d7a68] text-white border-[#3d7a68]'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              {gTipo === 'recorrente' && (
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">Repetir até o mês (Opcional)</label>
                  <input
                    type="month"
                    value={gEnd}
                    onChange={(e) => setGEnd(e.target.value)}
                    className="px-3 py-2 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-[#3d7a68]"
                  />
                </div>
              )}

              <label className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50/60 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={gPaid}
                  onChange={(e) => setGPaid(e.target.checked)}
                  className="w-4 h-4 rounded text-[#3d7a68] border-slate-300 focus:ring-[#3d7a68]"
                />
                <span className="text-xs font-bold text-slate-800">Marcar como já pago neste mês</span>
              </label>
            </div>

            <div className="flex items-center justify-end gap-2 px-5 pt-3 pb-[calc(0.9rem+env(safe-area-inset-bottom))] sm:py-3 border-t border-slate-100 bg-slate-50">
              <button
                type="button"
                onClick={() => setIsAddSheetOpen(false)}
                className="px-3.5 py-2 border border-slate-200 text-slate-600 font-bold hover:bg-slate-100 rounded-xl text-xs cursor-pointer transition"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-[#3d7a68] hover:bg-[#346959] text-white font-bold rounded-xl text-xs cursor-pointer transition"
              >
                Salvar Gasto
              </button>
            </div>
          </form>
        </div>
      )}

      {/* BOTTOM SHEET: EDITAR GASTO */}
      {editingGasto && (
        <div
          className="fixed inset-0 bg-slate-900/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 z-50"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingGasto(null);
          }}
        >
          <div className="bg-white rounded-t-3xl sm:rounded-2xl border-t sm:border border-slate-200 shadow-2xl max-w-md w-full overflow-hidden max-h-[92vh] flex flex-col">
            <div className="sm:hidden flex justify-center pt-2.5 pb-1 bg-slate-50/70">
              <span className="w-10 h-1 rounded-full bg-slate-300" />
            </div>

            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100 bg-slate-50/70">
              <h3 className="font-display font-extrabold text-sm text-slate-900">Editar gasto</h3>
              <button
                type="button"
                onClick={() => setEditingGasto(null)}
                className="p-1.5 hover:bg-slate-200/60 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-3 overflow-y-auto flex-1">
              {editGastoError && (
                <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
                  {editGastoError}
                </div>
              )}

              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase">Descrição</label>
                <input
                  type="text"
                  maxLength={200}
                  value={editGDesc}
                  onChange={(e) => setEditGDesc(e.target.value)}
                  className="px-3 py-2 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-[#3d7a68] w-full"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">Valor (R$)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={editGValor}
                    onChange={(e) => setEditGValor(e.target.value)}
                    className="px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-[#3d7a68] w-full"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">Categoria</label>
                  <input
                    type="text"
                    value={editGCat}
                    onChange={(e) => setEditGCat(e.target.value)}
                    className="px-3 py-2 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-[#3d7a68] w-full"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">Tipo</label>
                  <select
                    value={editGTipo}
                    onChange={(e) => setEditGTipo(e.target.value as any)}
                    className="px-2.5 py-2 border border-slate-200 rounded-xl text-xs text-slate-700 bg-white"
                  >
                    <option value="unico">Variável (Único)</option>
                    <option value="recorrente">Fixo (Recorrente)</option>
                  </select>
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">Data Pagamento</label>
                  <input
                    type="date"
                    value={editGPaymentDate}
                    onChange={(e) => setEditGPaymentDate(e.target.value)}
                    className="px-3 py-2 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-[#3d7a68] w-full"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2.5 p-3 bg-slate-50 rounded-xl border border-slate-200 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={editGPaid}
                  onChange={(e) => setEditGPaid(e.target.checked)}
                  className="w-4 h-4 rounded text-[#3d7a68] border-slate-300 focus:ring-[#3d7a68]"
                />
                <span className="text-xs font-bold text-slate-800">
                  Pago em {selectedMonth.split('-').reverse().join('/')}
                </span>
              </label>

              {editGTipo === 'recorrente' && (
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">Até Mês (Opcional)</label>
                  <input
                    type="month"
                    value={editGEnd}
                    onChange={(e) => setEditGEnd(e.target.value)}
                    className="px-3 py-2 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-[#3d7a68]"
                  />
                </div>
              )}

              {editingGasto.type === 'recorrente' && (
                <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-xl space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                    <Calendar className="w-4 h-4 text-[#3d7a68]" />
                    <span>Onde aplicar a alteração?</span>
                  </div>
                  <div className="space-y-1.5">
                    <label className={`flex items-start gap-2 p-2 rounded-lg border text-xs cursor-pointer transition ${editGScope === 'single' ? 'bg-emerald-50/50 border-[#3d7a68] font-semibold' : 'bg-white border-slate-200 text-slate-700'}`}>
                      <input
                        type="radio"
                        name="editGScope"
                        checked={editGScope === 'single'}
                        onChange={() => setEditGScope('single')}
                        className="mt-0.5 text-[#3d7a68]"
                      />
                      <span>Somente neste mês ({selectedMonth.split('-').reverse().join('/')})</span>
                    </label>

                    <label className={`flex items-start gap-2 p-2 rounded-lg border text-xs cursor-pointer transition ${editGScope === 'from_month' ? 'bg-emerald-50/50 border-[#3d7a68] font-semibold' : 'bg-white border-slate-200 text-slate-700'}`}>
                      <input
                        type="radio"
                        name="editGScope"
                        checked={editGScope === 'from_month'}
                        onChange={() => setEditGScope('from_month')}
                        className="mt-0.5 text-[#3d7a68]"
                      />
                      <div className="flex-1 flex items-center justify-between gap-2">
                        <span>A partir do mês em diante</span>
                        {editGScope === 'from_month' && (
                          <input
                            type="month"
                            value={editGEffectiveMonth}
                            onChange={(e) => setEditGEffectiveMonth(e.target.value)}
                            className="px-2 py-0.5 border border-emerald-300 rounded text-xs bg-white text-slate-900 font-bold"
                          />
                        )}
                      </div>
                    </label>

                    <label className={`flex items-start gap-2 p-2 rounded-lg border text-xs cursor-pointer transition ${editGScope === 'all' ? 'bg-emerald-50/50 border-[#3d7a68] font-semibold' : 'bg-white border-slate-200 text-slate-700'}`}>
                      <input
                        type="radio"
                        name="editGScope"
                        checked={editGScope === 'all'}
                        onChange={() => setEditGScope('all')}
                        className="mt-0.5 text-[#3d7a68]"
                      />
                      <span>Em todos os meses da série</span>
                    </label>
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 px-5 pt-3 pb-[calc(0.9rem+env(safe-area-inset-bottom))] sm:py-3 border-t border-slate-100 bg-slate-50">
              <button
                type="button"
                onClick={() => setEditingGasto(null)}
                className="px-3.5 py-2 border border-slate-200 text-slate-600 font-bold hover:bg-slate-100 rounded-xl text-xs cursor-pointer transition"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSaveEditGasto}
                className="px-4 py-2 bg-[#3d7a68] hover:bg-[#346959] text-white font-bold rounded-xl text-xs cursor-pointer transition"
              >
                Salvar Gasto
              </button>
            </div>
          </div>
        </div>
      )}

      {/* BOTTOM SHEET: EXCLUIR GASTO */}
      {deletingGasto && (
        <div
          className="fixed inset-0 bg-slate-900/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 z-50"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDeletingGasto(null);
          }}
        >
          <div className="bg-white rounded-t-3xl sm:rounded-2xl border-t sm:border border-slate-200 shadow-2xl max-w-md w-full p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:p-6 space-y-4">
            <div className="sm:hidden flex justify-center -mt-2 pb-1">
              <span className="w-10 h-1 rounded-full bg-slate-300" />
            </div>
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 bg-red-50 rounded-xl flex items-center justify-center text-red-500 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0 text-left">
                <h3 className="font-display font-extrabold text-base text-slate-900">Excluir Gasto</h3>
                <p className="text-xs text-slate-500 truncate">
                  <span className="font-semibold text-slate-800">{deletingGasto.desc}</span> ({fmtBRL(deletingGasto.amount)})
                </p>
              </div>
            </div>

            {deletingGasto.type === 'recorrente' ? (
              <div className="space-y-2.5 text-left">
                <p className="text-xs text-slate-600 font-medium">
                  Este é um gasto fixo. Onde deseja aplicar a exclusão?
                </p>

                <button
                  type="button"
                  onClick={() => handleConfirmDeleteGasto('single')}
                  className="w-full text-left p-3 rounded-xl border border-slate-200 hover:border-red-400 hover:bg-red-50/30 transition cursor-pointer"
                >
                  <span className="text-xs font-bold text-slate-900 block">
                    Somente neste mês ({selectedMonth.split('-').reverse().join('/')})
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleConfirmDeleteGasto('from_month')}
                  className="w-full text-left p-3 rounded-xl border border-slate-200 hover:border-red-400 hover:bg-red-50/30 transition cursor-pointer"
                >
                  <span className="text-xs font-bold text-slate-900 block">
                    A partir de {selectedMonth.split('-').reverse().join('/')} em diante
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleConfirmDeleteGasto('all')}
                  className="w-full text-left p-3 rounded-xl border border-slate-200 hover:border-red-500 hover:bg-red-50/50 transition cursor-pointer"
                >
                  <span className="text-xs font-bold text-red-700 block">
                    Em todos os meses da série
                  </span>
                </button>

                <div className="pt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setDeletingGasto(null)}
                    className="px-3.5 py-2 border border-slate-200 text-slate-600 font-bold hover:bg-slate-100 rounded-xl text-xs cursor-pointer transition"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3 text-left">
                <p className="text-xs text-slate-600">
                  Deseja excluir este gasto variável do mês de{' '}
                  <span className="font-bold text-slate-800">{selectedMonth.split('-').reverse().join('/')}</span>?
                </p>
                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setDeletingGasto(null)}
                    className="px-3.5 py-2 border border-slate-200 text-slate-600 font-bold hover:bg-slate-100 rounded-xl text-xs cursor-pointer transition"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={() => handleConfirmDeleteGasto('all')}
                    className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl text-xs cursor-pointer transition"
                  >
                    Excluir
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
