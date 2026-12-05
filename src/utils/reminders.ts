import type { AppLanguage } from '../i18n/types';
import { translate } from '../i18n/useI18n';
import {
  DEFAULT_REMINDER_DAYS,
  type CalendarEvent,
  type ItemImage,
  type Person,
} from '../types/models';
import { parseIsoDate, toIsoDate } from './date';

export const VIRTUAL_BIRTHDAY_ID_PREFIX = 'virtual_birthday_';

export interface CalendarDisplayEvent {
  id: string;
  sourceEvent: CalendarEvent | null;
  isVirtualBirthday: boolean;
  isBirthday: boolean;
  /** Stored original date (YYYY-MM-DD) */
  date: string;
  /** Concrete date on the rendered calendar cell or upcoming occurrence */
  occurrenceDate: string;
  title: string;
  description: string;
  importance: number; // 1..5
  locationName?: string;
  locationUrl?: string;
  repeatYearly: boolean;
  reminderDays: number[];
  images: ItemImage[];
  tagIds: string[];
  linkedItemIds: string[];
}

export interface UpcomingReminder {
  event: CalendarDisplayEvent;
  daysUntil: number;
  occurrenceDate: string;
  isExactTriggerDay: boolean;
}

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function resolveYearlyDateForYear(month: number, day: number, targetYear: number): string {
  const safeDay = month === 2 && day === 29 && !isLeapYear(targetYear) ? 28 : day;
  return toIsoDate(targetYear, month, safeDay);
}

function matchesYearlyDate(
  sourceIso: string,
  targetYear: number,
  targetMonth: number,
  targetDay: number
): boolean {
  const parsed = parseIsoDate(sourceIso);
  if (!parsed) return false;
  if (parsed.month === 2 && parsed.day === 29 && !isLeapYear(targetYear)) {
    return targetMonth === 2 && targetDay === 28;
  }
  return parsed.month === targetMonth && parsed.day === targetDay;
}

function buildVirtualBirthdayEvent(
  person: Person,
  occurrenceDate: string,
  lang: AppLanguage = 'uk'
): CalendarDisplayEvent | null {
  if (!person.birthday) return null;
  return {
    id: `${VIRTUAL_BIRTHDAY_ID_PREFIX}${person.id}`,
    sourceEvent: null,
    isVirtualBirthday: true,
    isBirthday: true,
    date: person.birthday,
    occurrenceDate,
    title: translate(lang, 'reminders.virtualBirthdayTitle'),
    description: translate(lang, 'reminders.virtualBirthdayDesc', { name: person.name }),
    importance: 5,
    repeatYearly: true,
    reminderDays: [...DEFAULT_REMINDER_DAYS, 0],
    images: [],
    tagIds: [],
    linkedItemIds: [],
  };
}

function toDisplayEvent(
  event: CalendarEvent,
  occurrenceDate: string
): CalendarDisplayEvent {
  return {
    id: event.id,
    sourceEvent: event,
    isVirtualBirthday: false,
    isBirthday: Boolean(event.isBirthdayLinked),
    date: event.date,
    occurrenceDate,
    title: event.title,
    description: event.description,
    importance: event.importance,
    locationName: event.locationName,
    locationUrl: event.locationUrl,
    repeatYearly: event.repeatYearly,
    reminderDays: event.reminderDays,
    images: event.images,
    tagIds: event.tagIds,
    linkedItemIds: event.linkedItemIds,
  };
}

function sortDisplayEvents(
  list: CalendarDisplayEvent[],
  lang: AppLanguage = 'uk'
): CalendarDisplayEvent[] {
  const locale = lang === 'en' ? 'en' : 'uk';
  return [...list].sort((a, b) => {
    if (a.isBirthday !== b.isBirthday) return a.isBirthday ? -1 : 1;
    if (b.importance !== a.importance) return b.importance - a.importance;
    return a.title.localeCompare(b.title, locale);
  });
}

export function getEventsForDate(
  isoDate: string,
  events: CalendarEvent[],
  person: Person | null,
  lang: AppLanguage = 'uk'
): CalendarDisplayEvent[] {
  const target = parseIsoDate(isoDate);
  if (!target) return [];

  const result: CalendarDisplayEvent[] = [];
  let hasLinkedBirthday = false;

  for (const ev of events) {
    if (ev.isBirthdayLinked) {
      hasLinkedBirthday = true;
      const effectiveSource = person?.birthday || ev.date;
      if (matchesYearlyDate(effectiveSource, target.year, target.month, target.day)) {
        result.push(toDisplayEvent(ev, isoDate));
      }
      continue;
    }

    if (ev.repeatYearly) {
      if (matchesYearlyDate(ev.date, target.year, target.month, target.day)) {
        result.push(toDisplayEvent(ev, isoDate));
      }
    } else if (ev.date === isoDate) {
      result.push(toDisplayEvent(ev, isoDate));
    }
  }

  if (person?.birthday && !hasLinkedBirthday) {
    if (matchesYearlyDate(person.birthday, target.year, target.month, target.day)) {
      const virtualBirthday = buildVirtualBirthdayEvent(person, isoDate, lang);
      if (virtualBirthday) result.push(virtualBirthday);
    }
  }

  return sortDisplayEvents(result, lang);
}

export interface CalendarGridCell {
  isoDate: string;
  year: number;
  month: number; // 1..12
  day: number;
  isCurrentMonth: boolean;
  isToday: boolean;
}

export function buildMonthGrid(year: number, monthZeroBased: number): CalendarGridCell[] {
  const now = new Date();
  const todayIso = toIsoDate(now.getFullYear(), now.getMonth() + 1, now.getDate());

  const firstOfMonth = new Date(year, monthZeroBased, 1);
  // Convert JS Sun=0..Sat=6 to Mon=0..Sun=6
  const startOffset = (firstOfMonth.getDay() + 6) % 7;
  const gridStart = new Date(year, monthZeroBased, 1 - startOffset);

  const cells: CalendarGridCell[] = [];
  for (let i = 0; i < 42; i++) {
    const current = new Date(
      gridStart.getFullYear(),
      gridStart.getMonth(),
      gridStart.getDate() + i
    );
    const y = current.getFullYear();
    const m = current.getMonth() + 1;
    const d = current.getDate();
    const iso = toIsoDate(y, m, d);

    cells.push({
      isoDate: iso,
      year: y,
      month: m,
      day: d,
      isCurrentMonth: current.getMonth() === monthZeroBased && y === year,
      isToday: iso === todayIso,
    });
  }

  return cells;
}

export function getEventsMapForGrid(
  cells: CalendarGridCell[],
  events: CalendarEvent[],
  person: Person | null,
  lang: AppLanguage = 'uk'
): Map<string, CalendarDisplayEvent[]> {
  const map = new Map<string, CalendarDisplayEvent[]>();
  for (const cell of cells) {
    const dayEvents = getEventsForDate(cell.isoDate, events, person, lang);
    if (dayEvents.length > 0) {
      map.set(cell.isoDate, dayEvents);
    }
  }
  return map;
}

export function getNextOccurrence(
  sourceIsoDate: string,
  repeatYearly: boolean,
  referenceDate = new Date()
): { occurrenceDate: string; daysUntil: number } | null {
  const parsed = parseIsoDate(sourceIsoDate);
  if (!parsed) return null;

  const today = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );

  if (!repeatYearly) {
    const eventDate = new Date(parsed.year, parsed.month - 1, parsed.day);
    const diff = Math.round((eventDate.getTime() - today.getTime()) / 86_400_000);
    return {
      occurrenceDate: sourceIsoDate,
      daysUntil: diff,
    };
  }

  const thisYearIso = resolveYearlyDateForYear(parsed.month, parsed.day, today.getFullYear());
  const thisYearParsed = parseIsoDate(thisYearIso)!;
  const thisYearDate = new Date(
    thisYearParsed.year,
    thisYearParsed.month - 1,
    thisYearParsed.day
  );

  if (thisYearDate >= today) {
    const diff = Math.round((thisYearDate.getTime() - today.getTime()) / 86_400_000);
    return { occurrenceDate: thisYearIso, daysUntil: diff };
  }

  const nextYearIso = resolveYearlyDateForYear(
    parsed.month,
    parsed.day,
    today.getFullYear() + 1
  );
  const nextYearParsed = parseIsoDate(nextYearIso)!;
  const nextYearDate = new Date(
    nextYearParsed.year,
    nextYearParsed.month - 1,
    nextYearParsed.day
  );
  const diff = Math.round((nextYearDate.getTime() - today.getTime()) / 86_400_000);
  return { occurrenceDate: nextYearIso, daysUntil: diff };
}

export function computeUpcomingReminders(
  events: CalendarEvent[],
  person: Person | null,
  maxDays = 7,
  lang: AppLanguage = 'uk'
): UpcomingReminder[] {
  if (!person) return [];

  const upcoming: UpcomingReminder[] = [];
  let hasLinkedBirthday = false;

  for (const ev of events) {
    const isBirthday = Boolean(ev.isBirthdayLinked);
    if (isBirthday) hasLinkedBirthday = true;

    const effectiveSource = isBirthday && person.birthday ? person.birthday : ev.date;
    const effectiveRepeat = isBirthday ? true : ev.repeatYearly;

    const next = getNextOccurrence(effectiveSource, effectiveRepeat);
    if (!next || next.daysUntil < 0 || next.daysUntil > maxDays) continue;

    const maxThreshold =
      ev.reminderDays.length > 0 ? Math.max(...ev.reminderDays) : -1;
    const isWithinConfiguredReminder = maxThreshold >= next.daysUntil;
    if (!isWithinConfiguredReminder && ev.reminderDays.length === 0) {
      continue;
    }
    if (!isWithinConfiguredReminder) continue;

    upcoming.push({
      event: toDisplayEvent(ev, next.occurrenceDate),
      daysUntil: next.daysUntil,
      occurrenceDate: next.occurrenceDate,
      isExactTriggerDay: ev.reminderDays.includes(next.daysUntil),
    });
  }

  if (person.birthday && !hasLinkedBirthday) {
    const next = getNextOccurrence(person.birthday, true);
    if (next && next.daysUntil >= 0 && next.daysUntil <= maxDays) {
      const virtualBirthday = buildVirtualBirthdayEvent(person, next.occurrenceDate, lang);
      if (virtualBirthday) {
        upcoming.push({
          event: virtualBirthday,
          daysUntil: next.daysUntil,
          occurrenceDate: next.occurrenceDate,
          isExactTriggerDay: virtualBirthday.reminderDays.includes(next.daysUntil),
        });
      }
    }
  }

  const locale = lang === 'en' ? 'en' : 'uk';
  return upcoming.sort((a, b) => {
    if (a.daysUntil !== b.daysUntil) return a.daysUntil - b.daysUntil;
    if (b.event.importance !== a.event.importance) {
      return b.event.importance - a.event.importance;
    }
    return a.event.title.localeCompare(b.event.title, locale);
  });
}

export function getImportanceLabel(stars: number, lang: AppLanguage = 'uk'): string {
  switch (stars) {
    case 1:
      return translate(lang, 'reminders.importance1');
    case 2:
      return translate(lang, 'reminders.importance2');
    case 3:
      return translate(lang, 'reminders.importance3');
    case 4:
      return translate(lang, 'reminders.importance4');
    case 5:
      return translate(lang, 'reminders.importance5');
    default:
      return translate(lang, 'reminders.importance3');
  }
}

export function getImportanceLabelUk(stars: number): string {
  return getImportanceLabel(stars, 'uk');
}

export function getReminderChipLabel(days: number, lang: AppLanguage = 'uk'): string {
  if (days === 0) return translate(lang, 'reminders.chipOnDay');
  if (lang === 'en') {
    return days === 1 ? '1 day before' : `${days} days before`;
  }
  if (days === 1) return 'За 1 день';
  if (days === 2) return 'За 2 дні';
  if (days === 3) return 'За 3 дні';
  if (days === 7) return 'За 7 днів';
  return translate(lang, 'reminders.chipDaysBefore', { days });
}

export function getReminderChipLabelUk(days: number): string {
  return getReminderChipLabel(days, 'uk');
}
