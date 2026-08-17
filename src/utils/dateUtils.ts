// src/utils/dateUtils.ts
import { format, parseISO, startOfMonth, endOfMonth, eachDayOfInterval } from 'date-fns';

export const today = (): string => format(new Date(), 'yyyy-MM-dd');

export const formatDate = (date: string | Date): string => {
  const d = typeof date === 'string' ? parseISO(date) : date;
  return format(d, 'dd MMM yyyy');
};

export const formatDateShort = (date: string): string => format(parseISO(date), 'dd/MM/yyyy');

export const getMonthDays = (year: number, month: number): string[] => {
  const start = startOfMonth(new Date(year, month - 1));
  const end = endOfMonth(new Date(year, month - 1));
  return eachDayOfInterval({ start, end }).map((d) => format(d, 'yyyy-MM-dd'));
};

export const getMonthLabel = (year: number, month: number): string =>
  format(new Date(year, month - 1), 'MMMM yyyy');

export const getLast7Days = (): string[] => {
  const days: string[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    days.push(format(d, 'yyyy-MM-dd'));
  }
  return days;
};

export const getLast30Days = (): { start: string; end: string } => ({
  start: format(new Date(new Date().setDate(new Date().getDate() - 30)), 'yyyy-MM-dd'),
  end: today(),
});

export const MONTHS = [
  'January','February','March','April','May','June',
  'July','August','September','October','November','December',
];
