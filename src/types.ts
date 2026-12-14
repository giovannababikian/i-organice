export interface Rule {
  id: string;
  dayScope: 'any' | 'weekday' | 'weekend';
  periodStart: string;
  periodEnd: string;
  unitHours: number;
  value: number;
}

export interface Tier {
  id: string;
  minQty: number;
  pricePerUnit: number;
}

export interface DutyTypeHistoryItem {
  id: string;
  effectiveFromPaymentMonth: string; // YYYY-MM or YYYY-MM-DD
  packageValue?: number;
  rules?: Rule[];
  tiers?: Tier[];
}

export interface DutyType {
  id: string;
  name: string;
  keywords: string;
  payOffsetMonths: number;
  payDay: number;
  budgetMonthOffset?: number; // Offset for budget/spending month (e.g. 0 = same month as payment, 1 = next month after payment)
  valueMode: 'rate' | 'package' | 'tiered';
  incomeType: 'liquido' | 'bruto';
  packageValue?: number;
  unitLabel?: string;
  rules?: Rule[];
  tiers?: Tier[];
  considerationStartDay?: number;
  considerationEndDay?: number;
  effectiveFromPaymentMonth?: string; // YYYY-MM or YYYY-MM-DD
  history?: DutyTypeHistoryItem[];
}

export interface InvestmentGoal {
  id: string;
  name: string;
  targetAmount: number;
  targetDate: string; // YYYY-MM-DD
}

export interface Caixinha {
  id: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  isInvestment: boolean; // whether considered investment or separate
}

export interface InvestmentConfig {
  yieldRate: number; // e.g. 10.5% per year
  yearlyGoal: number; // meta de valor investido até o final do ano
  contributions: Record<string, number>; // monthKey -> amount mapping
  initialInvested: number; // Initial invested amount
  goals: InvestmentGoal[];
  caixinhas: Caixinha[];
}

export interface GoogleCalendarInfo {
  id: string;
  summary: string;
  primary?: boolean;
  backgroundColor?: string;
  accessRole?: string;
}

export interface AppConfig {
  monthsBack: number;
  monthsFwd: number;
  dutyTypes: DutyType[];
  taxPercentage?: number;
  investmentSuggestionPercentage?: number;
  investments?: InvestmentConfig;
  expenseCategories?: string[];
  weekStartDay?: 'sunday' | 'monday';
  hasSeenGuide?: boolean;
  availableCalendars?: GoogleCalendarInfo[];
  selectedCalendarIds?: string[];
}

export interface Gasto {
  id: string;
  userId: string;
  desc: string;
  amount: number;
  category: string;
  type: 'unico' | 'recorrente';
  startMonth: string;
  endMonth: string | null;
  paymentDate?: string | null;
  exceptMonths?: string[];
  paid?: boolean;
  paidMonths?: string[];
}

export type ExtraShiftMode = 'package' | 'productivity' | 'hours';

export interface ManualShift {
  id: string;
  userId: string;
  dutyTypeId: string;
  customDutyTypeName?: string;
  incomeType?: 'liquido' | 'bruto';
  date: string;
  startTime: string;
  hours: number;
  desc: string;
  quantity: number | null;
  isExtra?: boolean;
  extraMode?: ExtraShiftMode;
  unitLabel?: string;
  unitValue?: number | null;
  received?: boolean;
  valueOverride?: number | null;
  paymentDate?: string;
  paymentMonthKey?: string;
  budgetMonthKey?: string;
}

export interface Override {
  id: string; // userId_eventId
  userId: string;
  eventId: string;
  ignore?: boolean;
  locationOverride?: string | null;
  hoursOverride?: number | null;
  valueOverride?: number | null;
  hasValueOverride?: boolean;
  received?: boolean;
  budgetMonthKeyOverride?: string | null;
  budgetMonthKey?: string | null;
}

export interface CalendarEvent {
  id: string;
  summary: string;
  description: string;
  location: string;
  start: {
    date?: string;
    dateTime?: string;
  };
  end: {
    date?: string;
    dateTime?: string;
  };
  calendarId?: string;
  calendarSummary?: string;
}

export interface Shift {
  id: string; // eventId (override id) or manual shift id
  title: string;
  dutyTypeId: string;
  dutyTypeName: string;
  incomeType?: 'liquido' | 'bruto';
  startDate: string;
  endDate: string;
  hours: number;
  quantity?: number;
  displayAmount: string;
  isWeekend: boolean;
  crossesBoundary: boolean;
  value: number;
  workMonthKey: string;
  paymentMonthKey: string;
  budgetMonthKey: string;
  paymentDate: Date;
  received: boolean;
  anomaly: boolean;
  noRule: boolean;
  source: 'calendar' | 'manual';
  isPackageExtra?: boolean;
  isExtra?: boolean;
  extraMode?: ExtraShiftMode;
  unitLabel?: string;
  ignored?: boolean;
  hasValueOverride?: boolean;
  valueOverride?: number | null;
}

export type ShiftEditScope = 'single' | 'this_month' | 'from_month' | 'all';
