import { useMemo } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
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

  const { totalIncome, totalExpenses } = useMemo(
    () => getMonthlySummary(shifts, gastos, selectedMonth, dutyTypes, taxPercentage, investmentSuggestionPercentage),
    [shifts, gastos, selectedMonth, dutyTypes, taxPercentage, investmentSuggestionPercentage]
  );

  const currentExpenses = useMemo(() => getMonthlyExpenses(gastos, selectedMonth), [gastos, selectedMonth]);
  const paidExpensesTotal = useMemo(
    () => currentExpenses.filter((g) => isGastoPaid(g, selectedMonth)).reduce((sum, g) => sum + g.amount, 0),
    [currentExpenses, selectedMonth]
  );

  const monthShifts = useMemo(
    () => shifts.filter((s) => !s.ignored && (s.budgetMonthKey || s.paymentMonthKey) === selectedMonth),
    [shifts, selectedMonth]
  );

  const totalHours = Math.round(monthShifts.reduce((acc, s) => acc + (s.hours || 0), 0) * 10) / 10;
  const avgPerShift = monthShifts.length > 0 ? totalIncome / monthShifts.length : 0;
  const avgPerHour = totalHours > 0 ? totalIncome / totalHours : 0;
  const receivedValue = monthShifts.filter((s) => s.received).reduce((acc, s) => acc + s.value, 0);
  const receivedRatio = totalIncome > 0 ? Math.min(100, Math.round((receivedValue / totalIncome) * 100)) : 0;

  const expenseRatio = totalIncome > 0 ? Math.min(100, Math.round((totalExpenses / totalIncome) * 100)) : 0;
  const savingsRate = totalIncome > 0 ? Math.max(0, Math.min(100, Math.round(((totalIncome - totalExpenses) / totalIncome) * 100))) : 0;
  const paidRatio = totalExpenses > 0 ? Math.min(100, Math.round((paidExpensesTotal / totalExpenses) * 100)) : 0;

  const incomeByLocation = useMemo(() => {
    const map = new Map<string, { name: string; value: number; count: number; hours: number }>();
    monthShifts.forEach((s) => {
      const dt = dutyTypes.find((d) => d.id === s.dutyTypeId);
      const key = dt ? dt.id : 'avulso';
      const name = dt ? dt.name : 'Plantões Extras / Avulsos';
      const curr = map.get(key) || { name, value: 0, count: 0, hours: 0 };
      curr.value += s.value || 0;
      curr.count += 1;
      curr.hours += s.hours || 0;
      map.set(key, curr);
    });
    return Array.from(map.values())
      .map((item) => ({
        ...item,
        hours: Math.round(item.hours * 10) / 10,
        pct: totalIncome > 0 ? Math.round((item.value / totalIncome) * 1000) / 10 : 0,
      }))
      .sort((a, b) => b.value - a.value);
  }, [monthShifts, dutyTypes, totalIncome]);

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

      {/* Minimalist Performance Indicators */}
      <section className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden" id="stats-indicators-card">
        <div className="px-4 py-3 border-b border-slate-100">
          <h2 className="font-display text-sm font-extrabold text-slate-900">
            Indicadores de {labelForMonth(selectedMonth)}
          </h2>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4">
          <div className="px-4 py-3 border-r border-b sm:border-b-0 border-slate-100">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Plantões</span>
            <p className="font-display text-sm sm:text-base font-extrabold text-slate-900 tabular-nums mt-0.5">
              {monthShifts.length}
            </p>
          </div>
          <div className="px-4 py-3 border-b sm:border-b-0 sm:border-r border-slate-100">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Média / plantão</span>
            <p className="font-display text-sm sm:text-base font-extrabold text-slate-900 tabular-nums mt-0.5">
              {fmtBRL(avgPerShift)}
            </p>
          </div>
          <div className="px-4 py-3 border-r border-slate-100">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Valor / hora</span>
            <p className="font-display text-sm sm:text-base font-extrabold text-[#3d7a68] tabular-nums mt-0.5">
              {fmtBRL(avgPerHour)}
            </p>
          </div>
          <div className="px-4 py-3">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Recebido</span>
            <p className="font-display text-sm sm:text-base font-extrabold text-[#3d7a68] tabular-nums mt-0.5">
              {isPrivacyActive ? '••%' : `${receivedRatio}%`}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 px-4 py-3.5 border-t border-slate-100 bg-slate-50/40">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-500 font-semibold">Comprometimento</span>
              <span className="font-display font-extrabold text-slate-800 tabular-nums">
                {isPrivacyActive ? '••%' : `${expenseRatio}%`}
              </span>
            </div>
            <div className="h-1.5 w-full bg-slate-200/70 rounded-full overflow-hidden">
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
            <div className="h-1.5 w-full bg-slate-200/70 rounded-full overflow-hidden">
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
            <div className="h-1.5 w-full bg-slate-200/70 rounded-full overflow-hidden">
              <div className="h-full bg-indigo-500 rounded-full transition-all duration-300" style={{ width: `${paidRatio}%` }} />
            </div>
          </div>
        </div>
      </section>

      {/* Revenue Share by Location */}
      <section className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-4 space-y-3" id="stats-revenue-by-location">
        <div className="flex items-baseline justify-between border-b border-slate-100 pb-2">
          <h2 className="font-display text-sm font-extrabold text-slate-900">Receita por local</h2>
          <span className="text-[11px] font-semibold text-slate-400 tabular-nums">{totalHours}h no mês</span>
        </div>

        {incomeByLocation.length > 0 ? (
          <div className="divide-y divide-slate-100">
            {incomeByLocation.map((item) => (
              <div key={item.name} className="py-2.5 space-y-1.5">
                <div className="flex items-baseline justify-between gap-2 text-xs">
                  <div className="min-w-0 truncate">
                    <span className="font-bold text-slate-800">{item.name}</span>
                    <span className="text-[11px] text-slate-400 ml-2 tabular-nums">
                      {item.count} {item.count === 1 ? 'plantão' : 'plantões'}
                      {item.hours > 0 ? ` · ${item.hours}h` : ''}
                    </span>
                  </div>
                  <div className="flex items-baseline gap-2.5 shrink-0 tabular-nums">
                    <span className="font-display font-bold text-slate-900">{fmtBRL(item.value)}</span>
                    <span className="font-display text-[11px] font-extrabold text-[#3d7a68] w-11 text-right">
                      {isPrivacyActive ? '••%' : `${item.pct}%`}
                    </span>
                  </div>
                </div>
                <div className="h-1 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full bg-[#3d7a68] rounded-full transition-all duration-300" style={{ width: `${item.pct}%` }} />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="py-6 text-center text-xs text-slate-400">
            Nenhum plantão registrado para este mês.
          </p>
        )}
      </section>
    </div>
  );
}
