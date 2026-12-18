import { useMemo } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  ArrowUpRight,
  ArrowDownRight,
  PiggyBank,
  DollarSign,
} from 'lucide-react';
import { Shift, Gasto, DutyType } from '@/src/types';
import {
  fmtBRL as originalFmtBRL,
  getMonthlySummary,
  getMonthlyExpenses,
  isGastoPaid,
} from '@/src/lib/calculationsHelper';

interface EstatisticasViewProps {
  shifts: Shift[];
  gastos: Gasto[];
  dutyTypes: DutyType[];
  months: string[];
  selectedMonth: string;
  onMonthChange: (month: string) => void;
  onExportCSV: () => void;
  taxPercentage?: number;
  investmentSuggestionPercentage?: number;
  isPrivacyActive?: boolean;
}

export default function EstatisticasView({
  shifts,
  gastos,
  dutyTypes,
  months,
  selectedMonth,
  onMonthChange,
  onExportCSV,
  taxPercentage = 12,
  investmentSuggestionPercentage = 30,
  isPrivacyActive = false,
}: EstatisticasViewProps) {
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

  const {
    totalIncome,
    brutaIncome,
    liquidaIncome,
    rendaReal,
    totalExpenses,
    balance: balanceReal,
    balanceSemImpostos,
    suggestedInvest,
  } = useMemo(
    () => getMonthlySummary(shifts, gastos, selectedMonth, dutyTypes, taxPercentage, investmentSuggestionPercentage),
    [shifts, gastos, selectedMonth, dutyTypes, taxPercentage, investmentSuggestionPercentage]
  );

  const currentExpenses = useMemo(() => getMonthlyExpenses(gastos, selectedMonth), [gastos, selectedMonth]);
  const paidExpensesTotal = useMemo(
    () => currentExpenses.filter((g) => isGastoPaid(g, selectedMonth)).reduce((sum, g) => sum + g.amount, 0),
    [currentExpenses, selectedMonth]
  );
  const pendingExpensesTotal = totalExpenses - paidExpensesTotal;

  const taxAmount = Math.max(0, totalIncome - rendaReal);
  const expenseRatio = totalIncome > 0 ? Math.min(100, Math.round((totalExpenses / totalIncome) * 100)) : 0;
  const savingsRate = totalIncome > 0 ? Math.max(0, Math.min(100, Math.round(((totalIncome - totalExpenses) / totalIncome) * 100))) : 0;
  const paidRatio = totalExpenses > 0 ? Math.min(100, Math.round((paidExpensesTotal / totalExpenses) * 100)) : 0;

  return (
    <div className="space-y-4" id="estatisticas-view">
      {/* Top Month Navigation Bar */}
      <div className="bg-white border border-slate-200/80 rounded-2xl shadow-2xs p-3 sm:p-4 flex items-center justify-between gap-2.5">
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

        <button
          type="button"
          onClick={onExportCSV}
          className="flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 rounded-xl hover:border-[#3d7a68] hover:text-[#3d7a68] text-xs font-bold bg-white text-slate-600 transition cursor-pointer"
          title="Exportar CSV do mês"
        >
          <FileSpreadsheet className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Exportar CSV</span>
          <span className="sm:hidden">CSV</span>
        </button>
      </div>

      {/* 4-Card KPI Summary */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3" id="stats-summary-grid">
        <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200/80 shadow-2xs space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider">Renda do Mês</span>
            <ArrowUpRight className="w-4 h-4 text-[#3d7a68]" />
          </div>
          <p className="font-display text-base sm:text-xl font-extrabold text-slate-900 tabular-nums leading-tight">
            {fmtBRL(totalIncome)}
          </p>
          <p className="text-[10px] text-slate-500 tabular-nums">
            Real ({taxPercentage}%): <strong className="text-slate-700">{fmtBRL(rendaReal)}</strong>
          </p>
          <p className="text-[9px] text-slate-400 tabular-nums">
            Líq: {fmtBRL(liquidaIncome)} · Brut: {fmtBRL(brutaIncome)}
          </p>
        </div>

        <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200/80 shadow-2xs space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider">Gastos</span>
            <ArrowDownRight className="w-4 h-4 text-rose-600" />
          </div>
          <p className="font-display text-base sm:text-xl font-extrabold text-rose-600 tabular-nums leading-tight">
            {fmtBRL(totalExpenses)}
          </p>
          <p className="text-[10px] text-emerald-700 font-semibold tabular-nums">
            Pago: {fmtBRL(paidExpensesTotal)}
          </p>
          <p className="text-[10px] text-amber-700 font-semibold tabular-nums">
            Pendente: {fmtBRL(pendingExpensesTotal)}
          </p>
        </div>

        <div className="bg-emerald-50/40 p-3.5 sm:p-4 rounded-2xl border border-emerald-200/80 shadow-2xs space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-extrabold text-[#2d5c4e] uppercase tracking-wider">Saldo Geral</span>
            <DollarSign className="w-4 h-4 text-[#3d7a68]" />
          </div>
          <p className={`font-display text-base sm:text-xl font-extrabold tabular-nums leading-tight ${balanceSemImpostos >= 0 ? 'text-[#3d7a68]' : 'text-rose-600'}`}>
            {fmtBRL(balanceSemImpostos)}
          </p>
          <p className="text-[10px] text-[#2d5c4e] tabular-nums">
            Saldo real: <strong className={balanceReal >= 0 ? 'text-[#3d7a68]' : 'text-rose-600'}>{fmtBRL(balanceReal)}</strong>
          </p>
        </div>

        <div className="bg-amber-50/40 p-3.5 sm:p-4 rounded-2xl border border-amber-200/80 shadow-2xs space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-extrabold text-amber-800 uppercase tracking-wider">Sugestão Investir</span>
            <PiggyBank className="w-4 h-4 text-amber-600" />
          </div>
          <p className="font-display text-base sm:text-xl font-extrabold text-amber-700 tabular-nums leading-tight">
            {fmtBRL(suggestedInvest)}
          </p>
          <p className="text-[10px] text-amber-800/80 tabular-nums">
            {investmentSuggestionPercentage}% da renda real disponível
          </p>
        </div>
      </section>

      {/* Minimalist Monthly Breakdown */}
      <section className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-2xs space-y-4" id="stats-monthly-breakdown">
        <div className="border-b border-slate-100 pb-2.5 flex items-baseline justify-between gap-2">
          <h2 className="font-display text-sm sm:text-base font-extrabold text-slate-900">
            Resumo de {labelForMonth(selectedMonth)}
          </h2>
          <span className="text-[11px] font-semibold text-slate-400 tabular-nums">
            {currentExpenses.length} {currentExpenses.length === 1 ? 'despesa' : 'despesas'}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <h3 className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">Receita & Impostos</h3>
            <div className="divide-y divide-slate-100 text-xs">
              <div className="flex items-center justify-between py-2">
                <span className="text-slate-600">Renda bruta</span>
                <span className="font-display font-bold text-slate-800 tabular-nums">{fmtBRL(brutaIncome)}</span>
              </div>
              <div className="flex items-center justify-between py-2">
                <span className="text-slate-600">Renda líquida</span>
                <span className="font-display font-bold text-slate-800 tabular-nums">{fmtBRL(liquidaIncome)}</span>
              </div>
              <div className="flex items-center justify-between py-2">
                <span className="text-slate-600">Reserva para imposto ({taxPercentage}%)</span>
                <span className="font-display font-bold text-amber-700 tabular-nums">- {fmtBRL(taxAmount)}</span>
              </div>
              <div className="flex items-center justify-between py-2">
                <span className="font-bold text-slate-900">Renda real</span>
                <span className="font-display font-extrabold text-[#3d7a68] tabular-nums">{fmtBRL(rendaReal)}</span>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <h3 className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">Despesas & Saldo</h3>
            <div className="divide-y divide-slate-100 text-xs">
              <div className="flex items-center justify-between py-2">
                <span className="text-slate-600">Gastos pagos</span>
                <span className="font-display font-bold text-emerald-700 tabular-nums">{fmtBRL(paidExpensesTotal)}</span>
              </div>
              <div className="flex items-center justify-between py-2">
                <span className="text-slate-600">Gastos pendentes</span>
                <span className="font-display font-bold text-amber-700 tabular-nums">{fmtBRL(pendingExpensesTotal)}</span>
              </div>
              <div className="flex items-center justify-between py-2">
                <span className="text-slate-600">Saldo sem impostos</span>
                <span className={`font-display font-bold tabular-nums ${balanceSemImpostos >= 0 ? 'text-slate-800' : 'text-rose-600'}`}>
                  {fmtBRL(balanceSemImpostos)}
                </span>
              </div>
              <div className="flex items-center justify-between py-2">
                <span className="font-bold text-slate-900">Saldo real</span>
                <span className={`font-display font-extrabold tabular-nums ${balanceReal >= 0 ? 'text-[#3d7a68]' : 'text-rose-600'}`}>
                  {fmtBRL(balanceReal)}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Hairline Ratio Bars */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-slate-100">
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
    </div>
  );
}
