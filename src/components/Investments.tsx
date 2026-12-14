import React, { useState, useEffect } from 'react';
import { 
  PiggyBank, 
  TrendingUp, 
  Plus, 
  Trash2, 
  Target, 
  Percent, 
  Calendar, 
  DollarSign, 
  ArrowUpRight, 
  HelpCircle,
  ToggleLeft,
  ToggleRight,
  Sparkles
} from 'lucide-react';
import { AppConfig, InvestmentConfig, InvestmentGoal, Caixinha } from '../types';

interface InvestmentsProps {
  config: AppConfig;
  selectedMonth: string; // YYYY-MM
  suggestedInvest: number; // Suggested investment amount from current month's shifts
  onSaveConfig: (updatedConfig: AppConfig) => void;
  isPrivacyActive?: boolean;
}

export default function Investments({
  config,
  selectedMonth,
  suggestedInvest,
  onSaveConfig,
  isPrivacyActive = false
}: InvestmentsProps) {
  // Safe initialization of investment config with completely zeroed-out defaults as requested
  const investments: InvestmentConfig = config.investments || {
    yieldRate: 0,
    yearlyGoal: 0,
    contributions: {},
    initialInvested: 0,
    goals: [],
    caixinhas: []
  };

  // State for forms
  const [newGoalName, setNewGoalName] = useState('');
  const [newGoalValue, setNewGoalValue] = useState('');
  const [newGoalDate, setNewGoalDate] = useState('');

  const [newCaixinhaName, setNewCaixinhaName] = useState('');
  const [newCaixinhaTarget, setNewCaixinhaTarget] = useState('');
  const [newCaixinhaCurrent, setNewCaixinhaCurrent] = useState('');
  const [newCaixinhaIsInvest, setNewCaixinhaIsInvest] = useState(true);

  const [editInitial, setEditInitial] = useState((investments.initialInvested ?? 0).toString());
  const [editYield, setEditYield] = useState((investments.yieldRate ?? 0).toString());
  const [editYearlyGoal, setEditYearlyGoal] = useState((investments.yearlyGoal ?? 0).toString());

  // State for Financial Independence Calculator
  const [calcTargetPassiveIncome, setCalcTargetPassiveIncome] = useState('15000');
  const [calcRealAnnualRate, setCalcRealAnnualRate] = useState('6.0');
  const [calcAverageShiftValue, setCalcAverageShiftValue] = useState('1200');
  const [calcInvestedShiftsPerMonth, setCalcInvestedShiftsPerMonth] = useState('4');

  // Current month key contribution
  const monthlyContribution = investments.contributions?.[selectedMonth] || 0;
  const [inputMonthlyCont, setInputMonthlyCont] = useState(monthlyContribution > 0 ? monthlyContribution.toString() : '');
  const [customProjectedAporte, setCustomProjectedAporte] = useState('');

  // Keep local inputs in sync when configuration is loaded asynchronously or changed
  useEffect(() => {
    setEditInitial((investments.initialInvested ?? 0).toString());
    setEditYield((investments.yieldRate ?? 0).toString());
    setEditYearlyGoal((investments.yearlyGoal ?? 0).toString());
  }, [investments.initialInvested, investments.yieldRate, investments.yearlyGoal]);

  useEffect(() => {
    const monthlyContribution = investments.contributions?.[selectedMonth] || 0;
    setInputMonthlyCont(monthlyContribution > 0 ? monthlyContribution.toString() : '');
  }, [selectedMonth, investments.contributions]);

  useEffect(() => {
    setCustomProjectedAporte((Math.round((suggestedInvest || 0) * 100) / 100).toString());
  }, [suggestedInvest]);

  // Format currency
  const fmtBRL = (v: number) => {
    if (isPrivacyActive) return 'R$ ••••';
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(v);
  };

  const updateInvestments = (patch: Partial<InvestmentConfig>) => {
    const updated: InvestmentConfig = {
      ...investments,
      ...patch
    };
    onSaveConfig({
      ...config,
      investments: updated
    });
  };

  // Handlers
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
      yearlyGoal: yrGoalVal
    });
  };

  const handleAddGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGoalName || !newGoalValue) return;

    const newGoal: InvestmentGoal = {
      id: `goal-${Date.now()}`,
      name: newGoalName,
      targetAmount: parseFloat(newGoalValue.replace(',', '.')) || 0,
      targetDate: newGoalDate || `${selectedMonth.split('-')[0]}-12-31`
    };

    updateInvestments({
      goals: [...(investments.goals || []), newGoal]
    });

    setNewGoalName('');
    setNewGoalValue('');
    setNewGoalDate('');
  };

  const handleDeleteGoal = (id: string) => {
    updateInvestments({
      goals: (investments.goals || []).filter(g => g.id !== id)
    });
  };

  const handleAddCaixinha = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCaixinhaName || !newCaixinhaTarget) return;

    const targetVal = parseFloat(newCaixinhaTarget.replace(',', '.')) || 0;
    const currentVal = parseFloat(newCaixinhaCurrent.replace(',', '.')) || 0;

    const newCx: Caixinha = {
      id: `caixinha-${Date.now()}`,
      name: newCaixinhaName,
      targetAmount: targetVal,
      currentAmount: currentVal,
      isInvestment: newCaixinhaIsInvest
    };

    updateInvestments({
      caixinhas: [...(investments.caixinhas || []), newCx]
    });

    setNewCaixinhaName('');
    setNewCaixinhaTarget('');
    setNewCaixinhaCurrent('');
    setNewCaixinhaIsInvest(true);
  };

  const handleDeleteCaixinha = (id: string) => {
    updateInvestments({
      caixinhas: (investments.caixinhas || []).filter(c => c.id !== id)
    });
  };

  const handleUpdateCaixinhaAmount = (id: string, amount: number) => {
    const updated = (investments.caixinhas || []).map(c => {
      if (c.id === id) {
        return { ...c, currentAmount: Math.max(0, amount) };
      }
      return c;
    });
    updateInvestments({ caixinhas: updated });
  };

  // Calculations
  // Total of contributions
  const totalContributions = Object.values(investments.contributions || {}).reduce((acc, v) => acc + (Number(v) || 0), 0);
  
  // Total in caixinhas that are marked as investments
  const totalCaixinhasInvestments = (investments.caixinhas || [])
    .filter(c => c.isInvestment)
    .reduce((acc, c) => acc + (Number(c.currentAmount) || 0), 0);

  const totalInvestedTotal = (investments.initialInvested || 0) + totalContributions + totalCaixinhasInvestments;

  // Yearly Goal Percentage - considers ONLY contributions (aportes)
  const yearlyGoalPercent =
    (investments.yearlyGoal || 0) > 0
      ? Math.min(100, Math.round((totalContributions / investments.yearlyGoal) * 100))
      : 0;

  // End of year forecasting (December)
  const currentYear = parseInt(selectedMonth.split('-')[0]) || new Date().getFullYear();
  const currentMonthNum = parseInt(selectedMonth.split('-')[1]) || (new Date().getMonth() + 1);
  const remainingMonths = Math.max(0, 12 - currentMonthNum); // Remaining months to compound

  // Monthly yield rate: (1 + r_annual)^(1/12) - 1
  const annualRate = (investments.yieldRate ?? 0) / 100;
  const monthlyRate = annualRate > 0 ? Math.pow(1 + annualRate, 1 / 12) - 1 : 0;

  // Future value calculation
  // M = Total * (1 + r)^n + Sum_{k=1}^n Aporte * (1+r)^(n-k)
  const monthlyProjectedAporte = parseFloat(customProjectedAporte.replace(',', '.')) || 0;
  let forecastedBalance = totalInvestedTotal;
  let totalProjectedAportes = 0;

  for (let k = 0; k < remainingMonths; k++) {
    // We add the custom projected investment as a projected contribution every month
    forecastedBalance = forecastedBalance * (1 + monthlyRate) + monthlyProjectedAporte;
    totalProjectedAportes += monthlyProjectedAporte;
  }
  // If no remaining months (it's already December), compound just one period or show current
  if (remainingMonths === 0) {
    forecastedBalance = totalInvestedTotal * (1 + monthlyRate);
  }

  const estimatedProfit = Math.max(0, forecastedBalance - (totalInvestedTotal + totalProjectedAportes));

  // Calculations for the Financial Independence Calculator
  const targetPassive = parseFloat(calcTargetPassiveIncome.replace(',', '.')) || 0;
  const realAnnualRate = (parseFloat(calcRealAnnualRate.replace(',', '.')) || 0) / 100;
  const realMonthlyRate = realAnnualRate > 0 ? Math.pow(1 + realAnnualRate, 1 / 12) - 1 : 0;
  
  const shiftVal = parseFloat(calcAverageShiftValue.replace(',', '.')) || 0;
  const shiftsPerMonth = parseFloat(calcInvestedShiftsPerMonth.replace(',', '.')) || 0;
  const monthlyInvestmentFromShifts = shiftsPerMonth * shiftVal;

  // O Número Mágico (Magic Number / Safe Nest Egg)
  const magicNestEgg = realAnnualRate > 0 ? targetPassive / (realAnnualRate / 12) : 0;
  const percentageOfMagic = magicNestEgg > 0 ? Math.min(100, Math.round((totalInvestedTotal / magicNestEgg) * 100)) : 0;

  // Calculate months to reach nest egg using current wealth and monthly shift contributions
  const calculateMonthsToGoal = (fv: number, pv: number, pmt: number, r: number) => {
    if (fv <= 0 && targetPassive > 0) return Infinity;
    if (pv >= fv) return 0;
    if (pmt <= 0 && r <= 0) return Infinity;
    if (r <= 0) {
      return (fv - pv) / pmt;
    }
    const nominator = fv * r + pmt;
    const denominator = pv * r + pmt;
    if (denominator <= 0) return Infinity;
    const months = Math.log(nominator / denominator) / Math.log(1 + r);
    return isNaN(months) || !isFinite(months) ? Infinity : months;
  };

  const monthsToGoal = calculateMonthsToGoal(magicNestEgg, totalInvestedTotal, monthlyInvestmentFromShifts, realMonthlyRate);
  const yearsToGoal = monthsToGoal === Infinity ? Infinity : Math.round((monthsToGoal / 12) * 10) / 10;
  const totalShiftsSaved = shiftVal > 0 ? totalInvestedTotal / shiftVal : 0;
  const totalShiftsNeeded = shiftVal > 0 ? magicNestEgg / shiftVal : 0;

  // Calculate shifts needed per month to achieve in 10 years (120 months)
  const computeShiftsRequiredForTenYears = () => {
    if (totalInvestedTotal >= magicNestEgg) return 0;
    if (realMonthlyRate <= 0) {
      const neededPMT = (magicNestEgg - totalInvestedTotal) / 120;
      return shiftVal > 0 ? Math.max(0, neededPMT / shiftVal) : 0;
    }
    const compound = Math.pow(1 + realMonthlyRate, 120);
    const neededPMT = ((magicNestEgg - totalInvestedTotal * compound) * realMonthlyRate) / (compound - 1);
    return shiftVal > 0 ? Math.max(0, neededPMT / shiftVal) : 0;
  };
  const shiftsPerMonthFor10Years = Math.ceil(computeShiftsRequiredForTenYears() * 10) / 10;

  return (
    <div className="space-y-6" id="investments-tab-container">
      {/* Overview Grid */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4" id="investments-overview-grid">
        {/* Card 1: Valor investido */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-2xs hover:shadow-md transition duration-200 flex flex-col justify-between relative overflow-hidden group">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-emerald-500 to-teal-500"></div>
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider">Valor Investido</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600 border border-emerald-100/80 group-hover:scale-105 transition-transform">
              <PiggyBank className="w-4 h-4" />
            </div>
          </div>
          <div className="space-y-3 pt-3">
            <div>
              <span className="text-[9px] font-bold text-emerald-600 uppercase tracking-wider block">Este mês ({selectedMonth.split('-').reverse().join('/')})</span>
              <div className="flex items-center gap-2 mt-1.5">
                <input
                  type="number"
                  step="0.01"
                  value={inputMonthlyCont}
                  onChange={(e) => setInputMonthlyCont(e.target.value)}
                  placeholder="R$ 0,00"
                  className="px-3 py-1.5 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 w-32 focus:outline-emerald-500 focus:border-emerald-500 bg-slate-50/50"
                />
                <button
                  onClick={handleSaveMonthlyContribution}
                  className="px-3 py-1.5 bg-[#3d7a68] hover:bg-[#326455] text-white rounded-xl text-[11px] font-bold shadow-2xs transition active:scale-95 cursor-pointer"
                >
                  Salvar
                </button>
              </div>
              {monthlyContribution > 0 && (
                <span className="text-[10px] font-bold text-emerald-600 mt-1 block">
                  Registrado: {fmtBRL(monthlyContribution)}
                </span>
              )}
            </div>

            <div className="pt-2.5 border-t border-slate-100 flex flex-col gap-1">
              <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Valor investido total</span>
              <h2 className="font-display text-xl md:text-2xl font-extrabold text-emerald-600 tracking-tight leading-none tabular-nums">
                {fmtBRL(totalInvestedTotal)}
              </h2>
              <div className="flex justify-between text-[9px] text-slate-500 font-medium pt-1">
                <span>Prévio: {fmtBRL(investments.initialInvested || 0)}</span>
                <span>Novos: {fmtBRL(totalContributions)}</span>
                <span>Caixinhas: {fmtBRL(totalCaixinhasInvestments)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Card 2: Meta de investimento */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-2xs hover:shadow-md transition duration-200 flex flex-col justify-between relative overflow-hidden group">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-teal-500 to-cyan-500"></div>
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider">Meta de Investimento</span>
            <div className="w-8 h-8 rounded-xl bg-teal-50 flex items-center justify-center text-teal-600 border border-teal-100/80 group-hover:scale-105 transition-transform">
              <Target className="w-4 h-4" />
            </div>
          </div>
          <div className="space-y-3 pt-3">
            <div>
              <span className="text-[9px] font-bold text-teal-600 uppercase tracking-wider block">Meta anual {currentYear}</span>
              <div className="flex items-center gap-2 mt-1.5">
                <input
                  type="number"
                  value={editYearlyGoal}
                  onChange={(e) => setEditYearlyGoal(e.target.value)}
                  placeholder="R$ 100.000"
                  className="px-3 py-1.5 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 w-32 focus:outline-teal-500 focus:border-teal-500 bg-slate-50/50"
                />
                <button
                  onClick={handleSaveGlobalConfig}
                  className="px-3 py-1.5 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-[11px] font-bold shadow-2xs transition active:scale-95 cursor-pointer"
                >
                  Definir
                </button>
              </div>
            </div>

            <div className="pt-2.5 border-t border-slate-100">
              <div className="flex items-center justify-between text-[10px] font-bold text-slate-500">
                <span>Progresso da meta:</span>
                <span className="text-teal-600 font-extrabold">{yearlyGoalPercent}%</span>
              </div>
              <div className="w-full bg-slate-100 rounded-full h-2 mt-1.5 overflow-hidden p-0.5">
                <div 
                  className="bg-gradient-to-r from-teal-500 to-emerald-500 h-full rounded-full transition-all duration-500" 
                  style={{ width: `${yearlyGoalPercent}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Card 3: Parâmetros de rendimento */}
        <div className="bg-white p-4 rounded-2xl border border-gray-100 border-l-4 border-l-indigo-500 shadow-xs flex flex-col justify-between hover:shadow-md transition duration-200">
          <div className="flex items-center justify-between pb-2 border-b border-gray-50">
            <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">Parâmetros de rendimento</span>
            <div className="w-7 h-7 rounded-lg bg-indigo-50 flex items-center justify-center text-indigo-500">
              <Percent className="w-4 h-4" />
            </div>
          </div>
          <div className="space-y-3 pt-3">
            <div>
              <span className="text-[9px] font-bold text-indigo-600 uppercase tracking-wider block">Rentabilidade estimada (% a.a.)</span>
              <div className="flex items-center gap-2 mt-1">
                <div className="relative w-28">
                  <input
                    type="number"
                    step="0.1"
                    value={editYield}
                    onChange={(e) => setEditYield(e.target.value)}
                    className="pr-6 pl-2.5 py-1 border border-gray-200 rounded-lg text-xs font-semibold text-gray-800 w-full focus:outline-indigo-500 focus:border-indigo-500"
                  />
                  <span className="absolute right-2.5 top-1 text-xs text-gray-400 font-bold">%</span>
                </div>
                <button
                  onClick={handleSaveGlobalConfig}
                  className="px-2.5 py-1 bg-indigo-500 hover:bg-indigo-600 text-white rounded-lg text-[10px] font-bold shadow-xs transition active:scale-95 cursor-pointer"
                >
                  Salvar
                </button>
              </div>
            </div>

            <div className="pt-2 border-t border-gray-50">
              <span className="text-[9px] font-bold text-indigo-600 uppercase tracking-wider block">Investimento prévio (R$)</span>
              <div className="flex items-center gap-2 mt-1">
                <input
                  type={isPrivacyActive ? 'text' : 'number'}
                  step="0.01"
                  value={isPrivacyActive ? '••••' : editInitial}
                  onChange={(e) => !isPrivacyActive && setEditInitial(e.target.value)}
                  readOnly={isPrivacyActive}
                  placeholder="R$ 0,00"
                  className="px-2.5 py-1 border border-gray-200 rounded-lg text-xs font-semibold text-gray-800 w-28 focus:outline-indigo-500 focus:border-indigo-500"
                />
                <button
                  onClick={handleSaveGlobalConfig}
                  disabled={isPrivacyActive}
                  className="px-2.5 py-1 bg-indigo-500 hover:bg-indigo-600 disabled:opacity-50 text-white rounded-lg text-[10px] font-bold shadow-xs transition active:scale-95 cursor-pointer"
                >
                  Salvar
                </button>
              </div>
              <div className="mt-1 flex justify-between text-[10px] text-gray-400 font-medium">
                <span>Registrado:</span>
                <span className="font-bold text-indigo-600">{fmtBRL(investments.initialInvested || 0)}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Forecasting Box */}
      <section className="bg-gradient-to-r from-emerald-50 to-teal-50 p-5 rounded-2xl border border-emerald-100 shadow-xs space-y-4" id="projection-box">
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-emerald-600 animate-pulse" />
          <h3 className="font-display text-base font-extrabold text-gray-900">Previsão de montante até o final do ano</h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4" id="projection-stats">
          <div className="bg-white/80 backdrop-blur-xs p-3 rounded-xl border border-emerald-100/50">
            <span className="text-[9px] font-bold text-gray-400 uppercase tracking-wider block">Saldo Investido Atual</span>
            <span className="text-sm font-extrabold text-gray-800 block mt-0.5">{fmtBRL(totalInvestedTotal)}</span>
          </div>

          <div className="bg-white/80 backdrop-blur-xs p-3 rounded-xl border border-emerald-100/50">
            <span className="text-[9px] font-bold text-emerald-700 uppercase tracking-wider block">Aporte Mensal Previsto</span>
            <div className="flex items-center gap-1.5 mt-1">
              <span className="text-xs text-[#3d7a68] font-bold">R$</span>
              <input
                type="number"
                value={customProjectedAporte}
                onChange={(e) => setCustomProjectedAporte(e.target.value)}
                className="px-1.5 py-0.5 bg-white border border-gray-200 rounded text-xs font-semibold text-[#3d7a68] w-24 focus:outline-emerald-500 focus:border-emerald-500"
              />
            </div>
            <span className="text-[8px] text-emerald-600 block mt-1 leading-none">Ajuste o valor para a projeção</span>
          </div>

          <div className="bg-white/80 backdrop-blur-xs p-3 rounded-xl border border-emerald-100/50">
            <span className="text-[9px] font-bold text-gray-400 uppercase tracking-wider block">Meses de Aporte</span>
            <span className="text-sm font-extrabold text-gray-800 block mt-0.5">{remainingMonths} meses</span>
            <span className="text-[8px] text-gray-400 block mt-0.5 leading-none">De {selectedMonth.split('-')[1]} até Dezembro</span>
          </div>

          <div className="bg-white/80 backdrop-blur-xs p-3 rounded-xl border border-emerald-200 border-l-4 border-l-emerald-500">
            <span className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider block">Montante em 31/12</span>
            <span className="font-display text-lg font-extrabold text-emerald-600 block leading-tight tabular-nums">{fmtBRL(forecastedBalance)}</span>
            {estimatedProfit > 0 && (
              <span className="text-[8px] text-emerald-700 font-medium block mt-1">
                Rendimento Estimado: +{fmtBRL(estimatedProfit)} (a {investments.yieldRate}% a.a.)
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Caixinhas (Viagens, Compras, etc.) */}
      <section className="bg-white p-5 rounded-2xl border border-gray-100 shadow-xs space-y-4" id="caixinhas-section">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-gray-50 pb-2">
          <div>
            <h3 className="font-display text-base font-extrabold text-gray-900">Caixinhas de metas</h3>
            <p className="text-[10px] text-gray-400">Poupe para objetivos específicos como Viagens, Compras, etc.</p>
          </div>
        </div>

        {/* Bento Grid layout of Caixinhas */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4" id="caixinhas-grid">
          {(investments.caixinhas || []).map((cx) => {
            const percent = Math.min(100, Math.round((cx.currentAmount / (cx.targetAmount || 1)) * 100));

            return (
              <div 
                key={cx.id} 
                className="bg-gray-50/50 border border-gray-100 rounded-xl p-4 flex flex-col justify-between hover:border-emerald-100 hover:bg-white transition"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-1">
                    <div>
                      <h4 className="font-display font-extrabold text-sm text-gray-900">{cx.name}</h4>
                      <span className={`inline-flex px-1.5 py-0.5 rounded text-[8px] font-bold mt-1 ${
                        cx.isInvestment 
                          ? 'bg-emerald-50 text-emerald-600' 
                          : 'bg-purple-50 text-purple-600'
                      }`}>
                        {cx.isInvestment ? 'Considerado Investimento' : 'Valor à parte'}
                      </span>
                    </div>
                    <button
                      onClick={() => handleDeleteCaixinha(cx.id)}
                      className="text-gray-300 hover:text-red-500 transition p-1 cursor-pointer"
                      title="Excluir caixinha"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Progress bar */}
                  <div className="space-y-1 pt-1.5">
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="font-bold text-gray-700">{fmtBRL(cx.currentAmount)}</span>
                      <span className="text-gray-400">Meta: {fmtBRL(cx.targetAmount)}</span>
                    </div>
                    <div className="w-full bg-gray-100 rounded-full h-1.5 overflow-hidden">
                      <div 
                        className={`h-1.5 rounded-full transition-all ${cx.isInvestment ? 'bg-emerald-500' : 'bg-purple-500'}`} 
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                    <div className="text-right text-[8px] text-gray-400 font-bold">
                      {percent}% concluído
                    </div>
                  </div>
                </div>

                {/* Quick Add/Remove buttons inside card */}
                <div className="flex items-center gap-1.5 mt-3 pt-2.5 border-t border-gray-100">
                  <input
                    type="number"
                    id={`input-cx-${cx.id}`}
                    placeholder="Alterar saldo"
                    className="px-2 py-1 border border-gray-200 rounded-lg text-xs w-full focus:outline-emerald-500"
                    onBlur={(e) => {
                      const raw = e.target.value.trim();
                      if (raw === '') return;
                      const val = parseFloat(raw.replace(',', '.'));
                      if (!isNaN(val) && val >= 0) {
                        handleUpdateCaixinhaAmount(cx.id, val);
                        e.target.value = '';
                      }
                    }}
                    onKeyDown={(e: any) => {
                      if (e.key === 'Enter') {
                        const raw = e.target.value.trim();
                        if (raw === '') return;
                        const val = parseFloat(raw.replace(',', '.'));
                        if (!isNaN(val) && val >= 0) {
                          handleUpdateCaixinhaAmount(cx.id, val);
                          e.target.value = '';
                        }
                      }
                    }}
                  />
                  <span className="text-[8px] text-gray-400 font-medium whitespace-nowrap">Pres. Enter</span>
                </div>
              </div>
            );
          })}

          {/* Form to Add Caixinha */}
          <form 
            onSubmit={handleAddCaixinha} 
            className="bg-white border border-dashed border-gray-200 rounded-xl p-4 flex flex-col justify-between space-y-3"
          >
            <div className="space-y-2">
              <span className="text-[9px] font-bold text-gray-400 uppercase tracking-wider block">Nova Caixinha</span>
              
              <input
                type="text"
                value={newCaixinhaName}
                onChange={(e) => setNewCaixinhaName(e.target.value)}
                placeholder="Nome da Caixinha (Ex: Viagem)"
                className="px-3 py-1.5 border border-gray-200 rounded-lg text-xs w-full focus:outline-emerald-500 font-semibold"
                required
              />

              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  value={newCaixinhaTarget}
                  onChange={(e) => setNewCaixinhaTarget(e.target.value)}
                  placeholder="Meta (R$)"
                  className="px-3 py-1.5 border border-gray-200 rounded-lg text-xs w-full focus:outline-emerald-500 font-semibold"
                  required
                />
                <input
                  type="number"
                  value={newCaixinhaCurrent}
                  onChange={(e) => setNewCaixinhaCurrent(e.target.value)}
                  placeholder="Inicial (R$)"
                  className="px-3 py-1.5 border border-gray-200 rounded-lg text-xs w-full focus:outline-emerald-500 font-semibold"
                />
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="text-[10px] font-bold text-gray-500">Considerar como Investimento?</span>
                <button
                  type="button"
                  onClick={() => setNewCaixinhaIsInvest(!newCaixinhaIsInvest)}
                  className="text-emerald-500 hover:text-emerald-600 transition"
                >
                  {newCaixinhaIsInvest ? (
                    <div className="flex items-center gap-1">
                      <ToggleRight className="w-7 h-7 text-emerald-500" />
                      <span className="text-[9px] font-bold text-emerald-600">Sim</span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1 text-gray-400">
                      <ToggleLeft className="w-7 h-7 text-gray-400" />
                      <span className="text-[9px] font-bold text-gray-400">Não</span>
                    </div>
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-1.5 bg-emerald-500 hover:bg-emerald-600 text-white rounded-lg text-xs font-bold shadow-xs transition active:scale-95 cursor-pointer text-center"
            >
              Criar Caixinha
            </button>
          </form>
        </div>
      </section>

      {/* SECTION: Calculadora de Independência Financeira (Médico/Plantonista) */}
      <section className="bg-white p-5 rounded-2xl border border-gray-100 shadow-xs space-y-5" id="financial-freedom-calculator">
        <div className="border-b border-gray-50 pb-2">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-indigo-600" />
            <h3 className="font-display text-base font-extrabold text-gray-900">Calculadora de independência financeira (médico/plantonista)</h3>
          </div>
          <p className="text-[10px] text-gray-400">
            Saiba exatamente quanto patrimônio você precisa acumular para viver de renda passiva e veja a equivalência em plantões de esforço.
          </p>
        </div>

        {/* Inputs row */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3.5 bg-gray-50/50 p-4 rounded-xl border border-gray-100">
          <div className="flex flex-col gap-1">
            <label className="text-[8px] font-bold text-gray-400 uppercase tracking-wider">Renda passiva mensal alvo</label>
            <div className="relative">
              <span className="absolute left-2.5 top-1.5 text-[10px] text-gray-400 font-bold">R$</span>
              <input
                type="number"
                value={calcTargetPassiveIncome}
                onChange={(e) => setCalcTargetPassiveIncome(e.target.value)}
                className="pl-8 pr-2.5 py-1 bg-white border border-gray-200 rounded-lg text-xs font-semibold text-gray-800 w-full focus:outline-indigo-500"
                placeholder="Ex: 15000"
              />
            </div>
            <span className="text-[8px] text-gray-400 leading-none mt-0.5">Sua renda ideal por mês</span>
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-[8px] font-bold text-gray-400 uppercase tracking-wider">Taxa anual de rendimento (% a.a.)</label>
            <div className="relative">
              <input
                type="number"
                step="0.1"
                value={calcRealAnnualRate}
                onChange={(e) => setCalcRealAnnualRate(e.target.value)}
                className="px-2.5 py-1 bg-white border border-gray-200 rounded-lg text-xs font-semibold text-gray-800 w-full focus:outline-indigo-500"
                placeholder="Ex: 6.0"
              />
              <span className="absolute right-2.5 top-1.5 text-[10px] text-gray-400 font-bold">% a.a.</span>
            </div>
            <span className="text-[8px] text-gray-400 leading-none mt-0.5">Taxa de rendimento anual estimada</span>
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-[8px] font-bold text-gray-400 uppercase tracking-wider">Valor do plantão (médio)</label>
            <div className="relative">
              <span className="absolute left-2.5 top-1.5 text-[10px] text-gray-400 font-bold">R$</span>
              <input
                type="number"
                value={calcAverageShiftValue}
                onChange={(e) => setCalcAverageShiftValue(e.target.value)}
                className="pl-8 pr-2.5 py-1 bg-white border border-gray-200 rounded-lg text-xs font-semibold text-gray-800 w-full focus:outline-indigo-500"
                placeholder="Ex: 1200"
              />
            </div>
            <span className="text-[8px] text-gray-400 leading-none mt-0.5">Valor de 12h de esforço</span>
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-[8px] font-bold text-gray-400 uppercase tracking-wider">Plantões investidos / mês</label>
            <input
              type="number"
              step="0.5"
              value={calcInvestedShiftsPerMonth}
              onChange={(e) => setCalcInvestedShiftsPerMonth(e.target.value)}
              className="px-2.5 py-1 bg-white border border-gray-200 rounded-lg text-xs font-semibold text-gray-800 w-full focus:outline-indigo-500"
              placeholder="Ex: 4"
            />
            <span className="text-[8px] text-gray-400 leading-none mt-0.5">Equivale a {fmtBRL(monthlyInvestmentFromShifts)}/mês</span>
          </div>
        </div>

        {/* Results cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4" id="freedom-calc-results-grid">
          {/* Card: O Número Mágico */}
          <div className="bg-slate-900 text-white p-4.5 rounded-2xl border border-slate-800 flex flex-col justify-between hover:scale-[1.01] transition duration-200 shadow-sm">
            <div>
              <span className="text-[9px] font-bold text-indigo-400 uppercase tracking-wider block">O número mágico da liberdade</span>
              <h3 className="font-display text-xl font-extrabold text-white tracking-tight mt-1 leading-none tabular-nums">{fmtBRL(magicNestEgg)}</h3>
              <p className="text-[10px] text-slate-400 mt-1.5 leading-relaxed">
                Este é o patrimônio líquido investido necessário para gerar {fmtBRL(targetPassive)} de renda passiva mensal eterna (com taxa anual de {calcRealAnnualRate}% a.a.), sem nunca consumir o principal!
              </p>
            </div>
            <div className="pt-3.5 border-t border-slate-800 mt-3">
              <div className="flex items-center justify-between text-[10px]">
                <span className="text-slate-400 font-medium">Progresso</span>
                <span className="text-indigo-400 font-extrabold tabular-nums">{percentageOfMagic}%</span>
              </div>
              <div className="w-full bg-slate-800 rounded-full h-1.5 overflow-hidden mt-1">
                <div 
                  className="bg-indigo-500 h-1.5 rounded-full transition-all duration-500" 
                  style={{ width: `${percentageOfMagic}%` }}
                />
              </div>
            </div>
          </div>

          {/* Card: Tempo Estimado */}
          <div className="bg-white p-4.5 rounded-2xl border border-gray-100 flex flex-col justify-between hover:shadow-md transition duration-200">
            <div>
              <span className="text-[9px] font-bold text-indigo-600 uppercase tracking-wider block">Tempo até o objetivo</span>
              {yearsToGoal === Infinity ? (
                <h3 className="font-display text-xl font-extrabold text-gray-800 tracking-tight mt-1 leading-none">
                  {realAnnualRate <= 0 && targetPassive > 0 ? 'Informe taxa > 0%' : 'Aporte zerado'}
                </h3>
              ) : yearsToGoal === 0 ? (
                <h3 className="font-display text-xl font-extrabold text-emerald-600 tracking-tight mt-1 leading-none">Atingido! 🎉</h3>
              ) : (
                <h3 className="font-display text-xl font-extrabold text-gray-800 tracking-tight mt-1 leading-none tabular-nums">
                  {yearsToGoal} {yearsToGoal === 1 ? 'ano' : 'anos'}
                  <span className="text-[10px] text-gray-400 font-semibold block mt-0.5 leading-none">
                    ({Math.round(monthsToGoal)} meses de trabalho)
                  </span>
                </h3>
              )}
              <p className="text-[10px] text-gray-500 mt-1.5 leading-relaxed tabular-nums">
                Calculado com base no seu saldo investido atual de <strong>{fmtBRL(totalInvestedTotal)}</strong> mais aportes recorrentes de <strong>{fmtBRL(monthlyInvestmentFromShifts)}/mês</strong> rendendo os {calcRealAnnualRate}% a.a. informados.
              </p>
            </div>
            
            <div className="pt-3 border-t border-gray-50 mt-2.5">
              <span className="text-[9px] font-bold text-gray-500 uppercase tracking-wider block">Seu esforço equivale a:</span>
              <span className="text-[11px] font-extrabold text-indigo-600 block mt-0.5 tabular-nums">
                {shiftVal > 0 ? Math.round(totalShiftsSaved) : 0} de {shiftVal > 0 ? Math.round(totalShiftsNeeded) : 0} plantões acumulados
              </span>
            </div>
          </div>

          {/* Card: Equivalência Prática */}
          <div className="bg-indigo-50/50 p-4.5 rounded-2xl border border-indigo-100/50 flex flex-col justify-between hover:shadow-md transition duration-200">
            <div>
              <span className="text-[9px] font-bold text-indigo-700 uppercase tracking-wider block">Caminho acelerado (meta 10 anos)</span>
              <h3 className="font-display text-lg font-extrabold text-indigo-950 tracking-tight mt-1 leading-none tabular-nums">
                {shiftsPerMonthFor10Years === 0 ? 'Já alcançado!' : `${shiftsPerMonthFor10Years} plantões/mês`}
              </h3>
              <p className="text-[10px] text-indigo-800/80 mt-1.5 leading-relaxed tabular-nums">
                Para alcançar sua independência financeira em exatamente 10 anos (120 meses), você precisaria investir o equivalent a <strong>{shiftsPerMonthFor10Years === 0 ? 'R$ 0' : fmtBRL(shiftsPerMonthFor10Years * shiftVal)}</strong> mensalmente.
              </p>
            </div>

            <div className="pt-3 border-t border-indigo-100 mt-2.5 space-y-1">
              <span className="text-[8px] font-bold text-indigo-700 uppercase tracking-wider block">Fórmula de sucesso</span>
              <p className="text-[9px] text-indigo-900 font-medium leading-tight">
                Cada plantão adicional que você investe hoje diminui semanas ou meses do seu tempo até a aposentadoria devido aos juros compostos reais de longo prazo!
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Meta Personalizável em Valores e Datas */}
      <section className="bg-white p-5 rounded-2xl border border-gray-100 shadow-xs space-y-4" id="custom-goals-section">
        <div className="border-b border-gray-50 pb-2">
          <h3 className="font-display text-base font-extrabold text-gray-900">Metas específicas por valores e datas</h3>
          <p className="text-[10px] text-gray-400">Acompanhe objetivos de longo prazo com datas limite específicas.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* List of Goals */}
          <div className="space-y-3">
            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Suas Metas Ativas</span>
            
            {(investments.goals || []).map((goal) => {
              const dateParts = goal.targetDate.split('-');
              const formattedDate = dateParts.length === 3 ? `${dateParts[2]}/${dateParts[1]}/${dateParts[0]}` : goal.targetDate;

              return (
                <div 
                  key={goal.id} 
                  className="bg-gray-50/50 p-3.5 rounded-xl border border-gray-100 flex items-center justify-between gap-3 hover:border-indigo-100 transition"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-indigo-50 flex items-center justify-center text-indigo-500 shrink-0">
                      <Calendar className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="font-sans font-extrabold text-xs text-gray-800 leading-tight">{goal.name}</h4>
                      <div className="flex items-center gap-2 text-[9px] text-gray-400 mt-1 font-semibold">
                        <span>Meta: {fmtBRL(goal.targetAmount)}</span>
                        <span>•</span>
                        <span>Até: {formattedDate}</span>
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => handleDeleteGoal(goal.id)}
                    className="text-gray-300 hover:text-red-500 transition p-1 cursor-pointer shrink-0"
                    title="Excluir meta"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}

            {(investments.goals || []).length === 0 && (
              <div className="py-8 text-center text-xs text-gray-400 border border-dashed border-gray-200 rounded-xl">
                Nenhuma meta cadastrada com data específica.
              </div>
            )}
          </div>

          {/* Form to Add Goal */}
          <div className="bg-gray-50/40 border border-gray-100 rounded-xl p-4">
            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-3">Adicionar Nova Meta Temporal</span>
            <form onSubmit={handleAddGoal} className="space-y-3">
              <div className="flex flex-col gap-1">
                <label className="text-[9px] font-bold text-gray-400 uppercase">Nome do Objetivo</label>
                <input
                  type="text"
                  value={newGoalName}
                  onChange={(e) => setNewGoalName(e.target.value)}
                  placeholder="Ex: Quitar Financiamento, Comprar Carro"
                  className="px-3 py-1.5 border border-gray-200 rounded-lg text-xs text-gray-800 focus:outline-indigo-500 bg-white font-semibold"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-[9px] font-bold text-gray-400 uppercase">Valor Alvo (R$)</label>
                  <input
                    type="number"
                    value={newGoalValue}
                    onChange={(e) => setNewGoalValue(e.target.value)}
                    placeholder="Ex: 50000"
                    className="px-3 py-1.5 border border-gray-200 rounded-lg text-xs text-gray-800 focus:outline-indigo-500 bg-white font-semibold"
                    required
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-[9px] font-bold text-gray-400 uppercase">Data Limite</label>
                  <input
                    type="date"
                    value={newGoalDate}
                    onChange={(e) => setNewGoalDate(e.target.value)}
                    className="px-3 py-1.5 border border-gray-200 rounded-lg text-xs text-gray-800 focus:outline-indigo-500 bg-white font-semibold"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-2 bg-indigo-500 hover:bg-indigo-600 text-white rounded-lg text-xs font-bold shadow-xs transition active:scale-95 cursor-pointer text-center"
              >
                Cadastrar Meta Temporizada
              </button>
            </form>
          </div>
        </div>
      </section>
    </div>
  );
}
