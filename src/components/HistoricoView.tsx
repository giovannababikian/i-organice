import { useState, useMemo } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  AlertTriangle,
  FileSpreadsheet,
  CheckCircle2,
  HelpCircle,
  Sparkles,
  Calendar,
  Pencil,
  Trash2,
  Plus,
  X,
} from 'lucide-react';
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
  isGastoPaid,
} from '@/src/lib/calculationsHelper';
import { matchDutyType } from '@/src/lib/calculations';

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
  const [locationFilter, setLocationFilter] = useState<string>('all');
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});
  const [isResumoDetailsOpen, setIsResumoDetailsOpen] = useState(false);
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

  const monthShifts = useMemo(() => {
    return shifts
      .filter((s) => (s.budgetMonthKey || s.paymentMonthKey) === selectedMonth)
      .sort((a, b) => (a.startDate < b.startDate ? -1 : 1));
  }, [shifts, selectedMonth]);

  const receivedValue = useMemo(
    () => monthShifts.filter((s) => s.received).reduce((acc, s) => acc + s.value, 0),
    [monthShifts]
  );
  const saldoAtual = receivedValue - paidExpensesTotal;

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

  return (
    <div className="space-y-4" id="historico-view">
      {/* Top Month Navigation */}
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

      {/* Minimalist Monthly Summary & Balances */}
      <section className="bg-white border border-slate-200/80 rounded-2xl shadow-2xs overflow-hidden" id="pagamentos-resumo-card">
        <div className="px-4 py-2.5 border-b border-slate-100 flex items-baseline justify-between gap-2">
          <h2 className="font-display text-xs sm:text-sm font-extrabold text-slate-900">
            Resumo de {labelForMonth(selectedMonth)}
          </h2>
          <span className="text-[11px] font-semibold text-slate-400 tabular-nums">
            Investir ({investmentSuggestionPercentage}%):{' '}
            <strong className="font-display text-amber-700 font-bold">{fmtBRL(suggestedInvest)}</strong>
          </span>
        </div>

        {/* 4 Core Balances */}
        <div className="grid grid-cols-2 sm:grid-cols-4">
          <div className="px-4 py-3 border-r border-b sm:border-b-0 border-slate-100" title="Renda total antes de impostos (bruta + líquida)">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Renda bruta</span>
            <p className="font-display text-sm sm:text-base font-extrabold text-slate-900 tabular-nums mt-0.5">
              {fmtBRL(totalIncome)}
            </p>
          </div>
          <div className="px-4 py-3 border-b sm:border-b-0 sm:border-r border-slate-100" title="Renda total após reserva de imposto">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Renda real</span>
            <p className="font-display text-sm sm:text-base font-extrabold text-[#3d7a68] tabular-nums mt-0.5">
              {fmtBRL(rendaReal)}
            </p>
          </div>
          <div className="px-4 py-3 border-r border-slate-100" title="Renda bruta − Gastos totais">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Saldo bruto</span>
            <p className={`font-display text-sm sm:text-base font-extrabold tabular-nums mt-0.5 ${balanceSemImpostos >= 0 ? 'text-[#3d7a68]' : 'text-rose-600'}`}>
              {fmtBRL(balanceSemImpostos)}
            </p>
          </div>
          <div className="px-4 py-3" title="Renda real − Gastos totais">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Saldo real</span>
            <p className={`font-display text-sm sm:text-base font-extrabold tabular-nums mt-0.5 ${balanceReal >= 0 ? 'text-[#3d7a68]' : 'text-rose-600'}`}>
              {fmtBRL(balanceReal)}
            </p>
          </div>
        </div>

        {/* Collapsible Detalhes Dropdown */}
        <div className="border-t border-slate-100">
          <button
            type="button"
            onClick={() => setIsResumoDetailsOpen((prev) => !prev)}
            aria-expanded={isResumoDetailsOpen}
            className="w-full px-4 py-2 flex items-center justify-between text-[11px] font-bold text-slate-500 hover:text-slate-800 hover:bg-slate-50/60 transition cursor-pointer"
          >
            <span>Detalhes</span>
            <ChevronDown
              className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${
                isResumoDetailsOpen ? 'rotate-180 text-[#3d7a68]' : ''
              }`}
            />
          </button>

          {isResumoDetailsOpen && (
            <div className="border-t border-slate-100 bg-slate-50/40 px-4 py-2.5 grid grid-cols-2 sm:grid-cols-3 gap-x-5 gap-y-2 text-[11px]">
              <div className="flex items-center justify-between sm:block">
                <span className="text-slate-400 block">Parcela bruta</span>
                <span className="font-display font-bold text-slate-700 tabular-nums">{fmtBRL(brutaIncome)}</span>
              </div>
              <div className="flex items-center justify-between sm:block">
                <span className="text-slate-400 block">Parcela líquida</span>
                <span className="font-display font-bold text-slate-700 tabular-nums">{fmtBRL(liquidaIncome)}</span>
              </div>
              <div className="flex items-center justify-between sm:block">
                <span className="text-slate-400 block">Imposto ({taxPercentage}%)</span>
                <span className="font-display font-bold text-amber-700 tabular-nums">- {fmtBRL(taxAmount)}</span>
              </div>
              <div className="flex items-center justify-between sm:block">
                <span className="text-slate-400 block">Recebido</span>
                <span className="font-display font-bold text-[#3d7a68] tabular-nums">{fmtBRL(receivedValue)}</span>
              </div>
              <div className="flex items-center justify-between sm:block">
                <span className="text-slate-400 block">Saldo atual (rec. − pago)</span>
                <span className={`font-display font-bold tabular-nums ${saldoAtual >= 0 ? 'text-[#3d7a68]' : 'text-rose-600'}`}>
                  {fmtBRL(saldoAtual)}
                </span>
              </div>
              <div className="col-span-2 sm:col-span-1 flex items-center justify-between sm:block pt-1 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                <span className="text-slate-400 block">Gastos (pago / pend.)</span>
                <span className="font-display font-bold text-slate-700 tabular-nums">
                  {fmtBRL(paidExpensesTotal)} / <span className="text-amber-700">{fmtBRL(pendingExpensesTotal)}</span>
                </span>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* PLANTÕES LISTAGEM */}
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
