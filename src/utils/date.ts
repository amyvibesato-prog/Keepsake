const UK_MONTHS_GENITIVE = [
  'січня',
  'лютого',
  'березня',
  'квітня',
  'травня',
  'червня',
  'липня',
  'серпня',
  'вересня',
  'жовтня',
  'листопада',
  'грудня',
];

export function formatBirthdayUk(isoDate?: string, includeYear = false): string {
  if (!isoDate) return '';
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) {
    return isoDate;
  }
  const [year, month, day] = parts;
  const monthName = UK_MONTHS_GENITIVE[month - 1];
  if (!monthName) return isoDate;
  return includeYear ? `${day} ${monthName} ${year}` : `${day} ${monthName}`;
}

export function getDaysUntilBirthday(isoDate?: string): number | null {
  if (!isoDate) return null;
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return null;
  const [, month, day] = parts;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let next = new Date(now.getFullYear(), month - 1, day);
  if (next < today) {
    next = new Date(now.getFullYear() + 1, month - 1, day);
  }
  const diffMs = next.getTime() - today.getTime();
  return Math.round(diffMs / (1000 * 60 * 60 * 24));
}

export function formatShortDateUk(timestamp: number): string {
  const date = new Date(timestamp);
  const day = date.getDate();
  const month = UK_MONTHS_GENITIVE[date.getMonth()] ?? '';
  const year = date.getFullYear();
  return `${day} ${month} ${year}`;
}

export function todayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatIsoDateShortUk(isoDate?: string): string {
  if (!isoDate) return '';
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return isoDate;
  const [year, month, day] = parts;
  const monthName = UK_MONTHS_GENITIVE[month - 1];
  if (!monthName) return isoDate;
  const currentYear = new Date().getFullYear();
  return year === currentYear ? `${day} ${monthName}` : `${day} ${monthName} ${year}`;
}

export const UK_MONTHS_NOMINATIVE = [
  'Січень',
  'Лютий',
  'Березень',
  'Квітень',
  'Травень',
  'Червень',
  'Липень',
  'Серпень',
  'Вересень',
  'Жовтень',
  'Листопад',
  'Грудень',
];

export const UK_WEEKDAYS_SHORT = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'];

const UK_WEEKDAYS_FULL = [
  'неділя',
  'понеділок',
  'вівторок',
  'середа',
  'четвер',
  'п’ятниця',
  'субота',
];

export function toIsoDate(year: number, month1Based: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${String(month1Based).padStart(2, '0')}-${String(
    day
  ).padStart(2, '0')}`;
}

export function parseIsoDate(
  isoDate?: string
): { year: number; month: number; day: number } | null {
  if (!isoDate) return null;
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return null;
  const [year, month, day] = parts;
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { year, month, day };
}

export function offsetIsoDate(daysFromToday: number): string {
  const now = new Date();
  const target = new Date(now.getFullYear(), now.getMonth(), now.getDate() + daysFromToday);
  return toIsoDate(target.getFullYear(), target.getMonth() + 1, target.getDate());
}

export function formatFullDateUk(isoDate: string): { dateLabel: string; weekdayLabel: string } {
  const parsed = parseIsoDate(isoDate);
  if (!parsed) return { dateLabel: isoDate, weekdayLabel: '' };
  const dateObj = new Date(parsed.year, parsed.month - 1, parsed.day);
  const monthName = UK_MONTHS_GENITIVE[parsed.month - 1] ?? '';
  const weekdayLabel = UK_WEEKDAYS_FULL[dateObj.getDay()] ?? '';
  return {
    dateLabel: `${parsed.day} ${monthName} ${parsed.year}`,
    weekdayLabel,
  };
}

export function formatDaysRemainingUk(daysUntil: number): string {
  if (daysUntil === 0) return 'Сьогодні';
  if (daysUntil === 1) return 'Завтра';
  if (daysUntil < 0) {
    const abs = Math.abs(daysUntil);
    return `${abs} ${pluralizeUk(abs, 'день', 'дні', 'днів')} тому`;
  }
  return `Через ${daysUntil} ${pluralizeUk(daysUntil, 'день', 'дні', 'днів')}`;
}

export function getDaysDiffFromToday(isoDate: string): number | null {
  const parsed = parseIsoDate(isoDate);
  if (!parsed) return null;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const target = new Date(parsed.year, parsed.month - 1, parsed.day);
  return Math.round((target.getTime() - today.getTime()) / 86_400_000);
}

export function pluralizeUk(
  count: number,
  one: string,
  few: string,
  many: string
): string {
  const abs = Math.abs(count) % 100;
  const lastDigit = abs % 10;
  if (abs > 10 && abs < 20) return many;
  if (lastDigit > 1 && lastDigit < 5) return few;
  if (lastDigit === 1) return one;
  return many;
}

export function getInitials(name: string): string {
  const cleaned = name.trim();
  if (!cleaned) return '?';
  const words = cleaned.split(/\s+/);
  if (words.length === 1) {
    return words[0].slice(0, 2).toUpperCase();
  }
  return `${words[0][0] ?? ''}${words[1][0] ?? ''}`.toUpperCase();
}
