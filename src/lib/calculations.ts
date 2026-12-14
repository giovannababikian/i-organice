import {
  DutyType,
  CalendarEvent,
  ManualShift,
  Override,
  Shift,
  Rule,
  Tier,
} from '@/src/types';

export function normalize(s: string): string {
  return (s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[-_.,;:/\\()[\]{}|#+*~!?]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractHoursFromTitle(title: string): number | null {
  if (!title) return null;
  // Match patterns like "12h", "12 h", "24h", "6h", "12 horas", "12 hrs", "12hrs"
  const m = title.match(/(?:^|\b)(\d+(?:[.,]\d+)?)\s*(?:h|hs|hrs|hora|horas)\b/i);
  if (m && m[1]) {
    const val = parseFloat(m[1].replace(',', '.'));
    if (!isNaN(val) && val > 0 && val <= 72) {
      return val;
    }
  }
  return null;
}

export function ymKey(y: number, m: number): string {
  return `${y}-${String(m + 1).padStart(2, '0')}`;
}

export function keyParts(key: string): { y: number; m: number } {
  const [y, m] = key.split('-').map(Number);
  return { y, m };
}

export function addMonthsToKey(key: string, n: number | string): string {
  let { y, m } = keyParts(key);
  const offset = Number(n) || 0;
  m = m - 1 + offset;
  y += Math.floor(m / 12);
  m = ((m % 12) + 12) % 12;
  return ymKey(y, m);
}

export function keyToLabel(key: string): string {
  const { y, m } = keyParts(key);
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
}

export function todayKey(): string {
  const d = new Date();
  return ymKey(d.getFullYear(), d.getMonth());
}

export function compareKeys(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function checkKeywordMatch(textNorm: string, kwNorm: string): boolean {
  if (!textNorm || !kwNorm) return false;

  // For very short acronyms (<= 3 chars, e.g. "ps", "uti", "upa", "hu", "cc", "cti"),
  // use word boundary check so "caps", "compass", "eclipse" don't falsely match "ps"
  if (kwNorm.length <= 3) {
    const regex = new RegExp(`(^|\\s)${kwNorm}(\\s|$)`);
    return regex.test(textNorm);
  }

  // For longer keywords, simple substring match is reliable and natural
  return textNorm.includes(kwNorm);
}

export function matchDutyType(ev: CalendarEvent, dutyTypes: DutyType[]): DutyType | null {
  const summaryNorm = normalize(ev.summary || '');
  const descNorm = normalize(ev.description || '');
  const locNorm = normalize(ev.location || '');
  const calNorm = normalize(ev.calendarSummary || '');

  let best: DutyType | null = null;
  let bestScore = 0;

  (dutyTypes || []).forEach((dt) => {
    // Collect all search terms from keywords + duty type name
    const terms: string[] = [];

    if (dt.keywords) {
      dt.keywords
        .split(/[,;\n|]/)
        .map((k) => normalize(k.trim()))
        .filter(Boolean)
        .forEach((k) => terms.push(k));
    }

    if (dt.name) {
      const nameNorm = normalize(dt.name);
      if (nameNorm && !terms.includes(nameNorm)) {
        terms.push(nameNorm);
      }
    }

    terms.forEach((kw) => {
      const matchSummary = checkKeywordMatch(summaryNorm, kw);
      const matchLoc = checkKeywordMatch(locNorm, kw);
      const matchDesc = checkKeywordMatch(descNorm, kw);
      const matchCal = checkKeywordMatch(calNorm, kw);

      if (matchSummary || matchLoc || matchDesc || matchCal) {
        // Summary matches get higher weight, then location, then calendar/description
        let score = kw.length;
        if (matchSummary) score += 100;
        if (matchLoc) score += 50;
        if (matchCal) score += 20;

        if (score > bestScore) {
          bestScore = score;
          best = dt;
        }
      }
    });
  });

  return best;
}

export function extractLocalDateStr(startObj?: { dateTime?: string; date?: string }): string {
  if (!startObj) return '';
  if (startObj.dateTime) {
    // startObj.dateTime can be "2026-08-01T07:00:00-03:00"
    // First try regex extract from the ISO string to avoid unexpected UTC shift
    const isoMatch = startObj.dateTime.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (isoMatch) {
      return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
    }
    const d = new Date(startObj.dateTime);
    if (!isNaN(d.getTime())) {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    }
  }
  return startObj.date || '';
}

export function dateStrToParts(dstr: string): { y: number; m: number; d: number } {
  const [y, m, d] = dstr.split('-').map(Number);
  return { y, m, d };
}

export function weekdayOf(dstr: string): number {
  const { y, m, d } = dateStrToParts(dstr);
  return new Date(y, m - 1, d).getDay();
}

export function startMinutesOf(dateTimeStr: string): number {
  const m = (dateTimeStr || '').match(/T(\d{2}):(\d{2})/);
  return m ? Number(m[1]) * 60 + Number(m[2]) : 0;
}

export function timeToMin(hhmm: string): number {
  const [h, mm] = (hhmm || '00:00').split(':').map(Number);
  return (h || 0) * 60 + (mm || 0);
}

export function ruleMatches(rule: Rule, startMin: number, isWeekend: boolean, toleranceMin: number = 45): boolean {
  if (rule.dayScope === 'weekday' && isWeekend) return false;
  if (rule.dayScope === 'weekend' && !isWeekend) return false;

  let s = timeToMin(rule.periodStart);
  let e = timeToMin(rule.periodEnd);

  // If periodEnd is "00:00" or "24:00" and s is "00:00", it covers the full 24h
  if (s === 0 && (e === 0 || e === 1440 || rule.periodEnd === '24:00' || rule.periodEnd === '00:00')) {
    return true;
  }

  // Handle overnight intervals (e.g. 19:00 to 07:00)
  if (e <= s) {
    e += 1440;
  }

  // Apply tolerance to start time
  const effectiveStart = Math.max(0, s - toleranceMin);
  const effectiveEnd = e + toleranceMin;

  let t = startMin;
  if (t < effectiveStart) {
    t += 1440;
  }

  return t >= effectiveStart && t < effectiveEnd;
}

export function pickRule(rulesOrDt: Rule[] | DutyType, startMin: number, isWeekend: boolean): Rule | null {
  const rules = Array.isArray(rulesOrDt) ? rulesOrDt : (rulesOrDt.rules || []);
  if (rules.length === 0) return null;

  const specific = rules.filter((r) => r.dayScope !== 'any');
  const generic = rules.filter((r) => r.dayScope === 'any');

  // 1. Strict match with 45min tolerance
  for (const r of specific) {
    if (ruleMatches(r, startMin, isWeekend, 45)) return r;
  }
  for (const r of generic) {
    if (ruleMatches(r, startMin, isWeekend, 45)) return r;
  }

  // 2. Wider match with 90min tolerance
  for (const r of specific) {
    if (ruleMatches(r, startMin, isWeekend, 90)) return r;
  }
  for (const r of generic) {
    if (ruleMatches(r, startMin, isWeekend, 90)) return r;
  }

  // 3. Fallback: match by dayScope (weekend vs weekday)
  const fallbackScope = specific.find((r) =>
    isWeekend ? r.dayScope === 'weekend' : r.dayScope === 'weekday'
  );
  if (fallbackScope) return fallbackScope;

  // 4. Fallback: generic rule or first available rule
  if (generic.length > 0) return generic[0];
  return rules[0] || null;
}

export function tierRateFor(tiersOrDt: Tier[] | DutyType, qty: number): number | null {
  const rawTiers = Array.isArray(tiersOrDt) ? tiersOrDt : (tiersOrDt.tiers || []);
  const tiers = rawTiers.slice().sort((a, b) => a.minQty - b.minQty);
  let rate: number | null = null;
  tiers.forEach((t) => {
    if (qty >= t.minQty) rate = t.pricePerUnit;
  });
  return rate;
}

export function getEffectiveDutyTypeValues(
  dt: DutyType,
  paymentMonthKey?: string,
  paymentDateStr?: string
): {
  packageValue?: number;
  rules?: Rule[];
  tiers?: Tier[];
} {
  const targetKey = paymentMonthKey || (paymentDateStr ? paymentDateStr.slice(0, 7) : '1970-01');

  const versions: Array<{
    effectiveFrom: string;
    packageValue?: number;
    rules?: Rule[];
    tiers?: Tier[];
  }> = [];

  // Current version
  versions.push({
    effectiveFrom: dt.effectiveFromPaymentMonth || '1970-01',
    packageValue: dt.packageValue,
    rules: dt.rules,
    tiers: dt.tiers,
  });

  // History versions
  if (dt.history && dt.history.length > 0) {
    dt.history.forEach((h) => {
      versions.push({
        effectiveFrom: h.effectiveFromPaymentMonth || '1970-01',
        packageValue: h.packageValue,
        rules: h.rules,
        tiers: h.tiers,
      });
    });
  }

  // Sort versions descending by effectiveFrom
  // When effectiveFrom is equal, current version (index 0) MUST take priority over history items
  versions.sort((a, b) => {
    if (a.effectiveFrom !== b.effectiveFrom) {
      return a.effectiveFrom > b.effectiveFrom ? -1 : 1;
    }
    return 0;
  });

  for (const v of versions) {
    if (targetKey >= v.effectiveFrom) {
      return v;
    }
  }

  return versions[versions.length - 1];
}

export function computeWorkMonthKey(
  startDate: string,
  startDay?: number,
  endDay?: number
): string {
  const { y, m, d } = dateStrToParts(startDate);
  const sDay = Number(startDay) || 1;
  const eDay = Number(endDay) || 31;

  if (sDay === 1 && eDay >= 28) {
    return ymKey(y, m - 1);
  }

  if (sDay > eDay) {
    if (d >= sDay) {
      let targetM = m;
      let targetY = y;
      if (targetM > 11) {
        targetM = 0;
        targetY += 1;
      }
      return ymKey(targetY, targetM);
    } else {
      return ymKey(y, m - 1);
    }
  } else {
    if (d >= sDay && d <= eDay) {
      return ymKey(y, m - 1);
    } else if (d > eDay) {
      let targetM = m;
      let targetY = y;
      if (targetM > 11) {
        targetM = 0;
        targetY += 1;
      }
      return ymKey(targetY, targetM);
    } else {
      let targetM = m - 2;
      let targetY = y;
      if (targetM < 0) {
        targetM += 12;
        targetY -= 1;
      }
      return ymKey(targetY, targetM);
    }
  }
}

export interface ShiftCore {
  isWeekend: boolean;
  crossesDayBoundary: boolean;
  value: number;
  workMonthKey: string;
  paymentMonthKey: string;
  budgetMonthKey: string;
  paymentDate: Date;
  autoReceived: boolean;
  noRule: boolean;
}

export function computeShiftCore(
  dt: DutyType,
  startDate: string,
  endDate: string,
  startMin: number,
  hours: number,
  quantity?: number
): ShiftCore {
  const startWd = weekdayOf(startDate);
  const endWd = weekdayOf(endDate);
  const isWeekend = startWd === 0 || startWd === 6;
  const crossesDayBoundary =
    startDate !== endDate && isWeekend !== (endWd === 0 || endWd === 6);
  
  const workMonthKey = computeWorkMonthKey(startDate, dt.considerationStartDay, dt.considerationEndDay);
  const paymentMonthKey = addMonthsToKey(workMonthKey, dt.payOffsetMonths || 0);
  const budgetMonthKey = addMonthsToKey(paymentMonthKey, Number(dt.budgetMonthOffset) || 0);
  const { y: py, m: pm } = keyParts(paymentMonthKey);
  const payDay = Number(dt.payDay) || 1;
  const lastDayOfMonth = new Date(py, pm, 0).getDate();
  const safePayDay = Math.min(Math.max(1, payDay), lastDayOfMonth);
  const paymentDate = new Date(py, pm - 1, safePayDay);
  const autoReceived = false;

  // Get effective values for this shift's payment month
  const eff = getEffectiveDutyTypeValues(dt, paymentMonthKey);

  if (dt.valueMode === 'package') {
    return {
      isWeekend,
      crossesDayBoundary,
      value: Number(eff.packageValue || 0),
      workMonthKey,
      paymentMonthKey,
      budgetMonthKey,
      paymentDate,
      autoReceived,
      noRule: false,
    };
  }

  if (dt.valueMode === 'tiered') {
    const rate = tierRateFor(eff.tiers || [], quantity || 0);
    const value = rate !== null ? rate * (quantity || 0) : 0;
    return {
      isWeekend,
      crossesDayBoundary,
      value: Math.round(value * 100) / 100,
      workMonthKey,
      paymentMonthKey,
      budgetMonthKey,
      paymentDate,
      autoReceived,
      noRule: rate === null,
    };
  }

  const rule = pickRule(eff.rules || [], startMin, isWeekend);
  const value = rule ? (hours / (rule.unitHours || 12)) * rule.value : 0;
  return {
    isWeekend,
    crossesDayBoundary,
    value: Math.round(value * 100) / 100,
    workMonthKey,
    paymentMonthKey,
    budgetMonthKey,
    paymentDate,
    autoReceived,
    noRule: !rule,
  };
}

export function dedupePackages(shifts: Shift[], dutyTypes: DutyType[]): void {
  const byGroup: Record<string, Shift[]> = {};
  shifts.forEach((s) => {
    if (s.isExtra || s.dutyTypeId === 'avulso') return;
    const dt = dutyTypes.find((d) => d.id === s.dutyTypeId);
    if (dt && dt.valueMode === 'package') {
      const key = `${dt.id}|${s.budgetMonthKey || s.paymentMonthKey}`;
      (byGroup[key] = byGroup[key] || []).push(s);
    }
  });

  Object.keys(byGroup).forEach((key) => {
    const group = byGroup[key].sort((a, b) => (a.startDate < b.startDate ? -1 : 1));
    const dt = dutyTypes.find((d) => d.id === group[0].dutyTypeId);
    if (dt) {
      const eff = getEffectiveDutyTypeValues(dt, group[0].paymentMonthKey);

      // Check if any shift in this package group has a value override
      const overriddenShift = group.find(
        (s) => s.hasValueOverride && s.valueOverride !== undefined && s.valueOverride !== null
      );
      const effectivePackageVal =
        overriddenShift && overriddenShift.valueOverride !== undefined && overriddenShift.valueOverride !== null
          ? Number(overriddenShift.valueOverride)
          : Number(eff.packageValue || 0);

      group.forEach((s, i) => {
        s.isPackageExtra = i > 0;
        if (i === 0) {
          s.value = Math.round(effectivePackageVal * 100) / 100;
        } else {
          // Extra package shifts are always 0, unless they have a distinct override and no package-level override was set
          if (s.hasValueOverride && s.valueOverride !== undefined && s.valueOverride !== null && !overriddenShift) {
            s.value = Math.round(Number(s.valueOverride) * 100) / 100;
          } else {
            s.value = 0;
          }
        }
      });
    }
  });
}

export function eventToShift(
  ev: CalendarEvent,
  overrideKey: string,
  overrides: Record<string, Override>,
  dutyTypes: DutyType[]
): Shift | null {
  if (!ev.start || (!ev.start.dateTime && !ev.start.date) || !ev.end || (!ev.end.dateTime && !ev.end.date)) {
    return null;
  }

  const ov: Partial<Override> = overrides[overrideKey] || {};
  const dt = ov.locationOverride
    ? dutyTypes.find((d) => d.id === ov.locationOverride) || null
    : matchDutyType(ev, dutyTypes);

  if (!dt) return null;
  if (ov.ignore) return null;
  if (dt.valueMode === 'tiered') return null; // tier based shifts must be manual

  // For events, extract date in local timezone
  const startDate = extractLocalDateStr(ev.start);
  const endDate = extractLocalDateStr(ev.end) || startDate;

  const isAllDay = !ev.start.dateTime && Boolean(ev.start.date);
  const titleHours = extractHoursFromTitle(ev.summary || '');

  let hours = 12;
  if (ov.hoursOverride) {
    hours = Number(ov.hoursOverride);
  } else if (titleHours !== null) {
    hours = titleHours;
  } else if (!isAllDay) {
    const startMs = new Date(ev.start.dateTime || '').getTime();
    const endMs = new Date(ev.end.dateTime || '').getTime();
    const diffHours = (endMs - startMs) / 3600000;
    hours = diffHours > 0 ? diffHours : 12;
  } else {
    // For all-day events without explicit hours in title, default to unitHours of the first rule or 12h
    const defaultUnit = dt.rules && dt.rules[0]?.unitHours ? dt.rules[0].unitHours : 12;
    hours = defaultUnit;
  }

  const startMin = ev.start.dateTime ? startMinutesOf(ev.start.dateTime) : 0;

  const core = computeShiftCore(dt, startDate, endDate, startMin, hours);
  const received = Boolean(ov.received);
  const anomaly = hours <= 0.5 || hours > 36;
  const hasValueOverride = ov.valueOverride !== undefined && ov.valueOverride !== null;
  const finalValue = hasValueOverride ? Number(ov.valueOverride) : core.value;
  const budgetMonthKey = ov.budgetMonthKeyOverride || ov.budgetMonthKey || core.budgetMonthKey;

  return {
    id: overrideKey,
    title: ev.summary || '(sem título)',
    dutyTypeId: dt.id,
    dutyTypeName: dt.name,
    incomeType: dt.incomeType,
    startDate,
    endDate,
    hours: Math.round(hours * 100) / 100,
    displayAmount: `${Math.round(hours * 100) / 100}h`,
    isWeekend: core.isWeekend,
    crossesBoundary: core.crossesDayBoundary,
    value: Math.round(finalValue * 100) / 100,
    workMonthKey: core.workMonthKey,
    paymentMonthKey: core.paymentMonthKey,
    budgetMonthKey,
    paymentDate: core.paymentDate,
    received,
    anomaly,
    noRule: core.noRule,
    source: 'calendar',
    hasValueOverride,
    valueOverride: hasValueOverride ? Number(ov.valueOverride) : null,
  };
}

export function manualToShift(m: ManualShift, dutyTypes: DutyType[]): Shift | null {
  const dt = dutyTypes.find((d) => d.id === m.dutyTypeId);
  const isIndependentExtra = m.dutyTypeId === 'avulso' || Boolean(m.isExtra) || !dt;
  if (isIndependentExtra) {
    // Plantão extra / independente: não depende de regras de horário nem altera valores dos demais plantões
    const hasValueOverride = m.valueOverride !== undefined && m.valueOverride !== null;
    const finalValue = hasValueOverride ? Number(m.valueOverride) : 0;
    const nowLocal = new Date();
    const fallbackToday = `${nowLocal.getFullYear()}-${String(nowLocal.getMonth() + 1).padStart(2, '0')}-${String(nowLocal.getDate()).padStart(2, '0')}`;
    const dateStr = m.date || fallbackToday;
    const isWd = weekdayOf(dateStr);
    const isWeekend = isWd === 0 || isWd === 6;
    const workMonthKey = dateStr.slice(0, 7);
    const paymentMonthKey = m.paymentMonthKey || (m.paymentDate ? m.paymentDate.slice(0, 7) : workMonthKey);
    const budgetMonthKey = m.budgetMonthKey || paymentMonthKey;
    const pDate = m.paymentDate ? new Date(m.paymentDate + 'T12:00:00') : new Date(dateStr + 'T12:00:00');
    const qty = typeof m.quantity === 'number' && m.quantity > 0 ? m.quantity : null;
    const hrs = typeof m.hours === 'number' && m.hours > 0 ? m.hours : 0;
    const extraMode = m.extraMode || (qty !== null ? 'productivity' : hrs > 0 ? 'hours' : 'package');
    const unit = m.unitLabel?.trim();

    let displayAmount = 'Pacote';
    if (extraMode === 'productivity') {
      const displayQty = qty ?? 0;
      displayAmount = unit ? `${displayQty} ${unit}` : `${displayQty} un`;
    } else if (extraMode === 'hours') {
      displayAmount = `${hrs}h`;
    }

    return {
      id: m.id,
      title: m.desc || m.customDutyTypeName || 'Plantão Extra',
      dutyTypeId: 'avulso',
      dutyTypeName: m.customDutyTypeName || dt?.name || 'Plantão Extra',
      incomeType: m.incomeType || dt?.incomeType || 'liquido',
      startDate: dateStr,
      endDate: dateStr,
      hours: extraMode === 'hours' ? hrs : 0,
      quantity: extraMode === 'productivity' ? (qty ?? 0) : undefined,
      displayAmount,
      isWeekend,
      crossesBoundary: false,
      value: Math.round(finalValue * 100) / 100,
      workMonthKey,
      paymentMonthKey,
      budgetMonthKey,
      paymentDate: pDate,
      received: Boolean(m.received),
      anomaly: false,
      noRule: false,
      source: 'manual',
      isExtra: true,
      extraMode,
      unitLabel: unit,
      hasValueOverride,
      valueOverride: hasValueOverride ? Number(m.valueOverride) : null,
    };
  }

  if (dt.valueMode === 'tiered') {
    const qty = Number(m.quantity) || 0;
    const core = computeShiftCore(dt, m.date, m.date, 0, 0, qty);
    const unit = dt.unitLabel || 'unidade';
    const hasValueOverride = m.valueOverride !== undefined && m.valueOverride !== null;
    const finalValue = hasValueOverride ? Number(m.valueOverride) : core.value;
    const paymentMonthKey = m.paymentMonthKey || core.paymentMonthKey;
    const budgetMonthKey = m.budgetMonthKey || (m.paymentMonthKey ? addMonthsToKey(m.paymentMonthKey, Number(dt.budgetMonthOffset) || 0) : core.budgetMonthKey);
    return {
      id: m.id,
      title: m.desc || dt.name,
      dutyTypeId: dt.id,
      dutyTypeName: dt.name,
      incomeType: dt.incomeType,
      startDate: m.date,
      endDate: m.date,
      hours: 0,
      quantity: qty,
      displayAmount: `${qty} ${unit}${qty === 1 ? '' : 's'}`,
      isWeekend: core.isWeekend,
      crossesBoundary: false,
      value: Math.round(finalValue * 100) / 100,
      workMonthKey: core.workMonthKey,
      paymentMonthKey,
      budgetMonthKey,
      paymentDate: m.paymentDate ? new Date(m.paymentDate + 'T12:00:00') : core.paymentDate,
      received: Boolean(m.received),
      anomaly: false,
      noRule: core.noRule,
      source: 'manual',
      hasValueOverride,
      valueOverride: hasValueOverride ? Number(m.valueOverride) : null,
    };
  }

  const startMin = timeToMin(m.startTime || '07:00');
  const core = computeShiftCore(dt, m.date, m.date, startMin, m.hours);
  const hasValueOverride = m.valueOverride !== undefined && m.valueOverride !== null;
  const finalValue = hasValueOverride ? Number(m.valueOverride) : core.value;
  const paymentMonthKey = m.paymentMonthKey || core.paymentMonthKey;
  const budgetMonthKey = m.budgetMonthKey || (m.paymentMonthKey ? addMonthsToKey(m.paymentMonthKey, Number(dt.budgetMonthOffset) || 0) : core.budgetMonthKey);
  return {
    id: m.id,
    title: m.desc || dt.name,
    dutyTypeId: dt.id,
    dutyTypeName: dt.name,
    incomeType: dt.incomeType,
    startDate: m.date,
    endDate: m.date,
    hours: m.hours,
    displayAmount: `${m.hours}h`,
    isWeekend: core.isWeekend,
    crossesBoundary: false,
    value: Math.round(finalValue * 100) / 100,
    workMonthKey: core.workMonthKey,
    paymentMonthKey,
    budgetMonthKey,
    paymentDate: m.paymentDate ? new Date(m.paymentDate + 'T12:00:00') : core.paymentDate,
    received: Boolean(m.received),
    anomaly: false,
    noRule: core.noRule,
    source: 'manual',
    hasValueOverride,
    valueOverride: hasValueOverride ? Number(m.valueOverride) : null,
  };
}

export function getAllShifts(
  rawEvents: CalendarEvent[],
  manualShifts: ManualShift[],
  overrides: Record<string, Override>,
  dutyTypes: DutyType[]
): Shift[] {
  const shifts: Shift[] = [];
  (rawEvents || []).forEach((ev) => {
    const s = eventToShift(ev, ev.id, overrides, dutyTypes);
    if (s) shifts.push(s);
  });
  (manualShifts || []).forEach((m) => {
    const s = manualToShift(m, dutyTypes);
    if (s) shifts.push(s);
  });
  dedupePackages(shifts, dutyTypes);
  return shifts;
}

export function getMonthsList(
  shifts: Shift[],
  gastos: any[],
  currentMonthKey: string
): string[] {
  const isValidYM = (k: unknown): k is string =>
    typeof k === 'string' && /^\d{4}-\d{2}$/.test(k);
  const toYM = (k: unknown): string | null => {
    if (typeof k !== 'string') return null;
    const sliced = k.slice(0, 7);
    return isValidYM(sliced) ? sliced : null;
  };

  const keys = new Set<string>();
  const curYM = toYM(currentMonthKey) || todayKey();
  keys.add(curYM);
  keys.add(todayKey());

  shifts.forEach((s) => {
    const pm = toYM(s.paymentMonthKey);
    const bm = toYM(s.budgetMonthKey);
    if (pm) keys.add(pm);
    if (bm) keys.add(bm);
  });
  (gastos || []).forEach((g) => {
    const sm = toYM(g.startMonth);
    const em = toYM(g.endMonth);
    if (sm) keys.add(sm);
    if (em) keys.add(em);
  });

  let min: string | null = null;
  let max: string | null = null;
  keys.forEach((k) => {
    if (min === null || compareKeys(k, min) < 0) min = k;
    if (max === null || compareKeys(k, max) > 0) max = k;
  });

  if (!min || !max) {
    return [todayKey()];
  }

  max = addMonthsToKey(max, 2);
  const list: string[] = [];
  let cur = min;
  let guard = 0;
  while (compareKeys(cur, max) <= 0 && guard < 400) {
    list.push(cur);
    cur = addMonthsToKey(cur, 1);
    guard++;
  }
  return list;
}
