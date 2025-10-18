
import type { CycleData, DayData } from '../types';
import { Phase } from '../types';

const today = new Date();
today.setHours(0, 0, 0, 0);

const dateToKey = (date: Date): string => date.toISOString().split('T')[0];

export const generateCalendarDays = (
  year: number,
  month: number,
  cycleData: CycleData,
  symptoms: { [key: string]: string[] }
): DayData[] => {
  const days: DayData[] = [];
  const firstDayOfMonth = new Date(year, month, 1);
  const lastDayOfMonth = new Date(year, month + 1, 0);

  // Pad days from previous month
  const startDayOfWeek = firstDayOfMonth.getDay();
  for (let i = 0; i < startDayOfWeek; i++) {
    const date = new Date(year, month, i - startDayOfWeek + 1);
    days.push({ ...getCycleDayInfo(date, cycleData), isCurrentMonth: false, symptoms: [] });
  }

  // Current month's days
  for (let i = 1; i <= lastDayOfMonth.getDate(); i++) {
    const date = new Date(year, month, i);
    const dayInfo = getCycleDayInfo(date, cycleData);
    const symptomsForDay = symptoms[dateToKey(date)] || [];
    days.push({ ...dayInfo, isCurrentMonth: true, symptoms: symptomsForDay });
  }

  // Pad days for next month
  const endDayOfWeek = lastDayOfMonth.getDay();
  for (let i = 1; days.length % 7 !== 0; i++) {
    const date = new Date(year, month + 1, i);
    days.push({ ...getCycleDayInfo(date, cycleData), isCurrentMonth: false, symptoms: [] });
  }

  return days;
};

const getCycleDayInfo = (date: Date, cycleData: CycleData): Omit<DayData, 'isCurrentMonth' | 'symptoms'> => {
  const normalizedDate = new Date(date);
  normalizedDate.setHours(0, 0, 0, 0);
  
  const cycleStart = new Date(cycleData.lastPeriodStart);
  cycleStart.setHours(0, 0, 0, 0);

  const timeDiff = normalizedDate.getTime() - cycleStart.getTime();
  const dayDiff = timeDiff / (1000 * 3600 * 24);

  const cycleDay = (dayDiff % cycleData.cycleLength + cycleData.cycleLength) % cycleData.cycleLength;

  const isPeriod = cycleDay < cycleData.periodLength;
  const ovulationDay = cycleData.cycleLength - 14;
  const isOvulation = cycleDay >= ovulationDay -1 && cycleDay <= ovulationDay + 1;
  const isFertile = cycleDay >= ovulationDay - 5 && cycleDay <= ovulationDay;

  return {
    date: normalizedDate,
    isToday: normalizedDate.getTime() === today.getTime(),
    isPeriod,
    isFertile,
    isOvulation,
  };
};

export const getCurrentPhase = (cycleData: CycleData): Phase => {
    const cycleStart = new Date(cycleData.lastPeriodStart);
    cycleStart.setHours(0, 0, 0, 0);
    const timeDiff = today.getTime() - cycleStart.getTime();
    const dayDiff = Math.floor(timeDiff / (1000 * 3600 * 24));
    
    const cycleDay = dayDiff % cycleData.cycleLength;
    const ovulationDay = cycleData.cycleLength - 14;

    if (cycleDay < cycleData.periodLength) return Phase.Menstrual;
    if (cycleDay < ovulationDay - 1) return Phase.Follicular;
    if (cycleDay <= ovulationDay + 1) return Phase.Ovulatory;
    if (cycleDay < cycleData.cycleLength) return Phase.Luteal;
    
    return Phase.Unknown;
}
