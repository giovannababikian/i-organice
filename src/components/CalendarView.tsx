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
} from 'lucide-react';
import { Shift, CalendarEvent, DutyType, Override } from '@/src/types';
import { fmtBRL } from '@/src/lib/calculationsHelper';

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

    const days: { dateStr: string; dayNum: number; isCurrentMonth: boolean; dateObj: Date }[] = [];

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

  const totalHoursDay = useMemo(() => {
    const dayShifts = shiftsByDate[selectedDayKey] || [];
    return dayShifts.reduce((acc, s) => acc + (s.hours || 0), 0);
  }, [shiftsByDate, selectedDayKey]);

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
    return sum;
  }, [currentDate, isMondayStart, shiftsByDate]);

  const agendaMonthShifts = useMemo(() => {
    return activeShifts
      .filter((s) => s.startDate.startsWith(currentMonthKey))
      .sort((a, b) => (a.startDate < b.startDate ? -1 : 1));
  }, [activeShifts, currentMonthKey]);

  const todayDate = new Date();
  const todayStr = `${todayDate.getFullYear()}-${String(todayDate.getMonth() + 1).padStart(2, '0')}-${String(todayDate.getDate()).padStart(2, '0')}`;

  return (
    <div className="space-y-3" id="google-calendar-applet-view">
      {/* Compact Agenda Toolbar */}
      <div className="bg-white border border-slate-200/80 rounded-2xl shadow-2xs p-3 sm:p-4 space-y-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          {/* Date Navigation */}
          <div className="flex items-center justify-between sm:justify-start gap-2.5">
            <div className="flex items-center gap-1.5">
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
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleNext}
                className="p-1.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 active:scale-95 transition cursor-pointer"
                title="Próximo"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
            <h2 className="font-display text-base sm:text-lg font-extrabold text-slate-900 tracking-tight">
              {headerTitle}
            </h2>
          </div>

          {/* Horizontal View Switcher */}
          <div className="grid grid-cols-4 sm:flex items-center p-1 bg-slate-100 rounded-xl border border-slate-200/60">
            <button
              type="button"
              onClick={() => setViewMode('month')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                viewMode === 'month' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Mês
            </button>
            <button
              type="button"
              onClick={() => setViewMode('week')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                viewMode === 'week' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Semana
            </button>
            <button
              type="button"
              onClick={() => setViewMode('day')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                viewMode === 'day' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Dia
            </button>
            <button
              type="button"
              onClick={() => setViewMode('agenda')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                viewMode === 'agenda' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Lista
            </button>
          </div>
        </div>

        {/* Compact Search & Filter Row */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 text-xs">
          <div className="relative flex-1 min-w-[140px] sm:max-w-[230px]">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Buscar plantão ou local..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 border border-slate-200 rounded-xl bg-slate-50/60 text-slate-800 placeholder-slate-400 text-xs focus:bg-white focus:outline-none focus:border-[#3d7a68] transition"
            />
          </div>

          <select
            value={filterDutyTypeId}
            onChange={(e) => setFilterDutyTypeId(e.target.value)}
            className="px-2.5 py-1.5 border border-slate-200 rounded-xl bg-white text-slate-700 text-xs font-semibold cursor-pointer focus:outline-none focus:border-[#3d7a68] max-w-[180px]"
          >
            <option value="all">Todos os locais</option>
            <option value="avulso">Extras / Avulsos</option>
            {dutyTypes.map((dt) => (
              <option key={dt.id} value={dt.id}>
                {dt.name}
              </option>
            ))}
          </select>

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
        <div className="bg-white border border-slate-200/80 rounded-2xl shadow-2xs overflow-hidden">
          <div className="grid grid-cols-7 border-b border-slate-100 bg-slate-50/80 text-center font-bold text-[11px] text-slate-500 py-2">
            {weekDayLabels.map((lbl) => (
              <div key={lbl}>{lbl}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 auto-rows-fr divide-x divide-y divide-slate-100">
            {monthGridDays.map((dayObj) => {
              const dayShifts = shiftsByDate[dayObj.dateStr] || [];
              const dayEvents = eventsByDate[dayObj.dateStr] || [];
              const isToday = dayObj.dateStr === todayStr;
              const dayTotalHours = dayShifts.reduce((a, b) => a + (b.hours || 0), 0);
              const dayTotalValue = dayShifts.reduce((a, b) => a + (b.value || 0), 0);

              return (
                <div
                  key={dayObj.dateStr}
                  onClick={() => {
                    if (dayShifts.length === 0 && dayEvents.length === 0 && dayObj.isCurrentMonth) {
                      onAddManualShiftTrigger(undefined, dayObj.dateStr);
                    }
                  }}
                  className={`min-h-[76px] sm:min-h-[104px] p-1 sm:p-1.5 flex flex-col transition ${
                    !dayObj.isCurrentMonth
                      ? 'bg-slate-50/40 opacity-45'
                      : dayShifts.length === 0 && dayEvents.length === 0
                      ? 'bg-white hover:bg-emerald-50/20 cursor-pointer'
                      : 'bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1 px-0.5">
                    <span
                      className={`text-[11px] sm:text-xs font-bold w-5 h-5 sm:w-6 sm:h-6 flex items-center justify-center rounded-full ${
                        isToday
                          ? 'bg-[#3d7a68] text-white shadow-2xs font-black'
                          : 'text-slate-700'
                      }`}
                    >
                      {dayObj.dayNum}
                    </span>

                    {dayShifts.length > 0 && dayTotalHours > 0 && (
                      <span
                        className="hidden sm:inline text-[9px] font-extrabold text-[#3d7a68] bg-emerald-50 border border-emerald-100 px-1 py-0.5 rounded"
                        title={`Total: ${dayTotalHours}h (${formatVal(dayTotalValue)})`}
                      >
                        {dayTotalHours}h
                      </span>
                    )}
                  </div>

                  <div className="space-y-1 flex-1 overflow-y-auto max-h-[96px] sm:max-h-[115px] scrollbar-thin pr-0.5">
                    {dayShifts.map((s) => {
                      const dtColor = dutyTypeColorMap[s.dutyTypeId] || DUTY_COLORS[0];
                      const timeStr = s.displayAmount || `${s.hours}h`;

                      return (
                        <div
                          key={s.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            openShiftDetail(s);
                          }}
                          className={`p-1 sm:p-1.5 rounded-lg border text-[10px] sm:text-[11px] leading-tight cursor-pointer transition hover:shadow-xs active:scale-[0.98] ${
                            s.received
                              ? 'bg-emerald-50/85 border-emerald-200 text-emerald-950'
                              : `${dtColor.bg}`
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1 font-bold truncate">
                            <span className="truncate">{s.title || s.dutyTypeName}</span>
                            <span className="hidden sm:inline text-[9px] opacity-80 shrink-0 font-mono">
                              {timeStr}
                            </span>
                          </div>

                          <div className="flex items-center justify-between gap-1 mt-0.5 text-[9px] sm:text-[10px]">
                            <span className="font-extrabold opacity-90 truncate tabular-nums">
                              {formatVal(s.value)}
                            </span>
                            {s.received ? (
                              <CheckCircle2 className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-emerald-600 shrink-0" />
                            ) : (
                              <Clock className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-amber-600 shrink-0" />
                            )}
                          </div>
                        </div>
                      );
                    })}

                    {!onlyShifts &&
                      dayEvents.map((ev) => (
                        <div
                          key={ev.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedEvent(ev);
                            setSelectedShift(null);
                          }}
                          className="p-1 rounded-md bg-slate-100 border border-slate-200 text-slate-700 text-[9px] sm:text-[10px] font-medium truncate cursor-pointer hover:bg-slate-200 transition"
                          title={ev.summary}
                        >
                          {ev.summary}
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
        <div className="bg-white border border-slate-200/80 rounded-2xl shadow-2xs overflow-hidden">
          <div className="px-3.5 py-2.5 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
            <span className="text-xs font-extrabold text-slate-700 uppercase tracking-wider">Visão Semanal</span>
            <span className="text-xs font-bold text-[#3d7a68] bg-[#e7f1ee] px-2.5 py-0.5 rounded-full">
              {totalHoursWeek}h na semana
            </span>
          </div>
          <div className="overflow-x-auto">
            <div className="grid grid-cols-7 divide-x divide-slate-100 min-w-[640px]">
              {Array.from({ length: 7 }).map((_, i) => {
                const d = new Date(currentDate);
                const dayIdx = currentDate.getDay();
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
                  <div key={dateKey} className="min-h-[320px] flex flex-col bg-white">
                    <div
                      className={`p-2 text-center border-b border-slate-100 ${
                        isToday ? 'bg-emerald-50/60' : 'bg-slate-50/50'
                      }`}
                    >
                      <p className="text-[11px] font-bold text-slate-500">{weekDayLabels[i]}</p>
                      <p
                        className={`text-sm font-extrabold mx-auto mt-0.5 w-7 h-7 flex items-center justify-center rounded-full ${
                          isToday ? 'bg-[#3d7a68] text-white' : 'text-slate-800'
                        }`}
                      >
                        {d.getDate()}
                      </p>
                      {dayShifts.length > 0 && (
                        <p className="text-[10px] font-extrabold text-[#3d7a68] mt-1 tabular-nums">
                          {dayTotalHours}h · {formatVal(dayTotalValue)}
                        </p>
                      )}
                    </div>

                    <div className="p-1.5 space-y-1.5 flex-1 overflow-y-auto">
                      {dayShifts.map((s) => {
                        const dtColor = dutyTypeColorMap[s.dutyTypeId] || DUTY_COLORS[0];
                        return (
                          <div
                            key={s.id}
                            onClick={() => openShiftDetail(s)}
                            className={`p-2 rounded-xl border text-xs space-y-1 cursor-pointer transition hover:shadow-xs ${
                              s.received
                                ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                                : `${dtColor.bg}`
                            }`}
                          >
                            <div className="font-extrabold leading-snug">{s.title || s.dutyTypeName}</div>
                            <div className="text-[11px] opacity-85 flex items-center justify-between gap-1">
                              <span>{s.displayAmount || `${s.hours}h`}</span>
                              <span className="font-mono font-bold tabular-nums">{formatVal(s.value)}</span>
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
                            className="p-1.5 rounded-xl bg-slate-100 border border-slate-200 text-slate-800 text-[11px] font-medium cursor-pointer hover:bg-slate-200 transition"
                          >
                            {ev.summary}
                          </div>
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
            <span className="text-xs font-bold text-[#3d7a68] bg-[#e7f1ee] px-2.5 py-0.5 rounded-full">
              {totalHoursDay}h no dia
            </span>
          </div>

          {(() => {
            const dayShifts = shiftsByDate[selectedDayKey] || [];
            const dayEvents = eventsByDate[selectedDayKey] || [];

            if (dayShifts.length === 0 && dayEvents.length === 0) {
              return (
                <div className="text-center py-10 text-slate-400 space-y-2">
                  <CalendarIcon className="w-9 h-9 mx-auto opacity-40" />
                  <p className="text-xs font-semibold text-slate-500">Nenhum plantão agendado para este dia.</p>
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
                      className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 cursor-pointer transition hover:shadow-xs ${
                        s.received ? 'bg-emerald-50/70 border-emerald-200' : `${dtColor.bg}`
                      }`}
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className={`w-2 h-2 rounded-full shrink-0 ${dtColor.badge}`} />
                          <h4 className="font-extrabold text-sm text-slate-900 truncate">{s.title || s.dutyTypeName}</h4>
                        </div>
                        <p className="text-xs text-slate-600 flex items-center gap-2">
                          <span>{s.displayAmount || `${s.hours}h`}</span>
                          <span>·</span>
                          <span className="truncate">{s.dutyTypeName}</span>
                        </p>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        <span className="font-mono font-extrabold text-sm text-slate-900 tabular-nums">
                          {formatVal(s.value)}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleReceived(s.id);
                          }}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer border ${
                            s.received
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : 'bg-white text-slate-700 border-slate-200 hover:border-[#3d7a68]'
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
                      <span className="text-[10px] font-bold text-[#3d7a68] shrink-0">Vincular local</span>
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
                        <span className="text-sm font-black text-slate-800 block mt-0.5">
                          {s.startDate.split('-')[2]}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className={`w-2 h-2 rounded-full shrink-0 ${dtColor.badge}`} />
                          <h4 className="font-bold text-xs sm:text-sm text-slate-900 truncate">{s.title || s.dutyTypeName}</h4>
                        </div>
                        <p className="text-[11px] text-slate-500 truncate">
                          {s.dutyTypeName} · {s.displayAmount || `${s.hours}h`}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono font-extrabold text-xs sm:text-sm text-slate-900 tabular-nums">
                        {formatVal(s.value)}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleReceived(s.id);
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                          s.received
                            ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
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

      {/* SINGLE FLOATING + BUTTON FOR HOME */}
      <button
        type="button"
        onClick={() => onAddManualShiftTrigger(undefined, viewMode === 'day' ? selectedDayKey : undefined)}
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
                    <p className="font-mono font-black text-lg text-emerald-950 mt-0.5 tabular-nums">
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
    </div>
  );
}
