import { useState, useMemo } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  ArrowUpRight,
  ArrowDownRight,
  PiggyBank,
  DollarSign,
  Receipt,
  Clock,
} from 'lucide-react';
import {
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  ReferenceLine,
  Tooltip as ChartTooltip,
  Legend,
  ResponsiveContainer,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { Shift, Gasto, DutyType } from '@/src/types';
import {
  fmtBRL as originalFmtBRL,
  getMonthlySummary,
  getMonthlyExpenses,
  getChartData,
  isGastoPaid,
} from '@/src/lib/calculationsHelper';

const PIE_COLORS = [
  '#3d7a68',
  '#4f46e5',
  '#f59e0b',
  '#ef4444',
  '#06b6d4',
  '#8b5cf6',
  '#ec4899',
  '#10b981',
];

const CustomTooltip = ({ active, payload, label, isPrivacyActive }: any) => {
  if (active && payload && payload.length) {
    const formatValue = (item: any) => {
      const isPercent = item?.unit === '%' || item?.dataKey === 'Taxa de poupança (%)';
      if (isPrivacyActive) return isPercent ? '••%' : 'R$ ••••';
      if (isPercent) return `${item.value}%`;
      return originalFmtBRL(item.value);
    };
    return (
      <div className="bg-slate-900/95 backdrop-blur-md text-white p-3 rounded-xl border border-slate-800 shadow-xl font-sans text-xs space-y-2">
        <p className="font-bold text-gray-300 border-b border-slate-800 pb-1">{label}</p>
        <div className="space-y-1">
          {payload.map((item: any) => (
            <div key={item.name} className="flex items-center justify-between gap-6">
              <span className="flex items-center gap-1.5 text-gray-400">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: item.color || item.fill }} />
                {item.name}:
              </span>
              <span className="font-display font-bold tabular-nums" style={{ color: item.color || item.fill }}>
                {formatValue(item)}
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  }
  return null;
};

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
  const [chartView, setChartView] = useState<'completo' | 'receitas' | 'savings_rate'>('completo');
  const [hoursScope, setHoursScope] = useState<'month' | 'all'>('month');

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

  const chartData = useMemo(
    () => getChartData(shifts, gastos, months, dutyTypes, taxPercentage, investmentSuggestionPercentage, selectedMonth),
    [shifts, gastos, months, dutyTypes, taxPercentage, investmentSuggestionPercentage, selectedMonth]
  );

  const expensesPieData = useMemo(() => {
    const byCat = currentExpenses.reduce((acc, gasto) => {
      const cat = gasto.category || 'Outros';
      acc[cat] = (acc[cat] || 0) + gasto.amount;
      return acc;
    }, {} as Record<string, number>);
    return Object.entries(byCat)
      .map(([name, value]) => ({ name, value: Number(value) }))
      .sort((a, b) => b.value - a.value);
  }, [currentExpenses]);

  const activeAllShifts = useMemo(() => shifts.filter((s) => !s.ignored), [shifts]);
  const uniqueMonthsCount = Math.max(1, new Set(activeAllShifts.map((s) => s.startDate.slice(0, 7))).size);
  const totalHoursAllShifts = activeAllShifts.reduce((acc, s) => acc + (s.hours || 0), 0);
  const monthlyAvgHours = Math.round((totalHoursAllShifts / uniqueMonthsCount) * 10) / 10;
  const weeklyAvgHours = Math.round((monthlyAvgHours / 4.33) * 10) / 10;

  const hoursScopeShifts = useMemo(() => {
    if (hoursScope === 'month') {
      return activeAllShifts.filter((s) => s.startDate.startsWith(selectedMonth));
    }
    return activeAllShifts;
  }, [activeAllShifts, hoursScope, selectedMonth]);

  const totalScopeHours = Math.round(hoursScopeShifts.reduce((acc, s) => acc + (s.hours || 0), 0) * 10) / 10;

  const hoursPieData = useMemo(() => {
    const map: Record<string, number> = {};
    hoursScopeShifts.forEach((s) => {
      const dt = dutyTypes.find((d) => d.id === s.dutyTypeId);
      const name = dt ? dt.name : (s.title || 'Outros');
      map[name] = (map[name] || 0) + (s.hours || 0);
    });
    return Object.entries(map)
      .map(([name, hours]) => ({
        name,
        value: Math.round(hours * 10) / 10,
        percentage: totalScopeHours > 0 ? Math.round((hours / totalScopeHours) * 1000) / 10 : 0,
      }))
      .filter((item) => item.value > 0)
      .sort((a, b) => b.value - a.value);
  }, [hoursScopeShifts, dutyTypes, totalScopeHours]);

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

      {/* Financial Trends Chart Section */}
      <section className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-2xs space-y-4" id="trend-chart-section">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 border-b border-slate-100 pb-3">
          <div>
            <h2 className="font-display text-sm sm:text-base font-extrabold text-slate-900">
              Tendência & Saúde Financeira
            </h2>
            <p className="text-[11px] text-slate-500">
              Evolução histórica de receitas, despesas e taxa de poupança.
            </p>
          </div>

          <div className="grid grid-cols-3 sm:flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200/60">
            <button
              type="button"
              onClick={() => setChartView('completo')}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                chartView === 'completo' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Geral
            </button>
            <button
              type="button"
              onClick={() => setChartView('receitas')}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                chartView === 'receitas' ? 'bg-white text-[#3d7a68] shadow-2xs' : 'text-slate-500 hover:text-[#3d7a68]'
              }`}
            >
              Renda
            </button>
            <button
              type="button"
              onClick={() => setChartView('savings_rate')}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                chartView === 'savings_rate' ? 'bg-white text-indigo-600 shadow-2xs' : 'text-slate-500 hover:text-indigo-600'
              }`}
            >
              Poupança
            </button>
          </div>
        </div>

        {(() => {
          const activeChartMonths = chartData.filter((d) => d.Receitas > 0 || d.Gastos > 0);
          const avgBase = activeChartMonths.length > 0 ? activeChartMonths : chartData;
          const avgReceita = avgBase.reduce((acc, d) => acc + d.Receitas, 0) / (avgBase.length || 1);
          const avgGasto = avgBase.reduce((acc, d) => acc + d.Gastos, 0) / (avgBase.length || 1);
          const rates = avgBase.map((d) => {
            if (d.Receitas <= 0) return 0;
            return Math.max(0, Math.min(100, Math.round(((d.Receitas - d.Gastos) / d.Receitas) * 100)));
          });
          const avgSavings = Math.round(rates.reduce((acc, r) => acc + r, 0) / (rates.length || 1));

          return (
            <div className="grid grid-cols-3 gap-2.5 bg-slate-50 p-3 rounded-xl border border-slate-100 text-center sm:text-left">
              <div>
                <span className="text-[9px] font-bold text-slate-400 uppercase block">Média Receita</span>
                <span className="font-display text-xs sm:text-sm font-extrabold text-[#3d7a68] tabular-nums">{fmtBRL(avgReceita)}</span>
              </div>
              <div>
                <span className="text-[9px] font-bold text-slate-400 uppercase block">Média Gastos</span>
                <span className="font-display text-xs sm:text-sm font-extrabold text-rose-600 tabular-nums">{fmtBRL(avgGasto)}</span>
              </div>
              <div>
                <span className="text-[9px] font-bold text-slate-400 uppercase block">Poupança</span>
                <span className="font-display text-xs sm:text-sm font-extrabold text-indigo-600 tabular-nums">
                  {isPrivacyActive ? '••%' : `${avgSavings}%`}
                </span>
              </div>
            </div>
          );
        })()}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-center">
          <div className="h-[260px] w-full min-w-0" id="trend-chart-wrap">
            <ResponsiveContainer width="100%" height="100%">
              {chartView === 'completo' ? (
                <ComposedChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} tickLine={false} />
                  <YAxis
                    stroke="#94a3b8"
                    fontSize={11}
                    tickLine={false}
                    width={46}
                    tickFormatter={(v: number) => {
                      if (isPrivacyActive) return '•••';
                      if (Math.abs(v) >= 1000) {
                        const k = v / 1000;
                        return `${Number.isInteger(k) ? k : k.toFixed(1)}k`;
                      }
                      return `${v}`;
                    }}
                  />
                  <ReferenceLine y={0} stroke="#cbd5e1" strokeDasharray="3 3" />
                  <ChartTooltip content={<CustomTooltip isPrivacyActive={isPrivacyActive} />} />
                  <Legend verticalAlign="bottom" height={32} wrapperStyle={{ fontSize: '11px' }} />
                  <Bar dataKey="Receitas" fill="#3d7a68" radius={[4, 4, 0, 0]} barSize={20} name="Receita" />
                  <Bar dataKey="Gastos" fill="#ef4444" radius={[4, 4, 0, 0]} barSize={20} name="Gastos" />
                  <Line type="monotone" dataKey="Saldo" stroke="#1e293b" strokeWidth={2.5} dot={{ r: 3 }} name="Saldo" />
                </ComposedChart>
              ) : chartView === 'receitas' ? (
                <AreaChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorReceitasStats" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3d7a68" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#3d7a68" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} tickLine={false} />
                  <YAxis
                    stroke="#94a3b8"
                    fontSize={11}
                    tickLine={false}
                    width={46}
                    tickFormatter={(v: number) => {
                      if (isPrivacyActive) return '•••';
                      if (Math.abs(v) >= 1000) {
                        const k = v / 1000;
                        return `${Number.isInteger(k) ? k : k.toFixed(1)}k`;
                      }
                      return `${v}`;
                    }}
                  />
                  <ReferenceLine y={0} stroke="#cbd5e1" strokeDasharray="3 3" />
                  <ChartTooltip content={<CustomTooltip isPrivacyActive={isPrivacyActive} />} />
                  <Legend verticalAlign="bottom" height={32} wrapperStyle={{ fontSize: '11px' }} />
                  <Area type="monotone" dataKey="Receitas" stroke="#3d7a68" strokeWidth={2.5} fillOpacity={1} fill="url(#colorReceitasStats)" name="Renda sem impostos" />
                  <Line type="monotone" dataKey="RendaReal" stroke="#0d9488" strokeWidth={2} strokeDasharray="4 4" dot={{ r: 3 }} name="Renda real" />
                  <Line type="monotone" dataKey="Saldo" stroke="#1e293b" strokeWidth={2} dot={{ r: 3 }} name="Saldo" />
                </AreaChart>
              ) : (
                <AreaChart
                  data={chartData.map((d) => ({
                    ...d,
                    'Taxa de poupança (%)': d.Receitas <= 0 ? 0 : Math.max(0, Math.min(100, Math.round(((d.Receitas - d.Gastos) / d.Receitas) * 100))),
                  }))}
                  margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="colorSavingsStats" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#4f46e5" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} tickLine={false} />
                  <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} unit="%" domain={[0, 100]} />
                  <ChartTooltip content={<CustomTooltip isPrivacyActive={isPrivacyActive} />} />
                  <Legend verticalAlign="bottom" height={32} wrapperStyle={{ fontSize: '11px' }} />
                  <Area type="monotone" dataKey="Taxa de poupança (%)" stroke="#4f46e5" strokeWidth={2.5} fillOpacity={1} fill="url(#colorSavingsStats)" unit="%" />
                </AreaChart>
              )}
            </ResponsiveContainer>
          </div>

          {/* Expenses by Category Pie */}
          <div className="space-y-2.5 border-t md:border-t-0 md:border-l border-slate-100 pt-4 md:pt-0 md:pl-5">
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">Gastos do mês por categoria</h3>
            {expensesPieData.length > 0 ? (
              <div className="flex items-center gap-4 h-[215px]">
                <div className="h-[175px] w-[45%] max-w-[145px] shrink-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={expensesPieData} cx="50%" cy="50%" innerRadius={34} outerRadius={54} paddingAngle={2} dataKey="value">
                        {expensesPieData.map((_, idx) => (
                          <Cell key={`exp-cell-${idx}`} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <ChartTooltip formatter={(val: number) => [fmtBRL(val), 'Gasto']} contentStyle={{ borderRadius: '8px', fontSize: '11px' }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex-1 max-h-[195px] overflow-y-auto space-y-1.5 text-[11px] pr-1">
                  {expensesPieData.map((item, idx) => {
                    const pct = totalExpenses > 0 ? ((item.value / totalExpenses) * 100).toFixed(1) : '0.0';
                    return (
                      <div key={item.name} className="flex items-center justify-between gap-2 border-b border-slate-50 pb-1">
                        <span className="flex items-center gap-1.5 text-slate-600 truncate">
                          <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }} />
                          <span className="truncate">{item.name}</span>
                        </span>
                        <span className="font-display font-bold text-slate-800 shrink-0 tabular-nums">{pct}%</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-[195px] text-center text-slate-400 gap-1.5 bg-slate-50/50 rounded-xl border border-slate-100">
                <Receipt className="w-5 h-5" />
                <p className="text-xs font-semibold text-slate-500">Nenhum gasto neste mês</p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Hours Averages & Breakdown by Location */}
      <section className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-2xs space-y-4" id="hours-trends-analytics-section">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#3d7a68]" />
            <h2 className="font-display text-sm sm:text-base font-extrabold text-slate-900">
              Média de Horas & Distribuição por Local
            </h2>
          </div>

          <div className="grid grid-cols-2 sm:flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200/60">
            <button
              type="button"
              onClick={() => setHoursScope('month')}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                hoursScope === 'month' ? 'bg-white text-[#3d7a68] shadow-2xs' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Mês Selecionado
            </button>
            <button
              type="button"
              onClick={() => setHoursScope('all')}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                hoursScope === 'all' ? 'bg-white text-[#3d7a68] shadow-2xs' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Histórico Geral
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 bg-slate-50 p-3 rounded-xl border border-slate-100">
          <div>
            <span className="text-[9px] font-bold text-slate-400 uppercase block">Média Mensal</span>
            <span className="font-display text-sm font-extrabold text-[#3d7a68] tabular-nums">{monthlyAvgHours}h / mês</span>
          </div>
          <div>
            <span className="text-[9px] font-bold text-slate-400 uppercase block">Média Semanal</span>
            <span className="font-display text-sm font-extrabold text-indigo-600 tabular-nums">{weeklyAvgHours}h / sem</span>
          </div>
          <div>
            <span className="text-[9px] font-bold text-slate-400 uppercase block">Total ({hoursScope === 'month' ? 'Mês' : 'Geral'})</span>
            <span className="font-display text-sm font-extrabold text-slate-800 tabular-nums">{totalScopeHours}h</span>
          </div>
          <div>
            <span className="text-[9px] font-bold text-slate-400 uppercase block">Locais Ativos</span>
            <span className="font-display text-sm font-extrabold text-amber-600 tabular-nums">{hoursPieData.length} locais</span>
          </div>
        </div>

        {hoursPieData.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
            <div className="h-[200px] w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={hoursPieData} cx="50%" cy="50%" innerRadius={38} outerRadius={70} paddingAngle={3} dataKey="value">
                    {hoursPieData.map((_, idx) => (
                      <Cell key={`hr-cell-${idx}`} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <ChartTooltip
                    formatter={(val: number, _: string, props: any) => [`${val}h (${props.payload.percentage}%)`, props.payload.name]}
                    contentStyle={{ borderRadius: '8px', fontSize: '11px' }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="max-h-[200px] overflow-y-auto divide-y divide-slate-100 pr-1">
              {hoursPieData.map((item, idx) => (
                <div key={item.name} className="flex items-center justify-between py-2.5 px-1 text-xs">
                  <div className="flex items-center gap-2 truncate">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }} />
                    <span className="font-bold text-slate-800 truncate">{item.name}</span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0 tabular-nums">
                    <span className="font-display font-bold text-slate-700">{item.value}h</span>
                    <span className="font-display font-extrabold text-[#3d7a68] w-11 text-right">
                      {item.percentage}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="py-8 text-center text-xs text-slate-400 bg-slate-50/50 rounded-xl border border-slate-100">
            Nenhum plantão com horas registradas no período.
          </div>
        )}
      </section>
    </div>
  );
}
