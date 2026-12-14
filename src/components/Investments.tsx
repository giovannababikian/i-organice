import { useState, useEffect, type FormEvent } from 'react';
import {
  PiggyBank,
  TrendingUp,
  Plus,
  Trash2,
  Target,
  Percent,
  Calendar,
} from 'lucide-react';
import { AppConfig, InvestmentConfig, InvestmentGoal } from '../types';

interface InvestmentsProps {
  config: AppConfig;
  selectedMonth: string; // YYYY-MM
  suggestedInvest: number;
  onSaveConfig: (updatedConfig: AppConfig) => void;
  isPrivacyActive?: boolean;
}

export default function Investments({
  config,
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

  // Goals state
  const [newGoalName, setNewGoalName] = useState('');
  const [newGoalValue, setNewGoalValue] = useState('');
  const [newGoalDate, setNewGoalDate] = useState('');

  // Overview inputs
  const [editInitial, setEditInitial] = useState((investments.initialInvested ?? 0).toString());
  const [editYield, setEditYield] = useState((investments.yieldRate ?? 0).toString());
  const [editYearlyGoal, setEditYearlyGoal] = useState((investments.yearlyGoal ?? 0).toString());

  // Financial Independence Calculator inputs
  const [calcTargetPassiveIncome, setCalcTargetPassiveIncome] = useState('15000');
  const [calcRealAnnualRate, setCalcRealAnnualRate] = useState('6.0');
  const [calcAverageShiftValue, setCalcAverageShiftValue] = useState('1200');
  const [calcInvestedShiftsPerMonth, setCalcInvestedShiftsPerMonth] = useState('4');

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
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(v);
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

  // Calculations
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

  // Financial Independence Calculator
  const targetPassive = parseFloat(calcTargetPassiveIncome.replace(',', '.')) || 0;
  const realAnnualRate = (parseFloat(calcRealAnnualRate.replace(',', '.')) || 0) / 100;
  const realMonthlyRate = realAnnualRate > 0 ? Math.pow(1 + realAnnualRate, 1 / 12) - 1 : 0;

  const shiftVal = parseFloat(calcAverageShiftValue.replace(',', '.')) || 0;
  const shiftsPerMonth = parseFloat(calcInvestedShiftsPerMonth.replace(',', '.')) || 0;
  const monthlyInvestmentFromShifts = shiftsPerMonth * shiftVal;

  const magicNestEgg = realAnnualRate > 0 ? targetPassive / (realAnnualRate / 12) : 0;
  const percentageOfMagic =
    magicNestEgg > 0 ? Math.min(100, Math.round((totalInvestedTotal / magicNestEgg) * 100)) : 0;

  const calculateMonthsToGoal = (fv: number, pv: number, pmt: number, r: number) => {
    if (fv <= 0 && targetPassive > 0) return Infinity;
    if (pv >= fv) return 0;
    if (pmt <= 0 && r <= 0) return Infinity;
    if (r <= 0) return (fv - pv) / pmt;
    const nominator = fv * r + pmt;
    const denominator = pv * r + pmt;
    if (denominator <= 0) return Infinity;
    const months = Math.log(nominator / denominator) / Math.log(1 + r);
    return isNaN(months) || !isFinite(months) ? Infinity : months;
  };

  const monthsToGoal = calculateMonthsToGoal(
    magicNestEgg,
    totalInvestedTotal,
    monthlyInvestmentFromShifts,
    realMonthlyRate
  );
  const yearsToGoal =
    monthsToGoal === Infinity ? Infinity : Math.round((monthsToGoal / 12) * 10) / 10;
  const totalShiftsSaved = shiftVal > 0 ? Math.round(totalInvestedTotal / shiftVal) : 0;
  const totalShiftsNeeded = shiftVal > 0 ? Math.round(magicNestEgg / shiftVal) : 0;

  const computeShiftsRequiredForTenYears = () => {
    if (totalInvestedTotal >= magicNestEgg) return 0;
    if (realMonthlyRate <= 0) {
      const neededPMT = (magicNestEgg - totalInvestedTotal) / 120;
      return shiftVal > 0 ? Math.max(0, neededPMT / shiftVal) : 0;
    }
    const compound = Math.pow(1 + realMonthlyRate, 120);
    const neededPMT =
      ((magicNestEgg - totalInvestedTotal * compound) * realMonthlyRate) / (compound - 1);
    return shiftVal > 0 ? Math.max(0, neededPMT / shiftVal) : 0;
  };
  const shiftsPerMonthFor10Years = Math.ceil(computeShiftsRequiredForTenYears() * 10) / 10;

  return (
    <div className="space-y-4" id="investments-tab-container">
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

      {/* Calculadora de Independência Financeira */}
      <section className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-2xs space-y-4" id="financial-freedom-calculator">
        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[#3d7a68]" />
            <h3 className="font-display text-sm sm:text-base font-extrabold text-slate-900">
              Independência financeira
            </h3>
          </div>
          <span className="text-xs font-bold text-[#3d7a68] tabular-nums">
            {fmtBRL(monthlyInvestmentFromShifts)}/mês
          </span>
        </div>

        {/* Inputs Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="flex flex-col gap-1">
            <label className="text-[10px] font-bold text-slate-500 uppercase">Renda alvo (R$/mês)</label>
            <input
              type="number"
              value={calcTargetPassiveIncome}
              onChange={(e) => setCalcTargetPassiveIncome(e.target.value)}
              className="px-3 py-2 bg-slate-50/60 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 w-full focus:bg-white focus:outline-[#3d7a68] tabular-nums"
              placeholder="15000"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-[10px] font-bold text-slate-500 uppercase">Taxa real (% a.a.)</label>
            <input
              type="number"
              step="0.1"
              value={calcRealAnnualRate}
              onChange={(e) => setCalcRealAnnualRate(e.target.value)}
              className="px-3 py-2 bg-slate-50/60 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 w-full focus:bg-white focus:outline-[#3d7a68] tabular-nums"
              placeholder="6.0"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-[10px] font-bold text-slate-500 uppercase">Valor do plantão (R$)</label>
            <input
              type="number"
              value={calcAverageShiftValue}
              onChange={(e) => setCalcAverageShiftValue(e.target.value)}
              className="px-3 py-2 bg-slate-50/60 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 w-full focus:bg-white focus:outline-[#3d7a68] tabular-nums"
              placeholder="1200"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-[10px] font-bold text-slate-500 uppercase">Plantões / mês</label>
            <input
              type="number"
              step="0.5"
              value={calcInvestedShiftsPerMonth}
              onChange={(e) => setCalcInvestedShiftsPerMonth(e.target.value)}
              className="px-3 py-2 bg-slate-50/60 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 w-full focus:bg-white focus:outline-[#3d7a68] tabular-nums"
              placeholder="4"
            />
          </div>
        </div>

        {/* Minimalist Results */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3" id="freedom-calc-results-grid">
          <div className="bg-slate-900 text-white p-4 rounded-xl flex flex-col justify-between gap-3">
            <div>
              <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider block">
                Patrimônio necessário
              </span>
              <p className="font-display text-xl font-extrabold text-white mt-1 leading-none tabular-nums">
                {fmtBRL(magicNestEgg)}
              </p>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-slate-300 tabular-nums">
                <span>Progresso</span>
                <span className="font-bold text-emerald-400">{percentageOfMagic}%</span>
              </div>
              <div className="w-full bg-slate-800 rounded-full h-1.5 overflow-hidden">
                <div
                  className="bg-emerald-500 h-1.5 rounded-full transition-all duration-500"
                  style={{ width: `${percentageOfMagic}%` }}
                />
              </div>
            </div>
          </div>

          <div className="bg-slate-50/70 p-4 rounded-xl border border-slate-200/70 flex flex-col justify-between gap-2">
            <div>
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                Tempo estimado
              </span>
              {yearsToGoal === Infinity ? (
                <p className="font-display text-xl font-extrabold text-slate-800 mt-1 leading-none">
                  {realAnnualRate <= 0 && targetPassive > 0 ? 'Informe taxa > 0%' : 'Aporte zerado'}
                </p>
              ) : yearsToGoal === 0 ? (
                <p className="font-display text-xl font-extrabold text-[#3d7a68] mt-1 leading-none">
                  Atingido
                </p>
              ) : (
                <p className="font-display text-xl font-extrabold text-slate-900 mt-1 leading-none tabular-nums">
                  {yearsToGoal} {yearsToGoal === 1 ? 'ano' : 'anos'}
                </p>
              )}
            </div>
            <span className="text-xs font-semibold text-slate-600 tabular-nums">
              {totalShiftsSaved} de {totalShiftsNeeded} plantões acumulados
            </span>
          </div>

          <div className="bg-emerald-50/50 p-4 rounded-xl border border-emerald-200/70 flex flex-col justify-between gap-2">
            <div>
              <span className="text-[10px] font-bold text-[#2d5c4e] uppercase tracking-wider block">
                Meta 10 anos
              </span>
              <p className="font-display text-xl font-extrabold text-[#3d7a68] mt-1 leading-none tabular-nums">
                {shiftsPerMonthFor10Years === 0 ? 'Alcançado' : `${shiftsPerMonthFor10Years} plantões/mês`}
              </p>
            </div>
            <span className="text-xs font-semibold text-[#2d5c4e] tabular-nums">
              {shiftsPerMonthFor10Years === 0 ? 'R$ 0/mês' : `${fmtBRL(shiftsPerMonthFor10Years * shiftVal)}/mês`}
            </span>
          </div>
        </div>
      </section>

      {/* Metas específicas por valores e datas (sem legendas) */}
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
