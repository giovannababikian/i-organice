import { Shift, Gasto, DutyType } from '@/src/types';
import { compareKeys } from './calculations';

export function fmtBRL(n: number): string {
  return (n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function getMonthlySummary(
  shifts: Shift[],
  gastos: Gasto[],
  monthKey: string,
  dutyTypes?: DutyType[],
  taxPercentage: number = 12,
  investmentSuggestionPercentage: number = 30
) {
  const monthShifts = shifts.filter((s) => (s.budgetMonthKey || s.paymentMonthKey) === monthKey);
  
  let brutaIncome = 0;
  let liquidaIncome = 0;

  monthShifts.forEach((s) => {
    const dt = dutyTypes?.find((d) => d.id === s.dutyTypeId);
    const isBruto = s.incomeType ? s.incomeType === 'bruto' : (dt ? dt.incomeType === 'bruto' : false);
    if (isBruto) {
      brutaIncome += s.value;
    } else {
      liquidaIncome += s.value;
    }
  });

  const totalIncome = brutaIncome + liquidaIncome;

  const totalExpenses = gastos
    .filter((g) => {
      if (g.exceptMonths && g.exceptMonths.includes(monthKey)) return false;
      if (g.type === 'unico') return g.startMonth === monthKey;
      if (compareKeys(monthKey, g.startMonth) < 0) return false;
      if (g.endMonth) {
        const endM = g.endMonth.slice(0, 7);
        if (compareKeys(monthKey, endM) > 0) return false;
      }
      return true;
    })
    .reduce((acc, g) => acc + Number(g.amount), 0);

  const taxFactor = (100 - taxPercentage) / 100;
  const rendaReal = liquidaIncome + (brutaIncome * taxFactor);
  const balanceSemImpostos = totalIncome - totalExpenses;
  const balanceReal = rendaReal - totalExpenses;
  const suggestedInvest = rendaReal * (investmentSuggestionPercentage / 100);

  return {
    totalIncome, // Raw/Nominal total
    rendaSemImpostos: totalIncome,
    brutaIncome,
    liquidaIncome,
    rendaReal,
    totalExpenses,
    balance: balanceReal, // Backward compatibility
    balanceSemImpostos,
    balanceReal,
    suggestedInvest,
  };
}

export function getMonthlyExpenses(gastos: Gasto[], monthKey: string): Gasto[] {
  return gastos.filter((g) => {
    if (g.exceptMonths && g.exceptMonths.includes(monthKey)) return false;
    if (g.type === 'unico') return g.startMonth === monthKey;
    if (compareKeys(monthKey, g.startMonth) < 0) return false;
    if (g.endMonth) {
      const endM = g.endMonth.slice(0, 7);
      if (compareKeys(monthKey, endM) > 0) return false;
    }
    return true;
  });
}

export function isGastoPaid(g: Gasto, monthKey: string): boolean {
  if (g.paidMonths && Array.isArray(g.paidMonths) && g.paidMonths.includes(monthKey)) {
    return true;
  }
  if (g.type === 'unico' && g.paid) {
    return true;
  }
  return false;
}

export function getChartData(
  shifts: Shift[],
  gastos: Gasto[],
  months: string[],
  dutyTypes?: DutyType[],
  taxPercentage: number = 12,
  investmentSuggestionPercentage: number = 30,
  selectedMonth?: string
) {
  // Take last 6 months to display on chart, or up to 6 months ending at selectedMonth
  let last6 = months.slice(-6);
  if (selectedMonth) {
    const idx = months.indexOf(selectedMonth);
    if (idx !== -1) {
      const startIdx = Math.max(0, idx - 5);
      last6 = months.slice(startIdx, idx + 1);
    }
  }

  const meses = [
    'Jan',
    'Fev',
    'Mar',
    'Abr',
    'Mai',
    'Jun',
    'Jul',
    'Ago',
    'Set',
    'Out',
    'Nov',
    'Dez',
  ];

  return last6.map((mk) => {
    const { totalIncome, rendaReal, totalExpenses, balanceSemImpostos, balanceReal } = getMonthlySummary(
      shifts,
      gastos,
      mk,
      dutyTypes,
      taxPercentage,
      investmentSuggestionPercentage
    );
    const [y, m] = mk.split('-').map(Number);
    const label = `${meses[m - 1]} / ${String(y).slice(-2)}`;

    return {
      name: label,
      Receitas: Math.round(totalIncome * 100) / 100,
      RendaReal: Math.round(rendaReal * 100) / 100,
      Gastos: Math.round(totalExpenses * 100) / 100,
      Saldo: Math.round(balanceSemImpostos * 100) / 100,
      SaldoReal: Math.round(balanceReal * 100) / 100,
    };
  });
}
