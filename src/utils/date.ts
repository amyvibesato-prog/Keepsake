import type { AppLanguage } from '../i18n/types';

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

const EN_MONTHS_FULL = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const EN_MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export const UK_WEEKDAYS_SHORT = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'];
export const EN_WEEKDAYS_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const UK_WEEKDAYS_FULL = [
  'неділя',
  'понеділок',
  'вівторок',
  'середа',
  'четвер',
  'п’ятниця',
  'субота',
];

const EN_WEEKDAYS_FULL = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

export function getMonthsNominative(lang: AppLanguage = 'uk'): string[] {
  return lang === 'en' ? EN_MONTHS_FULL : UK_MONTHS_NOMINATIVE;
}

export function getWeekdaysShort(lang: AppLanguage = 'uk'): string[] {
  return lang === 'en' ? EN_WEEKDAYS_SHORT : UK_WEEKDAYS_SHORT;
}

export function formatBirthday(
  isoDate?: string,
  includeYear = false,
  lang: AppLanguage = 'uk'
): string {
  if (!isoDate) return '';
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) {
    return isoDate;
  }
  const [year, month, day] = parts;
  if (lang === 'en') {
    const monthName = EN_MONTHS_SHORT[month - 1];
    if (!monthName) return isoDate;
    return includeYear ? `${monthName} ${day}, ${year}` : `${monthName} ${day}`;
  }
  const monthName = UK_MONTHS_GENITIVE[month - 1];
  if (!monthName) return isoDate;
  return includeYear ? `${day} ${monthName} ${year}` : `${day} ${monthName}`;
}

export function formatBirthdayUk(isoDate?: string, includeYear = false): string {
  return formatBirthday(isoDate, includeYear, 'uk');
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

export function formatShortDate(timestamp: number, lang: AppLanguage = 'uk'): string {
  const date = new Date(timestamp);
  const day = date.getDate();
  const year = date.getFullYear();
  if (lang === 'en') {
    const month = EN_MONTHS_SHORT[date.getMonth()] ?? '';
    return `${month} ${day}, ${year}`;
  }
  const month = UK_MONTHS_GENITIVE[date.getMonth()] ?? '';
  return `${day} ${month} ${year}`;
}

export function formatShortDateUk(timestamp: number): string {
  return formatShortDate(timestamp, 'uk');
}

export function todayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatIsoDateShort(isoDate?: string, lang: AppLanguage = 'uk'): string {
  if (!isoDate) return '';
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return isoDate;
  const [year, month, day] = parts;
  const currentYear = new Date().getFullYear();
  if (lang === 'en') {
    const monthName = EN_MONTHS_SHORT[month - 1];
    if (!monthName) return isoDate;
    return year === currentYear ? `${monthName} ${day}` : `${monthName} ${day}, ${year}`;
  }
  const monthName = UK_MONTHS_GENITIVE[month - 1];
  if (!monthName) return isoDate;
  return year === currentYear ? `${day} ${monthName}` : `${day} ${monthName} ${year}`;
}

export function formatIsoDateShortUk(isoDate?: string): string {
  return formatIsoDateShort(isoDate, 'uk');
}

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

export function formatFullDate(
  isoDate: string,
  lang: AppLanguage = 'uk'
): { dateLabel: string; weekdayLabel: string } {
  const parsed = parseIsoDate(isoDate);
  if (!parsed) return { dateLabel: isoDate, weekdayLabel: '' };
  const dateObj = new Date(parsed.year, parsed.month - 1, parsed.day);
  if (lang === 'en') {
    const monthName = EN_MONTHS_FULL[parsed.month - 1] ?? '';
    const weekdayLabel = EN_WEEKDAYS_FULL[dateObj.getDay()] ?? '';
    return {
      dateLabel: `${monthName} ${parsed.day}, ${parsed.year}`,
      weekdayLabel,
    };
  }
  const monthName = UK_MONTHS_GENITIVE[parsed.month - 1] ?? '';
  const weekdayLabel = UK_WEEKDAYS_FULL[dateObj.getDay()] ?? '';
  return {
    dateLabel: `${parsed.day} ${monthName} ${parsed.year}`,
    weekdayLabel,
  };
}

export function formatFullDateUk(isoDate: string): { dateLabel: string; weekdayLabel: string } {
  return formatFullDate(isoDate, 'uk');
}

export function formatDaysRemaining(daysUntil: number, lang: AppLanguage = 'uk'): string {
  if (lang === 'en') {
    if (daysUntil === 0) return 'Today';
    if (daysUntil === 1) return 'Tomorrow';
    if (daysUntil < 0) {
      const abs = Math.abs(daysUntil);
      return abs === 1 ? '1 day ago' : `${abs} days ago`;
    }
    return daysUntil === 1 ? 'In 1 day' : `In ${daysUntil} days`;
  }
  if (daysUntil === 0) return 'Сьогодні';
  if (daysUntil === 1) return 'Завтра';
  if (daysUntil < 0) {
    const abs = Math.abs(daysUntil);
    return `${abs} ${pluralizeUk(abs, 'день', 'дні', 'днів')} тому`;
  }
  return `Через ${daysUntil} ${pluralizeUk(daysUntil, 'день', 'дні', 'днів')}`;
}

export function formatDaysRemainingUk(daysUntil: number): string {
  return formatDaysRemaining(daysUntil, 'uk');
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

export function pluralizeByLang(
  count: number,
  lang: AppLanguage,
  one: string,
  few: string,
  many: string
): string {
  if (lang === 'en') {
    return Math.abs(count) === 1 ? one : many;
  }
  return pluralizeUk(count, one, few, many);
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
