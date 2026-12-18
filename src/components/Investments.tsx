import { useState, useEffect, useMemo, type FormEvent } from 'react';
import {
  PiggyBank,
  Plus,
  Trash2,
  Target,
  Percent,
  Calendar,
  Receipt,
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
import { AppConfig, InvestmentConfig, InvestmentGoal, Shift, Gasto } from '../types';
import {
  fmtBRL as originalFmtBRL,
  getMonthlySummary,
  getMonthlyExpenses,
  getChartData,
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

interface InvestmentsProps {
  config: AppConfig;
  shifts: Shift[];
  gastos: Gasto[];
  months: string[];
  selectedMonth: string; // YYYY-MM
  suggestedInvest: number;
  onSaveConfig: (updatedConfig: AppConfig) => void;
  isPrivacyActive?: boolean;
}

export default function Investments({
  config,
  shifts,
  gastos,
  months,
  selectedMonth,
  suggestedInvest,
  onSaveConfig,
  isPrivacyActive = false,
}: InvestmentsProps) {
  const investments: InvestmentConfig = config.investments || {
    yieldRate: 0,
    yearlyGoal: 0,
    contributions: {},
    initialInvested: 0,
    goals: [],
    caixinhas: [],
  };

  // Financial Trends chart state
  const [chartView, setChartView] = useState<'completo' | 'receitas' | 'savings_rate'>('completo');

  // Goals state
  const [newGoalName, setNewGoalName] = useState('');
  const [newGoalValue, setNewGoalValue] = useState('');
  const [newGoalDate, setNewGoalDate] = useState('');

  // Overview inputs
  const [editInitial, setEditInitial] = useState((investments.initialInvested ?? 0).toString());
  const [editYield, setEditYield] = useState((investments.yieldRate ?? 0).toString());
  const [editYearlyGoal, setEditYearlyGoal] = useState((investments.yearlyGoal ?? 0).toString());

  const monthlyContribution = investments.contributions?.[selectedMonth] || 0;
  const [inputMonthlyCont, setInputMonthlyCont] = useState(
    monthlyContribution > 0 ? monthlyContribution.toString() : ''
  );
  const [customProjectedAporte, setCustomProjectedAporte] = useState('');

  useEffect(() => {
    setEditInitial((investments.initialInvested ?? 0).toString());
    setEditYield((investments.yieldRate ?? 0).toString());
    setEditYearlyGoal((investments.yearlyGoal ?? 0).toString());
  }, [investments.initialInvested, investments.yieldRate, investments.yearlyGoal]);

  useEffect(() => {
    const current = investments.contributions?.[selectedMonth] || 0;
    setInputMonthlyCont(current > 0 ? current.toString() : '');
  }, [selectedMonth, investments.contributions]);

  useEffect(() => {
    setCustomProjectedAporte((Math.round((suggestedInvest || 0) * 100) / 100).toString());
  }, [suggestedInvest]);

  const fmtBRL = (v: number) => {
    if (isPrivacyActive) return 'R$ ••••';
    return originalFmtBRL(v);
  };

  const updateInvestments = (patch: Partial<InvestmentConfig>) => {
    const updated: InvestmentConfig = {
      ...investments,
      ...patch,
    };
    onSaveConfig({
      ...config,
      investments: updated,
    });
  };

  const handleSaveMonthlyContribution = () => {
    const val = parseFloat(inputMonthlyCont.replace(',', '.')) || 0;
    const currentConts = { ...(investments.contributions || {}) };
    if (val > 0) {
      currentConts[selectedMonth] = val;
    } else {
      delete currentConts[selectedMonth];
    }
    updateInvestments({ contributions: currentConts });
  };

  const handleSaveGlobalConfig = () => {
    const initVal = parseFloat(editInitial.replace(',', '.')) || 0;
    const yieldVal = parseFloat(editYield.replace(',', '.')) || 0;
    const yrGoalVal = parseFloat(editYearlyGoal.replace(',', '.')) || 0;

    updateInvestments({
      initialInvested: initVal,
      yieldRate: yieldVal,
      yearlyGoal: yrGoalVal,
    });
  };

  const handleAddGoal = (e: FormEvent) => {
    e.preventDefault();
    if (!newGoalName.trim() || !newGoalValue) return;

    const newGoal: InvestmentGoal = {
      id: `goal-${Date.now()}`,
      name: newGoalName.trim(),
      targetAmount: parseFloat(newGoalValue.replace(',', '.')) || 0,
      targetDate: newGoalDate || `${selectedMonth.split('-')[0]}-12-31`,
    };

    updateInvestments({
      goals: [...(investments.goals || []), newGoal],
    });

    setNewGoalName('');
    setNewGoalValue('');
    setNewGoalDate('');
  };

  const handleDeleteGoal = (id: string) => {
    updateInvestments({
      goals: (investments.goals || []).filter((g) => g.id !== id),
    });
  };

  // Financial Trends calculations
  const taxPercentage = config.taxPercentage ?? 12;
  const investmentSuggestionPercentage = config.investmentSuggestionPercentage ?? 30;

  const { totalExpenses } = useMemo(
    () =>
      getMonthlySummary(
        shifts,
        gastos,
        selectedMonth,
        config.dutyTypes,
        taxPercentage,
        investmentSuggestionPercentage
      ),
    [shifts, gastos, selectedMonth, config.dutyTypes, taxPercentage, investmentSuggestionPercentage]
  );

  const currentExpenses = useMemo(() => getMonthlyExpenses(gastos, selectedMonth), [gastos, selectedMonth]);

  const chartData = useMemo(
    () =>
      getChartData(
        shifts,
        gastos,
        months,
        config.dutyTypes,
        taxPercentage,
        investmentSuggestionPercentage,
        selectedMonth
      ),
    [shifts, gastos, months, config.dutyTypes, taxPercentage, investmentSuggestionPercentage, selectedMonth]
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

  // Investment calculations
  const totalContributions = Object.values(investments.contributions || {}).reduce(
    (acc, v) => acc + (Number(v) || 0),
    0
  );
  const totalInvestedTotal = (investments.initialInvested || 0) + totalContributions;

  const yearlyGoalPercent =
    (investments.yearlyGoal || 0) > 0
      ? Math.min(100, Math.round((totalContributions / investments.yearlyGoal) * 100))
      : 0;

  const currentYear = parseInt(selectedMonth.split('-')[0]) || new Date().getFullYear();
  const currentMonthNum = parseInt(selectedMonth.split('-')[1]) || new Date().getMonth() + 1;
  const remainingMonths = Math.max(0, 12 - currentMonthNum);

  const annualRate = (investments.yieldRate ?? 0) / 100;
  const monthlyRate = annualRate > 0 ? Math.pow(1 + annualRate, 1 / 12) - 1 : 0;

  const monthlyProjectedAporte = parseFloat(customProjectedAporte.replace(',', '.')) || 0;
  let forecastedBalance = totalInvestedTotal;
  let totalProjectedAportes = 0;

  for (let k = 0; k < remainingMonths; k++) {
    forecastedBalance = forecastedBalance * (1 + monthlyRate) + monthlyProjectedAporte;
    totalProjectedAportes += monthlyProjectedAporte;
  }
  if (remainingMonths === 0) {
    forecastedBalance = totalInvestedTotal * (1 + monthlyRate);
  }

  const estimatedProfit = Math.max(0, forecastedBalance - (totalInvestedTotal + totalProjectedAportes));

  return (
    <div className="space-y-4" id="financas-tab-container">
      {/* Tendência & Saúde Financeira (Topo da página Finanças) */}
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
          <div className="h-[250px] w-full min-w-0" id="trend-chart-wrap">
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
                    <linearGradient id="colorReceitasFin" x1="0" y1="0" x2="0" y2="1">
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
                  <Area type="monotone" dataKey="Receitas" stroke="#3d7a68" strokeWidth={2.5} fillOpacity={1} fill="url(#colorReceitasFin)" name="Renda sem impostos" />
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
                    <linearGradient id="colorSavingsFin" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#4f46e5" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} tickLine={false} />
                  <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} unit="%" domain={[0, 100]} />
                  <ChartTooltip content={<CustomTooltip isPrivacyActive={isPrivacyActive} />} />
                  <Legend verticalAlign="bottom" height={32} wrapperStyle={{ fontSize: '11px' }} />
                  <Area type="monotone" dataKey="Taxa de poupança (%)" stroke="#4f46e5" strokeWidth={2.5} fillOpacity={1} fill="url(#colorSavingsFin)" unit="%" />
                </AreaChart>
              )}
            </ResponsiveContainer>
          </div>

          {/* Expenses by Category Pie */}
          <div className="space-y-2.5 border-t md:border-t-0 md:border-l border-slate-100 pt-4 md:pt-0 md:pl-5">
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">Gastos do mês por categoria</h3>
            {expensesPieData.length > 0 ? (
              <div className="flex items-center gap-4 h-[210px]">
                <div className="h-[170px] w-[45%] max-w-[145px] shrink-0">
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
                <div className="flex-1 max-h-[190px] overflow-y-auto space-y-1.5 text-[11px] pr-1">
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
              <div className="flex flex-col items-center justify-center h-[190px] text-center text-slate-400 gap-1.5 bg-slate-50/50 rounded-xl border border-slate-100">
                <Receipt className="w-5 h-5" />
                <p className="text-xs font-semibold text-slate-500">Nenhum gasto neste mês</p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Overview Grid */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-3.5" id="investments-overview-grid">
        {/* Card 1: Valor investido */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-2xs flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
            <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider">
              Valor Investido
            </span>
            <PiggyBank className="w-4 h-4 text-[#3d7a68]" />
          </div>

          <div className="space-y-3">
            <div>
              <span className="text-[10px] font-bold text-slate-500 block">
                Aporte ({selectedMonth.split('-').reverse().join('/')})
              </span>
              <div className="flex items-center gap-2 mt-1.5">
                <input
                  type="number"
                  step="0.01"
                  value={inputMonthlyCont}
                  onChange={(e) => setInputMonthlyCont(e.target.value)}
                  placeholder="R$ 0,00"
                  className="px-3 py-1.5 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 w-full focus:outline-[#3d7a68] bg-slate-50/50 tabular-nums"
                />
                <button
                  type="button"
                  onClick={handleSaveMonthlyContribution}
                  className="px-3 py-1.5 bg-[#3d7a68] hover:bg-[#326455] text-white rounded-xl text-[11px] font-bold transition active:scale-95 cursor-pointer shrink-0"
                >
                  Salvar
                </button>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 space-y-1">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                Total acumulado
              </span>
              <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#3d7a68] tracking-tight leading-none tabular-nums">
                {fmtBRL(totalInvestedTotal)}
              </h2>
              <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1 tabular-nums">
                <span>Prévio: {fmtBRL(investments.initialInvested || 0)}</span>
                <span>Aportes: {fmtBRL(totalContributions)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Card 2: Meta de investimento */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-2xs flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
            <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider">
              Meta Anual {currentYear}
            </span>
            <Target className="w-4 h-4 text-[#3d7a68]" />
          </div>

          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <input
                type="number"
                value={editYearlyGoal}
                onChange={(e) => setEditYearlyGoal(e.target.value)}
                placeholder="R$ 100.000"
                className="px-3 py-1.5 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 w-full focus:outline-[#3d7a68] bg-slate-50/50 tabular-nums"
              />
              <button
                type="button"
                onClick={handleSaveGlobalConfig}
                className="px-3 py-1.5 bg-[#3d7a68] hover:bg-[#326455] text-white rounded-xl text-[11px] font-bold transition active:scale-95 cursor-pointer shrink-0"
              >
                Definir
              </button>
            </div>

            <div className="pt-3 border-t border-slate-100 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-slate-600 tabular-nums">
                <span>Progresso</span>
                <span className="font-display text-[#3d7a68]">{yearlyGoalPercent}%</span>
              </div>
              <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                <div
                  className="bg-[#3d7a68] h-full rounded-full transition-all duration-500"
                  style={{ width: `${yearlyGoalPercent}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Card 3: Parâmetros de rendimento */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-2xs flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
            <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider">
              Parâmetros
            </span>
            <Percent className="w-4 h-4 text-slate-500" />
          </div>

          <div className="space-y-3">
            <div>
              <span className="text-[10px] font-bold text-slate-500 block">
                Rentabilidade (% a.a.)
              </span>
              <div className="flex items-center gap-2 mt-1">
                <div className="relative flex-1">
                  <input
                    type="number"
                    step="0.1"
                    value={editYield}
                    onChange={(e) => setEditYield(e.target.value)}
                    className="pr-7 pl-3 py-1.5 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 w-full focus:outline-[#3d7a68] bg-slate-50/50 tabular-nums"
                  />
                  <span className="absolute right-2.5 top-1.5 text-xs text-slate-400 font-bold">%</span>
                </div>
                <button
                  type="button"
                  onClick={handleSaveGlobalConfig}
                  className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-[11px] font-bold transition active:scale-95 cursor-pointer shrink-0"
                >
                  Salvar
                </button>
              </div>
            </div>

            <div className="pt-2.5 border-t border-slate-100">
              <span className="text-[10px] font-bold text-slate-500 block">
                Investimento prévio (R$)
              </span>
              <div className="flex items-center gap-2 mt-1">
                <input
                  type={isPrivacyActive ? 'text' : 'number'}
                  step="0.01"
                  value={isPrivacyActive ? '••••' : editInitial}
                  onChange={(e) => !isPrivacyActive && setEditInitial(e.target.value)}
                  readOnly={isPrivacyActive}
                  placeholder="R$ 0,00"
                  className="px-3 py-1.5 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 w-full focus:outline-[#3d7a68] bg-slate-50/50 tabular-nums"
                />
                <button
                  type="button"
                  onClick={handleSaveGlobalConfig}
                  disabled={isPrivacyActive}
                  className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white rounded-xl text-[11px] font-bold transition active:scale-95 cursor-pointer shrink-0"
                >
                  Salvar
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Forecasting Box */}
      <section className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-2xs space-y-3.5" id="projection-box">
        <h3 className="font-display text-sm sm:text-base font-extrabold text-slate-900">
          Previsão até 31/12/{currentYear}
        </h3>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3" id="projection-stats">
          <div className="bg-slate-50/80 p-3 rounded-xl border border-slate-100">
            <span className="text-[10px] font-bold text-slate-400 uppercase block">Saldo Atual</span>
            <span className="font-display text-sm sm:text-base font-extrabold text-slate-900 block mt-0.5 tabular-nums">
              {fmtBRL(totalInvestedTotal)}
            </span>
          </div>

          <div className="bg-slate-50/80 p-3 rounded-xl border border-slate-100">
            <span className="text-[10px] font-bold text-slate-500 uppercase block">Aporte / mês</span>
            <div className="flex items-center gap-1 mt-0.5">
              <span className="text-xs text-[#3d7a68] font-bold">R$</span>
              <input
                type="number"
                value={customProjectedAporte}
                onChange={(e) => setCustomProjectedAporte(e.target.value)}
                className="px-2 py-0.5 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-800 w-full focus:outline-[#3d7a68] tabular-nums"
              />
            </div>
          </div>

          <div className="bg-slate-50/80 p-3 rounded-xl border border-slate-100">
            <span className="text-[10px] font-bold text-slate-400 uppercase block">Meses restantes</span>
            <span className="font-display text-sm sm:text-base font-extrabold text-slate-900 block mt-0.5 tabular-nums">
              {remainingMonths} meses
            </span>
          </div>

          <div className="bg-emerald-50/60 p-3 rounded-xl border border-emerald-200/70">
            <span className="text-[10px] font-bold text-[#2d5c4e] uppercase block">Estimado 31/12</span>
            <span className="font-display text-base sm:text-lg font-extrabold text-[#3d7a68] block mt-0.5 leading-tight tabular-nums">
              {fmtBRL(forecastedBalance)}
            </span>
            {estimatedProfit > 0 && (
              <span className="text-[10px] text-[#3d7a68] font-semibold block mt-0.5 tabular-nums">
                +{fmtBRL(estimatedProfit)} juros
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Metas específicas por valores e datas */}
      <section className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-2xs space-y-4" id="custom-goals-section">
        <div className="border-b border-slate-100 pb-2.5">
          <h3 className="font-display text-sm sm:text-base font-extrabold text-slate-900">
            Metas específicas por valores e datas
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* List of Goals */}
          <div className="space-y-2">
            {(investments.goals || []).map((goal) => {
              const dateParts = goal.targetDate.split('-');
              const formattedDate =
                dateParts.length === 3 ? `${dateParts[2]}/${dateParts[1]}/${dateParts[0]}` : goal.targetDate;

              return (
                <div
                  key={goal.id}
                  className="bg-slate-50/60 px-3.5 py-3 rounded-xl border border-slate-200/70 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Calendar className="w-4 h-4 text-[#3d7a68] shrink-0" />
                    <div className="min-w-0">
                      <h4 className="font-bold text-xs text-slate-900 truncate">{goal.name}</h4>
                      <div className="flex items-center gap-2 text-[11px] text-slate-500 mt-0.5 font-medium tabular-nums">
                        <span className="font-display font-bold text-slate-700">{fmtBRL(goal.targetAmount)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formattedDate}</span>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteGoal(goal.id)}
                    className="text-slate-400 hover:text-red-600 transition p-1.5 rounded-lg hover:bg-red-50 cursor-pointer shrink-0"
                    title="Excluir meta"
                    aria-label="Excluir meta"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}

            {(investments.goals || []).length === 0 && (
              <div className="py-6 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
                Nenhuma meta cadastrada
              </div>
            )}
          </div>

          {/* Add Goal Form */}
          <form onSubmit={handleAddGoal} className="space-y-2.5">
            <input
              type="text"
              value={newGoalName}
              onChange={(e) => setNewGoalName(e.target.value)}
              placeholder="Nome do objetivo"
              className="px-3 py-2 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-[#3d7a68] bg-slate-50/50 focus:bg-white font-semibold w-full"
              required
            />

            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="number"
                value={newGoalValue}
                onChange={(e) => setNewGoalValue(e.target.value)}
                placeholder="Valor (R$)"
                className="px-3 py-2 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-[#3d7a68] bg-slate-50/50 focus:bg-white font-semibold w-full tabular-nums"
                required
              />
              <input
                type="date"
                value={newGoalDate}
                onChange={(e) => setNewGoalDate(e.target.value)}
                className="px-3 py-2 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-[#3d7a68] bg-slate-50/50 focus:bg-white font-semibold w-full tabular-nums"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2 bg-[#3d7a68] hover:bg-[#326455] text-white rounded-xl text-xs font-bold transition active:scale-95 cursor-pointer flex items-center justify-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Adicionar meta</span>
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
