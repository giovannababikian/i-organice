import React, { useState, useMemo } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  AlertTriangle,
  FileSpreadsheet,
  CheckCircle2,
  HelpCircle,
  ArrowUpRight,
  ArrowDownRight,
  PiggyBank,
  Sparkles,
  DollarSign,
  Receipt,
  Calendar,
  Pencil,
  Trash2,
  Clock,
  List,
  BarChart3,
  Plus,
  X,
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

interface HistoricoViewProps {
  shifts: Shift[];
  gastos: Gasto[];
  dutyTypes: DutyType[];
  rawEvents: CalendarEvent[];
  months: string[];
  selectedMonth: string;
  onMonthChange: (month: string) => void;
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
  isCalendarMode?: boolean;
}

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

const formatToYYYYMMDD = (date: Date | string | null | undefined) => {
  if (!date) return '';
  if (typeof date === 'string') {
    const trimmed = date.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
    const parsed = new Date(trimmed);
    if (isNaN(parsed.getTime())) return '';
    return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(parsed.getDate()).padStart(2, '0')}`;
  }
  if (isNaN(date.getTime())) return '';
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

export default function HistoricoView({
  shifts,
  gastos,
  dutyTypes,
  rawEvents,
  months,
  selectedMonth,
  onMonthChange,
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
  isCalendarMode = true,
}: HistoricoViewProps) {
  const [subTab, setSubTab] = useState<'listagem' | 'estatisticas'>('listagem');
  const [locationFilter, setLocationFilter] = useState<string>('all');
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});
  const [chartView, setChartView] = useState<'completo' | 'receitas' | 'savings_rate'>('completo');
  const [hoursScope, setHoursScope] = useState<'month' | 'all'>('month');
  const [isDiagOpen, setIsDiagOpen] = useState(false);

  // Shift Edit Bottom Sheet State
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

  const monthShifts = useMemo(() => {
    return shifts
      .filter((s) => (s.budgetMonthKey || s.paymentMonthKey) === selectedMonth)
      .sort((a, b) => (a.startDate < b.startDate ? -1 : 1));
  }, [shifts, selectedMonth]);

  const filteredShifts = useMemo(() => {
    if (locationFilter === 'all') return monthShifts;
    if (locationFilter === 'avulso') {
      return monthShifts.filter((s) => s.dutyTypeId === 'avulso' || !dutyTypes.some((d) => d.id === s.dutyTypeId));
    }
    return monthShifts.filter((s) => s.dutyTypeId === locationFilter);
  }, [monthShifts, locationFilter, dutyTypes]);

  const filteredTotalValue = useMemo(() => filteredShifts.reduce((acc, s) => acc + s.value, 0), [filteredShifts]);
  const filteredReceivedCount = useMemo(() => filteredShifts.filter((s) => s.received).length, [filteredShifts]);
  const allFilteredReceived = filteredShifts.length > 0 && filteredReceivedCount === filteredShifts.length;
  const someFilteredReceived = filteredReceivedCount > 0;

  const groupedLocations = useMemo(() => {
    const groupsMap = new Map<
      string,
      {
        id: string;
        name: string;
        incomeType: 'liquido' | 'bruto' | 'misto';
        shifts: Shift[];
        totalValue: number;
        totalHours: number;
        receivedCount: number;
      }
    >();

    // Preserve configured dutyTypes ordering
    dutyTypes.forEach((dt) => {
      groupsMap.set(dt.id, {
        id: dt.id,
        name: dt.name,
        incomeType: dt.incomeType === 'bruto' ? 'bruto' : 'liquido',
        shifts: [],
        totalValue: 0,
        totalHours: 0,
        receivedCount: 0,
      });
    });

    filteredShifts.forEach((s) => {
      const isKnownDt = dutyTypes.some((d) => d.id === s.dutyTypeId);
      const groupId = isKnownDt ? s.dutyTypeId : 'avulso';
      const existing = groupsMap.get(groupId);
      if (existing) {
        existing.shifts.push(s);
        existing.totalValue += s.value || 0;
        existing.totalHours += s.hours || 0;
        if (s.received) existing.receivedCount += 1;
        if (s.incomeType && existing.incomeType !== s.incomeType && existing.shifts.length > 1) {
          existing.incomeType = 'misto';
        }
      } else {
        groupsMap.set('avulso', {
          id: 'avulso',
          name: 'Plantões Extras / Avulsos',
          incomeType: s.incomeType === 'bruto' ? 'bruto' : 'liquido',
          shifts: [s],
          totalValue: s.value || 0,
          totalHours: s.hours || 0,
          receivedCount: s.received ? 1 : 0,
        });
      }
    });

    return Array.from(groupsMap.values()).filter((g) => g.shifts.length > 0);
  }, [filteredShifts, dutyTypes]);

  const toggleGroupExpanded = (groupId: string) => {
    setExpandedGroups((prev) => ({
      ...prev,
      [groupId]: !prev[groupId],
    }));
  };

  const handleToggleGroupReceived = (groupShifts: Shift[], targetState: boolean) => {
    const targetIds = groupShifts.filter((s) => s.received !== targetState).map((s) => s.id);
    if (targetIds.length === 0) return;
    if (onSetShiftsReceived) {
      onSetShiftsReceived(targetIds, targetState);
    } else {
      targetIds.forEach((id) => onToggleReceived(id));
    }
  };

  const handleToggleAllFiltered = (targetState: boolean) => {
    const targetIds = filteredShifts.filter((s) => s.received !== targetState).map((s) => s.id);
    if (targetIds.length === 0) return;
    if (onSetShiftsReceived) {
      onSetShiftsReceived(targetIds, targetState);
    } else {
      targetIds.forEach((id) => onToggleReceived(id));
    }
  };

  const openEditShift = (s: Shift) => {
    setEditingShift(s);
    setEditSHours(s.hours.toString());
    setEditSQuantity(s.quantity !== undefined && s.quantity !== null ? s.quantity.toString() : '');
    setEditSValue(s.value.toString());
    setEditSReceived(s.received);
    setEditSScope('single');
    setEditSEffectiveMonth(s.paymentMonthKey || selectedMonth);
    setEditSPaymentDate(s.paymentDate ? formatToYYYYMMDD(s.paymentDate) : '');
    setEditSPaymentMonthKey(s.paymentMonthKey || '');
    setEditSBudgetMonthKey(s.budgetMonthKey || s.paymentMonthKey || '');
    setEditShiftError(null);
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
      onUpdateShift?.(editingShift.id, patch, true);
    } else {
      onUpdateDutyTypeRule?.(
        editingShift.dutyTypeId,
        val,
        effectiveScope === 'from_month' ? 'from_month' : 'all',
        editSEffectiveMonth,
        editingShift.isWeekend
      );
      onUpdateShift?.(editingShift.id, { ...patch, valueOverride: null }, false);
    }
    setEditingShift(null);
  };

  // Summary & Chart Computations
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
    <div className="space-y-4" id="historico-view">
      {/* Top Month Navigation + Horizontal Sub-tabs */}
      <div className="bg-white border border-slate-200/80 rounded-2xl shadow-2xs p-3 sm:p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          {/* Month Selector */}
          <div className="flex items-center justify-between sm:justify-start gap-2">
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
              className="flex items-center gap-1.5 px-2.5 py-1.5 border border-slate-200 rounded-xl hover:border-[#3d7a68] hover:text-[#3d7a68] text-[11px] font-bold bg-white text-slate-600 transition cursor-pointer sm:hidden"
              title="Exportar CSV do mês"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>CSV</span>
            </button>
          </div>

          {/* Horizontal Sub-tabs: Listagem | Estatísticas e Gráficos */}
          <div className="flex items-center gap-2">
            <div className="grid grid-cols-2 sm:flex items-center p-1 bg-slate-100 rounded-xl border border-slate-200/70 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => setSubTab('listagem')}
                className={`flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition cursor-pointer ${
                  subTab === 'listagem'
                    ? 'bg-white text-[#3d7a68] shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                <span>Listagem</span>
              </button>
              <button
                type="button"
                onClick={() => setSubTab('estatisticas')}
                className={`flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition cursor-pointer ${
                  subTab === 'estatisticas'
                    ? 'bg-white text-[#3d7a68] shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>Estatísticas e Gráficos</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onExportCSV}
              className="hidden sm:flex items-center gap-1.5 px-3 py-2 border border-slate-200 rounded-xl hover:border-[#3d7a68] hover:text-[#3d7a68] text-xs font-bold bg-white text-slate-600 transition cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Exportar CSV</span>
            </button>
          </div>
        </div>
      </div>

      {/* GUIA 1: LISTAGEM */}
      {subTab === 'listagem' && (
        <section className="bg-white border border-slate-200/80 rounded-2xl shadow-2xs overflow-hidden" id="historico-listagem-section">
          {/* Compact Filter & Bulk Action Strip */}
          <div className="p-3.5 sm:p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-slate-50/50">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={locationFilter}
                onChange={(e) => setLocationFilter(e.target.value)}
                className="px-2.5 py-1.5 border border-slate-200 rounded-xl bg-white text-xs font-bold text-slate-700 focus:outline-[#3d7a68] cursor-pointer"
              >
                <option value="all">Todos os locais ({monthShifts.length})</option>
                {dutyTypes.map((dt) => {
                  const count = monthShifts.filter((s) => s.dutyTypeId === dt.id).length;
                  return (
                    <option key={dt.id} value={dt.id}>
                      {dt.name} ({count})
                    </option>
                  );
                })}
                <option value="avulso">
                  Plantões Extras ({monthShifts.filter((s) => s.dutyTypeId === 'avulso' || !dutyTypes.some((d) => d.id === s.dutyTypeId)).length})
                </option>
              </select>

              <span className="text-xs font-extrabold text-[#3d7a68] bg-emerald-50 border border-emerald-200/60 px-2.5 py-1 rounded-xl tabular-nums">
                {fmtBRL(filteredTotalValue)}
              </span>

              {filteredShifts.length > 0 && (
                <span className="text-[11px] font-bold text-slate-500">
                  {filteredReceivedCount}/{filteredShifts.length} recebidos
                </span>
              )}
            </div>

            {filteredShifts.length > 0 && (
              <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-700 select-none">
                <input
                  type="checkbox"
                  checked={allFilteredReceived}
                  ref={(input) => {
                    if (input) input.indeterminate = someFilteredReceived && !allFilteredReceived;
                  }}
                  onChange={(e) => handleToggleAllFiltered(e.target.checked)}
                  className="w-4 h-4 text-[#3d7a68] rounded border-slate-300 focus:ring-[#3d7a68] cursor-pointer"
                />
                <span>Marcar todos como recebidos</span>
              </label>
            )}
          </div>

          {/* Expandable Accordion List by Local: click a local to open its shifts below */}
          {groupedLocations.length > 0 ? (
            <div className="divide-y divide-slate-200/80">
              {groupedLocations.map((group) => {
                const isExpanded = Boolean(expandedGroups[group.id]);
                const allGroupReceived = group.shifts.length > 0 && group.receivedCount === group.shifts.length;
                const someGroupReceived = group.receivedCount > 0;
                const totalHoursLabel = Math.round(group.totalHours * 10) / 10;

                return (
                  <div key={group.id} className="bg-white">
                    {/* Accordion Header Row */}
                    <div
                      role="button"
                      tabIndex={0}
                      aria-expanded={isExpanded}
                      onClick={() => toggleGroupExpanded(group.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          toggleGroupExpanded(group.id);
                        }
                      }}
                      className={`px-3.5 py-3.5 sm:px-5 flex items-center justify-between gap-3 cursor-pointer select-none transition hover:bg-slate-50/80 ${
                        isExpanded ? 'bg-slate-50/60' : ''
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <input
                          type="checkbox"
                          checked={allGroupReceived}
                          ref={(input) => {
                            if (input) input.indeterminate = someGroupReceived && !allGroupReceived;
                          }}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) => handleToggleGroupReceived(group.shifts, e.target.checked)}
                          className="w-4 h-4 text-[#3d7a68] rounded border-slate-300 focus:ring-[#3d7a68] cursor-pointer shrink-0"
                          title={allGroupReceived ? 'Desmarcar recebidos do local' : 'Marcar todos deste local como recebidos'}
                          aria-label={`Marcar recebidos de ${group.name}`}
                        />

                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex items-center gap-2">
                            <h3 className="text-sm font-extrabold text-slate-900 truncate">
                              {group.name}
                            </h3>
                          </div>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 font-medium">
                            <span>
                              {group.shifts.length} {group.shifts.length === 1 ? 'plantão' : 'plantões'}
                            </span>
                            {totalHoursLabel > 0 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="tabular-nums">{totalHoursLabel}h</span>
                              </>
                            )}
                            <span aria-hidden="true">·</span>
                            <span className={group.incomeType === 'bruto' ? 'text-amber-700 font-semibold' : 'text-[#3d7a68] font-semibold'}>
                              {group.incomeType === 'bruto' ? 'Bruto' : group.incomeType === 'liquido' ? 'Líquido' : 'Misto'}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className={allGroupReceived ? 'text-emerald-700 font-bold' : 'text-slate-600'}>
                              {group.receivedCount}/{group.shifts.length} recebidos
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                        <span className="font-display font-extrabold text-xs sm:text-sm text-slate-900 tabular-nums">
                          {fmtBRL(group.totalValue)}
                        </span>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onAddManualShiftTrigger(group.id !== 'avulso' ? group.id : undefined);
                          }}
                          className="p-2 rounded-xl border border-slate-200 bg-white text-slate-500 hover:text-[#3d7a68] hover:border-[#3d7a68] transition cursor-pointer"
                          title={`Adicionar plantão em ${group.name}`}
                          aria-label={`Adicionar plantão em ${group.name}`}
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>

                        <ChevronDown
                          className={`w-4 h-4 text-slate-400 transition-transform duration-200 shrink-0 ${
                            isExpanded ? 'rotate-180 text-[#3d7a68]' : ''
                          }`}
                        />
                      </div>
                    </div>

                    {/* Expanded Shift List Below */}
                    {isExpanded && (
                      <div className="border-t border-slate-100 bg-slate-50/40 divide-y divide-slate-100">
                        {group.shifts.map((s) => {
                          const dateFormatted = s.startDate.split('-').reverse().join('/');
                          const localLabel = s.dutyTypeName || 'Plantão Avulso';
                          const showTitle = s.title && s.title !== localLabel;

                          return (
                            <div
                              key={s.id}
                              className={`pl-9 pr-3.5 py-3 sm:pl-12 sm:pr-5 flex items-center justify-between gap-2.5 hover:bg-white/90 transition ${
                                s.received ? 'bg-emerald-50/20' : ''
                              }`}
                            >
                              <div className="flex items-start gap-2.5 min-w-0 flex-1">
                                <input
                                  type="checkbox"
                                  checked={s.received}
                                  onChange={() => onToggleReceived(s.id)}
                                  className="mt-0.5 w-4 h-4 text-[#3d7a68] rounded border-slate-300 focus:ring-[#3d7a68] cursor-pointer shrink-0"
                                  title={s.received ? 'Marcar como a receber' : 'Marcar como recebido'}
                                />

                                <div className="min-w-0 flex-1 space-y-1">
                                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                    <span className="font-display text-xs font-extrabold text-slate-800 tabular-nums">
                                      {dateFormatted}
                                    </span>
                                    <span className="text-xs font-bold text-slate-900 truncate">
                                      {showTitle ? s.title : localLabel}
                                    </span>
                                  </div>

                                  {/* Mandatory Rules & Status Inline Metadata */}
                                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500">
                                    <span className="font-semibold text-slate-700 tabular-nums">
                                      {s.displayAmount || `${s.hours}h`}
                                    </span>
                                    <span aria-hidden="true">·</span>
                                    <span className={s.incomeType === 'bruto' ? 'text-amber-700 font-semibold' : 'text-[#3d7a68] font-semibold'}>
                                      {s.incomeType === 'bruto' ? 'Bruto' : 'Líquido'}
                                    </span>
                                    <span aria-hidden="true">·</span>
                                    <span className={s.isWeekend ? 'text-purple-700 font-semibold' : 'text-slate-600'}>
                                      {s.isWeekend ? 'Fim de semana' : 'Semana'}
                                    </span>
                                    <span aria-hidden="true">·</span>
                                    <span
                                      className={`font-bold inline-flex items-center gap-1 ${
                                        s.received ? 'text-[#3d7a68]' : 'text-amber-700'
                                      }`}
                                    >
                                      {s.received ? (
                                        <>
                                          <CheckCircle2 className="w-3 h-3" /> Recebido
                                        </>
                                      ) : (
                                        'A receber'
                                      )}
                                    </span>

                                    {s.isPackageExtra && (
                                      <>
                                        <span aria-hidden="true">·</span>
                                        <span className="font-semibold text-sky-700">Incluso no pacote</span>
                                      </>
                                    )}
                                    {s.noRule && (
                                      <>
                                        <span aria-hidden="true">·</span>
                                        <span className="font-semibold text-red-600">Sem regra de valor</span>
                                      </>
                                    )}
                                    {s.anomaly && (
                                      <>
                                        <span aria-hidden="true">·</span>
                                        <span className="font-semibold text-red-600 inline-flex items-center gap-0.5">
                                          <AlertTriangle className="w-3 h-3" /> Verificar horas
                                        </span>
                                      </>
                                    )}
                                    {s.crossesBoundary && (
                                      <>
                                        <span aria-hidden="true">·</span>
                                        <span className="font-semibold text-amber-700 inline-flex items-center gap-0.5">
                                          <AlertTriangle className="w-3 h-3" /> Cruza limite
                                        </span>
                                      </>
                                    )}
                                    {s.budgetMonthKey && s.budgetMonthKey !== s.paymentMonthKey && (
                                      <>
                                        <span aria-hidden="true">·</span>
                                        <span className="font-bold text-emerald-700">
                                          Orç: {s.budgetMonthKey.split('-').reverse().join('/')}
                                        </span>
                                      </>
                                    )}
                                  </div>
                                </div>
                              </div>

                              {/* Right: Value + Pencil Edit + Delete */}
                              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                                <span className="font-display font-extrabold text-xs sm:text-sm text-slate-900 tabular-nums">
                                  {fmtBRL(s.value)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => openEditShift(s)}
                                  className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:text-[#3d7a68] hover:border-[#3d7a68] active:scale-95 transition cursor-pointer"
                                  title="Editar plantão"
                                  aria-label="Editar plantão"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onIgnoreShift(s.id)}
                                  className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 transition cursor-pointer"
                                  title="Remover plantão"
                                  aria-label="Remover plantão"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="py-12 px-4 text-center space-y-3">
              <p className="text-xs font-semibold text-slate-500">
                Nenhum plantão encontrado para este mês ou filtro selecionado.
              </p>
              <button
                type="button"
                onClick={() => onAddManualShiftTrigger(locationFilter !== 'all' ? locationFilter : undefined)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#3d7a68] hover:bg-[#346959] text-white rounded-xl text-xs font-bold transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Adicionar plantão</span>
              </button>
            </div>
          )}
        </section>
      )}

      {/* GUIA 2: ESTATÍSTICAS E GRÁFICOS */}
      {subTab === 'estatisticas' && (
        <div className="space-y-4" id="historico-estatisticas-section">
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
              <p className="text-[10px] text-amber-800/80">
                {investmentSuggestionPercentage}% da renda real disponível
              </p>
            </div>
          </section>

          {/* Financial Trends Chart Section */}
          <section className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-2xs space-y-4" id="trend-chart-section">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-display text-sm sm:text-base font-extrabold text-slate-900">Tendência & Saúde Financeira</h3>
                <p className="text-[11px] text-slate-500">Evolução histórica de receitas, despesas e taxa de poupança.</p>
              </div>

              <div className="grid grid-cols-3 sm:flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200/60">
                <button
                  type="button"
                  onClick={() => setChartView('completo')}
                  className={`px-2.5 py-1.5 rounded-lg text-[10px] font-bold transition cursor-pointer ${
                    chartView === 'completo' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Geral
                </button>
                <button
                  type="button"
                  onClick={() => setChartView('receitas')}
                  className={`px-2.5 py-1.5 rounded-lg text-[10px] font-bold transition cursor-pointer ${
                    chartView === 'receitas' ? 'bg-white text-[#3d7a68] shadow-2xs' : 'text-slate-500 hover:text-[#3d7a68]'
                  }`}
                >
                  Renda
                </button>
                <button
                  type="button"
                  onClick={() => setChartView('savings_rate')}
                  className={`px-2.5 py-1.5 rounded-lg text-[10px] font-bold transition cursor-pointer ${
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
                    <span className="text-xs sm:text-sm font-black text-[#3d7a68] tabular-nums">{fmtBRL(avgReceita)}</span>
                  </div>
                  <div>
                    <span className="text-[9px] font-bold text-slate-400 uppercase block">Média Gastos</span>
                    <span className="text-xs sm:text-sm font-black text-rose-600 tabular-nums">{fmtBRL(avgGasto)}</span>
                  </div>
                  <div>
                    <span className="text-[9px] font-bold text-slate-400 uppercase block">Poupança</span>
                    <span className="text-xs sm:text-sm font-black text-indigo-600 tabular-nums">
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
                        <linearGradient id="colorReceitasHist" x1="0" y1="0" x2="0" y2="1">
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
                      <Area type="monotone" dataKey="Receitas" stroke="#3d7a68" strokeWidth={2.5} fillOpacity={1} fill="url(#colorReceitasHist)" name="Renda sem impostos" />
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
                        <linearGradient id="colorSavingsHist" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.35} />
                          <stop offset="95%" stopColor="#4f46e5" stopOpacity={0.0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                      <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} tickLine={false} />
                      <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} unit="%" domain={[0, 100]} />
                      <ChartTooltip content={<CustomTooltip isPrivacyActive={isPrivacyActive} />} />
                      <Legend verticalAlign="bottom" height={32} wrapperStyle={{ fontSize: '11px' }} />
                      <Area type="monotone" dataKey="Taxa de poupança (%)" stroke="#4f46e5" strokeWidth={2.5} fillOpacity={1} fill="url(#colorSavingsHist)" unit="%" />
                    </AreaChart>
                  )}
                </ResponsiveContainer>
              </div>

              {/* Expenses by Category Pie */}
              <div className="space-y-2.5 border-t md:border-t-0 md:border-l border-slate-100 pt-4 md:pt-0 md:pl-5">
                <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider">Gastos do mês por categoria</h4>
                {expensesPieData.length > 0 ? (
                  <div className="flex items-center gap-4 h-[210px]">
                    <div className="h-[170px] w-[45%] max-w-[140px] shrink-0">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie data={expensesPieData} cx="50%" cy="50%" innerRadius={32} outerRadius={52} paddingAngle={2} dataKey="value">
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

          {/* Hours Averages & Breakdown by Location */}
          <section className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-2xs space-y-4" id="hours-trends-analytics-section">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#3d7a68]" />
                <h3 className="font-display text-sm sm:text-base font-extrabold text-slate-900">
                  Média de Horas & Distribuição por Local
                </h3>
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
                <span className="text-sm font-extrabold text-[#3d7a68]">{monthlyAvgHours}h / mês</span>
              </div>
              <div>
                <span className="text-[9px] font-bold text-slate-400 uppercase block">Média Semanal</span>
                <span className="text-sm font-extrabold text-indigo-600">{weeklyAvgHours}h / sem</span>
              </div>
              <div>
                <span className="text-[9px] font-bold text-slate-400 uppercase block">Total ({hoursScope === 'month' ? 'Mês' : 'Geral'})</span>
                <span className="text-sm font-extrabold text-slate-800">{totalScopeHours}h</span>
              </div>
              <div>
                <span className="text-[9px] font-bold text-slate-400 uppercase block">Locais Ativos</span>
                <span className="text-sm font-extrabold text-amber-600">{hoursPieData.length} locais</span>
              </div>
            </div>

            {hoursPieData.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                <div className="h-[190px] w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={hoursPieData} cx="50%" cy="50%" innerRadius={36} outerRadius={68} paddingAngle={3} dataKey="value">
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

                <div className="max-h-[190px] overflow-y-auto space-y-1.5 pr-1">
                  {hoursPieData.map((item, idx) => (
                    <div key={item.name} className="flex items-center justify-between p-2 rounded-xl border border-slate-100 bg-slate-50/40 text-xs">
                      <div className="flex items-center gap-2 truncate">
                        <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }} />
                        <span className="font-bold text-slate-800 truncate">{item.name}</span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-display font-bold text-slate-700 tabular-nums">{item.value}h</span>
                        <span className="text-[10px] font-extrabold bg-[#e7f1ee] text-[#3d7a68] px-2 py-0.5 rounded-full">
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

          {/* Google Calendar Diagnostics Accordion */}
          {isCalendarMode && (
            <details
              className="group bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-2xs"
              open={isDiagOpen}
              onToggle={(e: any) => setIsDiagOpen(e.target.open)}
              id="diagnostics-details"
            >
              <summary className="flex items-center justify-between p-4 font-display font-bold text-xs sm:text-sm text-slate-700 cursor-pointer list-none select-none hover:bg-slate-50/50">
                <span>Diagnóstico da Agenda Google (eventos reconhecidos)</span>
                <HelpCircle className="w-4 h-4 text-slate-400 group-open:text-[#3d7a68] transition" />
              </summary>
              <div className="p-4 border-t border-slate-100 text-xs text-slate-500 space-y-3">
                <p>
                  Compare os títulos da agenda com as palavras-chave configuradas em <strong>Regras</strong>.
                </p>
                <div className="overflow-x-auto max-h-[260px] border border-slate-100 rounded-xl">
                  <table className="w-full text-left border-collapse text-xs min-w-[460px]">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-100 text-slate-400 font-bold uppercase text-[9px] tracking-wider">
                        <th className="py-2 px-3">Título na agenda</th>
                        <th className="py-2 px-3">Data</th>
                        <th className="py-2 px-3">Resultado</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50 text-slate-600">
                      {rawEvents
                        .filter((ev) => ev.start && (ev.start.dateTime || ev.start.date))
                        .slice(0, 50)
                        .map((ev) => {
                          const match = matchDutyType(ev, dutyTypes);
                          return (
                            <tr key={ev.id}>
                              <td className="py-2 px-3 font-medium text-slate-800">{ev.summary || '(sem título)'}</td>
                              <td className="py-2 px-3">
                                {ev.start.dateTime
                                  ? ev.start.dateTime.split('T')[0].split('-').reverse().join('/')
                                  : ev.start.date?.split('-').reverse().join('/')}
                              </td>
                              <td className="py-2 px-3">
                                {match ? (
                                  <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#e7f1ee] text-[#3d7a68]">
                                    {match.name}
                                  </span>
                                ) : (
                                  <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-600">
                                    Sem palavra-chave
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>
              </div>
            </details>
          )}
        </div>
      )}

      {/* BOTTOM SHEET: EDITAR PLANTÃO */}
      {editingShift && (
        <div
          className="fixed inset-0 bg-slate-900/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 z-50"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingShift(null);
          }}
        >
          <div className="bg-white rounded-t-3xl sm:rounded-2xl border-t sm:border border-slate-200 shadow-2xl max-w-md w-full overflow-hidden max-h-[92vh] flex flex-col">
            <div className="sm:hidden flex justify-center pt-2.5 pb-1 bg-slate-50/70">
              <span className="w-10 h-1 rounded-full bg-slate-300" />
            </div>

            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100 bg-slate-50/70">
              <div>
                <h3 className="font-display font-extrabold text-sm text-slate-900">Editar plantão</h3>
                <p className="text-[11px] text-slate-500 font-semibold">
                  {editingShift.dutyTypeName} · {editingShift.startDate.split('-').reverse().join('/')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingShift(null)}
                className="p-1.5 hover:bg-slate-200/60 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-3.5 overflow-y-auto flex-1">
              {editShiftError && (
                <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
                  {editShiftError}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">Valor do Plantão (R$)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={editSValue}
                    onChange={(e) => setEditSValue(e.target.value)}
                    className="px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-[#3d7a68] w-full"
                  />
                </div>

                {editingShift.extraMode === 'package' || (editingShift.isExtra && editingShift.hours === 0 && !editingShift.quantity) ? (
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-bold text-slate-400 uppercase">Formato</label>
                    <div className="px-3 py-2 border border-amber-200 bg-amber-50/50 rounded-xl text-xs font-bold text-amber-900">
                      Pacote fechado
                    </div>
                  </div>
                ) : editingShift.extraMode === 'productivity' || (typeof editingShift.quantity === 'number' && editingShift.quantity > 0) ? (
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-bold text-slate-400 uppercase">
                      Quantidade {editingShift.unitLabel ? `(${editingShift.unitLabel})` : ''}
                    </label>
                    <input
                      type="number"
                      step="1"
                      min="1"
                      value={editSQuantity}
                      onChange={(e) => setEditSQuantity(e.target.value)}
                      className="px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-[#3d7a68] w-full"
                    />
                  </div>
                ) : (
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-bold text-slate-400 uppercase">Horas / Duração</label>
                    <input
                      type="number"
                      step="0.5"
                      value={editSHours}
                      onChange={(e) => setEditSHours(e.target.value)}
                      className="px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-[#3d7a68] w-full"
                    />
                  </div>
                )}
              </div>

              {editingShift.source === 'manual' ? (
                <div className="grid grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-bold text-slate-400 uppercase">Data Depósito</label>
                    <input
                      type="date"
                      value={editSPaymentDate}
                      onChange={(e) => setEditSPaymentDate(e.target.value)}
                      className="px-3 py-2 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-[#3d7a68] w-full font-medium"
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-bold text-emerald-700 uppercase">Mês Orçamento</label>
                    <input
                      type="month"
                      value={editSBudgetMonthKey}
                      onChange={(e) => setEditSBudgetMonthKey(e.target.value)}
                      className="px-3 py-2 border border-emerald-300 rounded-xl text-xs text-emerald-950 font-bold bg-emerald-50/40 focus:outline-[#3d7a68] w-full"
                    />
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] font-bold text-emerald-700 uppercase">Mês no Orçamento (Atribuição)</label>
                  <input
                    type="month"
                    value={editSBudgetMonthKey}
                    onChange={(e) => setEditSBudgetMonthKey(e.target.value)}
                    className="px-3 py-2 border border-emerald-300 rounded-xl text-xs text-emerald-950 font-bold bg-emerald-50/40 focus:outline-[#3d7a68] w-full"
                  />
                </div>
              )}

              <label className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50/70 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={editSReceived}
                  onChange={(e) => setEditSReceived(e.target.checked)}
                  className="w-4 h-4 text-[#3d7a68] border-slate-300 rounded focus:ring-[#3d7a68]"
                />
                <span className="text-xs font-bold text-slate-800">Status: Recebido / Pago</span>
              </label>

              {editingShift.dutyTypeId === 'avulso' || Boolean(editingShift.isExtra) || !dutyTypes.some((d) => d.id === editingShift.dutyTypeId) ? (
                <div className="p-3 bg-amber-50/70 rounded-xl border border-amber-200 text-xs text-amber-900">
                  <div className="font-bold flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                    <span>Plantão Individual / Manual</span>
                  </div>
                  <p className="text-[11px] text-amber-700 mt-1">
                    As alterações serão aplicadas somente neste plantão.
                  </p>
                </div>
              ) : (
                <div className="p-3 bg-slate-50 border border-slate-200/70 rounded-xl space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                    <Calendar className="w-4 h-4 text-[#3d7a68]" />
                    <span>Onde aplicar o novo valor?</span>
                  </div>

                  <div className="space-y-1.5">
                    <label className={`flex items-start gap-2 p-2.5 rounded-lg border text-xs cursor-pointer transition ${editSScope === 'single' ? 'bg-emerald-50/60 border-[#3d7a68] font-semibold' : 'bg-white border-slate-200 text-slate-700'}`}>
                      <input
                        type="radio"
                        name="editSScopeHist"
                        checked={editSScope === 'single'}
                        onChange={() => setEditSScope('single')}
                        className="mt-0.5 text-[#3d7a68]"
                      />
                      <span>Apenas neste plantão ({editingShift.startDate.split('-').reverse().join('/')})</span>
                    </label>

                    <label className={`flex items-start gap-2 p-2.5 rounded-lg border text-xs cursor-pointer transition ${editSScope === 'this_month' ? 'bg-emerald-50/60 border-[#3d7a68] font-semibold' : 'bg-white border-slate-200 text-slate-700'}`}>
                      <input
                        type="radio"
                        name="editSScopeHist"
                        checked={editSScope === 'this_month'}
                        onChange={() => setEditSScope('this_month')}
                        className="mt-0.5 text-[#3d7a68]"
                      />
                      <span>Apenas neste mês ({selectedMonth.split('-').reverse().join('/')})</span>
                    </label>

                    <label className={`flex items-start gap-2 p-2.5 rounded-lg border text-xs cursor-pointer transition ${editSScope === 'from_month' ? 'bg-emerald-50/60 border-[#3d7a68] font-semibold' : 'bg-white border-slate-200 text-slate-700'}`}>
                      <input
                        type="radio"
                        name="editSScopeHist"
                        checked={editSScope === 'from_month'}
                        onChange={() => setEditSScope('from_month')}
                        className="mt-0.5 text-[#3d7a68]"
                      />
                      <div className="flex-1 flex items-center justify-between gap-2">
                        <span>A partir deste mês em diante</span>
                        {editSScope === 'from_month' && (
                          <input
                            type="month"
                            value={editSEffectiveMonth}
                            onChange={(e) => setEditSEffectiveMonth(e.target.value)}
                            className="px-2 py-0.5 border border-emerald-300 rounded text-xs bg-white text-slate-900 font-bold"
                          />
                        )}
                      </div>
                    </label>

                    <label className={`flex items-start gap-2 p-2.5 rounded-lg border text-xs cursor-pointer transition ${editSScope === 'all' ? 'bg-emerald-50/60 border-[#3d7a68] font-semibold' : 'bg-white border-slate-200 text-slate-700'}`}>
                      <input
                        type="radio"
                        name="editSScopeHist"
                        checked={editSScope === 'all'}
                        onChange={() => setEditSScope('all')}
                        className="mt-0.5 text-[#3d7a68]"
                      />
                      <span>Em todos os plantões deste hospital</span>
                    </label>
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 px-5 pt-3 pb-[calc(0.9rem+env(safe-area-inset-bottom))] sm:py-3 border-t border-slate-100 bg-slate-50">
              <button
                type="button"
                onClick={() => setEditingShift(null)}
                className="px-3.5 py-2 border border-slate-200 text-slate-600 font-bold hover:bg-slate-100 rounded-xl text-xs cursor-pointer transition"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSaveEditShift}
                className="px-4 py-2 bg-[#3d7a68] hover:bg-[#346959] text-white font-bold rounded-xl text-xs cursor-pointer transition"
              >
                Salvar Alterações
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
