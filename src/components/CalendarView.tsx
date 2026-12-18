import { useState, useMemo } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  Clock,
  MapPin,
  Plus,
  CheckCircle2,
  Search,
  X,
  Building2,
  Pencil,
  RefreshCw,
  Check,
  SlidersHorizontal,
} from 'lucide-react';
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip as ChartTooltip,
} from 'recharts';
import { Shift, CalendarEvent, DutyType, Override, GoogleCalendarInfo } from '@/src/types';
import { fmtBRL } from '@/src/lib/calculationsHelper';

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
  availableCalendars?: GoogleCalendarInfo[];
  selectedCalendarIds?: string[];
  onChangeSelectedCalendars?: (ids: string[]) => void;
  onSyncCalendar?: () => void;
  isSyncing?: boolean;
}

type ViewMode = 'month' | 'week' | 'day' | 'agenda';

const DUTY_COLORS = [
  { bg: 'bg-emerald-50/90 text-emerald-950 border-emerald-200/80', badge: 'bg-emerald-500', hex: '#10b981', darkText: 'text-emerald-800' },
  { bg: 'bg-sky-50/90 text-sky-950 border-sky-200/80', badge: 'bg-sky-500', hex: '#0ea5e9', darkText: 'text-sky-800' },
  { bg: 'bg-indigo-50/90 text-indigo-950 border-indigo-200/80', badge: 'bg-indigo-500', hex: '#6366f1', darkText: 'text-indigo-800' },
  { bg: 'bg-amber-50/90 text-amber-950 border-amber-200/80', badge: 'bg-amber-500', hex: '#f59e0b', darkText: 'text-amber-800' },
  { bg: 'bg-violet-50/90 text-violet-950 border-violet-200/80', badge: 'bg-violet-500', hex: '#8b5cf6', darkText: 'text-violet-800' },
  { bg: 'bg-rose-50/90 text-rose-950 border-rose-200/80', badge: 'bg-rose-500', hex: '#f43f5e', darkText: 'text-rose-800' },
  { bg: 'bg-teal-50/90 text-teal-950 border-teal-200/80', badge: 'bg-teal-500', hex: '#14b8a6', darkText: 'text-teal-800' },
  { bg: 'bg-cyan-50/90 text-cyan-950 border-cyan-200/80', badge: 'bg-cyan-500', hex: '#06b6d4', darkText: 'text-cyan-800' },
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
  availableCalendars = [],
  selectedCalendarIds,
  onChangeSelectedCalendars,
  onSyncCalendar,
  isSyncing = false,
}: CalendarViewProps) {
  const [currentDate, setCurrentDate] = useState<Date>(new Date());
  const [viewMode, setViewMode] = useState<ViewMode>('month');
  const [filterDutyTypeId, setFilterDutyTypeId] = useState<string>('all');
  const [onlyShifts, setOnlyShifts] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedShift, setSelectedShift] = useState<Shift | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null);
  const [isCalendarPickerOpen, setIsCalendarPickerOpen] = useState<boolean>(false);
  const [editingValue, setEditingValue] = useState<string>('');
  const [isEditingValue, setIsEditingValue] = useState<boolean>(false);
  const [calEditError, setCalEditError] = useState<string | null>(null);
  const [editShiftScope, setEditShiftScope] = useState<'single' | 'this_month' | 'from_month' | 'all'>('single');
  const [editShiftEffectiveMonth, setEditShiftEffectiveMonth] = useState<string>('');
  const [hoursScope, setHoursScope] = useState<'month' | 'all'>('month');

  const isMondayStart = weekStartDay === 'monday';
  const weekDayLabels = isMondayStart
    ? ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']
    : ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

  const dutyTypeColorMap = useMemo(() => {
    const map: Record<string, typeof DUTY_COLORS[0]> = {
      avulso: {
        bg: 'bg-amber-50/90 text-amber-950 border-amber-200/80',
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

  const formatVal = (v: number) => {
    if (isPrivacyActive) return 'R$ ••••';
    return fmtBRL(v);
  };

  const openShiftDetail = (s: Shift) => {
    setSelectedShift(s);
    setSelectedEvent(null);
    setIsEditingValue(false);
    setCalEditError(null);
  };

  const handlePrev = () => {
    setCurrentDate((prev) => {
      const d = new Date(prev);
      if (viewMode === 'month' || viewMode === 'agenda') d.setMonth(d.getMonth() - 1);
      else if (viewMode === 'week') d.setDate(d.getDate() - 7);
      else d.setDate(d.getDate() - 1);
      return d;
    });
  };

  const handleNext = () => {
    setCurrentDate((prev) => {
      const d = new Date(prev);
      if (viewMode === 'month' || viewMode === 'agenda') d.setMonth(d.getMonth() + 1);
      else if (viewMode === 'week') d.setDate(d.getDate() + 7);
      else d.setDate(d.getDate() + 1);
      return d;
    });
  };

  const handleToday = () => {
    setCurrentDate(new Date());
  };

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const currentMonthKey = `${year}-${String(month + 1).padStart(2, '0')}`;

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

  const headerTitle = useMemo(() => {
    const monthNames = [
      'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
      'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
    ];
    if (viewMode === 'month' || viewMode === 'agenda') {
      return `${monthNames[month]} ${year}`;
    } else if (viewMode === 'week') {
      const startOfWeek = new Date(currentDate);
      const dayIdx = currentDate.getDay();
      const diffToStart = isMondayStart ? (dayIdx === 0 ? -6 : 1 - dayIdx) : -dayIdx;
      startOfWeek.setDate(currentDate.getDate() + diffToStart);
      const endOfWeek = new Date(startOfWeek);
      endOfWeek.setDate(startOfWeek.getDate() + 6);
      return `${startOfWeek.getDate()}–${endOfWeek.getDate()} ${monthNames[endOfWeek.getMonth()].slice(0, 3)} ${endOfWeek.getFullYear()}`;
    } else {
      return `${currentDate.getDate()} de ${monthNames[month]} de ${year}`;
    }
  }, [currentDate, viewMode, month, year, isMondayStart]);

  const monthGridDays = useMemo(() => {
    const firstDayOfMonth = new Date(year, month, 1);
    let startDayOfWeek = firstDayOfMonth.getDay();
    if (isMondayStart) {
      startDayOfWeek = (startDayOfWeek + 6) % 7;
    }
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const days: { dateStr: string; dayNum: number; isCurrentMonth: boolean; isWeekend: boolean; dateObj: Date }[] = [];

    const prevMonthLastDate = new Date(year, month, 0).getDate();
    for (let i = startDayOfWeek - 1; i >= 0; i--) {
      const d = prevMonthLastDate - i;
      const dateObj = new Date(year, month - 1, d);
      const y = dateObj.getFullYear();
      const m = String(dateObj.getMonth() + 1).padStart(2, '0');
      const dayStr = String(d).padStart(2, '0');
      const dow = dateObj.getDay();
      days.push({
        dateStr: `${y}-${m}-${dayStr}`,
        dayNum: d,
        isCurrentMonth: false,
        isWeekend: dow === 0 || dow === 6,
        dateObj,
      });
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const dateObj = new Date(year, month, d);
      const mStr = String(month + 1).padStart(2, '0');
      const dayStr = String(d).padStart(2, '0');
      const dow = dateObj.getDay();
      days.push({
        dateStr: `${year}-${mStr}-${dayStr}`,
        dayNum: d,
        isCurrentMonth: true,
        isWeekend: dow === 0 || dow === 6,
        dateObj,
      });
    }

    const remaining = (7 - (days.length % 7)) % 7;
    for (let d = 1; d <= remaining; d++) {
      const dateObj = new Date(year, month + 1, d);
      const y = dateObj.getFullYear();
      const m = String(dateObj.getMonth() + 1).padStart(2, '0');
      const dayStr = String(d).padStart(2, '0');
      const dow = dateObj.getDay();
      days.push({
        dateStr: `${y}-${m}-${dayStr}`,
        dayNum: d,
        isCurrentMonth: false,
        isWeekend: dow === 0 || dow === 6,
        dateObj,
      });
    }

    return days;
  }, [year, month, isMondayStart]);

  const shiftsByDate = useMemo(() => {
    const map: Record<string, Shift[]> = {};
    activeShifts.forEach((s) => {
      const dKey = s.startDate;
      if (!map[dKey]) map[dKey] = [];
      map[dKey].push(s);
    });
    return map;
  }, [activeShifts]);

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

  const selectedDayKey = useMemo(() => {
    const y = currentDate.getFullYear();
    const m = String(currentDate.getMonth() + 1).padStart(2, '0');
    const d = String(currentDate.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }, [currentDate]);

  const selectedDayShifts = shiftsByDate[selectedDayKey] || [];
  const selectedDayEvents = eventsByDate[selectedDayKey] || [];
  const selectedDayTotalHours = useMemo(
    () => Math.round(selectedDayShifts.reduce((acc, s) => acc + (s.hours || 0), 0) * 10) / 10,
    [selectedDayShifts]
  );
  const selectedDayTotalValue = useMemo(
    () => selectedDayShifts.reduce((acc, s) => acc + (s.value || 0), 0),
    [selectedDayShifts]
  );

  const totalHoursDay = selectedDayTotalHours;

  const totalHoursWeek = useMemo(() => {
    const startOfWeek = new Date(currentDate);
    const dayIdx = currentDate.getDay();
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
    return Math.round(sum * 10) / 10;
  }, [currentDate, isMondayStart, shiftsByDate]);

  const agendaMonthShifts = useMemo(() => {
    return activeShifts
      .filter((s) => s.startDate.startsWith(currentMonthKey))
      .sort((a, b) => (a.startDate < b.startDate ? -1 : 1));
  }, [activeShifts, currentMonthKey]);

  const monthStats = useMemo(() => {
    const totalHours = Math.round(agendaMonthShifts.reduce((acc, s) => acc + (s.hours || 0), 0) * 10) / 10;
    const totalVal = agendaMonthShifts.reduce((acc, s) => acc + (s.value || 0), 0);
    return {
      count: agendaMonthShifts.length,
      totalHours,
      totalVal,
    };
  }, [agendaMonthShifts]);

  const activeLegendDutyTypes = useMemo(() => {
    const usedIds = new Set(agendaMonthShifts.map((s) => s.dutyTypeId));
    const list = dutyTypes.filter((dt) => usedIds.has(dt.id));
    const hasExtra = agendaMonthShifts.some((s) => s.dutyTypeId === 'avulso' || !dutyTypes.some((d) => d.id === s.dutyTypeId));
    return { list, hasExtra };
  }, [agendaMonthShifts, dutyTypes]);

  const activeAllShifts = useMemo(() => activeShifts.filter((s) => !s.ignored), [activeShifts]);
  const uniqueMonthsCount = Math.max(1, new Set(activeAllShifts.map((s) => s.startDate.slice(0, 7))).size);
  const totalHoursAllShifts = activeAllShifts.reduce((acc, s) => acc + (s.hours || 0), 0);
  const monthlyAvgHours = Math.round((totalHoursAllShifts / uniqueMonthsCount) * 10) / 10;
  const weeklyAvgHours = Math.round((monthlyAvgHours / 4.33) * 10) / 10;

  const hoursScopeShifts = useMemo(() => {
    if (hoursScope === 'month') {
      return activeAllShifts.filter((s) => s.startDate.startsWith(currentMonthKey));
    }
    return activeAllShifts;
  }, [activeAllShifts, hoursScope, currentMonthKey]);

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

  const todayDate = new Date();
  const todayStr = `${todayDate.getFullYear()}-${String(todayDate.getMonth() + 1).padStart(2, '0')}-${String(todayDate.getDate()).padStart(2, '0')}`;

  return (
    <div className="space-y-2.5" id="google-calendar-applet-view">
      {/* Compact Agenda Toolbar */}
      <div className="bg-white border border-slate-200/80 rounded-2xl shadow-2xs p-2.5 sm:p-3 space-y-2">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          {/* Date Navigation */}
          <div className="flex items-center justify-between sm:justify-start gap-2">
            <h2 className="font-display text-sm sm:text-lg font-extrabold text-slate-900 tracking-tight capitalize">
              {headerTitle}
            </h2>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleToday}
                className="px-2.5 py-1.5 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 hover:text-[#3d7a68] hover:border-[#3d7a68] bg-white active:scale-95 transition cursor-pointer"
              >
                Hoje
              </button>
              <button
                type="button"
                onClick={handlePrev}
                className="p-1.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 active:scale-95 transition cursor-pointer"
                title="Anterior"
                aria-label="Período anterior"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleNext}
                className="p-1.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 active:scale-95 transition cursor-pointer"
                title="Próximo"
                aria-label="Próximo período"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Horizontal View Switcher */}
          <div className="grid grid-cols-4 sm:flex items-center p-1 bg-slate-100 rounded-xl border border-slate-200/60">
            <button
              type="button"
              onClick={() => setViewMode('month')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                viewMode === 'month' ? 'bg-white text-[#3d7a68] shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Mês
            </button>
            <button
              type="button"
              onClick={() => setViewMode('week')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                viewMode === 'week' ? 'bg-white text-[#3d7a68] shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Semana
            </button>
            <button
              type="button"
              onClick={() => setViewMode('day')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                viewMode === 'day' ? 'bg-white text-[#3d7a68] shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Dia
            </button>
            <button
              type="button"
              onClick={() => setViewMode('agenda')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                viewMode === 'agenda' ? 'bg-white text-[#3d7a68] shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Lista
            </button>
          </div>
        </div>

        {/* Streamlined Search, Filter & Worked Hours Summary Row */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 text-xs">
          <div className="relative flex-1 min-w-[135px] sm:max-w-[230px]">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Buscar plantão ou local..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 border border-slate-200 rounded-xl bg-slate-50/70 text-slate-800 placeholder-slate-400 text-xs focus:bg-white focus:outline-none focus:border-[#3d7a68] transition"
            />
          </div>

          <select
            value={filterDutyTypeId}
            onChange={(e) => setFilterDutyTypeId(e.target.value)}
            className="px-2.5 py-1.5 border border-slate-200 rounded-xl bg-white text-slate-700 text-xs font-semibold cursor-pointer focus:outline-none focus:border-[#3d7a68] max-w-[175px]"
          >
            <option value="all">Todos os locais</option>
            <option value="avulso">Extras / Avulsos</option>
            {dutyTypes.map((dt) => (
              <option key={dt.id} value={dt.id}>
                {dt.name}
              </option>
            ))}
          </select>

          {isCalendarMode && onChangeSelectedCalendars && (() => {
            const allIds = availableCalendars.map((c) => c.id);
            const activeIds = selectedCalendarIds !== undefined ? selectedCalendarIds : allIds;
            const selectedCount = availableCalendars.filter(
              (c) => activeIds.includes(c.id) || (Boolean(c.primary) && activeIds.includes('primary'))
            ).length;
            const isFiltered =
              selectedCalendarIds !== undefined &&
              availableCalendars.length > 0 &&
              selectedCount < availableCalendars.length;

            const singleSelectedCal =
              selectedCount === 1
                ? availableCalendars.find(
                    (c) => activeIds.includes(c.id) || (Boolean(c.primary) && activeIds.includes('primary'))
                  )
                : null;

            const label =
              availableCalendars.length === 0
                ? 'Agendas'
                : selectedCount === 0
                ? 'Nenhuma agenda'
                : singleSelectedCal
                ? singleSelectedCal.summary
                : isFiltered
                ? `Agendas (${selectedCount}/${availableCalendars.length})`
                : `Agendas (${availableCalendars.length})`;

            return (
              <button
                type="button"
                onClick={() => setIsCalendarPickerOpen(true)}
                id="calendar-selector-trigger-btn"
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 border rounded-xl text-xs font-semibold cursor-pointer transition max-w-[190px] ${
                  isFiltered || selectedCount === 0
                    ? 'bg-emerald-50/80 border-[#3d7a68]/45 text-[#3d7a68] hover:bg-emerald-50'
                    : 'bg-white border-slate-200 text-slate-700 hover:border-[#3d7a68] hover:text-[#3d7a68]'
                }`}
                title="Selecionar quais agendas do Google exibir"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{label}</span>
              </button>
            );
          })()}

          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 ml-0.5 tabular-nums">
            <span>{monthStats.count} {monthStats.count === 1 ? 'plantão' : 'plantões'}</span>
            <span aria-hidden="true">·</span>
            <span className="font-bold text-[#3d7a68]">{monthStats.totalHours}h trabalhadas</span>
          </div>

          {isCalendarMode && (
            <label className="flex items-center gap-1.5 cursor-pointer text-slate-600 select-none ml-auto text-[11px] font-medium">
              <input
                type="checkbox"
                checked={!onlyShifts}
                onChange={(e) => setOnlyShifts(!e.target.checked)}
                className="rounded border-slate-300 text-[#3d7a68] focus:ring-[#3d7a68] w-3.5 h-3.5 cursor-pointer"
              />
              <span>Outros eventos</span>
            </label>
          )}
        </div>
      </div>

      {/* VIEW RENDER: MONTH VIEW */}
      {viewMode === 'month' && (
        <div className="space-y-2.5">
          <div className="bg-white border border-slate-200/80 rounded-2xl shadow-2xs overflow-hidden">
            {/* Clean Weekday Header */}
            <div className="grid grid-cols-7 border-b border-slate-200/70 bg-slate-50/70 text-center font-bold text-[10px] sm:text-[11px] py-1.5">
              {weekDayLabels.map((lbl) => {
                const isWknd = lbl === 'Dom' || lbl === 'Sáb';
                return (
                  <div key={lbl} className={isWknd ? 'text-slate-400' : 'text-slate-600'}>
                    {lbl}
                  </div>
                );
              })}
            </div>

            {/* MOBILE COMPACT CLEAN GRID + COLOR INDICATORS (No cramped truncated text!) */}
            <div className="grid grid-cols-7 sm:hidden divide-x divide-y divide-slate-100">
              {monthGridDays.map((dayObj) => {
                const dayShifts = shiftsByDate[dayObj.dateStr] || [];
                const dayEvents = eventsByDate[dayObj.dateStr] || [];
                const isToday = dayObj.dateStr === todayStr;
                const isSelected = dayObj.dateStr === selectedDayKey;

                return (
                  <button
                    key={dayObj.dateStr}
                    type="button"
                    onClick={() => setCurrentDate(dayObj.dateObj)}
                    className={`min-h-[46px] p-1 flex flex-col items-center justify-between transition cursor-pointer ${
                      isSelected
                        ? 'bg-emerald-50/85 ring-1 ring-inset ring-[#3d7a68]/40'
                        : !dayObj.isCurrentMonth
                        ? 'bg-slate-50/60 opacity-40'
                        : dayObj.isWeekend
                        ? 'bg-slate-50/45 hover:bg-slate-100/60'
                        : 'bg-white hover:bg-slate-50'
                    }`}
                  >
                    <span
                      className={`w-6 h-6 text-xs font-bold flex items-center justify-center rounded-full tabular-nums ${
                        isToday
                          ? 'bg-[#3d7a68] text-white font-black shadow-2xs'
                          : isSelected
                          ? 'bg-slate-900 text-white font-extrabold'
                          : 'text-slate-800'
                      }`}
                    >
                      {dayObj.dayNum}
                    </span>

                    {/* Color Bars / Dots for Shifts & Events */}
                    <div className="w-full flex items-center justify-center gap-0.5 flex-wrap min-h-[10px]">
                      {dayShifts.slice(0, 3).map((s) => {
                        const dtColor = dutyTypeColorMap[s.dutyTypeId] || DUTY_COLORS[0];
                        return (
                          <span
                            key={s.id}
                            className={`h-1.5 rounded-full ${dayShifts.length === 1 ? 'w-5' : 'w-2'} ${dtColor.badge}`}
                          />
                        );
                      })}
                      {dayShifts.length > 3 && (
                        <span className="text-[9px] font-extrabold text-slate-500 leading-none">
                          +{dayShifts.length - 3}
                        </span>
                      )}
                      {!onlyShifts && dayShifts.length === 0 && dayEvents.length > 0 && (
                        <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* DESKTOP BREATHABLE GRID (Readable shift rows + max 3 visible + "+N mais") */}
            <div className="hidden sm:grid grid-cols-7 auto-rows-fr divide-x divide-y divide-slate-100">
              {monthGridDays.map((dayObj) => {
                const dayShifts = shiftsByDate[dayObj.dateStr] || [];
                const dayEvents = eventsByDate[dayObj.dateStr] || [];
                const isToday = dayObj.dateStr === todayStr;
                const isSelected = dayObj.dateStr === selectedDayKey;
                const dayTotalHours = Math.round(dayShifts.reduce((a, b) => a + (b.hours || 0), 0) * 10) / 10;
                const visibleShifts = dayShifts.slice(0, 3);
                const extraShiftsCount = Math.max(0, dayShifts.length - 3);
                const visibleEvents = !onlyShifts && dayShifts.length < 3 ? dayEvents.slice(0, 3 - dayShifts.length) : [];
                const extraEventsCount = !onlyShifts ? Math.max(0, dayEvents.length - visibleEvents.length) : 0;
                const hiddenTotal = extraShiftsCount + extraEventsCount;

                return (
                  <div
                    key={dayObj.dateStr}
                    onClick={() => {
                      setCurrentDate(dayObj.dateObj);
                      if (dayShifts.length === 0 && dayEvents.length === 0 && dayObj.isCurrentMonth) {
                        onAddManualShiftTrigger(undefined, dayObj.dateStr);
                      }
                    }}
                    className={`group min-h-[84px] p-1.5 flex flex-col transition ${
                      !dayObj.isCurrentMonth
                        ? 'bg-slate-50/60 opacity-45'
                        : isSelected
                        ? 'bg-emerald-50/25'
                        : dayObj.isWeekend
                        ? 'bg-slate-50/40 hover:bg-slate-50/90'
                        : 'bg-white hover:bg-slate-50/60'
                    } ${dayShifts.length === 0 && dayEvents.length === 0 && dayObj.isCurrentMonth ? 'cursor-pointer' : ''}`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span
                        className={`text-[11px] font-bold w-5 h-5 flex items-center justify-center rounded-full tabular-nums ${
                          isToday
                            ? 'bg-[#3d7a68] text-white shadow-2xs font-black'
                            : isSelected
                            ? 'bg-slate-900 text-white font-extrabold'
                            : 'text-slate-700'
                        }`}
                      >
                        {dayObj.dayNum}
                      </span>

                      {dayShifts.length > 0 && dayTotalHours > 0 ? (
                        <span className="text-[9.5px] font-bold text-slate-400 tabular-nums">
                          {dayTotalHours}h
                        </span>
                      ) : dayObj.isCurrentMonth && dayShifts.length === 0 && dayEvents.length === 0 ? (
                        <span className="opacity-0 group-hover:opacity-100 text-[9.5px] font-bold text-[#3d7a68] transition">
                          + Plantão
                        </span>
                      ) : null}
                    </div>

                    <div className="space-y-0.5 flex-1">
                      {visibleShifts.map((s) => {
                        const dtColor = dutyTypeColorMap[s.dutyTypeId] || DUTY_COLORS[0];
                        const timeStr = s.displayAmount || `${s.hours}h`;

                        return (
                          <button
                            key={s.id}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openShiftDetail(s);
                            }}
                            className="w-full text-left px-1.5 py-1 rounded-md bg-white hover:bg-slate-50/90 border border-slate-200/80 hover:border-slate-300 text-[10.5px] leading-tight cursor-pointer transition active:scale-[0.99]"
                          >
                            <div className="flex items-center justify-between gap-1 min-w-0">
                              <span className="flex items-center gap-1 min-w-0">
                                <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dtColor.badge}`} />
                                <span className="font-semibold text-slate-800 truncate">{s.title || s.dutyTypeName}</span>
                              </span>
                              <span className="text-[9.5px] text-slate-400 shrink-0 tabular-nums">{timeStr}</span>
                            </div>
                          </button>
                        );
                      })}

                      {visibleEvents.map((ev) => (
                        <button
                          key={ev.id}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedEvent(ev);
                            setSelectedShift(null);
                          }}
                          className="w-full text-left px-2 py-1 rounded-lg bg-slate-100 border border-slate-200 text-slate-700 text-[10px] font-medium truncate cursor-pointer hover:bg-slate-200 transition"
                          title={ev.summary}
                        >
                          {ev.summary}
                        </button>
                      ))}

                      {hiddenTotal > 0 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setCurrentDate(dayObj.dateObj);
                            setViewMode('day');
                          }}
                          className="w-full text-left px-1.5 py-0.5 text-[10px] font-bold text-[#3d7a68] hover:underline cursor-pointer"
                        >
                          +{hiddenTotal} {hiddenTotal === 1 ? 'outro' : 'outros'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Subtle Location Color Legend */}
            {(activeLegendDutyTypes.list.length > 0 || activeLegendDutyTypes.hasExtra) && (
              <div className="px-3 py-1.5 border-t border-slate-100 bg-slate-50/50 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-slate-600">
                {activeLegendDutyTypes.list.map((dt) => {
                  const c = dutyTypeColorMap[dt.id] || DUTY_COLORS[0];
                  return (
                    <span key={dt.id} className="inline-flex items-center gap-1.5 font-medium">
                      <span className={`w-2 h-2 rounded-full shrink-0 ${c.badge}`} />
                      <span className="truncate max-w-[150px]">{dt.name}</span>
                    </span>
                  );
                })}
                {activeLegendDutyTypes.hasExtra && (
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <span className="w-2 h-2 rounded-full shrink-0 bg-amber-500" />
                    <span>Extra / Avulso</span>
                  </span>
                )}
              </div>
            )}
          </div>

          {/* MOBILE SELECTED-DAY AGENDA PANEL (High readability right below calendar grid!) */}
          <div className="sm:hidden bg-white border border-slate-200/80 rounded-2xl shadow-2xs p-3.5 space-y-3" id="mobile-selected-day-panel">
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-[#3d7a68] capitalize">
                  {selectedDayKey === todayStr ? 'Hoje' : currentDate.toLocaleDateString('pt-BR', { weekday: 'long' })}
                </p>
                <h3 className="font-display text-sm font-extrabold text-slate-900">
                  {currentDate.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long' })}
                </h3>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {selectedDayShifts.length > 0 && (
                  <div className="text-right">
                    <span className="font-display text-xs font-extrabold text-slate-900 tabular-nums block">
                      {formatVal(selectedDayTotalValue)}
                    </span>
                    {selectedDayTotalHours > 0 && (
                      <span className="text-[10px] font-semibold text-slate-500 tabular-nums">
                        {selectedDayTotalHours}h no dia
                      </span>
                    )}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => onAddManualShiftTrigger(undefined, selectedDayKey)}
                  className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-[#3d7a68] font-bold text-xs transition cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Plantão</span>
                </button>
              </div>
            </div>

            {selectedDayShifts.length === 0 && selectedDayEvents.length === 0 ? (
              <p className="text-xs text-slate-500 py-3 text-center">
                Nenhum plantão marcado para este dia. Toque em <strong>+ Plantão</strong> para lançar.
              </p>
            ) : (
              <div className="space-y-2">
                {selectedDayShifts.map((s) => {
                  const dtColor = dutyTypeColorMap[s.dutyTypeId] || DUTY_COLORS[0];
                  return (
                    <div
                      key={s.id}
                      onClick={() => openShiftDetail(s)}
                      className="p-3 rounded-xl border border-slate-200/80 bg-white active:bg-slate-50 flex items-center justify-between gap-2.5 cursor-pointer transition"
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <span className={`w-1 h-7 rounded-full shrink-0 ${dtColor.badge}`} />
                        <div className="min-w-0 flex-1">
                          <h4 className="font-bold text-xs text-slate-900 truncate">
                            {s.title || s.dutyTypeName}
                          </h4>
                          <p className="text-[11px] text-slate-500 truncate tabular-nums">
                            {s.dutyTypeName} · {s.displayAmount || `${s.hours}h`}
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <span className="font-display font-extrabold text-xs text-slate-900 tabular-nums block">
                          {formatVal(s.value)}
                        </span>
                        <span className={`text-[10px] font-semibold ${s.received ? 'text-[#3d7a68]' : 'text-slate-400'}`}>
                          {s.received ? 'Recebido' : 'Pendente'}
                        </span>
                      </div>
                    </div>
                  );
                })}

                {!onlyShifts &&
                  selectedDayEvents.map((ev) => (
                    <div
                      key={ev.id}
                      onClick={() => {
                        setSelectedEvent(ev);
                        setSelectedShift(null);
                      }}
                      className="p-3 rounded-xl bg-slate-100 border border-slate-200 text-slate-800 text-xs font-semibold cursor-pointer flex items-center justify-between gap-2"
                    >
                      <span className="truncate">{ev.summary || '(Sem título)'}</span>
                      <span className="text-[11px] font-bold text-[#3d7a68] shrink-0">Vincular</span>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* VIEW RENDER: WEEK VIEW */}
      {viewMode === 'week' && (
        <div className="bg-white border border-slate-200/80 rounded-2xl shadow-2xs overflow-hidden">
          <div className="px-4 py-2.5 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
            <span className="text-xs font-extrabold text-slate-700">Visão Semanal</span>
            <span className="text-xs font-bold text-[#3d7a68] tabular-nums">
              {totalHoursWeek}h na semana
            </span>
          </div>
          <div className="overflow-x-auto">
            <div className="grid grid-cols-7 divide-x divide-slate-100 min-w-[680px]">
              {Array.from({ length: 7 }).map((_, i) => {
                const d = new Date(currentDate);
                const dayIdx = currentDate.getDay();
                const diffToStart = isMondayStart ? (dayIdx === 0 ? -6 : 1 - dayIdx) : -dayIdx;
                d.setDate(currentDate.getDate() + diffToStart + i);
                const mStr = String(d.getMonth() + 1).padStart(2, '0');
                const dayStr = String(d.getDate()).padStart(2, '0');
                const dateKey = `${d.getFullYear()}-${mStr}-${dayStr}`;
                const isToday = dateKey === todayStr;
                const isWknd = d.getDay() === 0 || d.getDay() === 6;

                const dayShifts = shiftsByDate[dateKey] || [];
                const dayEvents = eventsByDate[dateKey] || [];
                const dayTotalHours = Math.round(dayShifts.reduce((acc, s) => acc + (s.hours || 0), 0) * 10) / 10;

                return (
                  <div key={dateKey} className={`min-h-[210px] flex flex-col ${isWknd ? 'bg-slate-50/40' : 'bg-white'}`}>
                    <div
                      className={`p-2 text-center border-b border-slate-100 ${
                        isToday ? 'bg-emerald-50/70' : 'bg-slate-50/50'
                      }`}
                    >
                      <p className={`text-[10.5px] font-bold ${isWknd ? 'text-slate-400' : 'text-slate-500'}`}>
                        {weekDayLabels[i]}
                      </p>
                      <p
                        className={`text-xs font-extrabold mx-auto mt-0.5 w-6 h-6 flex items-center justify-center rounded-full tabular-nums ${
                          isToday ? 'bg-[#3d7a68] text-white shadow-2xs' : 'text-slate-800'
                        }`}
                      >
                        {d.getDate()}
                      </p>
                      {dayShifts.length > 0 && (
                        <p className="text-[10px] font-extrabold text-[#3d7a68] mt-1 tabular-nums">
                          {dayTotalHours}h
                        </p>
                      )}
                    </div>

                    <div className="p-2 space-y-1.5 flex-1">
                      {dayShifts.map((s) => {
                        const dtColor = dutyTypeColorMap[s.dutyTypeId] || DUTY_COLORS[0];
                        return (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => openShiftDetail(s)}
                            className="w-full text-left p-2 rounded-xl border border-slate-200/80 bg-white hover:border-slate-300 text-xs space-y-1 cursor-pointer transition"
                          >
                            <div className="flex items-start gap-1.5">
                              <span className={`w-1.5 h-1.5 rounded-full shrink-0 mt-1.5 ${dtColor.badge}`} />
                              <span className="font-semibold text-slate-800 leading-snug line-clamp-2">
                                {s.title || s.dutyTypeName}
                              </span>
                            </div>
                            <div className="text-[11px] flex items-center justify-between gap-1 pl-3">
                              <span className="text-slate-400 tabular-nums">{s.displayAmount || `${s.hours}h`}</span>
                              <span
                                className={`font-display font-bold tabular-nums ${
                                  s.received ? 'text-[#3d7a68]' : 'text-slate-700'
                                }`}
                              >
                                {formatVal(s.value)}
                              </span>
                            </div>
                          </button>
                        );
                      })}

                      {!onlyShifts &&
                        dayEvents.map((ev) => (
                          <button
                            key={ev.id}
                            type="button"
                            onClick={() => {
                              setSelectedEvent(ev);
                              setSelectedShift(null);
                            }}
                            className="w-full text-left p-1.5 rounded-xl bg-slate-100 border border-slate-200 text-slate-800 text-[11px] font-medium cursor-pointer hover:bg-slate-200 transition"
                          >
                            {ev.summary}
                          </button>
                        ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* VIEW RENDER: DAY VIEW */}
      {viewMode === 'day' && (
        <div className="bg-white border border-slate-200/80 rounded-2xl shadow-2xs p-4 space-y-3">
          <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
            <h3 className="font-display text-sm sm:text-base font-extrabold text-slate-900 capitalize">
              {currentDate.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' })}
            </h3>
            <span className="text-xs font-bold text-[#3d7a68] tabular-nums">
              {totalHoursDay}h no dia
            </span>
          </div>

          {(() => {
            const dayShifts = shiftsByDate[selectedDayKey] || [];
            const dayEvents = eventsByDate[selectedDayKey] || [];

            if (dayShifts.length === 0 && dayEvents.length === 0) {
              return (
                <div className="text-center py-10 text-slate-400 space-y-3">
                  <CalendarIcon className="w-9 h-9 mx-auto opacity-40" />
                  <p className="text-xs font-semibold text-slate-500">Nenhum plantão agendado para este dia.</p>
                  <button
                    type="button"
                    onClick={() => onAddManualShiftTrigger(undefined, selectedDayKey)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#3d7a68] hover:bg-[#326556] text-white text-xs font-bold transition cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Adicionar neste dia</span>
                  </button>
                </div>
              );
            }

            return (
              <div className="space-y-2.5">
                {dayShifts.map((s) => {
                  const dtColor = dutyTypeColorMap[s.dutyTypeId] || DUTY_COLORS[0];
                  return (
                    <div
                      key={s.id}
                      onClick={() => openShiftDetail(s)}
                      className="p-3.5 rounded-2xl border border-slate-200/80 bg-white hover:border-slate-300 flex items-center justify-between gap-3 cursor-pointer transition"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className={`w-2 h-2 rounded-full shrink-0 ${dtColor.badge}`} />
                          <h4 className="font-bold text-sm text-slate-900 truncate">{s.title || s.dutyTypeName}</h4>
                        </div>
                        <p className="text-xs text-slate-500 flex items-center gap-2 pl-4 tabular-nums">
                          <span>{s.displayAmount || `${s.hours}h`}</span>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{s.dutyTypeName}</span>
                        </p>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        <span className="font-display font-extrabold text-sm text-slate-900 tabular-nums">
                          {formatVal(s.value)}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleReceived(s.id);
                          }}
                          className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition cursor-pointer border ${
                            s.received
                              ? 'bg-[#3d7a68] text-white border-[#3d7a68]'
                              : 'bg-white text-slate-600 border-slate-200 hover:border-[#3d7a68]'
                          }`}
                        >
                          {s.received ? 'Recebido' : 'Pendente'}
                        </button>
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
                      className="p-3 rounded-2xl bg-slate-100 border border-slate-200 text-slate-800 text-xs font-semibold cursor-pointer hover:bg-slate-200 transition flex items-center justify-between gap-2"
                    >
                      <span className="truncate">{ev.summary || '(Sem título)'}</span>
                      <span className="text-[11px] font-bold text-[#3d7a68] shrink-0">Vincular local</span>
                    </div>
                  ))}
              </div>
            );
          })()}
        </div>
      )}

      {/* VIEW RENDER: AGENDA / LIST VIEW */}
      {viewMode === 'agenda' && (
        <div className="bg-white border border-slate-200/80 rounded-2xl shadow-2xs p-3.5 sm:p-4 space-y-3">
          {agendaMonthShifts.length === 0 ? (
            <div className="text-center py-10 text-slate-400 space-y-2">
              <CalendarIcon className="w-9 h-9 mx-auto opacity-40" />
              <p className="text-xs font-semibold text-slate-500">Nenhum plantão neste mês.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {agendaMonthShifts.map((s) => {
                const dtColor = dutyTypeColorMap[s.dutyTypeId] || DUTY_COLORS[0];
                return (
                  <div
                    key={s.id}
                    onClick={() => openShiftDetail(s)}
                    className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3 cursor-pointer hover:bg-slate-50/70 px-1.5 rounded-xl transition"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="text-center min-w-[44px] py-1 px-1.5 bg-slate-100 rounded-xl shrink-0">
                        <span className="text-[9px] font-bold text-slate-500 uppercase block leading-none">
                          {new Date(s.startDate + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'short' })}
                        </span>
                        <span className="text-sm font-black text-slate-800 block mt-0.5 tabular-nums">
                          {s.startDate.split('-')[2]}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className={`w-2 h-2 rounded-full shrink-0 ${dtColor.badge}`} />
                          <h4 className="font-bold text-xs sm:text-sm text-slate-900 truncate">{s.title || s.dutyTypeName}</h4>
                        </div>
                        <p className="text-[11px] text-slate-500 truncate pl-3.5">
                          {s.dutyTypeName} · {s.displayAmount || `${s.hours}h`}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-display font-extrabold text-xs sm:text-sm text-slate-900 tabular-nums">
                        {formatVal(s.value)}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleReceived(s.id);
                        }}
                        className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition cursor-pointer ${
                          s.received
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                        }`}
                      >
                        {s.received ? 'Recebido' : 'Pendente'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Média de Horas & Distribuição por Local */}
      <section className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200/80 shadow-2xs space-y-3" id="hours-trends-analytics-section">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#3d7a68]" />
            <h2 className="font-display text-sm font-extrabold text-slate-900">
              Média de Horas & Distribuição por Local
            </h2>
          </div>

          <div className="grid grid-cols-2 sm:flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200/60">
            <button
              type="button"
              onClick={() => setHoursScope('month')}
              className={`px-3 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                hoursScope === 'month' ? 'bg-white text-[#3d7a68] shadow-2xs' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Mês Selecionado
            </button>
            <button
              type="button"
              onClick={() => setHoursScope('all')}
              className={`px-3 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                hoursScope === 'all' ? 'bg-white text-[#3d7a68] shadow-2xs' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Histórico Geral
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
          <div>
            <span className="text-[9px] font-bold text-slate-400 uppercase block">Média Mensal</span>
            <span className="font-display text-xs sm:text-sm font-extrabold text-[#3d7a68] tabular-nums">{monthlyAvgHours}h / mês</span>
          </div>
          <div>
            <span className="text-[9px] font-bold text-slate-400 uppercase block">Média Semanal</span>
            <span className="font-display text-xs sm:text-sm font-extrabold text-indigo-600 tabular-nums">{weeklyAvgHours}h / sem</span>
          </div>
          <div>
            <span className="text-[9px] font-bold text-slate-400 uppercase block">Total ({hoursScope === 'month' ? 'Mês' : 'Geral'})</span>
            <span className="font-display text-xs sm:text-sm font-extrabold text-slate-800 tabular-nums">{totalScopeHours}h</span>
          </div>
          <div>
            <span className="text-[9px] font-bold text-slate-400 uppercase block">Locais Ativos</span>
            <span className="font-display text-xs sm:text-sm font-extrabold text-amber-600 tabular-nums">{hoursPieData.length} {hoursPieData.length === 1 ? 'local' : 'locais'}</span>
          </div>
        </div>

        {hoursPieData.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-center">
            <div className="h-[175px] w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={hoursPieData} cx="50%" cy="50%" innerRadius={34} outerRadius={62} paddingAngle={3} dataKey="value">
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

            <div className="max-h-[175px] overflow-y-auto divide-y divide-slate-100 pr-1">
              {hoursPieData.map((item, idx) => (
                <div key={item.name} className="flex items-center justify-between py-2 px-1 text-xs">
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
          <div className="py-6 text-center text-xs text-slate-400 bg-slate-50/50 rounded-xl border border-slate-100">
            Nenhum plantão com horas registradas no período.
          </div>
        )}
      </section>

      {/* SINGLE FLOATING + BUTTON FOR AGENDA */}
      <button
        type="button"
        onClick={() => onAddManualShiftTrigger(undefined, viewMode === 'day' || viewMode === 'month' ? selectedDayKey : undefined)}
        aria-label="Adicionar plantão"
        title="Adicionar plantão"
        id="home-fab-add-shift"
        className="fixed bottom-20 right-4 md:bottom-8 md:right-8 z-30 w-14 h-14 rounded-full bg-[#3d7a68] hover:bg-[#326455] text-white shadow-lg shadow-emerald-950/20 flex items-center justify-center active:scale-95 transition cursor-pointer"
      >
        <Plus className="w-6 h-6" />
      </button>

      {/* DETAILED SHIFT BOTTOM SHEET */}
      {selectedShift && (
        <div
          className="fixed inset-0 bg-slate-900/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 z-50"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setSelectedShift(null);
              setIsEditingValue(false);
            }
          }}
        >
          <div className="bg-white border-t sm:border border-slate-200 rounded-t-3xl sm:rounded-2xl shadow-2xl w-full max-w-md overflow-hidden max-h-[92vh] flex flex-col">
            <div className="sm:hidden flex justify-center pt-2.5 pb-1 bg-[#3d7a68]">
              <span className="w-10 h-1 rounded-full bg-white/40" />
            </div>
            <div className="px-5 py-3.5 bg-[#3d7a68] text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CalendarIcon className="w-4.5 h-4.5 text-emerald-200" />
                <h3 className="font-display font-extrabold text-sm">Detalhes do Plantão</h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedShift(null);
                  setIsEditingValue(false);
                }}
                className="p-1 text-white/80 hover:text-white rounded-lg transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-5 space-y-4 text-xs overflow-y-auto">
              <div>
                <p className="text-slate-400 font-bold uppercase text-[10px]">Título / Local</p>
                <h4 className="font-extrabold text-base text-slate-900 mt-0.5">
                  {selectedShift.title || selectedShift.dutyTypeName}
                </h4>
              </div>

              <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 rounded-xl border border-slate-100">
                <div>
                  <p className="text-slate-400 font-bold text-[10px]">Data</p>
                  <p className="font-extrabold text-slate-800 text-xs mt-0.5">
                    {new Date(selectedShift.startDate + 'T12:00:00').toLocaleDateString('pt-BR', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </p>
                </div>
                <div>
                  <p className="text-slate-400 font-bold text-[10px]">
                    {selectedShift.extraMode === 'package'
                      ? 'Modalidade'
                      : selectedShift.quantity
                      ? 'Produtividade'
                      : 'Carga Horária'}
                  </p>
                  <p className="font-extrabold text-slate-800 text-xs mt-0.5">
                    {selectedShift.displayAmount || `${selectedShift.hours} horas`}
                  </p>
                </div>
                <div>
                  <p className="text-slate-400 font-bold text-[10px]">Depósito</p>
                  <p className="font-extrabold text-slate-800 text-xs mt-0.5">
                    {selectedShift.paymentDate
                      ? new Date(selectedShift.paymentDate).toLocaleDateString('pt-BR')
                      : 'Não definida'}
                  </p>
                </div>
                <div>
                  <p className="text-slate-400 font-bold text-[10px]">Mês Orçamentário</p>
                  <p className="font-extrabold text-emerald-800 text-xs mt-0.5">
                    {selectedShift.budgetMonthKey
                      ? selectedShift.budgetMonthKey.split('-').reverse().join('/')
                      : selectedShift.paymentMonthKey
                      ? selectedShift.paymentMonthKey.split('-').reverse().join('/')
                      : 'Padrão'}
                  </p>
                </div>
                <div>
                  <p className="text-slate-400 font-bold text-[10px]">Local / Regra</p>
                  <p className="font-extrabold text-[#3d7a68] text-xs mt-0.5">{selectedShift.dutyTypeName}</p>
                </div>
                <div>
                  <p className="text-slate-400 font-bold text-[10px]">Renda</p>
                  <p className="font-extrabold text-slate-800 text-xs mt-0.5">
                    {selectedShift.incomeType === 'bruto' ? 'Bruto (PJ/RPA)' : 'Líquido'}
                  </p>
                </div>
              </div>

              <div className="p-3 bg-emerald-50/60 border border-emerald-100 rounded-xl space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-emerald-800 font-bold text-[10px]">Valor do Plantão</p>
                    <p className="font-display font-extrabold text-lg text-emerald-950 mt-0.5 tabular-nums">
                      {formatVal(selectedShift.value)}
                    </p>
                  </div>

                  {!isEditingValue && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsEditingValue(true);
                        setCalEditError(null);
                        setEditingValue(String(selectedShift.value));
                        setEditShiftScope('single');
                        setEditShiftEffectiveMonth(selectedShift.paymentMonthKey || (selectedShift.startDate ? selectedShift.startDate.substring(0, 7) : ''));
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-emerald-200 text-xs font-bold text-[#3d7a68] hover:bg-emerald-50 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Editar valor</span>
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
                      <label className="text-[10px] font-bold text-slate-500 uppercase">Novo Valor (R$)</label>
                      <input
                        type="number"
                        step="0.01"
                        value={editingValue}
                        onChange={(e) => {
                          setEditingValue(e.target.value);
                          if (calEditError) setCalEditError(null);
                        }}
                        className="w-full px-3 py-2 border border-emerald-300 rounded-lg text-sm font-bold text-slate-900 bg-white focus:outline-[#3d7a68]"
                        placeholder="Ex: 1400.00"
                      />
                    </div>

                    {selectedShift.dutyTypeId === 'avulso' || Boolean(selectedShift.isExtra) || !dutyTypes.some((d) => d.id === selectedShift.dutyTypeId) ? (
                      <div className="p-2.5 bg-white rounded-lg border border-slate-200 text-xs text-slate-700">
                        <span className="font-bold block text-slate-900">Plantão Individual / Extra</span>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          O novo valor será aplicado diretamente neste plantão.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-slate-500 uppercase block">Aplicar novo valor em:</label>
                        <div className="space-y-1.5 text-xs">
                          <label className={`flex items-start gap-2 p-2 rounded-lg border cursor-pointer transition ${editShiftScope === 'single' ? 'bg-white border-[#3d7a68] font-semibold' : 'bg-white/60 border-slate-200 text-slate-600'}`}>
                            <input
                              type="radio"
                              name="calShiftScope"
                              checked={editShiftScope === 'single'}
                              onChange={() => setEditShiftScope('single')}
                              className="mt-0.5 text-[#3d7a68]"
                            />
                            <div className="flex-1">
                              <span className="text-slate-800">Apenas neste plantão</span>
                            </div>
                          </label>

                          <label className={`flex items-start gap-2 p-2 rounded-lg border cursor-pointer transition ${editShiftScope === 'this_month' ? 'bg-white border-[#3d7a68] font-semibold' : 'bg-white/60 border-slate-200 text-slate-600'}`}>
                            <input
                              type="radio"
                              name="calShiftScope"
                              checked={editShiftScope === 'this_month'}
                              onChange={() => setEditShiftScope('this_month')}
                              className="mt-0.5 text-[#3d7a68]"
                            />
                            <div className="flex-1">
                              <span className="text-slate-800">Apenas neste mês</span>
                            </div>
                          </label>

                          <label className={`flex items-start gap-2 p-2 rounded-lg border cursor-pointer transition ${editShiftScope === 'from_month' ? 'bg-white border-[#3d7a68] font-semibold' : 'bg-white/60 border-slate-200 text-slate-600'}`}>
                            <input
                              type="radio"
                              name="calShiftScope"
                              checked={editShiftScope === 'from_month'}
                              onChange={() => setEditShiftScope('from_month')}
                              className="mt-0.5 text-[#3d7a68]"
                            />
                            <div className="flex-1 flex items-center justify-between gap-2">
                              <span className="text-slate-800">A partir de um mês</span>
                              {editShiftScope === 'from_month' && (
                                <input
                                  type="month"
                                  value={editShiftEffectiveMonth}
                                  onChange={(e) => setEditShiftEffectiveMonth(e.target.value)}
                                  className="px-2 py-0.5 border border-emerald-300 rounded text-xs bg-white text-slate-900 font-bold"
                                />
                              )}
                            </div>
                          </label>

                          <label className={`flex items-start gap-2 p-2 rounded-lg border cursor-pointer transition ${editShiftScope === 'all' ? 'bg-white border-[#3d7a68] font-semibold' : 'bg-white/60 border-slate-200 text-slate-600'}`}>
                            <input
                              type="radio"
                              name="calShiftScope"
                              checked={editShiftScope === 'all'}
                              onChange={() => setEditShiftScope('all')}
                              className="mt-0.5 text-[#3d7a68]"
                            />
                            <div className="flex-1">
                              <span className="text-slate-800">Em todos os plantões deste local</span>
                            </div>
                          </label>
                        </div>
                      </div>
                    )}

                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setIsEditingValue(false)}
                        className="px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-lg font-semibold cursor-pointer"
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
                        className="px-3.5 py-1.5 bg-[#3d7a68] hover:bg-[#346959] text-white rounded-lg font-bold text-xs cursor-pointer"
                      >
                        Salvar Valor
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onToggleReceived(selectedShift.id);
                    setSelectedShift((prev) => (prev ? { ...prev, received: !prev.received } : null));
                  }}
                  className={`w-full py-2.5 rounded-xl font-extrabold text-xs flex items-center justify-center gap-2 transition cursor-pointer ${
                    selectedShift.received
                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                      : 'bg-amber-500 hover:bg-amber-600 text-white'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {selectedShift.received ? 'Plantão Recebido (Desmarcar)' : 'Marcar Como Recebido'}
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

      {/* NON-SHIFT EVENT BOTTOM SHEET */}
      {isCalendarMode && selectedEvent && (
        <div
          className="fixed inset-0 bg-slate-900/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 z-50"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedEvent(null);
          }}
        >
          <div className="bg-white border-t sm:border border-slate-200 rounded-t-3xl sm:rounded-2xl shadow-xl w-full max-w-md p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-5 space-y-4">
            <div className="sm:hidden flex justify-center -mt-2 pb-1">
              <span className="w-10 h-1 rounded-full bg-slate-300" />
            </div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <CalendarIcon className="w-5 h-5 text-[#3d7a68]" />
                <h3 className="font-extrabold text-sm text-slate-900">Evento da Agenda Google</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedEvent(null)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded-lg transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Título do Evento</span>
              <p className="font-extrabold text-base text-slate-900 mt-0.5">{selectedEvent.summary || '(Sem título)'}</p>
            </div>

            <div className="space-y-1 text-xs text-slate-600 bg-slate-50 p-3 rounded-xl border border-slate-100">
              {selectedEvent.start && (
                <p className="flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-slate-400" />
                  <span>
                    Data:{' '}
                    <strong className="text-slate-800">
                      {selectedEvent.start.dateTime
                        ? new Date(selectedEvent.start.dateTime).toLocaleDateString('pt-BR')
                        : selectedEvent.start.date
                        ? selectedEvent.start.date.split('-').reverse().join('/')
                        : '-'}
                    </strong>
                  </span>
                </p>
              )}
              {selectedEvent.location && (
                <p className="flex items-center gap-1.5 pt-1">
                  <MapPin className="w-3.5 h-3.5 text-slate-400" />
                  <span>{selectedEvent.location}</span>
                </p>
              )}
            </div>

            <div className="pt-2 border-t border-slate-100 space-y-2.5">
              <span className="text-xs font-bold text-slate-700 block">
                Transformar este evento em um Plantão:
              </span>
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
                className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-[#3d7a68] cursor-pointer"
              >
                <option value="" disabled>
                  Selecione o local correspondente...
                </option>
                {dutyTypes.map((dt) => (
                  <option key={dt.id} value={dt.id}>
                    {dt.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      )}

      {/* GOOGLE CALENDAR PICKER BOTTOM SHEET */}
      {isCalendarMode && isCalendarPickerOpen && onChangeSelectedCalendars && (() => {
        const allIds = availableCalendars.map((c) => c.id);
        const currentSelectedIds =
          selectedCalendarIds !== undefined ? selectedCalendarIds : allIds;

        const isCalChecked = (cal: GoogleCalendarInfo) =>
          currentSelectedIds.includes(cal.id) ||
          (Boolean(cal.primary) && currentSelectedIds.includes('primary'));

        const toggleCalendar = (cal: GoogleCalendarInfo) => {
          const currentlyOn = isCalChecked(cal);
          let next: string[];
          if (currentlyOn) {
            next = currentSelectedIds.filter(
              (id) => id !== cal.id && !(cal.primary && id === 'primary')
            );
          } else {
            next = Array.from(new Set([...currentSelectedIds, cal.id]));
          }
          onChangeSelectedCalendars(next);
        };

        const selectOnlyCalendar = (calId: string) => {
          onChangeSelectedCalendars([calId]);
        };

        const selectAllCalendars = () => {
          onChangeSelectedCalendars(allIds);
        };

        const selectedCount = availableCalendars.filter(isCalChecked).length;

        return (
          <div
            className="fixed inset-0 bg-slate-900/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 z-50"
            onClick={(e) => {
              if (e.target === e.currentTarget) setIsCalendarPickerOpen(false);
            }}
            id="calendar-picker-overlay"
          >
            <div className="bg-white border-t sm:border border-slate-200 rounded-t-3xl sm:rounded-2xl shadow-2xl w-full max-w-md max-h-[88vh] flex flex-col overflow-hidden">
              <div className="sm:hidden flex justify-center pt-2.5 pb-1 bg-slate-50/70">
                <span className="w-10 h-1 rounded-full bg-slate-300" />
              </div>

              <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-slate-100">
                <div>
                  <h3 className="font-display font-extrabold text-base text-slate-900">
                    Selecionar agendas do Google
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                    Exiba apenas as agendas com seus plantões para não misturar com reuniões ou compromissos.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsCalendarPickerOpen(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-2.5">
                {availableCalendars.length === 0 ? (
                  <div className="text-center py-6 space-y-3">
                    <p className="text-xs text-slate-500 leading-relaxed">
                      Nenhuma agenda carregada ainda. Sincronize sua conta Google para listar todas as suas agendas.
                    </p>
                    {onSyncCalendar && (
                      <button
                        type="button"
                        onClick={onSyncCalendar}
                        disabled={isSyncing}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#3d7a68] hover:bg-[#326556] text-white text-xs font-bold transition cursor-pointer disabled:opacity-60"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                        <span>{isSyncing ? 'Carregando...' : 'Buscar agendas do Google'}</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between text-[11px] pb-1">
                      <span className="font-semibold text-slate-500">
                        {selectedCount} de {availableCalendars.length} selecionada(s)
                      </span>
                      {selectedCount < availableCalendars.length && (
                        <button
                          type="button"
                          onClick={selectAllCalendars}
                          className="font-bold text-[#3d7a68] hover:underline cursor-pointer"
                        >
                          Selecionar todas
                        </button>
                      )}
                    </div>

                    <div className="space-y-2">
                      {availableCalendars.map((cal) => {
                        const checked = isCalChecked(cal);
                        return (
                          <div
                            key={cal.id}
                            className={`flex items-center justify-between gap-2.5 p-3 rounded-xl border transition ${
                              checked
                                ? 'bg-emerald-50/45 border-[#3d7a68]/45'
                                : 'bg-white border-slate-200 hover:bg-slate-50/70'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => toggleCalendar(cal)}
                              className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                            >
                              <span
                                className={`w-4.5 h-4.5 rounded-md border flex items-center justify-center shrink-0 transition ${
                                  checked
                                    ? 'bg-[#3d7a68] border-[#3d7a68] text-white'
                                    : 'bg-white border-slate-300 text-transparent'
                                }`}
                              >
                                <Check className="w-3 h-3" strokeWidth={3} />
                              </span>
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: cal.backgroundColor || '#3d7a68' }}
                              />
                              <div className="min-w-0 flex-1">
                                <p className="text-xs font-bold text-slate-900 truncate">
                                  {cal.summary}
                                </p>
                                {cal.primary && (
                                  <span className="text-[10px] font-semibold text-slate-500">
                                    Agenda principal da conta
                                  </span>
                                )}
                              </div>
                            </button>

                            <button
                              type="button"
                              onClick={() => selectOnlyCalendar(cal.id)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer shrink-0 ${
                                checked && selectedCount === 1
                                  ? 'bg-[#3d7a68] text-white'
                                  : 'bg-slate-100 hover:bg-emerald-100 text-slate-600 hover:text-[#3d7a68]'
                              }`}
                            >
                              Só esta
                            </button>
                          </div>
                        );
                      })}
                    </div>

                    {selectedCount === 0 && (
                      <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
                        Nenhuma agenda selecionada. Apenas os plantões lançados manualmente aparecerão no app.
                      </div>
                    )}
                  </>
                )}
              </div>

              <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50/70 pb-[calc(0.9rem+env(safe-area-inset-bottom))] sm:pb-3.5 flex items-center justify-between gap-2">
                {onSyncCalendar ? (
                  <button
                    type="button"
                    onClick={onSyncCalendar}
                    disabled={isSyncing}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:border-[#3d7a68] hover:text-[#3d7a68] text-slate-700 text-xs font-bold transition cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                    <span>{isSyncing ? 'Sincronizando...' : 'Atualizar do Google'}</span>
                  </button>
                ) : (
                  <span />
                )}

                <button
                  type="button"
                  onClick={() => setIsCalendarPickerOpen(false)}
                  className="px-4 py-2 rounded-xl bg-[#3d7a68] hover:bg-[#326556] text-white text-xs font-bold transition cursor-pointer shadow-xs"
                >
                  Concluir
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
