import React, { useState, useMemo, useEffect } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  TrendingUp,
  AlertTriangle,
  FileSpreadsheet,
  Plus,
  Trash2,
  CheckCircle2,
  HelpCircle,
  ArrowUpRight,
  ArrowDownRight,
  Scale,
  PiggyBank,
  Sparkles,
  DollarSign,
  Coffee,
  HeartPulse,
  Receipt,
  ArrowUp,
  ArrowDown,
  Calendar,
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
import {
  Shift,
  Gasto,
  DutyType,
  CalendarEvent,
  Override,
} from '@/src/types';
import {
  fmtBRL as originalFmtBRL,
  getMonthlySummary,
  getMonthlyExpenses,
  getChartData,
  isGastoPaid,
} from '@/src/lib/calculationsHelper';
import { matchDutyType } from '@/src/lib/calculations';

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
              <span className="font-mono font-bold" style={{ color: item.color || item.fill }}>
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

interface DashboardProps {
  shifts: Shift[];
  gastos: Gasto[];
  dutyTypes: DutyType[];
  rawEvents: CalendarEvent[];
  overrides: Record<string, Override>;
  months: string[];
  selectedMonth: string;
  onMonthChange: (month: string) => void;
  onAddGasto: (desc: string, amount: number, category: string, type: 'unico' | 'recorrente', endMonth: string | null, paymentDate?: string | null, paid?: boolean) => void;
  onDeleteGasto: (id: string) => void;
  onDeleteGastoFull?: (
    id: string,
    scope: 'single' | 'from_month' | 'all'
  ) => void;
  onUpdateGasto?: (
    id: string,
    patch: Partial<Gasto>,
    scopeOrIsSingle: 'single' | 'from_month' | 'all' | boolean,
    effectiveFromMonth?: string
  ) => void;
  onToggleGastoPaid?: (id: string, monthKey: string) => void;
  onUpdateShift?: (id: string, patch: any, isSingleOnly: boolean) => void;
  onUpdateShiftScope?: (
    id: string,
    patch: any,
    scope: 'single' | 'this_month' | 'from_month' | 'all',
    targetMonth?: string,
    dutyTypeId?: string
  ) => void;
  onUpdateDutyTypeRule?: (
    dutyTypeId: string,
    newValue: number,
    scope?: 'from_month' | 'all',
    effectiveFromMonth?: string,
    isWeekend?: boolean
  ) => void;
  onToggleReceived: (id: string) => void;
  onSetShiftsReceived?: (ids: string[], targetState: boolean) => void;
  onIgnoreShift: (id: string) => void;
  onAddManualShiftTrigger: (dutyTypeId?: string) => void;
  onExportCSV: () => void;
  taxPercentage?: number;
  investmentSuggestionPercentage?: number;
  isPrivacyActive?: boolean;
  expenseCategories?: string[];
  userId?: string;
  isCalendarMode?: boolean;
}

const DEFAULT_SECTIONS_ORDER = ['summary', 'diagnostics', 'shifts_by_location', 'expenses', 'trends'];

export default function Dashboard({
  shifts,
  gastos,
  dutyTypes,
  rawEvents,
  overrides,
  months,
  selectedMonth,
  onMonthChange,
  onAddGasto,
  onDeleteGasto,
  onDeleteGastoFull,
  onUpdateGasto,
  onToggleGastoPaid,
  onUpdateShift,
  onUpdateShiftScope,
  onUpdateDutyTypeRule,
  onToggleReceived,
  onSetShiftsReceived,
  onIgnoreShift,
  onAddManualShiftTrigger,
  onExportCSV,
  taxPercentage = 12,
  investmentSuggestionPercentage = 30,
  isPrivacyActive = false,
  expenseCategories = ['Aluguel', 'Mercado', 'Refeição', 'Saúde', 'Transporte', 'Lazer'],
  userId,
  isCalendarMode = true,
}: DashboardProps) {
  // Local Privacy-aware Formatter
  const fmtBRL = (v: number) => {
    if (isPrivacyActive) return 'R$ ••••';
    return originalFmtBRL(v);
  };

  // Section Reordering State (scoped per user account)
  const sectionsStorageKey = userId ? `dashboard_sections_order_${userId}` : 'dashboard_sections_order';
  const readSectionsOrder = (key: string): string[] => {
    try {
      const saved = localStorage.getItem(key);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Ignore corrupted localStorage
    }
    return DEFAULT_SECTIONS_ORDER;
  };

  const [sectionsOrder, setSectionsOrder] = useState<string[]>(() => readSectionsOrder(sectionsStorageKey));
  useEffect(() => {
    setSectionsOrder(readSectionsOrder(sectionsStorageKey));
  }, [sectionsStorageKey]);
  const [isReorderModalOpen, setIsReorderModalOpen] = useState(false);

  const getSectionName = (id: string) => {
    switch (id) {
      case 'summary':
        return 'Resumo financeiro';
      case 'diagnostics':
        return 'Diagnóstico da agenda';
      case 'shifts_by_location':
        return 'Plantões por local';
      case 'expenses':
        return 'Gastos do mês';
      case 'trends':
        return 'Tendência & saúde financeira';
      default:
        return id;
    }
  };

  const getSectionDesc = (id: string) => {
    switch (id) {
      case 'summary':
        return 'Renda real, total de despesas, saldo e sugestão de investimento';
      case 'diagnostics':
        return 'Análise de correspondência com eventos da agenda';
      case 'shifts_by_location':
        return 'Lista detalhada de plantões agrupados por local';
      case 'expenses':
        return 'Formulário de lançamento e listagem de gastos';
      case 'trends':
        return 'Gráfico com evolução de receitas, gastos e taxa de poupança';
      default:
        return '';
    }
  };

  const visibleSectionsOrder = useMemo(
    () => (isCalendarMode ? sectionsOrder : sectionsOrder.filter((id) => id !== 'diagnostics')),
    [sectionsOrder, isCalendarMode]
  );

  const moveSection = (sectionId: string, direction: 'up' | 'down') => {
    const visibleIndex = visibleSectionsOrder.indexOf(sectionId);
    if (visibleIndex === -1) return;
    const nextVisibleIndex = direction === 'up' ? visibleIndex - 1 : visibleIndex + 1;
    if (nextVisibleIndex < 0 || nextVisibleIndex >= visibleSectionsOrder.length) return;

    const targetId = visibleSectionsOrder[nextVisibleIndex];
    const indexA = sectionsOrder.indexOf(sectionId);
    const indexB = sectionsOrder.indexOf(targetId);
    if (indexA === -1 || indexB === -1) return;

    const newOrder = [...sectionsOrder];
    newOrder[indexA] = targetId;
    newOrder[indexB] = sectionId;
    setSectionsOrder(newOrder);
    localStorage.setItem(sectionsStorageKey, JSON.stringify(newOrder));
  };

  // Expense Form State
  const [gDesc, setGDesc] = useState('');
  const [gValor, setGValor] = useState('');
  const [gCat, setGCat] = useState('');
  const [gTipo, setGTipo] = useState<'unico' | 'recorrente'>('unico');
  const [gEnd, setGEnd] = useState('');
  const [gPaymentDate, setGPaymentDate] = useState('');
  const [gPaid, setGPaid] = useState(false);
  const [expenseFormError, setExpenseFormError] = useState<string | null>(null);

  // New States for Gasto Edit Modal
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

  // New States for Gasto Delete Modal
  const [deletingGasto, setDeletingGasto] = useState<Gasto | null>(null);

  // Interactive Chart View State
  const [chartView, setChartView] = useState<'completo' | 'receitas' | 'savings_rate'>('completo');

const formatToYYYYMMDD = (date: Date | string | null | undefined) => {
  if (!date) return '';
  const d = typeof date === 'string' ? new Date(date) : date;
  if (isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

  // New States for Shift Edit Modal
  const [editingShift, setEditingShift] = useState<Shift | null>(null);
  const [editSHours, setEditSHours] = useState('');
  const [editSQuantity, setEditSQuantity] = useState('');
  const [editSValue, setEditSValue] = useState('');
  const [editSReceived, setEditSReceived] = useState(false);
  const [editSScope, setEditSScope] = useState<'single' | 'this_month' | 'from_month' | 'all'>('single');
  const [editSEffectiveMonth, setEditSEffectiveMonth] = useState('');
  const [editSPaymentDate, setEditSPaymentDate] = useState('');
  const [editSPaymentMonthKey, setEditSPaymentMonthKey] = useState('');
  const [editSBudgetMonthKey, setEditSBudgetMonthKey] = useState('');
  const [editShiftError, setEditShiftError] = useState<string | null>(null);

  const handleSaveEditGasto = () => {
    if (!editingGasto || !onUpdateGasto) return;
    const amount = parseFloat(editGValor.toString().replace(',', '.'));
    if (!editGDesc.trim() || isNaN(amount) || amount <= 0) {
      setEditGastoError('Preencha a descrição e um valor maior que zero.');
      return;
    }
    setEditGastoError(null);
    const isRecurrent = editingGasto.type === 'recorrente' || editGTipo === 'recorrente';
    let updatedPaid = editingGasto.paid;
    let updatedPaidMonths = editingGasto.paidMonths ? [...editingGasto.paidMonths] : [];
    if (!isRecurrent) {
      updatedPaid = editGPaid;
      updatedPaidMonths = editGPaid ? [selectedMonth] : [];
    } else {
      if (editGPaid) {
        if (!updatedPaidMonths.includes(selectedMonth)) {
          updatedPaidMonths.push(selectedMonth);
        }
      } else {
        updatedPaidMonths = updatedPaidMonths.filter((m) => m !== selectedMonth);
      }
    }

    onUpdateGasto(
      editingGasto.id,
      {
        desc: editGDesc.trim(),
        amount,
        category: editGCat.trim(),
        type: editGTipo,
        endMonth: editGTipo === 'recorrente' && editGEnd ? editGEnd.slice(0, 7) : null,
        paymentDate: editGPaymentDate || null,
        paid: updatedPaid,
        paidMonths: updatedPaidMonths,
      },
      isRecurrent ? editGScope : 'all',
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

  const handleSaveEditShift = () => {
    if (!editingShift) return;
    const val = parseFloat(editSValue.toString().replace(',', '.'));
    const hrs = parseFloat(editSHours.toString().replace(',', '.'));
    const qty = parseFloat(editSQuantity.toString().replace(',', '.'));
    const isPackageExtraMode =
      editingShift.extraMode === 'package' ||
      (Boolean(editingShift.isExtra) && editingShift.hours === 0 && !editingShift.quantity);
    const isProductivityMode =
      editingShift.extraMode === 'productivity' ||
      (typeof editingShift.quantity === 'number' && editingShift.quantity > 0);

    if (isNaN(val) || val < 0) {
      setEditShiftError('Digite um valor numérico válido.');
      return;
    }
    if (isProductivityMode && (isNaN(qty) || qty <= 0)) {
      setEditShiftError('Digite uma quantidade válida.');
      return;
    }
    if (!isPackageExtraMode && !isProductivityMode && editingShift.hours > 0 && (isNaN(hrs) || hrs <= 0)) {
      setEditShiftError('Digite uma duração em horas válida.');
      return;
    }
    setEditShiftError(null);

    const isIndependentExtra =
      editingShift.dutyTypeId === 'avulso' ||
      Boolean(editingShift.isExtra) ||
      editingShift.source === 'manual' ||
      !dutyTypes.some((d) => d.id === editingShift.dutyTypeId);

    const effectiveScope = isIndependentExtra ? 'single' : editSScope;
    const priceChanged = Math.abs(val - editingShift.value) >= 0.001;
    const shouldKeepRuleBased =
      effectiveScope === 'single' &&
      !isIndependentExtra &&
      !priceChanged &&
      !editingShift.hasValueOverride;

    const patch: Record<string, any> = {
      hours: isPackageExtraMode || isProductivityMode ? 0 : (isNaN(hrs) ? 0 : hrs),
      ...(isProductivityMode ? { quantity: qty } : {}),
      ...(shouldKeepRuleBased ? {} : { valueOverride: val }),
      received: editSReceived,
      budgetMonthKey: editSBudgetMonthKey || null,
      ...(editingShift.source === 'manual' && {
        paymentDate: editSPaymentDate || null,
        paymentMonthKey: editSPaymentMonthKey || null,
      }),
    };

    if (onUpdateShiftScope) {
      onUpdateShiftScope(
        editingShift.id,
        patch,
        effectiveScope,
        effectiveScope === 'this_month'
          ? (editingShift.budgetMonthKey || editingShift.paymentMonthKey || selectedMonth)
          : editSEffectiveMonth,
        editingShift.dutyTypeId
      );
    } else if (effectiveScope === 'single') {
      if (onUpdateShift) {
        onUpdateShift(editingShift.id, patch, true);
      }
    } else {
      if (onUpdateDutyTypeRule) {
        onUpdateDutyTypeRule(
          editingShift.dutyTypeId,
          val,
          effectiveScope === 'from_month' ? 'from_month' : 'all',
          editSEffectiveMonth,
          editingShift.isWeekend
        );
      }
      if (onUpdateShift) {
        onUpdateShift(editingShift.id, {
          ...patch,
          valueOverride: null,
        }, false);
      }
    }
    setEditingShift(null);
  };

  // Diagnostic Accordion State
  const [isDiagOpen, setIsDiagOpen] = useState(false);

  // Formatting helpers
  const labelForMonth = (key: string) => {
    const [y, m] = key.split('-').map(Number);
    const meses = [
      'Janeiro',
      'Fevereiro',
      'Março',
      'Abril',
      'Maio',
      'Junho',
      'Julho',
      'Agosto',
      'Setembro',
      'Outubro',
      'Novembro',
      'Dezembro',
    ];
    return `${meses[m - 1]} / ${y}`;
  };

  const handlePrevMonth = () => {
    const idx = months.indexOf(selectedMonth);
    if (idx > 0) {
      onMonthChange(months[idx - 1]);
    }
  };

  const handleNextMonth = () => {
    const idx = months.indexOf(selectedMonth);
    if (idx >= 0 && idx < months.length - 1) {
      onMonthChange(months[idx + 1]);
    }
  };

  const handleExpenseSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFloat(gValor.toString().replace(',', '.'));
    if (!gDesc.trim() || isNaN(amount) || amount <= 0) {
      setExpenseFormError('Preencha a descrição e um valor de gasto válido.');
      return;
    }
    setExpenseFormError(null);
    onAddGasto(
      gDesc.trim(),
      amount,
      gCat.trim(),
      gTipo,
      gTipo === 'recorrente' && gEnd ? gEnd.slice(0, 7) : null,
      gPaymentDate || null,
      gPaid
    );
    setGDesc('');
    setGValor('');
    setGCat('');
    setGTipo('unico');
    setGEnd('');
    setGPaymentDate('');
    setGPaid(false);
  };

  // Compute stats (memoized for performance)
  const {
    totalIncome,
    rendaSemImpostos,
    brutaIncome,
    liquidaIncome,
    rendaReal,
    totalExpenses,
    balance: balanceReal,
    balanceSemImpostos,
    balanceReal: balanceRealVal,
    suggestedInvest
  } = useMemo(() => getMonthlySummary(
    shifts,
    gastos,
    selectedMonth,
    dutyTypes,
    taxPercentage,
    investmentSuggestionPercentage
  ), [shifts, gastos, selectedMonth, dutyTypes, taxPercentage, investmentSuggestionPercentage]);

  const currentExpenses = useMemo(() => getMonthlyExpenses(gastos, selectedMonth), [gastos, selectedMonth]);
  const paidExpensesTotal = useMemo(() => {
    return currentExpenses
      .filter((g) => isGastoPaid(g, selectedMonth))
      .reduce((sum, g) => sum + g.amount, 0);
  }, [currentExpenses, selectedMonth]);
  const pendingExpensesTotal = totalExpenses - paidExpensesTotal;

  // Compute charts (memoized)
  const chartData = useMemo(() => getChartData(
    shifts,
    gastos,
    months,
    dutyTypes,
    taxPercentage,
    investmentSuggestionPercentage,
    selectedMonth
  ), [shifts, gastos, months, dutyTypes, taxPercentage, investmentSuggestionPercentage, selectedMonth]);

  const renderDashboardSection = (sectionId: string) => {
    switch (sectionId) {
      case 'summary':
        return (
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" id="stats-summary-grid">
             {/* Receita Card */}
            <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-2xs hover:shadow-md hover:border-emerald-300/80 transition-all duration-200 flex flex-col justify-between relative overflow-hidden group">
              <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-emerald-500 to-teal-600"></div>
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider">Renda do Mês</span>
                <div className="w-8 h-8 rounded-xl bg-emerald-50 flex items-center justify-center text-[#3d7a68] border border-emerald-100/80 group-hover:scale-105 transition-transform">
                  <ArrowUpRight className="w-4 h-4" />
                </div>
              </div>
              <div className="space-y-3 pt-3">
                <div>
                  <span className="text-[9px] font-bold text-[#3d7a68] uppercase tracking-wider block">Sem impostos</span>
                  <h2 className="text-xl md:text-2xl font-black text-slate-900 tracking-tight leading-none mt-0.5" title="Total bruto + líquido sem deduções">
                    {fmtBRL(totalIncome)}
                  </h2>
                </div>
                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100">
                  <div>
                    <span className="text-[8px] font-bold text-slate-400 uppercase tracking-wider block">Renda real ({taxPercentage}%)</span>
                    <span className="text-xs font-extrabold text-slate-700 block" title={`Líquida + (Bruta x ${(1 - taxPercentage / 100).toFixed(2).replace('.', ',')})`}>{fmtBRL(rendaReal)}</span>
                  </div>
                  <div>
                    <span className="text-[8px] font-bold text-slate-400 uppercase tracking-wider block">Composição</span>
                    <span className="text-[9px] font-semibold text-slate-500 block leading-tight">
                      Líq: {fmtBRL(liquidaIncome)}<br />
                      Brut: {fmtBRL(brutaIncome)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Gastos Card */}
            <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-2xs hover:shadow-md hover:border-red-300/80 transition-all duration-200 flex flex-col justify-between relative overflow-hidden group">
              <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-red-500 to-rose-600"></div>
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider">Gastos do Mês</span>
                <div className="w-8 h-8 rounded-xl bg-rose-50 flex items-center justify-center text-rose-600 border border-rose-100/80 group-hover:scale-105 transition-transform">
                  <ArrowDownRight className="w-4 h-4" />
                </div>
              </div>
              <div className="space-y-3 pt-3">
                <div>
                  <span className="text-[9px] font-bold text-rose-500 uppercase tracking-wider block">Total de despesas</span>
                  <h2 className="text-xl md:text-2xl font-black text-rose-600 tracking-tight leading-none mt-0.5">
                    {fmtBRL(totalExpenses)}
                  </h2>
                </div>
                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100">
                  <div>
                    <span className="text-[8px] font-bold text-emerald-600 uppercase tracking-wider block">Pago</span>
                    <span className="text-xs font-extrabold text-emerald-700 block">
                      {fmtBRL(paidExpensesTotal)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[8px] font-bold text-amber-600 uppercase tracking-wider block">Pendente</span>
                    <span className="text-xs font-extrabold text-amber-700 block">
                      {fmtBRL(pendingExpensesTotal)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Saldo Card */}
            <div className="bg-emerald-50/40 p-4 sm:p-5 rounded-2xl border border-emerald-200/80 shadow-2xs hover:shadow-md transition-all duration-200 flex flex-col justify-between relative overflow-hidden group">
              <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#3d7a68] to-teal-500"></div>
              <div className="flex items-center justify-between pb-3 border-b border-emerald-100/80">
                <span className="text-[10px] font-extrabold text-[#2d5c4e] uppercase tracking-wider">Saldo Geral</span>
                <div className="w-8 h-8 rounded-xl bg-emerald-100/80 flex items-center justify-center text-[#3d7a68] border border-emerald-200/60 group-hover:scale-105 transition-transform">
                  <DollarSign className="w-4 h-4" />
                </div>
              </div>
              <div className="space-y-3 pt-3">
                <div>
                  <span className="text-[9px] font-bold text-[#2d5c4e] uppercase tracking-wider block">Saldo sem impostos</span>
                  <h2 className={`text-xl md:text-2xl font-black tracking-tight leading-none mt-0.5 ${balanceSemImpostos >= 0 ? 'text-[#3d7a68]' : 'text-rose-600'}`}>
                    {fmtBRL(balanceSemImpostos)}
                  </h2>
                </div>
                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-emerald-100/80">
                  <div>
                    <span className="text-[8px] font-bold text-[#2d5c4e]/70 uppercase tracking-wider block">Saldo real</span>
                    <span className={`text-xs font-extrabold block ${balanceReal >= 0 ? 'text-[#3d7a68]' : 'text-rose-600'}`}>
                      {fmtBRL(balanceReal)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[8px] font-bold text-[#2d5c4e]/70 uppercase tracking-wider block">Descrição</span>
                    <span className="text-[9px] font-semibold text-[#2d5c4e]/80 block leading-tight">
                      Sobras da receita sem impostos deduzida de gastos.
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Sugestão Investimento Card */}
            <div className="bg-amber-50/40 p-4 sm:p-5 rounded-2xl border border-amber-200/80 shadow-2xs hover:shadow-md transition-all duration-200 flex flex-col justify-between relative overflow-hidden group">
              <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-amber-500 to-orange-500"></div>
              <div className="flex items-center justify-between pb-3 border-b border-amber-100/80">
                <span className="text-[10px] font-extrabold text-amber-800 uppercase tracking-wider">Sugestão Investir</span>
                <div className="w-8 h-8 rounded-xl bg-amber-100/80 flex items-center justify-center text-amber-600 border border-amber-200/60 group-hover:scale-105 transition-transform">
                  <PiggyBank className="w-4 h-4" />
                </div>
              </div>
              <div className="space-y-3 pt-3">
                <div>
                  <span className="text-[9px] font-bold text-amber-700 uppercase tracking-wider block">Metas de poupança</span>
                  <h2 className="text-xl md:text-2xl font-black text-amber-700 tracking-tight leading-none mt-0.5">
                    {fmtBRL(suggestedInvest)}
                  </h2>
                </div>
                <div className="pt-2 border-t border-amber-100/80">
                  <span className="text-[8px] font-bold text-amber-700 uppercase tracking-wider block">Recomendação</span>
                  <span className="text-[10px] font-semibold text-amber-700 block leading-tight mt-0.5">
                    {investmentSuggestionPercentage}% da sua renda real disponível de forma segura.
                  </span>
                </div>
              </div>
            </div>
          </section>
        );

      case 'diagnostics':
        if (!isCalendarMode) return null;
        return (
          <details
            className="group bg-white rounded-2xl border border-gray-100 overflow-hidden shadow-xs"
            open={isDiagOpen}
            onToggle={(e: any) => setIsDiagOpen(e.target.open)}
            id="diagnostics-details"
          >
            <summary className="flex items-center justify-between p-4 font-display font-bold text-sm text-gray-700 cursor-pointer list-none select-none hover:bg-gray-50/50">
              <span>Diagnóstico (por que um evento não virou plantão?)</span>
              <HelpCircle className="w-4 h-4 text-gray-400 group-open:text-[#3d7a68] transition" />
            </summary>
            <div className="p-4 border-t border-gray-50 text-xs text-gray-500 leading-relaxed space-y-4">
              <p>
                O app procura se alguma palavra-chave cadastrada em <strong>Configurações</strong> aparece no título, descrição ou localização de eventos com horários definidos na sua agenda Google (sem diferenciar maiúsculas ou acentos). Caso o evento não vire um plantão, compare os títulos abaixo com as palavras-chave.
              </p>

              <div className="overflow-x-auto max-h-[300px] border border-gray-100 rounded-xl">
                <table className="w-full text-left border-collapse font-sans text-xs min-w-[500px]">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-100 text-gray-400 font-bold uppercase text-[9px] tracking-wider">
                      <th className="py-2.5 px-3">Título na agenda</th>
                      <th className="py-2.5 px-3">Data</th>
                      <th className="py-2.5 px-3">Análise / resultado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50 text-gray-600">
                    {rawEvents
                      .filter((ev) => ev.start && (ev.start.dateTime || ev.start.date))
                      .slice(0, 50)
                      .map((ev) => {
                        const match = matchDutyType(ev, dutyTypes);

                        return (
                          <tr key={ev.id} className="hover:bg-gray-50/50">
                            <td className="py-2 px-3 font-medium text-gray-800">{ev.summary || '(sem título)'}</td>
                            <td className="py-2 px-3">
                              {ev.start.dateTime
                                ? ev.start.dateTime.split('T')[0].split('-').reverse().join('/')
                                : ev.start.date?.split('-').reverse().join('/')}
                            </td>
                            <td className="py-2 px-3">
                              {match ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#e7f1ee] text-[#3d7a68]">
                                  Reconhecido como: {match.name}
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-600">
                                  Nenhuma palavra-chave correspondente
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    {rawEvents.length === 0 && (
                      <tr>
                        <td colSpan={3} className="py-6 text-center text-gray-400">
                          Nenhum evento com horário correspondente encontrado na agenda no período.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </details>
        );

      case 'shifts_by_location': {
        return (
          <section className="space-y-4" id="duty-locations-section">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-display text-base font-extrabold text-gray-900">Plantões por local</h3>
              </div>
              <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                {!isCalendarMode && (
                  <button
                    type="button"
                    onClick={() => onAddManualShiftTrigger()}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-[#3d7a68]/40 text-[#3d7a68] hover:bg-emerald-50 rounded-xl text-xs font-bold transition cursor-pointer shadow-2xs"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>+ Lançar Plantão</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onAddManualShiftTrigger('avulso')}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-[#3d7a68] hover:bg-[#346959] text-white rounded-xl text-xs font-bold transition cursor-pointer shadow-2xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>+ Plantão Extra</span>
                </button>
              </div>
            </div>

            {dutyTypes.map((dt) => {
              const localShifts = shifts
                .filter((s) => (s.budgetMonthKey || s.paymentMonthKey) === selectedMonth && s.dutyTypeId === dt.id)
                .sort((a, b) => (a.startDate < b.startDate ? -1 : 1));

              const totalLocalAmount = localShifts.reduce((acc, s) => acc + s.value, 0);
              const allLocalReceived = localShifts.length > 0 && localShifts.every((s) => s.received);
              const someLocalReceived = localShifts.some((s) => s.received);

              const handleToggleAllLocal = (targetState: boolean) => {
                const targetIds = localShifts.filter((s) => s.received !== targetState).map((s) => s.id);
                if (targetIds.length === 0) return;
                if (onSetShiftsReceived) {
                  onSetShiftsReceived(targetIds, targetState);
                } else {
                  targetIds.forEach((id) => onToggleReceived(id));
                }
              };

              return (
                <details
                  key={dt.id}
                  className="group bg-white rounded-2xl border border-gray-100 overflow-hidden shadow-xs hover:border-gray-200/80 transition"
                >
                  <summary className="flex items-center justify-between p-4 font-display font-bold text-sm text-gray-800 cursor-pointer list-none select-none hover:bg-gray-50/50">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-gray-900 font-extrabold text-sm md:text-base">{dt.name}</span>
                      {dt.valueMode === 'package' && (
                        <span className="text-[10px] bg-sky-50 text-sky-600 font-semibold px-2 py-0.5 rounded-full">
                          Pacote mensal
                        </span>
                      )}
                      {dt.valueMode === 'tiered' && (
                        <span className="text-[10px] bg-indigo-50 text-indigo-600 font-semibold px-2 py-0.5 rounded-full">
                          Por {dt.unitLabel || 'unidade'}
                        </span>
                      )}
                      <span className="text-[10px] text-gray-400 font-medium">
                        {localShifts.length} plantão(ões)
                      </span>
                      {localShifts.length > 0 && (
                        <span className="text-[10px] bg-[#e7f1ee] text-[#3d7a68] font-bold px-2 py-0.5 rounded-full">
                          {localShifts.filter((s) => s.received).length}/{localShifts.length} recebidos
                        </span>
                      )}
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${dt.incomeType === 'bruto' ? 'bg-amber-50 text-amber-600' : 'bg-[#e7f1ee] text-[#3d7a68]'}`}>
                        {dt.incomeType === 'bruto' ? 'Bruto' : 'Líquido'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-sm md:text-base text-[#3d7a68]">
                        {fmtBRL(totalLocalAmount)}
                      </span>
                    </div>
                  </summary>

                  <div className="p-4 border-t border-gray-50 bg-gray-50/10 space-y-3">
                    {localShifts.length > 0 ? (
                      <>
                        <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 bg-gray-50/80 rounded-xl border border-gray-100 text-xs">
                          <label className="flex items-center gap-2 cursor-pointer text-gray-700 font-semibold select-none">
                            <input
                              type="checkbox"
                              checked={allLocalReceived}
                              ref={(input) => {
                                if (input) input.indeterminate = someLocalReceived && !allLocalReceived;
                              }}
                              onChange={(e) => handleToggleAllLocal(e.target.checked)}
                              className="w-4 h-4 text-[#3d7a68] rounded border-gray-300 focus:ring-[#3d7a68] cursor-pointer"
                            />
                            <span>Selecionar todos como recebidos ({localShifts.length} plantões)</span>
                          </label>
                          <span className="text-[11px] font-bold text-[#3d7a68] bg-[#e7f1ee] px-2.5 py-0.5 rounded-full">
                            {localShifts.filter((s) => s.received).length} de {localShifts.length} recebidos
                          </span>
                        </div>

                        <div className="overflow-x-auto border border-gray-100 rounded-xl bg-white">
                          <table className="w-full text-left border-collapse font-sans text-xs min-w-[600px]">
                            <thead>
                              <tr className="bg-gray-50/50 border-b border-gray-100 text-gray-400 font-bold uppercase text-[9px] tracking-wider">
                                <th className="py-2.5 px-3 text-center w-10">
                                  <input
                                    type="checkbox"
                                    checked={allLocalReceived}
                                    ref={(input) => {
                                      if (input) input.indeterminate = someLocalReceived && !allLocalReceived;
                                    }}
                                    onChange={(e) => handleToggleAllLocal(e.target.checked)}
                                    className="w-4 h-4 text-[#3d7a68] rounded border-gray-300 focus:ring-[#3d7a68] cursor-pointer"
                                    title={allLocalReceived ? "Desmarcar todos" : "Marcar todos como recebidos"}
                                  />
                                </th>
                                <th className="py-2.5 px-3">Data Plantão</th>
                                <th className="py-2.5 px-3">Título/Descrição</th>
                                <th className="py-2.5 px-3">Duração/Qtd</th>
                                <th className="py-2.5 px-3">Dia</th>
                                <th className="py-2.5 px-3">Valor</th>
                                <th className="py-2.5 px-3">Status</th>
                                <th className="py-2.5 px-3 text-right">Ações</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50 text-gray-600">
                              {localShifts.map((s) => (
                                <tr key={s.id} className="hover:bg-gray-50/20">
                                  <td className="py-2.5 px-3 text-center">
                                    <input
                                      type="checkbox"
                                      checked={s.received}
                                      onChange={() => onToggleReceived(s.id)}
                                      className="w-4 h-4 text-[#3d7a68] rounded border-gray-300 focus:ring-[#3d7a68] cursor-pointer"
                                      title={s.received ? "Marcar como a receber" : "Marcar como recebido"}
                                    />
                                  </td>
                                  <td className="py-2.5 px-3">
                                    <div className="font-semibold text-gray-800">{s.startDate.split('-').reverse().join('/')}</div>
                                    {s.paymentDate && (
                                      <div className="text-[10px] text-gray-400 font-normal">
                                        Depósito: {new Date(s.paymentDate).toLocaleDateString('pt-BR')}
                                      </div>
                                    )}
                                    {s.budgetMonthKey && s.budgetMonthKey !== s.paymentMonthKey && (
                                      <div className="text-[9px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded-md inline-block mt-0.5">
                                        Orçamento: {s.budgetMonthKey.split('-').reverse().join('/')}
                                      </div>
                                    )}
                                  </td>
                                <td className="py-2.5 px-3 font-medium text-gray-700">{s.title}</td>
                                <td className="py-2.5 px-3 font-mono text-gray-500">{s.displayAmount}</td>
                                <td className="py-2.5 px-3">
                                  {s.isWeekend ? (
                                    <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold bg-purple-50 text-purple-600">
                                      Fim de semana
                                    </span>
                                  ) : (
                                    <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold bg-gray-100 text-gray-600">
                                      Semana
                                    </span>
                                  )}
                                </td>
                                <td className="py-2.5 px-3 font-extrabold text-gray-800">{fmtBRL(s.value)}</td>
                                <td className="py-2.5 px-3">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    {s.received ? (
                                      <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#e7f1ee] text-[#3d7a68]">
                                        <CheckCircle2 className="w-3 h-3" /> Recebido
                                      </span>
                                    ) : (
                                      <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-600">
                                        A receber
                                      </span>
                                    )}

                                    {s.isPackageExtra && (
                                      <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#e7f1ee] text-[#3d7a68]">
                                        Incluso no pacote
                                      </span>
                                    )}
                                    {s.noRule && (
                                      <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold bg-red-50 text-red-500">
                                        Sem regra de valor
                                      </span>
                                    )}
                                    {s.anomaly && (
                                      <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-red-50 text-red-500" title="Duração menor que 30min ou maior que 15h">
                                        <AlertTriangle className="w-3 h-3" /> Verificar horas
                                      </span>
                                    )}
                                    {s.crossesBoundary && (
                                      <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-600" title="Cruza limite de dia útil e fim de semana">
                                        <AlertTriangle className="w-3 h-3" /> Cruza limite
                                      </span>
                                    )}
                                  </div>
                                </td>
                                <td className="py-2.5 px-3 text-right">
                                  <div className="inline-flex items-center gap-1.5 justify-end">
                                    <button
                                      onClick={() => {
                                        setEditingShift(s);
                                        setEditSHours(s.hours.toString());
                                        setEditSQuantity(s.quantity !== undefined ? s.quantity.toString() : '');
                                        setEditSValue(s.value.toString());
                                        setEditSReceived(s.received);
                                        setEditSScope('single');
                                        setEditSEffectiveMonth(s.paymentMonthKey || selectedMonth);
                                        setEditSPaymentDate(s.paymentDate ? formatToYYYYMMDD(s.paymentDate) : '');
                                        setEditSPaymentMonthKey(s.paymentMonthKey || '');
                                        setEditSBudgetMonthKey(s.budgetMonthKey || s.paymentMonthKey || '');
                                        setEditShiftError(null);
                                      }}
                                      className="px-2 py-1 text-[10px] font-bold border border-gray-200 rounded-md hover:border-[#3d7a68] hover:text-[#3d7a68] transition bg-white cursor-pointer"
                                      title="Editar plantão"
                                    >
                                      Editar
                                    </button>
                                    <button
                                      onClick={() => onToggleReceived(s.id)}
                                      className="px-2 py-1 text-[10px] font-bold border border-gray-200 rounded-md hover:border-[#3d7a68] hover:text-[#3d7a68] transition bg-white cursor-pointer"
                                      title="Alternar Recebido / A Receber"
                                    >
                                      Alternar
                                    </button>
                                    <button
                                      onClick={() => onIgnoreShift(s.id)}
                                      className="p-1 hover:bg-red-50 text-red-500 rounded-md transition cursor-pointer"
                                      title="Remover shift"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </>
                    ) : (
                      <div className="py-6 text-center text-xs text-gray-400 bg-white rounded-xl border border-gray-100">
                        {isCalendarMode
                          ? 'Nenhum plantão reconhecido ou lançado para este local no mês.'
                          : 'Nenhum plantão lançado para este local no mês.'}
                      </div>
                    )}

                    <button
                      onClick={() => onAddManualShiftTrigger(dt.id)}
                      className="flex items-center gap-1 px-3 py-1.5 border border-[#3d7a68]/30 hover:border-[#3d7a68] hover:bg-[#3d7a68]/5 text-[#3d7a68] rounded-lg text-xs font-bold transition cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Adicionar plantão manual
                    </button>
                  </div>
                </details>
              );
            })}

            {/* Plantões Extras / Avulsos */}
            {(() => {
              const avulsoShifts = shifts
                .filter(
                  (s) =>
                    (s.budgetMonthKey || s.paymentMonthKey) === selectedMonth &&
                    (s.dutyTypeId === 'avulso' || !dutyTypes.some((dt) => dt.id === s.dutyTypeId))
                )
                .sort((a, b) => (a.startDate < b.startDate ? -1 : 1));

              const totalAvulsoAmount = avulsoShifts.reduce((acc, s) => acc + s.value, 0);
              const allAvulsoReceived = avulsoShifts.length > 0 && avulsoShifts.every((s) => s.received);
              const someAvulsoReceived = avulsoShifts.some((s) => s.received);

              const handleToggleAllAvulso = (targetState: boolean) => {
                const targetIds = avulsoShifts.filter((s) => s.received !== targetState).map((s) => s.id);
                if (targetIds.length === 0) return;
                if (onSetShiftsReceived) {
                  onSetShiftsReceived(targetIds, targetState);
                } else {
                  targetIds.forEach((id) => onToggleReceived(id));
                }
              };

              return (
                <details
                  className="group bg-white rounded-2xl border border-gray-100 overflow-hidden shadow-xs hover:border-gray-200/80 transition"
                >
                  <summary className="flex items-center justify-between p-4 font-display font-bold text-sm text-gray-800 cursor-pointer list-none select-none hover:bg-gray-50/50">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-gray-900 font-extrabold text-sm md:text-base">Plantões Extras</span>
                      <span className="text-[10px] text-gray-400 font-medium">
                        {avulsoShifts.length} plantão(ões)
                      </span>
                      {avulsoShifts.length > 0 && (
                        <span className="text-[10px] bg-[#e7f1ee] text-[#3d7a68] font-bold px-2 py-0.5 rounded-full">
                          {avulsoShifts.filter((s) => s.received).length}/{avulsoShifts.length} recebidos
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-sm md:text-base text-[#3d7a68]">
                        {fmtBRL(totalAvulsoAmount)}
                      </span>
                    </div>
                  </summary>

                  <div className="p-4 border-t border-gray-50 bg-gray-50/10 space-y-3">
                    {avulsoShifts.length > 0 ? (
                      <>
                        <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 bg-gray-50/80 rounded-xl border border-gray-100 text-xs">
                          <label className="flex items-center gap-2 cursor-pointer text-gray-700 font-semibold select-none">
                            <input
                              type="checkbox"
                              checked={allAvulsoReceived}
                              ref={(input) => {
                                if (input) input.indeterminate = someAvulsoReceived && !allAvulsoReceived;
                              }}
                              onChange={(e) => handleToggleAllAvulso(e.target.checked)}
                              className="w-4 h-4 text-[#3d7a68] rounded border-gray-300 focus:ring-[#3d7a68] cursor-pointer"
                            />
                            <span>Selecionar todos como recebidos ({avulsoShifts.length} plantões)</span>
                          </label>
                          <span className="text-[11px] font-bold text-[#3d7a68] bg-[#e7f1ee] px-2.5 py-0.5 rounded-full">
                            {avulsoShifts.filter((s) => s.received).length} de {avulsoShifts.length} recebidos
                          </span>
                        </div>

                        <div className="overflow-x-auto border border-gray-100 rounded-xl bg-white">
                          <table className="w-full text-left border-collapse font-sans text-xs min-w-[600px]">
                            <thead>
                              <tr className="bg-gray-50/50 border-b border-gray-100 text-gray-400 font-bold uppercase text-[9px] tracking-wider">
                                <th className="py-2.5 px-3 text-center w-10">
                                  <input
                                    type="checkbox"
                                    checked={allAvulsoReceived}
                                    ref={(input) => {
                                      if (input) input.indeterminate = someAvulsoReceived && !allAvulsoReceived;
                                    }}
                                    onChange={(e) => handleToggleAllAvulso(e.target.checked)}
                                    className="w-4 h-4 text-[#3d7a68] rounded border-gray-300 focus:ring-[#3d7a68] cursor-pointer"
                                    title={allAvulsoReceived ? "Desmarcar todos" : "Marcar todos como recebidos"}
                                  />
                                </th>
                                <th className="py-2.5 px-3">Data Plantão</th>
                                <th className="py-2.5 px-3">Título/Descrição</th>
                                <th className="py-2.5 px-3">Duração/Qtd</th>
                                <th className="py-2.5 px-3">Dia</th>
                                <th className="py-2.5 px-3">Valor</th>
                                <th className="py-2.5 px-3">Status</th>
                                <th className="py-2.5 px-3 text-right">Ações</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50 text-gray-600">
                              {avulsoShifts.map((s) => (
                                <tr key={s.id} className="hover:bg-gray-50/20">
                                  <td className="py-2.5 px-3 text-center">
                                    <input
                                      type="checkbox"
                                      checked={s.received}
                                      onChange={() => onToggleReceived(s.id)}
                                      className="w-4 h-4 text-[#3d7a68] rounded border-gray-300 focus:ring-[#3d7a68] cursor-pointer"
                                      title={s.received ? "Marcar como a receber" : "Marcar como recebido"}
                                    />
                                  </td>
                                  <td className="py-2.5 px-3">
                                    <div className="font-semibold text-gray-800">{s.startDate.split('-').reverse().join('/')}</div>
                                    {s.paymentDate && (
                                      <div className="text-[10px] text-gray-400 font-normal">
                                        Depósito: {new Date(s.paymentDate).toLocaleDateString('pt-BR')}
                                      </div>
                                    )}
                                    {s.budgetMonthKey && s.budgetMonthKey !== s.paymentMonthKey && (
                                      <div className="text-[9px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded-md inline-block mt-0.5">
                                        Orçamento: {s.budgetMonthKey.split('-').reverse().join('/')}
                                      </div>
                                    )}
                                  </td>
                                  <td className="py-2.5 px-3 font-medium text-gray-700">
                                    {s.title}
                                    {s.dutyTypeName && s.dutyTypeName !== 'Plantão Avulso' && s.dutyTypeName !== 'Plantão Extra' && s.dutyTypeName !== s.title && (
                                      <span className="block text-[10px] text-gray-400 font-normal">
                                        {s.dutyTypeName}
                                      </span>
                                    )}
                                  </td>
                                  <td className="py-2.5 px-3 font-mono text-gray-500">{s.displayAmount || `${s.hours}h`}</td>
                                  <td className="py-2.5 px-3">
                                    {s.isWeekend ? (
                                      <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold bg-purple-50 text-purple-600">
                                        Fim de semana
                                      </span>
                                    ) : (
                                      <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold bg-gray-100 text-gray-600">
                                        Semana
                                      </span>
                                    )}
                                  </td>
                                  <td className="py-2.5 px-3 font-extrabold text-gray-800">{fmtBRL(s.value)}</td>
                                  <td className="py-2.5 px-3">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      {s.received ? (
                                        <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#e7f1ee] text-[#3d7a68]">
                                          <CheckCircle2 className="w-3 h-3" /> Recebido
                                        </span>
                                      ) : (
                                        <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-600">
                                          A receber
                                        </span>
                                      )}
                                      <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold ${s.incomeType === 'bruto' ? 'bg-amber-50 text-amber-600' : 'bg-[#e7f1ee] text-[#3d7a68]'}`}>
                                        {s.incomeType === 'bruto' ? 'Bruto' : 'Líquido'}
                                      </span>
                                    </div>
                                  </td>
                                  <td className="py-2.5 px-3 text-right">
                                    <div className="inline-flex items-center gap-1.5 justify-end">
                                      <button
                                        onClick={() => {
                                          setEditingShift(s);
                                          setEditSHours(s.hours.toString());
                                          setEditSQuantity(s.quantity !== undefined ? s.quantity.toString() : '');
                                          setEditSValue(s.value.toString());
                                          setEditSReceived(s.received);
                                          setEditSScope('single');
                                          setEditSEffectiveMonth(s.paymentMonthKey || selectedMonth);
                                          setEditSPaymentDate(s.paymentDate ? formatToYYYYMMDD(s.paymentDate) : '');
                                          setEditSPaymentMonthKey(s.paymentMonthKey || '');
                                          setEditSBudgetMonthKey(s.budgetMonthKey || s.paymentMonthKey || '');
                                          setEditShiftError(null);
                                        }}
                                        className="px-2 py-1 text-[10px] font-bold border border-gray-200 rounded-md hover:border-[#3d7a68] hover:text-[#3d7a68] transition bg-white cursor-pointer"
                                        title="Editar plantão"
                                      >
                                        Editar
                                      </button>
                                      <button
                                        onClick={() => onToggleReceived(s.id)}
                                        className="px-2 py-1 text-[10px] font-bold border border-gray-200 rounded-md hover:border-[#3d7a68] hover:text-[#3d7a68] transition bg-white cursor-pointer"
                                        title="Alternar Recebido / A Receber"
                                      >
                                        Alternar
                                      </button>
                                      <button
                                        onClick={() => onIgnoreShift(s.id)}
                                        className="p-1 hover:bg-red-50 text-red-500 rounded-md transition cursor-pointer"
                                        title="Remover shift"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </>
                    ) : (
                      <div className="py-6 text-center text-xs text-gray-400 bg-white rounded-xl border border-gray-100">
                        Nenhum plantão extra ou avulso lançado para este mês.
                      </div>
                    )}

                    <button
                      onClick={() => onAddManualShiftTrigger('avulso')}
                      className="flex items-center gap-1 px-3 py-1.5 border border-[#3d7a68]/30 hover:border-[#3d7a68] hover:bg-[#3d7a68]/5 text-[#3d7a68] rounded-lg text-xs font-bold transition cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Adicionar plantão manual
                    </button>
                  </div>
                </details>
              );
            })()}
          </section>
        );
      }

      case 'expenses':
        return (
          <section className="bg-white p-5 rounded-2xl border border-gray-100 shadow-xs space-y-4" id="monthly-expenses-section">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-1 border-b border-gray-100">
              <div>
                <h3 className="font-display text-base font-extrabold text-gray-900">Gastos do mês</h3>
                <p className="text-xs text-gray-500">
                  Gerencie custos do mês e marque quais dívidas ou despesas já foram pagas.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                <span className="px-2.5 py-1 rounded-lg bg-gray-100 text-gray-700 border border-gray-200/60">
                  Total: {fmtBRL(totalExpenses)}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200">
                  Pago: {fmtBRL(paidExpensesTotal)}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200">
                  Pendente: {fmtBRL(pendingExpensesTotal)}
                </span>
              </div>
            </div>

            {expenseFormError && (
              <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
                {expenseFormError}
              </div>
            )}

            <form onSubmit={handleExpenseSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3 items-end">
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-bold text-gray-400 uppercase">Descrição</label>
                <input
                  type="text"
                  value={gDesc}
                  onChange={(e) => setGDesc(e.target.value)}
                  placeholder="Ex: Aluguel, Supermercado"
                  className="px-3 py-1.5 border border-gray-200 rounded-lg text-xs text-gray-800 focus:outline-[#3d7a68]"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-bold text-gray-400 uppercase">Valor (R$)</label>
                <input
                  type="number"
                  step="0.01"
                  value={gValor}
                  onChange={(e) => setGValor(e.target.value)}
                  placeholder="0,00"
                  className="px-3 py-1.5 border border-gray-200 rounded-lg text-xs text-gray-800 focus:outline-[#3d7a68]"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-bold text-gray-400 uppercase">Categoria</label>
                <input
                  type="text"
                  value={gCat}
                  onChange={(e) => setGCat(e.target.value)}
                  placeholder="Ex: Aluguel, Saúde"
                  className="px-3 py-1.5 border border-gray-200 rounded-lg text-xs text-gray-800 focus:outline-[#3d7a68]"
                />
                <div className="flex flex-wrap gap-1 mt-1">
                  {expenseCategories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setGCat(cat)}
                      className={`px-1.5 py-0.5 rounded-md text-[9px] font-semibold transition cursor-pointer border ${
                        gCat === cat
                          ? 'bg-[#3d7a68] text-white border-[#3d7a68]'
                          : 'bg-gray-50 text-gray-500 border-gray-100 hover:bg-gray-100 hover:text-[#3d7a68]'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-bold text-gray-400 uppercase">Tipo</label>
                <select
                  value={gTipo}
                  onChange={(e) => setGTipo(e.target.value as any)}
                  className="px-2 py-1.5 border border-gray-200 rounded-lg text-xs text-gray-700 bg-white"
                >
                  <option value="unico">Único</option>
                  <option value="recorrente">Recorrente</option>
                </select>
              </div>

              {gTipo === 'recorrente' ? (
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase">Até mês (Opcional)</label>
                  <input
                    type="month"
                    value={gEnd}
                    onChange={(e) => setGEnd(e.target.value)}
                    className="px-3 py-1.5 border border-gray-200 rounded-lg text-xs text-gray-800"
                  />
                </div>
              ) : (
                <div className="flex flex-col gap-1 opacity-40">
                  <label className="text-[10px] font-bold text-gray-400 uppercase">Até mês (N/A)</label>
                  <input
                    type="month"
                    disabled
                    className="px-3 py-1.5 border border-gray-100 rounded-lg text-xs text-gray-400 bg-gray-50 cursor-not-allowed"
                  />
                </div>
              )}

              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-bold text-gray-400 uppercase">Data pagamento</label>
                <input
                  type="date"
                  value={gPaymentDate}
                  onChange={(e) => setGPaymentDate(e.target.value)}
                  className="px-3 py-1.5 border border-gray-200 rounded-lg text-xs text-gray-800 focus:outline-[#3d7a68]"
                />
              </div>

              <div className="flex flex-col gap-2">
                <label className="inline-flex items-center gap-1.5 text-xs font-bold text-gray-700 cursor-pointer select-none py-1">
                  <input
                    type="checkbox"
                    checked={gPaid}
                    onChange={(e) => setGPaid(e.target.checked)}
                    className="w-4 h-4 rounded text-[#3d7a68] border-gray-300 focus:ring-[#3d7a68] cursor-pointer"
                  />
                  <span>Dívida já paga</span>
                </label>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#3d7a68] hover:bg-[#346959] text-white rounded-lg text-xs font-bold shadow-xs transition cursor-pointer active:scale-95 text-center"
                >
                  Adicionar gasto
                </button>
              </div>
            </form>

            <div className="overflow-x-auto border border-gray-100 rounded-xl bg-white mt-4">
              <table className="w-full text-left border-collapse font-sans text-xs min-w-[550px]">
                <thead>
                  <tr className="bg-gray-50/50 border-b border-gray-100 text-gray-400 font-bold uppercase text-[9px] tracking-wider">
                    <th className="py-2.5 px-3 text-center w-28">Status</th>
                    <th className="py-2.5 px-3">Descrição</th>
                    <th className="py-2.5 px-3">Categoria</th>
                    <th className="py-2.5 px-3">Valor</th>
                    <th className="py-2.5 px-3">Tipo</th>
                    <th className="py-2.5 px-3">Pagamento</th>
                    <th className="py-2.5 px-3 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50 text-gray-600">
                  {currentExpenses.map((g) => {
                    const isPaid = isGastoPaid(g, selectedMonth);
                    return (
                      <tr key={g.id} className={`transition-colors hover:bg-gray-50/50 ${isPaid ? 'bg-emerald-50/20' : ''}`}>
                        <td className="py-2.5 px-3 text-center">
                          <label
                            className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border text-[11px] font-bold cursor-pointer select-none transition ${
                              isPaid
                                ? 'bg-emerald-100/70 border-emerald-300 text-emerald-800 hover:bg-emerald-200/70'
                                : 'bg-white border-gray-200 text-gray-500 hover:border-gray-300 hover:bg-gray-50'
                            }`}
                            title={isPaid ? 'Dívida marcada como paga. Clique para desmarcar' : 'Clique para marcar esta dívida como paga'}
                          >
                            <input
                              type="checkbox"
                              checked={isPaid}
                              onChange={() => onToggleGastoPaid?.(g.id, selectedMonth)}
                              className="w-3.5 h-3.5 rounded text-[#3d7a68] border-gray-300 focus:ring-[#3d7a68] cursor-pointer"
                            />
                            <span>{isPaid ? 'Pago' : 'Pendente'}</span>
                          </label>
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-gray-800">
                          <span className={isPaid ? 'line-through text-gray-400' : ''}>{g.desc}</span>
                        </td>
                        <td className="py-2.5 px-3">
                          {g.category ? (
                            <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold bg-gray-50 text-gray-600 border border-gray-200/50">
                              {g.category}
                            </span>
                          ) : (
                            <span className="text-gray-300">-</span>
                          )}
                        </td>
                        <td className={`py-2.5 px-3 font-bold ${isPaid ? 'text-emerald-600' : 'text-red-500'}`}>
                          {fmtBRL(g.amount)}
                        </td>
                        <td className="py-2.5 px-3 font-medium">
                          {g.type === 'recorrente' ? (
                            <span className="text-blue-600">
                              Recorrente {g.endMonth ? `até ${g.endMonth.slice(0, 7).split('-').reverse().join('/')}` : ''}
                            </span>
                          ) : (
                            <span className="text-gray-500">Único</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-gray-600">
                          {g.paymentDate ? g.paymentDate.split('-').reverse().join('/') : <span className="text-gray-300">-</span>}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <div className="inline-flex items-center gap-1.5 justify-end">
                            <button
                              onClick={() => {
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
                              }}
                              className="px-2.5 py-1 text-[10px] font-bold border border-gray-200 rounded-md hover:border-[#3d7a68] hover:text-[#3d7a68] hover:bg-gray-50/50 transition bg-white cursor-pointer"
                              title="Editar Gasto"
                            >
                              Editar
                            </button>
                            <button
                              onClick={() => {
                                setDeletingGasto(g);
                              }}
                              className="p-1 hover:bg-red-50 text-red-500 rounded-md transition cursor-pointer"
                              title="Excluir Gasto"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {currentExpenses.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-gray-400">
                        <div className="flex flex-col items-center justify-center gap-2">
                          <div className="w-10 h-10 bg-gray-50 rounded-xl flex items-center justify-center text-gray-400 border border-gray-100">
                            <Receipt className="w-5 h-5" />
                          </div>
                          <p className="text-xs font-semibold text-gray-500">Nenhum gasto cadastrado para este mês</p>
                          <p className="text-[10px] text-gray-400 max-w-xs">
                            Adicione seus custos fixos e variáveis acima para acompanhar seu saldo real e sugestões de investimento.
                          </p>
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="mt-4 p-4 border border-dashed border-gray-100 rounded-xl bg-gray-50/50">
              <p className="text-[10px] text-gray-400 font-medium leading-relaxed text-center sm:text-left">
                Suas despesas e plantões são sincronizados automaticamente na nuvem de forma instantânea.
              </p>
            </div>
          </section>
        );

      case 'trends': {
        const PIE_COLORS = [
          '#3d7a68', // Verde principal
          '#ef4444', // Vermelho (despesas)
          '#4f46e5', // Indigo
          '#f59e0b', // Amber
          '#06b6d4', // Cyan
          '#8b5cf6', // Roxo
          '#ec4899', // Rosa
          '#10b981', // Esmeralda
        ];

        // Group monthly expenses by category for the Pie Chart
        const expensesByCategory = currentExpenses.reduce((acc, gasto) => {
          const cat = gasto.category || 'Outros';
          acc[cat] = (acc[cat] || 0) + gasto.amount;
          return acc;
        }, {} as Record<string, number>);

        const pieData: { name: string; value: number }[] = Object.entries(expensesByCategory)
          .map(([name, value]) => ({ name, value: Number(value) }))
          .sort((a, b) => b.value - a.value);

        // Hours Averages & Hours per Location Pie Chart Data
        const activeShifts = shifts.filter((s) => !s.ignored);
        const uniqueMonthsCount = Math.max(1, new Set(activeShifts.map((s) => s.startDate.slice(0, 7))).size);
        const totalHoursAllShifts = activeShifts.reduce((acc, s) => acc + (s.hours || 0), 0);
        const monthlyAvgHours = Math.round((totalHoursAllShifts / uniqueMonthsCount) * 10) / 10;
        const weeklyAvgHours = Math.round((monthlyAvgHours / 4.33) * 10) / 10;

        const hoursByLocationMap: Record<string, number> = {};
        const monthShiftsForHours = activeShifts.filter((s) => s.startDate.startsWith(selectedMonth));
        monthShiftsForHours.forEach((s) => {
          const dt = dutyTypes.find((d) => d.id === s.dutyTypeId);
          const name = dt ? dt.name : (s.title || 'Outros');
          hoursByLocationMap[name] = (hoursByLocationMap[name] || 0) + (s.hours || 0);
        });

        const totalMonthHours = Math.round(monthShiftsForHours.reduce((acc, s) => acc + (s.hours || 0), 0) * 10) / 10;
        const hoursPieData = Object.entries(hoursByLocationMap)
          .map(([name, hours]) => ({
            name,
            value: Math.round(hours * 10) / 10,
            percentage: totalMonthHours > 0 ? Math.round((hours / totalMonthHours) * 1000) / 10 : 0,
          }))
          .filter((item) => item.value > 0)
          .sort((a, b) => b.value - a.value);

        return (
          <section className="bg-white p-5 rounded-2xl border border-gray-100 shadow-xs space-y-5" id="trend-chart-section">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-gray-50 pb-3">
              <div>
                <h3 className="font-display text-base font-extrabold text-gray-900">Tendência & saúde financeira (últimos meses)</h3>
                <p className="text-[10px] text-gray-400">Analise a evolução histórica de suas receitas, despesas e taxa de economia.</p>
              </div>
              
              {/* Interactive view switcher */}
              <div className="flex items-center bg-gray-50 p-1 rounded-xl border border-gray-100 shrink-0 self-start md:self-auto">
                <button
                  onClick={() => setChartView('completo')}
                  className={`px-3 py-1.5 rounded-lg text-[10px] font-bold transition cursor-pointer ${
                    chartView === 'completo'
                      ? 'bg-white text-slate-800 shadow-xs'
                      : 'text-gray-400 hover:text-slate-600'
                  }`}
                >
                  Geral (receita vs gasto)
                </button>
                <button
                  onClick={() => setChartView('receitas')}
                  className={`px-3 py-1.5 rounded-lg text-[10px] font-bold transition cursor-pointer ${
                    chartView === 'receitas'
                      ? 'bg-white text-[#3d7a68] shadow-xs'
                      : 'text-gray-400 hover:text-[#3d7a68]'
                  }`}
                >
                  Evolução de renda
                </button>
                <button
                  onClick={() => setChartView('savings_rate')}
                  className={`px-3 py-1.5 rounded-lg text-[10px] font-bold transition cursor-pointer ${
                    chartView === 'savings_rate'
                      ? 'bg-white text-indigo-600 shadow-xs'
                      : 'text-gray-400 hover:text-indigo-600'
                  }`}
                >
                  Taxa de poupança
                </button>
              </div>
            </div>

            {/* Dynamic Ribbon Stats */}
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
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-gray-50/80 p-3.5 rounded-2xl border border-gray-100">
                  <div className="flex flex-col justify-center px-4 py-2.5 bg-white sm:bg-white/70 rounded-xl border border-gray-100/80 sm:border-0 shadow-2xs sm:shadow-none">
                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Média de Receita</span>
                    <span className="text-sm md:text-base font-black text-[#3d7a68] block mt-0.5">
                      {fmtBRL(avgReceita)}
                    </span>
                  </div>
                  <div className="flex flex-col justify-center px-4 py-2.5 bg-white sm:bg-white/70 rounded-xl border border-gray-100/80 sm:border-x sm:border-y-0 sm:border-gray-200/60 shadow-2xs sm:shadow-none">
                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Média de Gastos</span>
                    <span className="text-sm md:text-base font-black text-red-500 block mt-0.5">
                      {fmtBRL(avgGasto)}
                    </span>
                  </div>
                  <div className="flex flex-col justify-center px-4 py-2.5 bg-white sm:bg-white/70 rounded-xl border border-gray-100/80 sm:border-0 shadow-2xs sm:shadow-none">
                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Média Poupança</span>
                    <span className="text-sm md:text-base font-black text-indigo-600 block mt-0.5">
                      {isPrivacyActive ? '••%' : `${avgSavings}%`}
                    </span>
                  </div>
                </div>
              );
            })()}

            {/* Split layout (Historical Trend vs Monthly Expense breakdown) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
              {/* Left Column: Monthly Expenses Pie Chart */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wider">Gastos do mês por categoria</h4>
                {pieData.length > 0 ? (
                  <div className="flex flex-row items-center justify-center gap-6 h-[280px]">
                    <div className="h-[180px] w-[45%] max-w-[140px] flex items-center justify-center shrink-0">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={pieData}
                            cx="50%"
                            cy="50%"
                            innerRadius={35}
                            outerRadius={50}
                            paddingAngle={2}
                            dataKey="value"
                          >
                            {pieData.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                            ))}
                          </Pie>
                          <ChartTooltip 
                            formatter={(value: number) => [fmtBRL(value), 'Gasto']}
                            contentStyle={{ borderRadius: '8px', border: '1px solid #f1f5f9', fontSize: '11px', fontFamily: 'Inter' }}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    {/* Clean scrollable legends */}
                    <div className="w-[55%] max-w-[160px] max-h-[240px] overflow-y-auto space-y-1.5 text-[11px] pr-1 scrollbar-thin shrink-0">
                      {pieData.map((item, index) => {
                        const totalExpenses = pieData.reduce((sum, d) => sum + d.value, 0);
                        const pct = totalExpenses > 0 ? ((item.value / totalExpenses) * 100).toFixed(1) : '0.0';
                        return (
                          <div key={item.name} className="flex items-center justify-between gap-2 border-b border-gray-50 pb-1">
                            <span className="flex items-center gap-1 text-gray-600 truncate min-w-0">
                              <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: PIE_COLORS[index % PIE_COLORS.length] }} />
                              <span className="truncate" title={item.name}>{item.name}</span>
                            </span>
                            <span className="font-mono font-bold text-slate-800 shrink-0">
                              {pct}%
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center h-[280px] text-center text-gray-400 gap-2">
                    <div className="w-10 h-10 bg-gray-50 rounded-xl flex items-center justify-center text-gray-400 border border-gray-100">
                      <Receipt className="w-5 h-5" />
                    </div>
                    <p className="text-xs font-semibold text-gray-500">Nenhum gasto neste mês</p>
                    <p className="text-[10px] text-gray-400 max-w-xs px-4">
                      Seus lançamentos de despesas para este mês aparecerão categorizados em um gráfico de pizza aqui.
                    </p>
                  </div>
                )}
              </div>

              {/* Right Column: Historical trends */}
              <div className="space-y-3 border-t md:border-t-0 md:border-l border-gray-100 pt-6 md:pt-0 md:pl-6">
                <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wider">Histórico de tendências</h4>
                <div className="h-[280px] w-full" id="trend-chart-wrap">
                  <ResponsiveContainer width="100%" height="100%">
                    {chartView === 'completo' ? (
                      <ComposedChart data={chartData} margin={{ top: 10, right: 10, left: 4, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                        <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} tickLine={false} />
                        <YAxis
                          stroke="#94a3b8"
                          fontSize={11}
                          tickLine={false}
                          width={52}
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
                        <Legend verticalAlign="bottom" height={36} wrapperStyle={{ fontSize: '11px', fontFamily: 'Inter' }} />
                        <Bar dataKey="Receitas" fill="#3d7a68" radius={[4, 4, 0, 0]} barSize={24} name="Receita" />
                        <Bar dataKey="Gastos" fill="#ef4444" radius={[4, 4, 0, 0]} barSize={24} name="Gastos" />
                        <Line type="monotone" dataKey="Saldo" stroke="#1e293b" strokeWidth={2.5} dot={{ r: 4 }} activeDot={{ r: 6 }} name="Saldo" />
                      </ComposedChart>
                    ) : chartView === 'receitas' ? (
                      <AreaChart data={chartData} margin={{ top: 10, right: 10, left: 4, bottom: 0 }}>
                        <defs>
                          <linearGradient id="colorReceitas" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#3d7a68" stopOpacity={0.35}/>
                            <stop offset="95%" stopColor="#3d7a68" stopOpacity={0.0}/>
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                        <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} tickLine={false} />
                        <YAxis
                          stroke="#94a3b8"
                          fontSize={11}
                          tickLine={false}
                          width={52}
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
                        <Legend verticalAlign="bottom" height={36} wrapperStyle={{ fontSize: '11px', fontFamily: 'Inter' }} />
                        <Area type="monotone" dataKey="Receitas" stroke="#3d7a68" strokeWidth={2.5} fillOpacity={1} fill="url(#colorReceitas)" name="Renda sem impostos" />
                        <Line type="monotone" dataKey="RendaReal" stroke="#0d9488" strokeWidth={2} strokeDasharray="4 4" dot={{ r: 3 }} name="Renda real (pós-imposto)" />
                        <Line type="monotone" dataKey="Saldo" stroke="#1e293b" strokeWidth={2} dot={{ r: 3 }} name="Saldo" />
                      </AreaChart>
                    ) : (
                      <AreaChart 
                        data={chartData.map(d => {
                          if (d.Receitas <= 0) {
                            return { ...d, 'Taxa de poupança (%)': 0 };
                          }
                          const rate = Math.max(0, Math.min(100, Math.round(((d.Receitas - d.Gastos) / d.Receitas) * 100)));
                          return {
                            ...d,
                            'Taxa de poupança (%)': rate
                          };
                        })} 
                        margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
                      >
                        <defs>
                          <linearGradient id="colorSavings" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.4}/>
                            <stop offset="95%" stopColor="#4f46e5" stopOpacity={0.0}/>
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                        <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} tickLine={false} />
                        <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} unit="%" domain={[0, 100]} />
                        <ChartTooltip content={<CustomTooltip isPrivacyActive={isPrivacyActive} />} />
                        <Legend verticalAlign="bottom" height={36} wrapperStyle={{ fontSize: '11px', fontFamily: 'Inter' }} />
                        <Area type="monotone" dataKey="Taxa de poupança (%)" stroke="#4f46e5" strokeWidth={2.5} fillOpacity={1} fill="url(#colorSavings)" unit="%" />
                      </AreaChart>
                    )}
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Dedicated Hours Trends & Location Pie Chart Block */}
            <div className="border-t border-gray-100 pt-5 mt-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h4 className="font-display text-sm font-extrabold text-gray-900">
                    Média de Horas & Porcentagem por Local de Plantão
                  </h4>
                  <p className="text-[10px] text-gray-400">
                    Médias calculadas com base no seu histórico e distribuição do mês selecionado.
                  </p>
                </div>
              </div>

              {/* Hours Ribbon */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-gray-50/80 p-3.5 rounded-2xl border border-gray-100">
                <div className="flex flex-col justify-center px-4 py-2.5 bg-white sm:bg-white/70 rounded-xl border border-gray-100/80 sm:border-r sm:border-y-0 sm:border-gray-200/60 shadow-2xs sm:shadow-none">
                  <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Média Mensal</span>
                  <span className="text-sm md:text-base font-black text-[#3d7a68] block mt-0.5">
                    {monthlyAvgHours} h <span className="text-[10px] text-gray-400 font-normal">/ mês</span>
                  </span>
                </div>
                <div className="flex flex-col justify-center px-4 py-2.5 bg-white sm:bg-white/70 rounded-xl border border-gray-100/80 sm:border-r sm:border-y-0 sm:border-gray-200/60 shadow-2xs sm:shadow-none">
                  <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Média Semanal</span>
                  <span className="text-sm md:text-base font-black text-indigo-600 block mt-0.5">
                    {weeklyAvgHours} h <span className="text-[10px] text-gray-400 font-normal">/ semana</span>
                  </span>
                </div>
                <div className="flex flex-col justify-center px-4 py-2.5 bg-white sm:bg-white/70 rounded-xl border border-gray-100/80 sm:border-r sm:border-y-0 sm:border-gray-200/60 shadow-2xs sm:shadow-none">
                  <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Total no Mês</span>
                  <span className="text-sm md:text-base font-black text-slate-800 block mt-0.5">
                    {totalMonthHours} h
                  </span>
                </div>
                <div className="flex flex-col justify-center px-4 py-2.5 bg-white sm:bg-white/70 rounded-xl border border-gray-100/80 sm:border-0 shadow-2xs sm:shadow-none">
                  <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Locais Ativos</span>
                  <span className="text-sm md:text-base font-black text-amber-600 block mt-0.5">
                    {hoursPieData.length} locais
                  </span>
                </div>
              </div>

              {/* Pie Chart & Location breakdown */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2 items-center">
                <div>
                  <h5 className="text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-2">
                    Porcentagem em Horas por Local ({selectedMonth})
                  </h5>
                  {hoursPieData.length > 0 ? (
                    <div className="h-[200px] w-full flex items-center justify-center">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={hoursPieData}
                            cx="50%"
                            cy="50%"
                            innerRadius={35}
                            outerRadius={65}
                            paddingAngle={3}
                            dataKey="value"
                          >
                            {hoursPieData.map((entry, index) => (
                              <Cell key={`hours-cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                            ))}
                          </Pie>
                          <ChartTooltip
                            formatter={(val: number, name: string, props: any) => [
                              `${val} h (${props.payload.percentage}%)`,
                              props.payload.name
                            ]}
                            contentStyle={{ borderRadius: '8px', border: '1px solid #f1f5f9', fontSize: '11px', fontFamily: 'Inter' }}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <div className="py-8 text-center text-xs text-gray-400 bg-gray-50/50 rounded-xl border border-gray-100">
                      Nenhum plantão registrado neste mês.
                    </div>
                  )}
                </div>

                {/* Legend list */}
                <div className="space-y-1.5">
                  <h5 className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                    Detalhamento por Hospital / Local
                  </h5>
                  {hoursPieData.length > 0 ? (
                    <div className="max-h-[180px] overflow-y-auto space-y-1.5 pr-1 text-xs">
                      {hoursPieData.map((item, index) => (
                        <div
                          key={item.name}
                          className="flex items-center justify-between p-2 rounded-xl border border-gray-100 bg-gray-50/30 text-xs"
                        >
                          <div className="flex items-center gap-2 truncate">
                            <span
                              className="w-3 h-3 rounded-full shrink-0"
                              style={{ backgroundColor: PIE_COLORS[index % PIE_COLORS.length] }}
                            />
                            <span className="font-semibold text-gray-800 truncate" title={item.name}>
                              {item.name}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-mono text-gray-700 font-bold">{item.value} h</span>
                            <span className="text-[10px] font-extrabold bg-[#e7f1ee] text-[#3d7a68] px-2 py-0.5 rounded-full">
                              {item.percentage}%
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-gray-400">Sem dados no mês.</p>
                  )}
                </div>
              </div>
            </div>
          </section>
        );
      }

      default:
        return null;
    }
  };

  const sectionControls = (sectionId: string, index: number) => {
    return (
      <div className="flex items-center gap-1 shrink-0">
        <button
          onClick={() => moveSection(sectionId, 'up')}
          disabled={index === 0}
          className="p-1 hover:bg-gray-100 hover:text-[#3d7a68] rounded-md transition text-gray-400 disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-gray-400 cursor-pointer"
          title="Mover seção para cima"
        >
          <ArrowUp className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={() => moveSection(sectionId, 'down')}
          disabled={index === sectionsOrder.length - 1}
          className="p-1 hover:bg-gray-100 hover:text-[#3d7a68] rounded-md transition text-gray-400 disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-gray-400 cursor-pointer"
          title="Mover seção para baixo"
        >
          <ArrowDown className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  };

  return (
    <div className="space-y-6" id="dashboard-container">
      {/* Toolbar / Month Nav */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3 rounded-xl border border-gray-100 shadow-xs">
        <div className="flex items-center gap-2">
          <button
            onClick={handlePrevMonth}
            disabled={months.indexOf(selectedMonth) <= 0}
            className="p-1.5 hover:bg-gray-50 border border-gray-200 rounded-lg text-gray-500 hover:text-[#3d7a68] hover:border-[#3d7a68] disabled:opacity-40 disabled:hover:bg-white disabled:hover:border-gray-200 disabled:hover:text-gray-500 cursor-pointer active:scale-95 transition"
            title="Mês anterior"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <select
            value={selectedMonth}
            onChange={(e) => onMonthChange(e.target.value)}
            className="px-3 py-1.5 border border-gray-200 rounded-lg text-sm font-bold text-gray-800 bg-white focus:outline-[#3d7a68] cursor-pointer"
          >
            {months.map((m) => (
              <option key={m} value={m}>
                {labelForMonth(m)}
              </option>
            ))}
          </select>
          <button
            onClick={handleNextMonth}
            disabled={months.indexOf(selectedMonth) === months.length - 1}
            className="p-1.5 hover:bg-gray-50 border border-gray-200 rounded-lg text-gray-500 hover:text-[#3d7a68] hover:border-[#3d7a68] disabled:opacity-40 disabled:hover:bg-white disabled:hover:border-gray-200 disabled:hover:text-gray-500 cursor-pointer active:scale-95 transition"
            title="Próximo mês"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setIsReorderModalOpen(true)}
            className="flex items-center justify-center gap-1.5 px-4 py-2 border border-gray-200 rounded-lg hover:border-[#3d7a68] hover:text-[#3d7a68] text-xs font-bold bg-white text-gray-600 active:scale-95 transition cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#3d7a68]" />
            Organizar painel
          </button>
          <button
            onClick={onExportCSV}
            className="flex items-center justify-center gap-1.5 px-4 py-2 border border-gray-200 rounded-lg hover:border-[#3d7a68] hover:text-[#3d7a68] text-xs font-bold bg-white text-gray-600 active:scale-95 transition cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Exportar CSV do mês
          </button>
        </div>
      </div>

      {sectionsOrder.map((sectionId) => (
        <div key={sectionId} className="w-full">
          {renderDashboardSection(sectionId)}
        </div>
      ))}

      {/* MODAL: EDITAR GASTO */}
      {editingGasto && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl border border-gray-100 shadow-2xl max-w-md w-full overflow-hidden p-6 space-y-4">
            <h3 className="font-display font-extrabold text-base text-gray-900">Editar gasto</h3>

            {editGastoError && (
              <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
                {editGastoError}
              </div>
            )}

            <div className="space-y-3">
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-bold text-gray-400 uppercase">Descrição</label>
                <input
                  type="text"
                  value={editGDesc}
                  onChange={(e) => setEditGDesc(e.target.value)}
                  className="px-3 py-1.5 border border-gray-200 rounded-lg text-xs text-gray-800 focus:outline-[#3d7a68] w-full"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase">Valor (R$)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={editGValor}
                    onChange={(e) => setEditGValor(e.target.value)}
                    className="px-3 py-1.5 border border-gray-200 rounded-lg text-xs text-gray-800 focus:outline-[#3d7a68] w-full"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase">Categoria</label>
                  <input
                    type="text"
                    value={editGCat}
                    onChange={(e) => setEditGCat(e.target.value)}
                    className="px-3 py-1.5 border border-gray-200 rounded-lg text-xs text-gray-800 focus:outline-[#3d7a68] w-full"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase">Tipo</label>
                  <select
                    value={editGTipo}
                    onChange={(e) => setEditGTipo(e.target.value as any)}
                    className="px-2 py-1.5 border border-gray-200 rounded-lg text-xs text-gray-700 bg-white"
                  >
                    <option value="unico">Único</option>
                    <option value="recorrente">Recorrente</option>
                  </select>
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase">Data Pagamento</label>
                  <input
                    type="date"
                    value={editGPaymentDate}
                    onChange={(e) => setEditGPaymentDate(e.target.value)}
                    className="px-3 py-1.5 border border-gray-200 rounded-lg text-xs text-gray-800 focus:outline-[#3d7a68] w-full"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2.5 p-3 bg-gray-50 hover:bg-gray-100/80 rounded-xl border border-gray-200 cursor-pointer select-none transition">
                <input
                  type="checkbox"
                  checked={editGPaid}
                  onChange={(e) => setEditGPaid(e.target.checked)}
                  className="w-4 h-4 rounded text-[#3d7a68] border-gray-300 focus:ring-[#3d7a68]"
                />
                <div className="flex flex-col">
                  <span className="text-xs font-bold text-gray-800">Dívida / Gasto Pago</span>
                  <span className="text-[10px] text-gray-500">
                    Marcar como pago no mês de {selectedMonth.split('-').reverse().join('/')}
                  </span>
                </div>
              </label>

              {editGTipo === 'recorrente' && (
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase">Até Mês (Opcional)</label>
                  <input
                    type="month"
                    value={editGEnd}
                    onChange={(e) => setEditGEnd(e.target.value)}
                    className="px-3 py-1.5 border border-gray-200 rounded-lg text-xs text-gray-800 focus:outline-[#3d7a68]"
                  />
                </div>
              )}

              {(editingGasto.type === 'recorrente' || editGTipo === 'recorrente') && (
                <div className="p-3.5 bg-gray-50 border border-gray-200/80 rounded-xl space-y-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-gray-800">
                    <Calendar className="w-4 h-4 text-[#3d7a68]" />
                    <span>Onde deseja aplicar a alteração deste gasto?</span>
                  </div>
                  <div className="space-y-2">
                    <label className={`flex items-start gap-2.5 p-2.5 rounded-lg border text-xs cursor-pointer transition ${editGScope === 'single' ? 'bg-emerald-50/50 border-[#3d7a68] text-gray-900 shadow-xs' : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50'}`}>
                      <input
                        type="radio"
                        name="editGScope"
                        checked={editGScope === 'single'}
                        onChange={() => setEditGScope('single')}
                        className="mt-0.5 text-[#3d7a68] focus:ring-[#3d7a68]"
                      />
                      <div className="flex-1">
                        <div className="font-bold flex items-center justify-between">
                          <span>Somente aquele mês ({selectedMonth.split('-').reverse().join('/')})</span>
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-gray-100 text-gray-600">Este mês</span>
                        </div>
                        <p className="text-[10px] text-gray-500 leading-tight mt-0.5">
                          Altera apenas este mês pontual como exceção ({fmtBRL(parseFloat(editGValor.toString().replace(',', '.')) || 0)}). Os demais meses continuam com o valor anterior.
                        </p>
                      </div>
                    </label>

                    <label className={`flex items-start gap-2.5 p-2.5 rounded-lg border text-xs cursor-pointer transition ${editGScope === 'from_month' ? 'bg-emerald-50/50 border-[#3d7a68] text-gray-900 shadow-xs' : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50'}`}>
                      <input
                        type="radio"
                        name="editGScope"
                        checked={editGScope === 'from_month'}
                        onChange={() => setEditGScope('from_month')}
                        className="mt-0.5 text-[#3d7a68] focus:ring-[#3d7a68]"
                      />
                      <div className="flex-1 space-y-1">
                        <div className="font-bold flex items-center justify-between">
                          <span>A partir do mês ({editGEffectiveMonth ? editGEffectiveMonth.split('-').reverse().join('/') : selectedMonth.split('-').reverse().join('/')} em diante)</span>
                          {editGScope === 'from_month' && (
                            <input
                              type="month"
                              value={editGEffectiveMonth}
                              onChange={(e) => setEditGEffectiveMonth(e.target.value)}
                              className="px-2 py-0.5 border border-emerald-300 rounded text-xs bg-white text-gray-900 font-bold"
                            />
                          )}
                        </div>
                        <p className="text-[10px] text-gray-500 leading-tight">
                          Mantém os meses anteriores com o valor antigo ({fmtBRL(editingGasto.amount)}) e aplica o novo valor a partir do mês escolhido.
                        </p>
                      </div>
                    </label>

                    <label className={`flex items-start gap-2.5 p-2.5 rounded-lg border text-xs cursor-pointer transition ${editGScope === 'all' ? 'bg-emerald-50/50 border-[#3d7a68] text-gray-900 shadow-xs' : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50'}`}>
                      <input
                        type="radio"
                        name="editGScope"
                        checked={editGScope === 'all'}
                        onChange={() => setEditGScope('all')}
                        className="mt-0.5 text-[#3d7a68] focus:ring-[#3d7a68]"
                      />
                      <div className="flex-1">
                        <div className="font-bold flex items-center justify-between">
                          <span>Em todos os meses em que consta o gasto</span>
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">Todos</span>
                        </div>
                        <p className="text-[10px] text-gray-500 leading-tight mt-0.5">
                          Aplica a alteração em toda a série de gastos (inclusive retroativo nos meses passados e futuros).
                        </p>
                      </div>
                    </label>
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
              <button
                type="button"
                onClick={() => setEditingGasto(null)}
                className="px-3.5 py-1.5 border border-gray-200 text-gray-600 font-bold hover:bg-gray-100 rounded-lg text-xs cursor-pointer transition"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSaveEditGasto}
                className="px-4 py-1.5 bg-[#3d7a68] hover:bg-[#346959] text-white font-bold rounded-lg text-xs cursor-pointer transition"
              >
                Salvar Gasto
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: EXCLUIR GASTO */}
      {deletingGasto && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl border border-gray-100 shadow-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 bg-red-50 rounded-xl flex items-center justify-center text-red-500 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0 text-left">
                <h3 className="font-display font-extrabold text-base text-gray-900">Excluir Gasto</h3>
                <p className="text-xs text-gray-500 truncate">
                  <span className="font-semibold text-gray-800">{deletingGasto.desc}</span> ({fmtBRL(deletingGasto.amount)})
                </p>
              </div>
            </div>

            {deletingGasto.type === 'recorrente' ? (
              <div className="space-y-3 text-left">
                <p className="text-xs text-gray-600 font-medium">
                  Este é um gasto recorrente. Onde você deseja aplicar a exclusão?
                </p>

                <div className="space-y-2">
                  {/* Opção 1: Somente aquele mês */}
                  <button
                    type="button"
                    onClick={() => handleConfirmDeleteGasto('single')}
                    className="w-full text-left p-3 rounded-xl border border-gray-200 hover:border-red-400 hover:bg-red-50/30 transition cursor-pointer group"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-gray-900 group-hover:text-red-700">
                        Somente aquele mês ({selectedMonth.split('-').reverse().join('/')})
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-gray-100 text-gray-600 group-hover:bg-red-100 group-hover:text-red-700">
                        Apenas este
                      </span>
                    </div>
                    <p className="text-[11px] text-gray-500 mt-1 leading-relaxed">
                      Exclui a ocorrência apenas no mês de {selectedMonth.split('-').reverse().join('/')}. Os meses anteriores e posteriores continuam existindo normalmente.
                    </p>
                  </button>

                  {/* Opção 2: A partir do mês */}
                  <button
                    type="button"
                    onClick={() => handleConfirmDeleteGasto('from_month')}
                    className="w-full text-left p-3 rounded-xl border border-gray-200 hover:border-red-400 hover:bg-red-50/30 transition cursor-pointer group"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-gray-900 group-hover:text-red-700">
                        A partir do mês ({selectedMonth.split('-').reverse().join('/')} em diante)
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200/60 group-hover:bg-red-100 group-hover:text-red-700">
                        Deste em diante
                      </span>
                    </div>
                    <p className="text-[11px] text-gray-500 mt-1 leading-relaxed">
                      Encerra o gasto a partir de {selectedMonth.split('-').reverse().join('/')}. O histórico de meses anteriores continua intacto nos seus relatórios.
                    </p>
                  </button>

                  {/* Opção 3: Em todos os meses em que consta o gasto */}
                  <button
                    type="button"
                    onClick={() => handleConfirmDeleteGasto('all')}
                    className="w-full text-left p-3 rounded-xl border border-gray-200 hover:border-red-500 hover:bg-red-50/50 transition cursor-pointer group"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-gray-900 group-hover:text-red-700">
                        Em todos os meses em que consta o gasto
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-red-100 text-red-700">
                        Todos os meses
                      </span>
                    </div>
                    <p className="text-[11px] text-gray-500 mt-1 leading-relaxed">
                      Exclui este gasto por completo em todos os meses (passados e futuros), apagando toda a série do histórico.
                    </p>
                  </button>
                </div>

                <div className="pt-2 border-t border-gray-100 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setDeletingGasto(null)}
                    className="px-3.5 py-1.5 border border-gray-200 text-gray-600 font-bold hover:bg-gray-100 rounded-lg text-xs cursor-pointer transition"
                  >
                    Cancelar e manter gasto
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3 text-left">
                <p className="text-xs text-gray-600">
                  Deseja realmente excluir este gasto pontual do mês de <span className="font-bold text-gray-800">{selectedMonth.split('-').reverse().join('/')}</span>?
                </p>
                <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
                  <button
                    type="button"
                    onClick={() => setDeletingGasto(null)}
                    className="px-3.5 py-1.5 border border-gray-200 text-gray-600 font-bold hover:bg-gray-100 rounded-lg text-xs cursor-pointer transition"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={() => handleConfirmDeleteGasto('all')}
                    className="px-4 py-1.5 bg-red-600 hover:bg-red-700 text-white font-bold rounded-lg text-xs cursor-pointer transition"
                  >
                    Excluir Gasto
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL: EDITAR PLANTÃO */}
      {editingShift && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl border border-gray-100 shadow-2xl max-w-md w-full overflow-hidden p-6 space-y-4">
            <div className="space-y-1">
              <h3 className="font-display font-extrabold text-base text-gray-900">Editar plantão</h3>
              <p className="text-[10px] text-gray-400 font-semibold uppercase">{editingShift.title}</p>
            </div>

            {editShiftError && (
              <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
                {editShiftError}
              </div>
            )}

            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase">Valor do Plantão (R$)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={editSValue}
                    onChange={(e) => setEditSValue(e.target.value)}
                    className="px-3 py-1.5 border border-gray-200 rounded-lg text-xs text-gray-800 focus:outline-[#3d7a68] w-full"
                  />
                </div>

                {editingShift.extraMode === 'package' || (editingShift.isExtra && editingShift.hours === 0 && !editingShift.quantity) ? (
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-bold text-gray-400 uppercase">Formato</label>
                    <div className="px-3 py-1.5 border border-amber-200 bg-amber-50/50 rounded-lg text-xs font-bold text-amber-900">
                      Pacote (valor fechado)
                    </div>
                  </div>
                ) : editingShift.extraMode === 'productivity' || (typeof editingShift.quantity === 'number' && editingShift.quantity > 0) ? (
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-bold text-gray-400 uppercase">
                      Quantidade {editingShift.unitLabel ? `(${editingShift.unitLabel})` : ''}
                    </label>
                    <input
                      type="number"
                      step="1"
                      min="1"
                      value={editSQuantity}
                      onChange={(e) => setEditSQuantity(e.target.value)}
                      className="px-3 py-1.5 border border-gray-200 rounded-lg text-xs text-gray-800 focus:outline-[#3d7a68] w-full"
                    />
                  </div>
                ) : (
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-bold text-gray-400 uppercase">Horas / Duração</label>
                    <input
                      type="number"
                      step="0.5"
                      value={editSHours}
                      onChange={(e) => setEditSHours(e.target.value)}
                      className="px-3 py-1.5 border border-gray-200 rounded-lg text-xs text-gray-800 focus:outline-[#3d7a68] w-full"
                    />
                  </div>
                )}
              </div>

              {editingShift.source === 'manual' ? (
                <div className="grid grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-bold text-gray-400 uppercase">Data Pagamento (Depósito)</label>
                    <input
                      type="date"
                      value={editSPaymentDate}
                      onChange={(e) => setEditSPaymentDate(e.target.value)}
                      className="px-3 py-1.5 border border-gray-200 rounded-lg text-xs text-gray-800 focus:outline-[#3d7a68] w-full font-medium"
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-bold text-emerald-700 uppercase">Mês no Orçamento</label>
                    <input
                      type="month"
                      value={editSBudgetMonthKey}
                      onChange={(e) => setEditSBudgetMonthKey(e.target.value)}
                      className="px-3 py-1.5 border border-emerald-300 rounded-lg text-xs text-emerald-950 font-bold bg-emerald-50/40 focus:outline-[#3d7a68] w-full"
                    />
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] font-bold text-emerald-700 uppercase">Mês no Orçamento (Atribuição da Renda)</label>
                  <input
                    type="month"
                    value={editSBudgetMonthKey}
                    onChange={(e) => setEditSBudgetMonthKey(e.target.value)}
                    className="px-3 py-1.5 border border-emerald-300 rounded-lg text-xs text-emerald-950 font-bold bg-emerald-50/40 focus:outline-[#3d7a68] w-full"
                  />
                  <span className="text-[9px] text-gray-400">
                    Define em qual mês orçamentário o valor deste plantão será somado e visualizado nas metas e gráficos.
                  </span>
                </div>
              )}

              <label className="flex items-center gap-2 cursor-pointer pt-2 select-none">
                <input
                  type="checkbox"
                  checked={editSReceived}
                  onChange={(e) => setEditSReceived(e.target.checked)}
                  className="w-4 h-4 text-[#3d7a68] border-gray-300 rounded focus:ring-[#3d7a68]"
                />
                <span className="text-xs font-bold text-gray-700">Status: Recebido / Pago</span>
              </label>

              {editingShift && (editingShift.dutyTypeId === 'avulso' || editingShift.source === 'manual' || !dutyTypes.some((d) => d.id === editingShift.dutyTypeId)) ? (
                <div className="p-3 bg-amber-50/70 rounded-xl border border-amber-200 text-xs text-amber-900">
                  <div className="font-bold flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                    <span>Plantão Manual / Avulso</span>
                  </div>
                  <p className="text-[11px] text-amber-700 mt-1 leading-relaxed">
                    Este plantão foi lançado de forma individual. As alterações de valor, horas e datas serão aplicadas diretamente neste plantão.
                  </p>
                </div>
              ) : (
                <div className="p-3 bg-gray-50 border border-gray-100 rounded-xl space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-gray-800">
                      <Calendar className="w-4 h-4 text-[#3d7a68]" />
                      <span>A partir de quando o valor novo deve ser aplicado?</span>
                    </div>
                    {Math.abs((parseFloat(editSValue.toString().replace(',', '.')) || 0) - editingShift.value) > 0.001 && (
                      <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                        Novo: {fmtBRL(parseFloat(editSValue.toString().replace(',', '.')) || 0)}
                      </span>
                    )}
                  </div>

                  <div className="space-y-2">
                    <label className={`flex items-start gap-2.5 p-2.5 rounded-lg border text-xs cursor-pointer transition ${editSScope === 'single' ? 'bg-emerald-50/50 border-[#3d7a68] text-gray-900 shadow-xs' : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50'}`}>
                      <input
                        type="radio"
                        name="editSScope"
                        checked={editSScope === 'single'}
                        onChange={() => setEditSScope('single')}
                        className="mt-0.5 text-[#3d7a68] focus:ring-[#3d7a68]"
                      />
                      <div className="flex-1">
                        <div className="font-bold">Apenas neste plantão ({editingShift.startDate ? editingShift.startDate.split('T')[0].split('-').reverse().join('/') : 'individual'})</div>
                        <p className="text-[10px] text-gray-500 leading-tight">
                          Ajusta exclusivamente o valor deste plantão pontual ({fmtBRL(parseFloat(editSValue.toString().replace(',', '.')) || 0)}). Os demais plantões do hospital não são alterados.
                        </p>
                      </div>
                    </label>

                    <label className={`flex items-start gap-2.5 p-2.5 rounded-lg border text-xs cursor-pointer transition ${editSScope === 'this_month' ? 'bg-emerald-50/50 border-[#3d7a68] text-gray-900 shadow-xs' : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50'}`}>
                      <input
                        type="radio"
                        name="editSScope"
                        checked={editSScope === 'this_month'}
                        onChange={() => setEditSScope('this_month')}
                        className="mt-0.5 text-[#3d7a68] focus:ring-[#3d7a68]"
                      />
                      <div className="flex-1">
                        <div className="font-bold flex items-center justify-between">
                          <span>Apenas neste mês ({selectedMonth.split('-').reverse().join('/')})</span>
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">Apenas neste mês</span>
                        </div>
                        <p className="text-[10px] text-gray-500 leading-tight mt-0.5">
                          Altera o valor dos plantões deste hospital ({editingShift.dutyTypeName || 'este local'}) exclusivamente no mês de {selectedMonth.split('-').reverse().join('/')} ({fmtBRL(parseFloat(editSValue.toString().replace(',', '.')) || 0)}). Os meses anteriores e posteriores continuam inalterados.
                        </p>
                      </div>
                    </label>

                    <label className={`flex items-start gap-2.5 p-2.5 rounded-lg border text-xs cursor-pointer transition ${editSScope === 'from_month' ? 'bg-emerald-50/50 border-[#3d7a68] text-gray-900 shadow-xs' : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50'}`}>
                      <input
                        type="radio"
                        name="editSScope"
                        checked={editSScope === 'from_month'}
                        onChange={() => setEditSScope('from_month')}
                        className="mt-0.5 text-[#3d7a68] focus:ring-[#3d7a68]"
                      />
                      <div className="flex-1 space-y-1">
                        <div className="font-bold flex items-center justify-between">
                          <span>A partir deste mês de pagamento em diante</span>
                          {editSScope === 'from_month' && (
                            <input
                              type="month"
                              value={editSEffectiveMonth}
                              onChange={(e) => setEditSEffectiveMonth(e.target.value)}
                              className="px-2 py-0.5 border border-emerald-300 rounded text-xs bg-white text-gray-900 font-bold"
                            />
                          )}
                        </div>
                        <p className="text-[10px] text-gray-500 leading-tight">
                          Mantém os plantões com mês de pagamento anterior com o valor antigo ({fmtBRL(editingShift.value)}). A partir do mês escolhido, os plantões deste hospital usarão o novo valor padrão ({fmtBRL(parseFloat(editSValue.toString().replace(',', '.')) || 0)}).
                        </p>
                      </div>
                    </label>

                    <label className={`flex items-start gap-2.5 p-2.5 rounded-lg border text-xs cursor-pointer transition ${editSScope === 'all' ? 'bg-emerald-50/50 border-[#3d7a68] text-gray-900 shadow-xs' : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50'}`}>
                      <input
                        type="radio"
                        name="editSScope"
                        checked={editSScope === 'all'}
                        onChange={() => setEditSScope('all')}
                        className="mt-0.5 text-[#3d7a68] focus:ring-[#3d7a68]"
                      />
                      <div className="flex-1">
                        <div className="font-bold">Em todos os plantões deste hospital (inclusive anteriores)</div>
                        <p className="text-[10px] text-gray-500 leading-tight">
                          Atualiza a tabela do hospital retroativamente para todos os plantões históricos (ideal para correção de cadastro).
                        </p>
                      </div>
                    </label>
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
              <button
                type="button"
                onClick={() => setEditingShift(null)}
                className="px-3.5 py-1.5 border border-gray-200 text-gray-600 font-bold hover:bg-gray-100 rounded-lg text-xs cursor-pointer transition"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSaveEditShift}
                className="px-4 py-1.5 bg-[#3d7a68] hover:bg-[#346959] text-white font-bold rounded-lg text-xs cursor-pointer transition"
              >
                Salvar Alterações
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: REORGANIZAR PAINEL */}
      {isReorderModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl border border-gray-100 shadow-2xl max-w-md w-full overflow-hidden p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-gray-50 pb-3">
              <div>
                <h3 className="font-display font-extrabold text-base text-gray-900">Reorganizar seções</h3>
                <p className="text-[10px] text-gray-400">Defina a ordem de exibição dos blocos no seu painel principal.</p>
              </div>
              <button
                onClick={() => setIsReorderModalOpen(false)}
                className="text-gray-400 hover:text-gray-600 text-sm font-bold p-1 hover:bg-gray-50 rounded-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-2 py-2">
              {visibleSectionsOrder.map((sectionId, index) => (
                <div
                  key={sectionId}
                  className="flex items-center justify-between p-3 bg-gray-50/70 border border-gray-100 rounded-xl hover:bg-gray-50 transition"
                >
                  <div className="flex items-center gap-3">
                    <span className="w-6 h-6 rounded-lg bg-white border border-gray-150 flex items-center justify-center text-xs font-bold text-gray-400">
                      {index + 1}
                    </span>
                    <div>
                      <span className="text-xs font-extrabold text-gray-700 block">
                        {getSectionName(sectionId)}
                      </span>
                      <span className="text-[9px] text-gray-400 font-medium">
                        {getSectionDesc(sectionId)}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => moveSection(sectionId, 'up')}
                      disabled={index === 0}
                      className="p-1.5 hover:bg-white hover:text-[#3d7a68] border border-transparent hover:border-gray-150 rounded-lg transition text-gray-400 disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:border-transparent disabled:hover:text-gray-400 cursor-pointer"
                      title="Mover para cima"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => moveSection(sectionId, 'down')}
                      disabled={index === visibleSectionsOrder.length - 1}
                      className="p-1.5 hover:bg-white hover:text-[#3d7a68] border border-transparent hover:border-gray-150 rounded-lg transition text-gray-400 disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:border-transparent disabled:hover:text-gray-400 cursor-pointer"
                      title="Mover para baixo"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-2 flex justify-end">
              <button
                onClick={() => setIsReorderModalOpen(false)}
                className="px-4 py-2 bg-[#3d7a68] hover:bg-[#346959] text-white rounded-lg text-xs font-bold shadow-xs hover:shadow-sm active:scale-95 transition cursor-pointer"
              >
                Salvar Ordem
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
