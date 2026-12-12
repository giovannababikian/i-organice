import React, { useState, useMemo } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  Clock,
  MapPin,
  Plus,
  CheckCircle2,
  AlertCircle,
  Search,
  Filter,
  DollarSign,
  Eye,
  EyeOff,
  MoreHorizontal,
  X,
  ExternalLink,
  ChevronDown,
  Sparkles,
  Building2,
} from 'lucide-react';
import { Shift, CalendarEvent, DutyType, Override } from '@/src/types';
import { fmtBRL } from '@/src/lib/calculationsHelper';
import {
  PieChart,
  Pie,
  Cell,
  Tooltip as ChartTooltip,
  ResponsiveContainer,
} from 'recharts';

interface CalendarViewProps {
  shifts: Shift[];
  rawEvents: CalendarEvent[];
  dutyTypes: DutyType[];
  overrides: Record<string, Override>;
  isPrivacyActive: boolean;
  weekStartDay?: 'sunday' | 'monday';
  onToggleReceived: (shiftId: string) => void;
  onIgnoreShift: (eventId: string) => void;
  onUpdateShift: (eventId: string, patch: Partial<Override>, isSingleOnly?: boolean) => void;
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
  onAddManualShiftTrigger: (dutyTypeId?: string, defaultDate?: string) => void;
  isCalendarMode?: boolean;
}

type ViewMode = 'month' | 'week' | 'day' | 'agenda';

const DUTY_COLORS = [
  { bg: 'bg-emerald-100 text-emerald-800 border-emerald-300', badge: 'bg-emerald-500', hex: '#10b981', darkText: 'text-emerald-700' },
  { bg: 'bg-teal-100 text-teal-800 border-teal-300', badge: 'bg-teal-500', hex: '#14b8a6', darkText: 'text-teal-700' },
  { bg: 'bg-indigo-100 text-indigo-800 border-indigo-300', badge: 'bg-indigo-500', hex: '#6366f1', darkText: 'text-indigo-700' },
  { bg: 'bg-amber-100 text-amber-800 border-amber-300', badge: 'bg-amber-500', hex: '#f59e0b', darkText: 'text-amber-700' },
  { bg: 'bg-purple-100 text-purple-800 border-purple-300', badge: 'bg-purple-500', hex: '#8b5cf6', darkText: 'text-purple-700' },
  { bg: 'bg-rose-100 text-rose-800 border-rose-300', badge: 'bg-rose-500', hex: '#f43f5e', darkText: 'text-rose-700' },
  { bg: 'bg-cyan-100 text-cyan-800 border-cyan-300', badge: 'bg-cyan-500', hex: '#06b6d4', darkText: 'text-cyan-700' },
  { bg: 'bg-sky-100 text-sky-800 border-sky-300', badge: 'bg-sky-500', hex: '#0ea5e9', darkText: 'text-sky-700' },
];

export default function CalendarView({
  shifts,
  rawEvents,
  dutyTypes,
  overrides,
  isPrivacyActive,
  weekStartDay = 'sunday',
  onToggleReceived,
  onIgnoreShift,
  onUpdateShift,
  onUpdateShiftScope,
  onUpdateDutyTypeRule,
  onAddManualShiftTrigger,
  isCalendarMode = true,
}: CalendarViewProps) {
  const [currentDate, setCurrentDate] = useState<Date>(new Date());
  const [viewMode, setViewMode] = useState<ViewMode>('month');
  const [filterDutyTypeId, setFilterDutyTypeId] = useState<string>('all');
  const [onlyShifts, setOnlyShifts] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedShift, setSelectedShift] = useState<Shift | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null);
  const [editingValue, setEditingValue] = useState<string>('');
  const [isEditingValue, setIsEditingValue] = useState<boolean>(false);
  const [calEditError, setCalEditError] = useState<string | null>(null);
  const [editShiftScope, setEditShiftScope] = useState<'single' | 'this_month' | 'from_month' | 'all'>('single');
  const [editShiftEffectiveMonth, setEditShiftEffectiveMonth] = useState<string>('');

  const isMondayStart = weekStartDay === 'monday';
  const weekDayLabels = isMondayStart
    ? ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']
    : ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

  // Map duty types to color scheme
  const dutyTypeColorMap = useMemo(() => {
    const map: Record<string, typeof DUTY_COLORS[0]> = {
      avulso: {
        bg: 'bg-amber-100 text-amber-900 border-amber-300',
        badge: 'bg-amber-500',
        hex: '#f59e0b',
        darkText: 'text-amber-800',
      },
    };
    dutyTypes.forEach((dt, idx) => {
      map[dt.id] = DUTY_COLORS[idx % DUTY_COLORS.length];
    });
    return map;
  }, [dutyTypes]);

  // Format currency with privacy check
  const formatVal = (v: number) => {
    if (isPrivacyActive) return 'R$ ••••';
    return fmtBRL(v);
  };

  // Quick navigation handlers
  const handlePrev = () => {
    setCurrentDate((prev) => {
      const d = new Date(prev);
      if (viewMode === 'month') d.setMonth(d.getMonth() - 1);
      else if (viewMode === 'week') d.setDate(d.getDate() - 7);
      else d.setDate(d.getDate() - 1);
      return d;
    });
  };

  const handleNext = () => {
    setCurrentDate((prev) => {
      const d = new Date(prev);
      if (viewMode === 'month') d.setMonth(d.getMonth() + 1);
      else if (viewMode === 'week') d.setDate(d.getDate() + 7);
      else d.setDate(d.getDate() + 1);
      return d;
    });
  };

  const handleToday = () => {
    setCurrentDate(new Date());
  };

  // Helper date functions
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  // Filtered shifts based on search, duty type filter, and ignores
  const activeShifts = useMemo(() => {
    return shifts.filter((s) => {
      if (overrides[s.id]?.ignore) return false;
      if (filterDutyTypeId === 'avulso') {
        if (s.dutyTypeId !== 'avulso' && dutyTypes.some((d) => d.id === s.dutyTypeId)) return false;
      } else if (filterDutyTypeId !== 'all' && s.dutyTypeId !== filterDutyTypeId) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchTitle = (s.title || '').toLowerCase().includes(q);
        const matchType = (s.dutyTypeName || '').toLowerCase().includes(q);
        if (!matchTitle && !matchType) return false;
      }
      return true;
    });
  }, [shifts, overrides, filterDutyTypeId, searchQuery, dutyTypes]);

  // Non-shift raw calendar events
  const unmappedCalendarEvents = useMemo(() => {
    if (!isCalendarMode || onlyShifts) return [];
    const shiftEventIds = new Set(shifts.map((s) => s.id));
    return rawEvents.filter((ev) => {
      if (shiftEventIds.has(ev.id)) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchSum = (ev.summary || '').toLowerCase().includes(q);
        const matchLoc = (ev.location || '').toLowerCase().includes(q);
        if (!matchSum && !matchLoc) return false;
      }
      return true;
    });
  }, [rawEvents, shifts, onlyShifts, searchQuery, isCalendarMode]);

  // Title for top calendar header
  const headerTitle = useMemo(() => {
    const monthNames = [
      'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
      'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
    ];
    if (viewMode === 'month' || viewMode === 'agenda') {
      return `${monthNames[month]} de ${year}`;
    } else if (viewMode === 'week') {
      const startOfWeek = new Date(currentDate);
      const dayIdx = currentDate.getDay(); // 0 = Sun
      const diffToStart = isMondayStart ? (dayIdx === 0 ? -6 : 1 - dayIdx) : -dayIdx;
      startOfWeek.setDate(currentDate.getDate() + diffToStart);
      const endOfWeek = new Date(startOfWeek);
      endOfWeek.setDate(startOfWeek.getDate() + 6);
      return `${startOfWeek.getDate()} - ${endOfWeek.getDate()} de ${monthNames[endOfWeek.getMonth()]} ${endOfWeek.getFullYear()}`;
    } else {
      return `${currentDate.getDate()} de ${monthNames[month]} de ${year}`;
    }
  }, [currentDate, viewMode, month, year, isMondayStart]);

  // Month grid generation (35 or 42 days)
  const monthGridDays = useMemo(() => {
    const firstDayOfMonth = new Date(year, month, 1);
    let startDayOfWeek = firstDayOfMonth.getDay(); // 0 = Sunday
    if (isMondayStart) {
      startDayOfWeek = (startDayOfWeek + 6) % 7;
    }
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const days: { dateStr: string; dayNum: number; isCurrentMonth: boolean; dateObj: Date }[] = [];

    // Previous month padding
    const prevMonthLastDate = new Date(year, month, 0).getDate();
    for (let i = startDayOfWeek - 1; i >= 0; i--) {
      const d = prevMonthLastDate - i;
      const dateObj = new Date(year, month - 1, d);
      const y = dateObj.getFullYear();
      const m = String(dateObj.getMonth() + 1).padStart(2, '0');
      const dayStr = String(d).padStart(2, '0');
      days.push({
        dateStr: `${y}-${m}-${dayStr}`,
        dayNum: d,
        isCurrentMonth: false,
        dateObj,
      });
    }

    // Current month days
    for (let d = 1; d <= daysInMonth; d++) {
      const dateObj = new Date(year, month, d);
      const mStr = String(month + 1).padStart(2, '0');
      const dayStr = String(d).padStart(2, '0');
      days.push({
        dateStr: `${year}-${mStr}-${dayStr}`,
        dayNum: d,
        isCurrentMonth: true,
        dateObj,
      });
    }

    // Next month padding to fill grid to 35 or 42 cells
    const remaining = (7 - (days.length % 7)) % 7;
    for (let d = 1; d <= remaining; d++) {
      const dateObj = new Date(year, month + 1, d);
      const y = dateObj.getFullYear();
      const m = String(dateObj.getMonth() + 1).padStart(2, '0');
      const dayStr = String(d).padStart(2, '0');
      days.push({
        dateStr: `${y}-${m}-${dayStr}`,
        dayNum: d,
        isCurrentMonth: false,
        dateObj,
      });
    }

    return days;
  }, [year, month, isMondayStart]);

  // Map shifts by start date (YYYY-MM-DD)
  const shiftsByDate = useMemo(() => {
    const map: Record<string, Shift[]> = {};
    activeShifts.forEach((s) => {
      const dKey = s.startDate;
      if (!map[dKey]) map[dKey] = [];
      map[dKey].push(s);
    });
    return map;
  }, [activeShifts]);

  // Map non-shift events by start date
  const eventsByDate = useMemo(() => {
    const map: Record<string, CalendarEvent[]> = {};
    unmappedCalendarEvents.forEach((ev) => {
      let dKey = '';
      if (ev.start?.date) dKey = ev.start.date;
      else if (ev.start?.dateTime) dKey = ev.start.dateTime.slice(0, 10);
      if (dKey) {
        if (!map[dKey]) map[dKey] = [];
        map[dKey].push(ev);
      }
    });
    return map;
  }, [unmappedCalendarEvents]);

  // Hours calculations for Day, Week, Month
  const selectedDayKey = useMemo(() => {
    const y = currentDate.getFullYear();
    const m = String(currentDate.getMonth() + 1).padStart(2, '0');
    const d = String(currentDate.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }, [currentDate]);

  const totalHoursDay = useMemo(() => {
    const dayShifts = shiftsByDate[selectedDayKey] || [];
    return dayShifts.reduce((acc, s) => acc + (s.hours || 0), 0);
  }, [shiftsByDate, selectedDayKey]);

  const totalHoursWeek = useMemo(() => {
    const startOfWeek = new Date(currentDate);
    const dayIdx = currentDate.getDay(); // 0 = Sun
    const diffToStart = isMondayStart ? (dayIdx === 0 ? -6 : 1 - dayIdx) : -dayIdx;
    startOfWeek.setDate(currentDate.getDate() + diffToStart);

    let sum = 0;
    for (let i = 0; i < 7; i++) {
      const d = new Date(startOfWeek);
      d.setDate(startOfWeek.getDate() + i);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const dayStr = String(d.getDate()).padStart(2, '0');
      const dateKey = `${y}-${m}-${dayStr}`;
      const dayShifts = shiftsByDate[dateKey] || [];
      sum += dayShifts.reduce((acc, s) => acc + (s.hours || 0), 0);
    }
    return sum;
  }, [currentDate, isMondayStart, shiftsByDate]);

  // Metrics for current visible view / month (payment month)
  const currentMonthKey = `${year}-${String(month + 1).padStart(2, '0')}`;
  const monthShifts = useMemo(() => {
    return activeShifts.filter((s) => (s.budgetMonthKey || s.paymentMonthKey) === currentMonthKey);
  }, [activeShifts, currentMonthKey]);

  const totalShiftsCount = monthShifts.length;
  const totalHoursMonth = useMemo(() => {
    return monthShifts.reduce((acc, s) => acc + (s.hours || 0), 0);
  }, [monthShifts]);
  const totalGrossValue = useMemo(() => {
    return monthShifts.reduce((acc, s) => acc + (s.value || 0), 0);
  }, [monthShifts]);
  const totalReceivedValue = useMemo(() => {
    return monthShifts.filter((s) => s.received).reduce((acc, s) => acc + (s.value || 0), 0);
  }, [monthShifts]);
  const totalPendingValue = totalGrossValue - totalReceivedValue;

  // Colors for Hours Pie Chart
  const PIE_COLORS = [
    '#3d7a68', // Verde principal
    '#3b82f6', // Azul
    '#f59e0b', // Amber
    '#8b5cf6', // Roxo
    '#ec4899', // Rosa
    '#06b6d4', // Ciano
    '#10b981', // Esmeralda
    '#f97316', // Laranja
  ];

  const [hoursScope, setHoursScope] = useState<'month' | 'all'>('month');

  const hoursShifts = useMemo(() => {
    if (hoursScope === 'month') {
      return activeShifts.filter((s) => s.startDate.startsWith(currentMonthKey));
    }
    return activeShifts;
  }, [activeShifts, hoursScope, currentMonthKey]);

  // Unique active months count
  const uniqueMonthsCount = useMemo(() => {
    const monthsSet = new Set(activeShifts.map((s) => s.startDate.slice(0, 7)));
    return Math.max(1, monthsSet.size);
  }, [activeShifts]);

  // Overall total hours across all months
  const totalHoursAllShifts = useMemo(() => {
    return activeShifts.reduce((acc, s) => acc + (s.hours || 0), 0);
  }, [activeShifts]);

  // Averages calculation
  const monthlyAvgHours = Math.round((totalHoursAllShifts / uniqueMonthsCount) * 10) / 10;
  const weeklyAvgHours = Math.round((monthlyAvgHours / 4.33) * 10) / 10;

  // Pie chart dataset grouped by duty location / dutyType
  const hoursByLocationData = useMemo(() => {
    const map: Record<string, { name: string; hours: number }> = {};

    hoursShifts.forEach((s) => {
      const dt = dutyTypes.find((d) => d.id === s.dutyTypeId);
      const name = dt ? dt.name : (s.title || 'Outros');

      if (!map[name]) {
        map[name] = { name, hours: 0 };
      }
      map[name].hours += (s.hours || 0);
    });

    const totalScopeHours = hoursShifts.reduce((acc, s) => acc + (s.hours || 0), 0);

    return Object.values(map)
      .map((item) => ({
        ...item,
        value: Math.round(item.hours * 10) / 10,
        percentage: totalScopeHours > 0 ? Math.round((item.hours / totalScopeHours) * 1000) / 10 : 0,
      }))
      .filter((item) => item.value > 0)
      .sort((a, b) => b.value - a.value);
  }, [hoursShifts, dutyTypes]);

  const todayDate = new Date();
  const todayStr = `${todayDate.getFullYear()}-${String(todayDate.getMonth() + 1).padStart(2, '0')}-${String(todayDate.getDate()).padStart(2, '0')}`;

  return (
    <div className="space-y-4" id="google-calendar-applet-view">
      {/* Top Monthly & Daily/Weekly Metrics Bar */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 p-4 bg-white/90 backdrop-blur-md border border-slate-200/80 rounded-2xl shadow-2xs">
        <div className="p-3 rounded-xl bg-slate-50/80 border border-slate-150/80 space-y-1">
          <p className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">Plantões no Mês</p>
          <p className="text-lg font-black text-slate-800">{totalShiftsCount} <span className="text-xs font-bold text-slate-500">plantões</span></p>
        </div>
        <div className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-100/80 space-y-1">
          <p className="text-[10px] font-extrabold text-[#326455] uppercase tracking-wider">Horas Trabalhadas</p>
          <p className="text-lg font-black text-[#3d7a68]">
            {Math.round(totalHoursMonth * 10) / 10}h <span className="text-xs font-semibold text-[#326455]/70">(Mês)</span>
          </p>
        </div>
        <div className="p-3 rounded-xl bg-slate-50/80 border border-slate-150/80 space-y-1">
          <p className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">Faturamento Previsto</p>
          <p className="text-lg font-black text-slate-900">{formatVal(totalGrossValue)}</p>
        </div>
        <div className="p-3 rounded-xl bg-emerald-50/80 border border-emerald-200/60 space-y-1">
          <p className="text-[10px] font-extrabold text-emerald-700 uppercase tracking-wider">Valores Recebidos</p>
          <p className="text-lg font-black text-emerald-600">{formatVal(totalReceivedValue)}</p>
        </div>
        <div className="col-span-2 md:col-span-1 p-3 rounded-xl bg-amber-50/80 border border-amber-200/60 space-y-1">
          <p className="text-[10px] font-extrabold text-amber-800 uppercase tracking-wider">A Receber / Pendente</p>
          <p className="text-lg font-black text-amber-600">{formatVal(totalPendingValue)}</p>
        </div>
      </div>

      {/* Main Calendar Controls & Navigation Header */}
      <div className="bg-white border border-gray-100 rounded-2xl shadow-xs p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Left: Date Title & Nav Arrows */}
          <div className="flex items-center gap-3">
            <button
              onClick={handleToday}
              className="px-3 py-1.5 border border-gray-200 rounded-xl text-xs font-bold text-gray-700 hover:text-[#3d7a68] hover:border-[#3d7a68] bg-white shadow-2xs active:scale-95 transition cursor-pointer"
            >
              Hoje
            </button>
            <div className="flex items-center gap-1">
              <button
                onClick={handlePrev}
                className="p-1.5 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 active:scale-95 transition cursor-pointer"
                title="Anterior"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={handleNext}
                className="p-1.5 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 active:scale-95 transition cursor-pointer"
                title="Próximo"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
            <h2 className="font-display text-lg font-extrabold text-gray-900 tracking-tight">
              {headerTitle}
            </h2>
          </div>

          {/* Right: View Selector & Create Button */}
          <div className="flex flex-wrap items-center gap-2">
            {/* View Mode Pills */}
            <div className="flex items-center p-1 bg-gray-100 rounded-xl border border-gray-200/60">
              <button
                onClick={() => setViewMode('month')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                  viewMode === 'month' ? 'bg-white text-slate-900 shadow-2xs' : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                Mês
              </button>
              <button
                onClick={() => setViewMode('week')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                  viewMode === 'week' ? 'bg-white text-slate-900 shadow-2xs' : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                Semana
              </button>
              <button
                onClick={() => setViewMode('day')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                  viewMode === 'day' ? 'bg-white text-slate-900 shadow-2xs' : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                Dia
              </button>
              <button
                onClick={() => setViewMode('agenda')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                  viewMode === 'agenda' ? 'bg-white text-slate-900 shadow-2xs' : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                Lista / Agenda
              </button>
            </div>

            {/* New Manual Shift Button */}
            <button
              onClick={() => onAddManualShiftTrigger()}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-[#3d7a68] hover:bg-[#326455] text-white rounded-xl text-xs font-bold shadow-xs active:scale-95 transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>+ Novo Plantão</span>
            </button>
          </div>
        </div>

        {/* Search & Filter Strip */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-2.5 pt-2 border-t border-gray-100 text-xs">
          <div className="flex items-center gap-2 w-full sm:w-auto">
            {/* Search Input */}
            <div className="relative flex-1 sm:w-60">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Buscar por hospital ou título..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 border border-gray-200 rounded-xl bg-gray-50/50 text-gray-800 placeholder-gray-400 text-xs focus:bg-white focus:outline-none focus:border-[#3d7a68] transition"
              />
            </div>

            {/* Filter by Duty Type */}
            <select
              value={filterDutyTypeId}
              onChange={(e) => setFilterDutyTypeId(e.target.value)}
              className="px-2.5 py-1.5 border border-gray-200 rounded-xl bg-white text-gray-700 text-xs font-medium cursor-pointer focus:outline-none focus:border-[#3d7a68]"
            >
              <option value="all">Todos os tipos de plantão</option>
              <option value="avulso">Plantões Avulsos (Sem Grupo)</option>
              {dutyTypes.map((dt) => (
                <option key={dt.id} value={dt.id}>
                  {dt.name}
                </option>
              ))}
            </select>
          </div>

          {/* Toggle showing only shifts or all calendar events */}
          {isCalendarMode && (
            <div className="flex items-center gap-2 self-start sm:self-auto">
              <label className="flex items-center gap-2 cursor-pointer text-gray-600 select-none">
                <input
                  type="checkbox"
                  checked={!onlyShifts}
                  onChange={(e) => setOnlyShifts(!e.target.checked)}
                  className="rounded border-gray-300 text-[#3d7a68] focus:ring-[#3d7a68] w-3.5 h-3.5 cursor-pointer"
                />
                <span>Mostrar outros eventos da agenda</span>
              </label>
            </div>
          )}
        </div>
      </div>

      {/* VIEW RENDER: MONTH VIEW */}
      {viewMode === 'month' && (
        <div className="bg-white border border-gray-100 rounded-2xl shadow-xs overflow-hidden">
          {/* Weekday headers */}
          <div className="grid grid-cols-7 border-b border-gray-100 bg-gray-50/70 text-center font-bold text-xs text-gray-500 py-2.5">
            {weekDayLabels.map((lbl) => (
              <div key={lbl}>{lbl}</div>
            ))}
          </div>

          {/* Grid cells */}
          <div className="grid grid-cols-7 auto-rows-fr divide-x divide-y divide-gray-100">
            {monthGridDays.map((dayObj) => {
              const dayShifts = shiftsByDate[dayObj.dateStr] || [];
              const dayEvents = eventsByDate[dayObj.dateStr] || [];
              const isToday = dayObj.dateStr === todayStr;

              // Total hours for day
              const dayTotalHours = dayShifts.reduce((a, b) => a + (b.hours || 0), 0);
              const dayTotalValue = dayShifts.reduce((a, b) => a + (b.value || 0), 0);

              return (
                <div
                  key={dayObj.dateStr}
                  className={`min-h-[110px] p-1.5 flex flex-col transition ${
                    !dayObj.isCurrentMonth ? 'bg-gray-50/40 opacity-50' : 'bg-white'
                  }`}
                >
                  {/* Day cell top bar */}
                  <div className="flex items-center justify-between mb-1 px-1">
                    <span
                      className={`text-xs font-bold w-6 h-6 flex items-center justify-center rounded-full ${
                        isToday
                          ? 'bg-[#3d7a68] text-white shadow-2xs font-black'
                          : 'text-gray-700'
                      }`}
                    >
                      {dayObj.dayNum}
                    </span>

                    {/* Day total summary indicator */}
                    {dayShifts.length > 0 && (
                      <span className="text-[10px] font-extrabold text-[#3d7a68] bg-emerald-50 border border-emerald-100 px-1.5 py-0.5 rounded-md" title={`Total: ${dayTotalHours}h (${formatVal(dayTotalValue)})`}>
                        {dayTotalHours}h
                      </span>
                    )}
                  </div>

                  {/* Day items list */}
                  <div className="space-y-1 flex-1 overflow-y-auto max-h-[130px] scrollbar-thin pr-0.5">
                    {/* Render Shifts */}
                    {dayShifts.map((s) => {
                      const dtColor = dutyTypeColorMap[s.dutyTypeId] || DUTY_COLORS[0];
                      const timeStr = s.displayAmount || `${s.hours}h`;

                      return (
                        <div
                          key={s.id}
                          onClick={() => {
                            setSelectedShift(s);
                            setSelectedEvent(null);
                          }}
                          className={`p-1.5 rounded-lg border text-[11px] leading-tight cursor-pointer transition hover:shadow-xs active:scale-[0.98] ${
                            s.received
                              ? 'bg-emerald-50/80 border-emerald-200 text-emerald-950'
                              : `${dtColor.bg}`
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1 font-bold truncate">
                            <span className="truncate">{s.title || s.dutyTypeName}</span>
                            <span className="text-[10px] opacity-80 shrink-0 font-mono">
                              {timeStr}
                            </span>
                          </div>

                          <div className="flex items-center justify-between gap-1 mt-0.5 text-[10px]">
                            <span className="font-extrabold opacity-90">
                              {formatVal(s.value)}
                            </span>
                            {s.received ? (
                              <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" title="Recebido" />
                            ) : (
                              <Clock className="w-3 h-3 text-amber-600 shrink-0" title="Pendente" />
                            )}
                          </div>
                        </div>
                      );
                    })}

                    {/* Render Non-shift Calendar Events */}
                    {!onlyShifts &&
                      dayEvents.map((ev) => (
                        <div
                          key={ev.id}
                          onClick={() => {
                            setSelectedEvent(ev);
                            setSelectedShift(null);
                          }}
                          className="p-1 rounded-lg bg-slate-100 border border-slate-200 text-slate-700 text-[10px] font-medium truncate cursor-pointer hover:bg-slate-200 transition"
                          title={ev.summary}
                        >
                          📅 {ev.summary}
                        </div>
                      ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* VIEW RENDER: WEEK VIEW */}
      {viewMode === 'week' && (
        <div className="bg-white border border-gray-100 rounded-2xl shadow-xs overflow-hidden">
          <div className="p-3 border-b border-gray-100 bg-gray-50/40 flex items-center justify-between">
            <span className="text-xs font-extrabold text-gray-700 uppercase tracking-wider">Visão Semanal</span>
            <span className="text-xs font-bold text-[#3d7a68] bg-[#e7f1ee] px-2.5 py-0.5 rounded-full">
              Total na semana: {totalHoursWeek} h
            </span>
          </div>
          <div className="grid grid-cols-7 divide-x divide-gray-100">
            {Array.from({ length: 7 }).map((_, i) => {
              const d = new Date(currentDate);
              const dayIdx = currentDate.getDay(); // 0 = Sun
              const diffToStart = isMondayStart ? (dayIdx === 0 ? -6 : 1 - dayIdx) : -dayIdx;
              d.setDate(currentDate.getDate() + diffToStart + i);
              const mStr = String(d.getMonth() + 1).padStart(2, '0');
              const dayStr = String(d.getDate()).padStart(2, '0');
              const dateKey = `${d.getFullYear()}-${mStr}-${dayStr}`;
              const isToday = dateKey === todayStr;

              const dayShifts = shiftsByDate[dateKey] || [];
              const dayEvents = eventsByDate[dateKey] || [];
              const dayTotalHours = dayShifts.reduce((acc, s) => acc + (s.hours || 0), 0);
              const dayTotalValue = dayShifts.reduce((acc, s) => acc + (s.value || 0), 0);

              return (
                <div key={dateKey} className="min-h-[400px] flex flex-col bg-white">
                  {/* Column Header */}
                  <div
                    className={`p-2.5 text-center border-b border-gray-100 ${
                      isToday ? 'bg-emerald-50/50' : 'bg-gray-50/60'
                    }`}
                  >
                    <p className="text-xs font-bold text-gray-500">{weekDayLabels[i]}</p>
                    <p
                      className={`text-base font-extrabold mx-auto mt-0.5 w-7 h-7 flex items-center justify-center rounded-full ${
                        isToday ? 'bg-[#3d7a68] text-white shadow-2xs' : 'text-gray-800'
                      }`}
                    >
                      {d.getDate()}
                    </p>
                    {dayShifts.length > 0 && (
                      <p className="text-[10px] font-extrabold text-[#3d7a68] mt-1">
                        {dayTotalHours}h ({formatVal(dayTotalValue)})
                      </p>
                    )}
                  </div>

                  {/* Shifts & Events in column */}
                  <div className="p-2 space-y-2 flex-1 overflow-y-auto">
                    {dayShifts.map((s) => {
                      const dtColor = dutyTypeColorMap[s.dutyTypeId] || DUTY_COLORS[0];
                      return (
                        <div
                          key={s.id}
                          onClick={() => {
                            setSelectedShift(s);
                            setSelectedEvent(null);
                          }}
                          className={`p-2.5 rounded-xl border text-xs space-y-1 cursor-pointer transition hover:shadow-xs active:scale-98 ${
                            s.received
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                              : `${dtColor.bg}`
                          }`}
                        >
                          <div className="font-extrabold leading-snug">{s.title || s.dutyTypeName}</div>
                          <div className="text-[11px] opacity-80 flex items-center justify-between">
                            <span>⏱️ {s.displayAmount || `${s.hours}h`}</span>
                            <span className="font-mono font-bold">{formatVal(s.value)}</span>
                          </div>
                          <div className="flex items-center justify-between text-[10px] pt-1 border-t border-black/5">
                            <span className="truncate">{s.dutyTypeName}</span>
                            {s.received ? (
                              <span className="font-bold text-emerald-700 bg-emerald-100/80 px-1.5 py-0.2 rounded">
                                Recebido
                              </span>
                            ) : (
                              <span className="font-bold text-amber-700 bg-amber-100/80 px-1.5 py-0.2 rounded">
                                Pendente
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}

                    {!onlyShifts &&
                      dayEvents.map((ev) => (
                        <div
                          key={ev.id}
                          onClick={() => {
                            setSelectedEvent(ev);
                            setSelectedShift(null);
                          }}
                          className="p-2 rounded-xl bg-slate-100 border border-slate-200 text-slate-800 text-xs font-medium cursor-pointer hover:bg-slate-200 transition"
                        >
                          📅 {ev.summary}
                        </div>
                      ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* VIEW RENDER: DAY VIEW */}
      {viewMode === 'day' && (
        <div className="bg-white border border-gray-100 rounded-2xl shadow-xs p-4 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-gray-100">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-display text-base font-extrabold text-gray-900">
                  Plantões de {currentDate.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' })}
                </h3>
                <span className="text-xs font-bold text-[#3d7a68] bg-[#e7f1ee] px-2.5 py-0.5 rounded-full">
                  Total no dia: {totalHoursDay} h
                </span>
              </div>
              <p className="text-xs text-gray-500 mt-0.5">Visão detalhada por horário e localização</p>
            </div>
            <button
              onClick={() => onAddManualShiftTrigger(undefined, selectedDayKey)}
              className="px-3 py-1.5 bg-[#3d7a68] text-white rounded-xl text-xs font-bold hover:bg-[#326455] transition cursor-pointer"
            >
              + Adicionar Plantão Neste Dia
            </button>
          </div>

          {(() => {
            const dateKey = selectedDayKey;
            const dayShifts = shiftsByDate[dateKey] || [];
            const dayEvents = eventsByDate[dateKey] || [];

            if (dayShifts.length === 0 && dayEvents.length === 0) {
              return (
                <div className="text-center py-12 text-gray-400 space-y-2">
                  <CalendarIcon className="w-10 h-10 mx-auto opacity-40 text-gray-400" />
                  <p className="text-sm font-semibold">Nenhum plantão ou evento agendado para este dia.</p>
                </div>
              );
            }

            return (
              <div className="space-y-3">
                {dayShifts.map((s) => {
                  const dtColor = dutyTypeColorMap[s.dutyTypeId] || DUTY_COLORS[0];
                  return (
                    <div
                      key={s.id}
                      onClick={() => setSelectedShift(s)}
                      className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer transition hover:shadow-xs ${
                        s.received ? 'bg-emerald-50/60 border-emerald-200' : `${dtColor.bg}`
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className={`w-2.5 h-2.5 rounded-full ${dtColor.badge}`} />
                          <h4 className="font-extrabold text-sm text-gray-900">{s.title || s.dutyTypeName}</h4>
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-xs text-gray-600">
                          <span className="flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5 text-gray-400" /> {s.displayAmount || `${s.hours}h`}
                          </span>
                          <span className="flex items-center gap-1">
                            <Building2 className="w-3.5 h-3.5 text-gray-400" /> {s.dutyTypeName}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-4 self-end sm:self-auto">
                        <div className="text-right">
                          <p className="text-xs text-gray-400 font-bold">Valor Previsto</p>
                          <p className="font-mono font-extrabold text-base text-gray-900">{formatVal(s.value)}</p>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleReceived(s.id);
                          }}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer border ${
                            s.received
                              ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                              : 'bg-white text-gray-700 border-gray-200 hover:border-[#3d7a68]'
                          }`}
                        >
                          {s.received ? '✓ Recebido' : 'Marcar Recebido'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })()}
        </div>
      )}

      {/* VIEW RENDER: AGENDA / LIST VIEW */}
      {viewMode === 'agenda' && (
        <div className="bg-white border border-gray-100 rounded-2xl shadow-xs p-4 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-gray-100">
            <div>
              <h3 className="font-display text-base font-extrabold text-gray-900">Agenda de Plantões</h3>
              <p className="text-xs text-gray-500">Lista cronológica dos plantões e eventos do mês</p>
            </div>
          </div>

          {activeShifts.length === 0 ? (
            <div className="text-center py-12 text-gray-400 space-y-2">
              <CalendarIcon className="w-10 h-10 mx-auto opacity-40" />
              <p className="text-sm font-semibold">Nenhum plantão encontrado na busca ou mês selecionado.</p>
            </div>
          ) : (
            <div className="space-y-3 divide-y divide-gray-100">
              {activeShifts.map((s) => {
                const dtColor = dutyTypeColorMap[s.dutyTypeId] || DUTY_COLORS[0];
                return (
                  <div
                    key={s.id}
                    onClick={() => setSelectedShift(s)}
                    className="pt-3 first:pt-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer hover:bg-gray-50/80 p-2 rounded-xl transition"
                  >
                    <div className="flex items-start gap-3">
                      <div className="text-center min-w-[50px] p-1.5 bg-gray-100 rounded-xl">
                        <span className="text-[10px] font-bold text-gray-500 uppercase block">
                          {new Date(s.startDate + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'short' })}
                        </span>
                        <span className="text-base font-black text-slate-800 block">
                          {s.startDate.split('-')[2]}
                        </span>
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className={`w-2 h-2 rounded-full ${dtColor.badge}`} />
                          <h4 className="font-bold text-sm text-gray-900">{s.title || s.dutyTypeName}</h4>
                        </div>
                        <p className="text-xs text-gray-500 mt-0.5">
                          {s.dutyTypeName} • {s.displayAmount || `${s.hours}h`}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 self-end sm:self-auto">
                      <span className="font-mono font-extrabold text-sm text-gray-900">
                        {formatVal(s.value)}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleReceived(s.id);
                        }}
                        className={`px-3 py-1 rounded-lg text-xs font-bold border transition cursor-pointer ${
                          s.received
                            ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                            : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                        }`}
                      >
                        {s.received ? '✓ Recebido' : 'Pendente'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SEÇÃO A PARTE: TENDÊNCIAS DE HORAS & GRÁFICO PIZZA POR LOCAL */}
      <div className="bg-white border border-gray-100 rounded-2xl p-5 shadow-xs space-y-4" id="hours-trends-analytics-section">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-100 pb-3">
          <div>
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#3d7a68]" />
              <h3 className="font-display text-base font-extrabold text-gray-900">
                Média de Horas & Distribuição por Local
              </h3>
            </div>
            <p className="text-xs text-gray-500 mt-0.5">
              Médias de horas trabalhadas e porcentagem em horas de cada local de plantão
            </p>
          </div>

          <div className="flex items-center bg-gray-50 p-1 rounded-xl border border-gray-100 shrink-0 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setHoursScope('month')}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                hoursScope === 'month'
                  ? 'bg-white text-[#3d7a68] shadow-xs'
                  : 'text-gray-400 hover:text-gray-600'
              }`}
            >
              Mês Selecionado
            </button>
            <button
              type="button"
              onClick={() => setHoursScope('all')}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                hoursScope === 'all'
                  ? 'bg-white text-[#3d7a68] shadow-xs'
                  : 'text-gray-400 hover:text-gray-600'
              }`}
            >
              Histórico Geral
            </button>
          </div>
        </div>

        {/* Ribbon Stats for Averages */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 bg-gray-50/60 p-3.5 rounded-xl border border-gray-100">
          <div className="space-y-0.5">
            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Média Mensal de Horas</span>
            <span className="text-base font-extrabold text-[#3d7a68] block">
              {monthlyAvgHours} h <span className="text-[10px] text-gray-400 font-normal">/ mês</span>
            </span>
          </div>
          <div className="space-y-0.5">
            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Média Semanal de Horas</span>
            <span className="text-base font-extrabold text-indigo-600 block">
              {weeklyAvgHours} h <span className="text-[10px] text-gray-400 font-normal">/ semana</span>
            </span>
          </div>
          <div className="space-y-0.5">
            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">
              Total ({hoursScope === 'month' ? 'Mês' : 'Geral'})
            </span>
            <span className="text-base font-extrabold text-slate-800 block">
              {Math.round(hoursShifts.reduce((acc, s) => acc + (s.hours || 0), 0) * 10) / 10} h
            </span>
          </div>
          <div className="space-y-0.5">
            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Locais de Plantão</span>
            <span className="text-base font-extrabold text-amber-600 block">
              {hoursByLocationData.length} locais
            </span>
          </div>
        </div>

        {/* Pie Chart & Detailed breakdown */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2 items-center">
          <div>
            <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">
              Gráfico de Pizza (% em Horas por Local)
            </h4>
            {hoursByLocationData.length > 0 ? (
              <div className="h-[220px] w-full flex items-center justify-center">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={hoursByLocationData}
                      cx="50%"
                      cy="50%"
                      innerRadius={40}
                      outerRadius={75}
                      paddingAngle={3}
                      dataKey="value"
                    >
                      {hoursByLocationData.map((entry, index) => (
                        <Cell
                          key={`cell-${index}`}
                          fill={PIE_COLORS[index % PIE_COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <ChartTooltip
                      formatter={(val: number, name: string, props: any) => [
                        `${val} h (${props.payload.percentage}%)`,
                        props.payload.name
                      ]}
                      contentStyle={{ borderRadius: '10px', border: '1px solid #f1f5f9', fontSize: '11px', fontFamily: 'Inter' }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="py-10 text-center text-xs text-gray-400 bg-gray-50/50 rounded-xl border border-gray-100">
                Nenhum plantão registrado no período para gerar o gráfico.
              </div>
            )}
          </div>

          {/* Location Breakdown Legend */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wider">
              Detalhamento de Horas por Local
            </h4>
            {hoursByLocationData.length > 0 ? (
              <div className="max-h-[200px] overflow-y-auto space-y-2 pr-1">
                {hoursByLocationData.map((item, index) => (
                  <div
                    key={item.name}
                    className="flex items-center justify-between p-2.5 rounded-xl border border-gray-100 bg-gray-50/40 hover:bg-gray-50 transition text-xs"
                  >
                    <div className="flex items-center gap-2 truncate">
                      <span
                        className="w-3.5 h-3.5 rounded-full shrink-0"
                        style={{ backgroundColor: PIE_COLORS[index % PIE_COLORS.length] }}
                      />
                      <span className="font-bold text-gray-800 truncate" title={item.name}>
                        {item.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono text-gray-700 font-extrabold">{item.value} h</span>
                      <span className="text-[10px] font-extrabold bg-[#e7f1ee] text-[#3d7a68] px-2 py-0.5 rounded-full">
                        {item.percentage}%
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-gray-400">Sem dados para exibição.</p>
            )}
          </div>
        </div>
      </div>

      {/* DETAILED SHIFT MODAL / POPOVER */}
      {selectedShift && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white border border-gray-100 rounded-2xl shadow-xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="p-4 bg-[#3d7a68] text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CalendarIcon className="w-5 h-5 text-emerald-200" />
                <h3 className="font-display font-extrabold text-base">Detalhes do Plantão</h3>
              </div>
              <button
                onClick={() => {
                  setSelectedShift(null);
                  setIsEditingValue(false);
                }}
                className="p-1 text-white/80 hover:text-white rounded-lg transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-5 space-y-4 text-xs">
              <div>
                <p className="text-gray-400 font-bold uppercase text-[10px]">Título / Hospital</p>
                <h4 className="font-extrabold text-base text-gray-900 mt-0.5">
                  {selectedShift.title || selectedShift.dutyTypeName}
                </h4>
              </div>

              <div className="grid grid-cols-2 gap-3 p-3 bg-gray-50 rounded-xl border border-gray-100">
                <div>
                  <p className="text-gray-400 font-bold text-[10px]">Data do Plantão</p>
                  <p className="font-extrabold text-gray-800 text-xs mt-0.5">
                    {new Date(selectedShift.startDate + 'T12:00:00').toLocaleDateString('pt-BR', {
                      day: '2-digit',
                      month: 'long',
                      year: 'numeric',
                    })}
                  </p>
                </div>
                <div>
                  <p className="text-gray-400 font-bold text-[10px]">
                    {selectedShift.extraMode === 'package'
                      ? 'Modalidade'
                      : selectedShift.quantity
                      ? 'Produtividade / Qtd'
                      : 'Carga Horária'}
                  </p>
                  <p className="font-extrabold text-gray-800 text-xs mt-0.5">
                    {selectedShift.displayAmount || `${selectedShift.hours} horas`}
                  </p>
                </div>
                <div>
                  <p className="text-gray-400 font-bold text-[10px]">Data Depósito</p>
                  <p className="font-extrabold text-gray-800 text-xs mt-0.5">
                    {selectedShift.paymentDate
                      ? new Date(selectedShift.paymentDate).toLocaleDateString('pt-BR')
                      : 'Não definida'}
                  </p>
                </div>
                <div>
                  <p className="text-gray-400 font-bold text-[10px]">Mês Orçamentário</p>
                  <p className="font-extrabold text-emerald-800 text-xs mt-0.5">
                    {selectedShift.budgetMonthKey
                      ? selectedShift.budgetMonthKey.split('-').reverse().join('/')
                      : selectedShift.paymentMonthKey
                      ? selectedShift.paymentMonthKey.split('-').reverse().join('/')
                      : 'Padrão'}
                  </p>
                </div>
                <div>
                  <p className="text-gray-400 font-bold text-[10px]">Tipo de Plantão</p>
                  <p className="font-extrabold text-[#3d7a68] text-xs mt-0.5">{selectedShift.dutyTypeName}</p>
                </div>
                <div>
                  <p className="text-gray-400 font-bold text-[10px]">Origem</p>
                  <p className="font-extrabold text-gray-800 text-xs mt-0.5">
                    {selectedShift.source === 'calendar' ? 'Google Agenda' : 'Manual'}
                  </p>
                </div>
              </div>

              {/* Earnings & Value Adjustment */}
              <div className="p-3 bg-emerald-50/60 border border-emerald-100 rounded-xl space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-emerald-800 font-bold text-[10px]">Valor Calculado do Plantão</p>
                    <p className="font-mono font-black text-lg text-emerald-950 mt-0.5">
                      {formatVal(selectedShift.value)}
                    </p>
                  </div>

                  {!isEditingValue && (
                    <button
                      onClick={() => {
                        setIsEditingValue(true);
                        setCalEditError(null);
                        setEditingValue(String(selectedShift.value));
                        setEditShiftScope('single');
                        setEditShiftEffectiveMonth(selectedShift.paymentMonthKey || (selectedShift.startDate ? selectedShift.startDate.substring(0, 7) : ''));
                      }}
                      className="px-2.5 py-1 text-xs font-bold text-[#3d7a68] hover:underline cursor-pointer"
                    >
                      Ajustar valor
                    </button>
                  )}
                </div>

                {isEditingValue && (
                  <div className="pt-2 border-t border-emerald-200/60 space-y-3">
                    {calEditError && (
                      <div className="p-2 rounded-lg bg-red-50 border border-red-200 text-red-700 text-[11px] font-semibold">
                        {calEditError}
                      </div>
                    )}
                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-bold text-gray-500 uppercase">Novo Valor (R$)</label>
                      <input
                        type="number"
                        step="0.01"
                        value={editingValue}
                        onChange={(e) => {
                          setEditingValue(e.target.value);
                          if (calEditError) setCalEditError(null);
                        }}
                        className="w-full px-3 py-1.5 border border-emerald-300 rounded-lg text-sm font-bold text-gray-900 bg-white focus:outline-[#3d7a68]"
                        placeholder="Ex: 1400.00"
                      />
                    </div>

                    {selectedShift.dutyTypeId === 'avulso' || Boolean(selectedShift.isExtra) || selectedShift.source === 'manual' || !dutyTypes.some((d) => d.id === selectedShift.dutyTypeId) ? (
                      <div className="p-2.5 bg-gray-50 rounded-lg border border-gray-200 text-xs text-gray-800">
                        <span className="font-bold block text-gray-900">Plantão Extra / Avulso</span>
                        <p className="text-[11px] text-gray-600 mt-0.5">
                          O novo valor será aplicado diretamente neste plantão individual.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-gray-500 uppercase block">A partir de quando aplicar o novo valor?</label>
                        <div className="space-y-1.5 text-xs">
                          <label className={`flex items-start gap-2 p-2 rounded-lg border cursor-pointer transition ${editShiftScope === 'single' ? 'bg-white border-[#3d7a68] shadow-2xs font-semibold' : 'bg-white/60 border-gray-200 text-gray-600'}`}>
                            <input
                              type="radio"
                              name="calShiftScope"
                              checked={editShiftScope === 'single'}
                              onChange={() => setEditShiftScope('single')}
                              className="mt-0.5 text-[#3d7a68]"
                            />
                            <div className="flex-1">
                              <span className="text-gray-800">Apenas neste plantão</span>
                              <p className="text-[10px] text-gray-500 font-normal">Aplica pontualmente sem alterar a tabela do hospital.</p>
                            </div>
                          </label>

                          <label className={`flex items-start gap-2 p-2 rounded-lg border cursor-pointer transition ${editShiftScope === 'this_month' ? 'bg-white border-[#3d7a68] shadow-2xs font-semibold' : 'bg-white/60 border-gray-200 text-gray-600'}`}>
                            <input
                              type="radio"
                              name="calShiftScope"
                              checked={editShiftScope === 'this_month'}
                              onChange={() => setEditShiftScope('this_month')}
                              className="mt-0.5 text-[#3d7a68]"
                            />
                            <div className="flex-1">
                              <div className="flex items-center justify-between">
                                <span className="text-gray-800">Apenas neste mês</span>
                                <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800">Apenas neste mês</span>
                              </div>
                              <p className="text-[10px] text-gray-500 font-normal">Altera o valor de todos os plantões deste hospital exclusivamente neste mês.</p>
                            </div>
                          </label>

                          <label className={`flex items-start gap-2 p-2 rounded-lg border cursor-pointer transition ${editShiftScope === 'from_month' ? 'bg-white border-[#3d7a68] shadow-2xs font-semibold' : 'bg-white/60 border-gray-200 text-gray-600'}`}>
                            <input
                              type="radio"
                              name="calShiftScope"
                              checked={editShiftScope === 'from_month'}
                              onChange={() => setEditShiftScope('from_month')}
                              className="mt-0.5 text-[#3d7a68]"
                            />
                            <div className="flex-1 space-y-1">
                              <div className="flex items-center justify-between">
                                <span className="text-gray-800">A partir de um mês em diante</span>
                                {editShiftScope === 'from_month' && (
                                  <input
                                    type="month"
                                    value={editShiftEffectiveMonth}
                                    onChange={(e) => setEditShiftEffectiveMonth(e.target.value)}
                                    className="px-2 py-0.5 border border-emerald-300 rounded text-xs bg-white text-gray-900 font-bold"
                                  />
                                )}
                              </div>
                              <p className="text-[10px] text-gray-500 font-normal">Preserva valores dos meses anteriores intactos no histórico.</p>
                            </div>
                          </label>

                          <label className={`flex items-start gap-2 p-2 rounded-lg border cursor-pointer transition ${editShiftScope === 'all' ? 'bg-white border-[#3d7a68] shadow-2xs font-semibold' : 'bg-white/60 border-gray-200 text-gray-600'}`}>
                            <input
                              type="radio"
                              name="calShiftScope"
                              checked={editShiftScope === 'all'}
                              onChange={() => setEditShiftScope('all')}
                              className="mt-0.5 text-[#3d7a68]"
                            />
                            <div className="flex-1">
                              <span className="text-gray-800">Em todos os plantões deste hospital</span>
                              <p className="text-[10px] text-gray-500 font-normal">Atualiza retroativamente todo o histórico deste tipo de plantão.</p>
                            </div>
                          </label>
                        </div>
                      </div>
                    )}

                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setIsEditingValue(false)}
                        className="px-3 py-1 text-xs text-gray-600 hover:bg-gray-100 rounded-lg font-semibold cursor-pointer"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const valNum = parseFloat(editingValue.toString().replace(',', '.'));
                          if (isNaN(valNum) || valNum < 0) {
                            setCalEditError('Informe um valor válido.');
                            return;
                          }
                          setCalEditError(null);
                          const isManualOrAvulso =
                            selectedShift.source === 'manual' ||
                            Boolean(selectedShift.isExtra) ||
                            selectedShift.dutyTypeId === 'avulso' ||
                            !dutyTypes.some((d) => d.id === selectedShift.dutyTypeId);

                          const targetMonth =
                            editShiftScope === 'this_month'
                              ? (selectedShift.budgetMonthKey || selectedShift.paymentMonthKey || selectedShift.startDate?.slice(0, 7))
                              : editShiftEffectiveMonth;

                          if (isManualOrAvulso) {
                            onUpdateShift(selectedShift.id, { valueOverride: valNum }, true);
                          } else if (onUpdateShiftScope) {
                            onUpdateShiftScope(
                              selectedShift.id,
                              { valueOverride: valNum },
                              editShiftScope,
                              targetMonth,
                              selectedShift.dutyTypeId
                            );
                          } else if (editShiftScope === 'single') {
                            onUpdateShift(selectedShift.id, { valueOverride: valNum }, true);
                          } else {
                            if (onUpdateDutyTypeRule) {
                              onUpdateDutyTypeRule(
                                selectedShift.dutyTypeId,
                                valNum,
                                editShiftScope === 'from_month' ? 'from_month' : 'all',
                                editShiftEffectiveMonth,
                                selectedShift.isWeekend
                              );
                            }
                            onUpdateShift(selectedShift.id, { valueOverride: null }, false);
                          }
                          setIsEditingValue(false);
                          setSelectedShift(null);
                        }}
                        className="px-3.5 py-1 bg-[#3d7a68] hover:bg-[#346959] text-white rounded-lg font-bold text-xs shadow-xs cursor-pointer"
                      >
                        Salvar Valor
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Status Toggle & Actions */}
              <div className="space-y-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    onToggleReceived(selectedShift.id);
                    setSelectedShift((prev) => (prev ? { ...prev, received: !prev.received } : null));
                  }}
                  className={`w-full py-2.5 rounded-xl font-extrabold text-xs flex items-center justify-center gap-2 transition cursor-pointer ${
                    selectedShift.received
                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs'
                      : 'bg-amber-500 hover:bg-amber-600 text-white shadow-xs'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {selectedShift.received ? 'Plantão Recebido (Clique para Desmarcar)' : 'Marcar Como Recebido'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onIgnoreShift(selectedShift.id);
                    setSelectedShift(null);
                  }}
                  className="w-full py-2 rounded-xl font-bold text-xs text-red-600 hover:bg-red-50 border border-red-100 transition cursor-pointer"
                >
                  {selectedShift.source === 'manual' ? 'Excluir este Plantão Manual' : 'Ocultar / Ignorar este Plantão'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* NON-SHIFT EVENT MODAL / QUICK ASSIGN TO DUTY TYPE */}
      {isCalendarMode && selectedEvent && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white border border-gray-100 rounded-2xl shadow-xl w-full max-w-md p-5 space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <CalendarIcon className="w-5 h-5 text-[#3d7a68]" />
                <h3 className="font-extrabold text-sm text-gray-900">Evento da Agenda Google</h3>
              </div>
              <button
                onClick={() => setSelectedEvent(null)}
                className="p-1 text-gray-400 hover:text-gray-700 rounded-lg transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Título do Evento</span>
              <p className="font-extrabold text-base text-gray-900 mt-0.5">{selectedEvent.summary || '(Sem título)'}</p>
            </div>

            <div className="space-y-1 text-xs text-gray-600 bg-gray-50 p-3 rounded-xl border border-gray-100">
              {selectedEvent.start && (
                <p className="flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-gray-400" />
                  <span>
                    Data:{' '}
                    <strong className="text-gray-800">
                      {selectedEvent.start.dateTime
                        ? new Date(selectedEvent.start.dateTime).toLocaleDateString('pt-BR')
                        : selectedEvent.start.date || '-'}
                    </strong>
                  </span>
                </p>
              )}
              {selectedEvent.location && (
                <p className="flex items-center gap-1.5 pt-1">
                  <MapPin className="w-3.5 h-3.5 text-gray-400" />
                  <span>{selectedEvent.location}</span>
                </p>
              )}
              {selectedEvent.calendarSummary && (
                <p className="text-[11px] text-gray-500 pt-1">
                  Agenda de origem: <strong className="text-gray-700">{selectedEvent.calendarSummary}</strong>
                </p>
              )}
            </div>

            <div className="pt-2 border-t border-gray-100 space-y-3">
              <span className="text-xs font-bold text-gray-700 block">
                Transformar este evento em um Plantão:
              </span>
              <div className="flex flex-col gap-2">
                <select
                  id="assign-duty-type-select"
                  defaultValue=""
                  onChange={(e) => {
                    const targetDtId = e.target.value;
                    if (targetDtId) {
                      onUpdateShift(selectedEvent.id, { locationOverride: targetDtId });
                      setSelectedEvent(null);
                    }
                  }}
                  className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-800 focus:outline-[#3d7a68] focus:border-[#3d7a68] cursor-pointer"
                >
                  <option value="" disabled>
                    Selecione o tipo de plantão correspondente...
                  </option>
                  {dutyTypes.map((dt) => (
                    <option key={dt.id} value={dt.id}>
                      {dt.name}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-gray-400 leading-relaxed">
                  Dica: Para reconhecer futuros eventos automaticamente, adicione palavras-chave deste evento nas Configurações do Tipo de Plantão.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
