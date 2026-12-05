import {
  Bell,
  Cake,
  ChevronLeft,
  ChevronRight,
  Plus,
  Repeat,
  Star,
} from 'lucide-react';
import { useMemo } from 'react';
import { CalendarDateInspector } from '../components/CalendarDateInspector';
import { useI18n } from '../i18n/useI18n';
import type { CalendarEvent, Item, ItemImage, Person, Tag } from '../types/models';
import {
  formatBirthday,
  formatDaysRemaining,
  getDaysUntilBirthday,
  getMonthsNominative,
  getWeekdaysShort,
  parseIsoDate,
  todayIsoDate,
} from '../utils/date';
import {
  buildMonthGrid,
  getEventsForDate,
  getEventsMapForGrid,
  type CalendarDisplayEvent,
  type UpcomingReminder,
} from '../utils/reminders';

interface CalendarViewProps {
  person: Person;
  events: CalendarEvent[];
  tags: Tag[];
  items: Item[];
  upcomingReminders: UpcomingReminder[];
  remindersEnabled: boolean;
  viewYear: number;
  viewMonth: number; // 0..11
  selectedDate: string | null;
  isLightboxOpen: boolean;
  onChangeMonth: (year: number, monthZeroBased: number) => void;
  onSelectDate: (isoDate: string | null) => void;
  onOpenEventDetail: (event: CalendarDisplayEvent) => void;
  onCreateEvent: (isoDate?: string) => void;
  onOpenLightbox: (images: ItemImage[], index: number, title: string) => void;
}

export function CalendarView({
  person,
  events,
  tags,
  items,
  upcomingReminders,
  remindersEnabled,
  viewYear,
  viewMonth,
  selectedDate,
  isLightboxOpen,
  onChangeMonth,
  onSelectDate,
  onOpenEventDetail,
  onCreateEvent,
  onOpenLightbox,
}: CalendarViewProps) {
  const { language, t } = useI18n();

  const cells = useMemo(() => buildMonthGrid(viewYear, viewMonth), [viewYear, viewMonth]);

  const eventsByDay = useMemo(
    () => getEventsMapForGrid(cells, events, person, language),
    [cells, events, person, language]
  );

  const selectedDayEvents = useMemo(
    () => (selectedDate ? getEventsForDate(selectedDate, events, person, language) : []),
    [selectedDate, events, person, language]
  );

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      onChangeMonth(viewYear - 1, 11);
    } else {
      onChangeMonth(viewYear, viewMonth - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      onChangeMonth(viewYear + 1, 0);
    } else {
      onChangeMonth(viewYear, viewMonth + 1);
    }
  };

  const handleGoToday = () => {
    const now = new Date();
    onChangeMonth(now.getFullYear(), now.getMonth());
    onSelectDate(todayIsoDate());
  };

  const handleClickCell = (isoDate: string, cellYear: number, cellMonth1Based: number) => {
    if (cellYear !== viewYear || cellMonth1Based - 1 !== viewMonth) {
      onChangeMonth(cellYear, cellMonth1Based - 1);
    }
    onSelectDate(isoDate);
  };

  const handleJumpToDate = (isoDate: string) => {
    const parsed = parseIsoDate(isoDate);
    if (parsed) {
      onChangeMonth(parsed.year, parsed.month - 1);
    }
    onSelectDate(isoDate);
  };

  const handleJumpToBirthday = () => {
    if (!person.birthday) return;
    const parsed = parseIsoDate(person.birthday);
    if (!parsed) return;
    const now = new Date();
    const thisYearTarget = new Date(now.getFullYear(), parsed.month - 1, parsed.day);
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const targetYear = thisYearTarget >= today ? now.getFullYear() : now.getFullYear() + 1;
    const targetIso = `${String(targetYear).padStart(4, '0')}-${String(parsed.month).padStart(
      2,
      '0'
    )}-${String(parsed.day).padStart(2, '0')}`;
    handleJumpToDate(targetIso);
  };

  const daysUntilBirthday = getDaysUntilBirthday(person.birthday);
  const monthsNominative = getMonthsNominative(language);
  const weekdaysShort = getWeekdaysShort(language);
  const monthLabel = monthsNominative[viewMonth] ?? '';

  return (
    <div className="relative flex min-h-0 flex-1 overflow-hidden bg-ks-bg">
      {/* Main Calendar Canvas */}
      <div className="flex min-w-0 flex-1 flex-col overflow-y-auto px-5 py-4 lg:px-6">
        {/* Calendar Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <h2 className="min-w-[168px] text-[20px] font-semibold tracking-tight text-ks-text tabular-nums">
              {monthLabel} {viewYear}
            </h2>

            <div className="flex items-center gap-1 rounded-[8px] border border-ks-border bg-ks-surface p-0.5">
              <button
                type="button"
                onClick={handlePrevMonth}
                aria-label={t('calendar.prevMonthAria')}
                className="flex h-7 w-7 items-center justify-center rounded-[6px] text-ks-muted transition-colors duration-[170ms] hover:bg-ks-surface-3 hover:text-ks-text"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleGoToday}
                className="h-7 whitespace-nowrap rounded-[6px] px-2.5 text-[12px] font-medium text-ks-text-2 transition-colors duration-[170ms] hover:bg-ks-surface-3 hover:text-ks-text"
              >
                {t('common.today')}
              </button>
              <button
                type="button"
                onClick={handleNextMonth}
                aria-label={t('calendar.nextMonthAria')}
                className="flex h-7 w-7 items-center justify-center rounded-[6px] text-ks-muted transition-colors duration-[170ms] hover:bg-ks-surface-3 hover:text-ks-text"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onCreateEvent(selectedDate ?? todayIsoDate())}
            className="flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[6px] bg-ks-accent px-3.5 text-[13px] font-semibold text-ks-accent-text transition-colors duration-[170ms] hover:bg-ks-accent-hover"
          >
            <Plus className="h-4 w-4" />
            <span>{t('calendar.addEvent')}</span>
          </button>
        </div>

        {/* Compact Upcoming Events & Reminders Strip */}
        <div className="mt-3.5 rounded-xl border border-ks-border bg-ks-surface px-4 py-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[12px] font-medium text-ks-text-2">
              <Bell
                className={`h-3.5 w-3.5 ${
                  remindersEnabled && upcomingReminders.length > 0
                    ? 'text-ks-accent-fg'
                    : 'text-ks-subtle'
                }`}
              />
              <span>{t('calendar.upcomingTitle')}</span>
              {!remindersEnabled && (
                <span className="text-[11px] font-normal text-ks-subtle">
                  {t('calendar.remindersDisabledNote')}
                </span>
              )}
            </div>

            {person.birthday && (
              <button
                type="button"
                onClick={handleJumpToBirthday}
                className="inline-flex items-center gap-1.5 text-[11px] text-ks-muted transition-colors duration-[170ms] hover:text-ks-accent-fg"
              >
                <Cake className="h-3.5 w-3.5 text-ks-accent-fg" />
                <span>
                  {t('calendar.birthdayLabel', {
                    date: formatBirthday(person.birthday, false, language),
                  })}
                </span>
                {daysUntilBirthday !== null && (
                  <span className="font-mono tabular-nums text-ks-subtle">
                    · {formatDaysRemaining(daysUntilBirthday, language)}
                  </span>
                )}
              </button>
            )}
          </div>

          {upcomingReminders.length > 0 ? (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {upcomingReminders.map((rem) => {
                const isToday = rem.daysUntil === 0;
                const isUrgent = rem.daysUntil <= 2;
                return (
                  <button
                    key={`${rem.event.id}_${rem.occurrenceDate}`}
                    type="button"
                    onClick={() => handleJumpToDate(rem.occurrenceDate)}
                    className={`flex max-w-full items-center gap-2 rounded-lg border px-2.5 py-1.5 text-left text-[12px] transition-colors duration-[170ms] ${
                      isToday
                        ? 'border-ks-accent-border bg-ks-accent-soft text-ks-text hover:bg-ks-accent-soft'
                        : isUrgent
                          ? 'border-amber-400/35 bg-amber-400/[0.07] text-ks-text hover:border-amber-400/55'
                          : 'border-ks-border bg-ks-surface-2 text-ks-text-2 hover:border-ks-border-strong hover:bg-ks-surface-3'
                    }`}
                  >
                    <span
                      className={`shrink-0 font-mono text-[11px] font-medium tabular-nums ${
                        isToday
                          ? 'text-ks-accent-fg'
                          : isUrgent
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-ks-accent-fg'
                      }`}
                    >
                      {formatDaysRemaining(rem.daysUntil, language)}
                    </span>
                    <span className="text-ks-faint" aria-hidden="true">
                      •
                    </span>
                    {rem.event.isBirthday && (
                      <Cake className="h-3.5 w-3.5 shrink-0 text-ks-accent-fg" />
                    )}
                    <span className="max-w-[210px] truncate font-medium">
                      {rem.event.title}
                    </span>
                    {rem.event.importance >= 4 && (
                      <Star className="h-3 w-3 shrink-0 fill-amber-400 text-amber-600 dark:text-amber-400" />
                    )}
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="mt-1.5 text-[12px] text-ks-subtle">
              {t('calendar.noUpcomingReminders')}
            </p>
          )}
        </div>

        {/* Soft Monthly Calendar Grid (Forge PC rounded feel inside PlumaTsuki dark shell) */}
        <div className="mt-4 flex min-h-[510px] flex-1 flex-col">
          {/* Weekday headers */}
          <div className="mb-2 grid grid-cols-7 gap-2 px-0.5">
            {weekdaysShort.map((dayName, idx) => (
              <div
                key={dayName}
                className={`text-center text-[12px] font-medium ${
                  idx >= 5 ? 'text-ks-muted' : 'text-ks-subtle'
                }`}
              >
                {dayName}
              </div>
            ))}
          </div>

          {/* 6x7 Soft Day Cells */}
          <div className="grid flex-1 grid-cols-7 grid-rows-6 gap-2">
            {cells.map((cell) => {
              const dayEvents = eventsByDay.get(cell.isoDate) ?? [];
              const isSelected = selectedDate === cell.isoDate;
              const hasHighImportance = dayEvents.some((ev) => ev.importance >= 4);
              const hasBirthday = dayEvents.some((ev) => ev.isBirthday);
              const visibleEvents = dayEvents.slice(0, 2);
              const overflowCount = dayEvents.length - visibleEvents.length;

              return (
                <button
                  key={cell.isoDate}
                  type="button"
                  onClick={() => handleClickCell(cell.isoDate, cell.year, cell.month)}
                  className={`group flex min-h-[78px] flex-col rounded-xl border p-2 text-left transition-colors duration-[170ms] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ks-accent ${
                    isSelected
                      ? 'border-ks-accent bg-ks-accent-soft'
                      : cell.isToday
                        ? 'border-ks-accent/55 bg-ks-accent-soft hover:border-ks-accent/80 hover:bg-ks-accent-soft'
                        : cell.isCurrentMonth
                          ? 'border-ks-border bg-ks-surface hover:border-ks-border-strong hover:bg-ks-surface-2'
                          : 'border-ks-border/60 bg-ks-chrome opacity-45 hover:border-ks-border-strong hover:opacity-75'
                  }`}
                >
                  {/* Day number + star/birthday indicators */}
                  <div className="flex w-full items-center justify-between gap-1">
                    <span
                      className={`inline-flex h-6 min-w-6 items-center justify-center rounded-lg px-1 font-mono text-[12px] font-medium tabular-nums ${
                        cell.isToday
                          ? 'bg-ks-accent font-semibold text-ks-accent-text'
                          : isSelected
                            ? 'text-ks-text'
                            : cell.isCurrentMonth
                              ? 'text-ks-text-2'
                              : 'text-ks-subtle'
                      }`}
                    >
                      {cell.day}
                    </span>

                    <div className="flex items-center gap-1">
                      {hasBirthday && (
                        <Cake
                          className="h-3.5 w-3.5 text-ks-accent-fg"
                          aria-label={t('calendar.birthdayAria')}
                        />
                      )}
                      {hasHighImportance && (
                        <Star
                          className="h-3.5 w-3.5 fill-amber-400 text-amber-600 dark:text-amber-400"
                          aria-label={t('calendar.importantEventAria')}
                        />
                      )}
                    </div>
                  </div>

                  {/* Event previews inside day cell */}
                  {visibleEvents.length > 0 && (
                    <div className="mt-1.5 flex w-full flex-1 flex-col gap-1 overflow-hidden">
                      {visibleEvents.map((ev) => (
                        <div
                          key={ev.id}
                          className={`flex items-center gap-1.5 truncate rounded-md px-1.5 py-0.5 text-[11px] leading-tight ${
                            ev.isBirthday
                              ? 'bg-ks-accent-soft text-ks-accent-fg'
                              : ev.importance >= 4
                                ? 'bg-amber-400/[0.12] text-amber-800 dark:text-amber-200'
                                : 'bg-ks-surface-3 text-ks-text-2'
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                              ev.isBirthday
                                ? 'bg-ks-accent'
                                : ev.importance >= 4
                                  ? 'bg-amber-400'
                                  : 'bg-ks-muted'
                            }`}
                          />
                          <span className="truncate">{ev.title}</span>
                          {ev.repeatYearly && !ev.isBirthday && (
                            <Repeat className="ml-auto h-2.5 w-2.5 shrink-0 opacity-60" />
                          )}
                        </div>
                      ))}

                      {overflowCount > 0 && (
                        <span className="px-1 font-mono text-[10px] tabular-nums text-ks-muted">
                          {t('common.moreCount', { count: overflowCount })}
                        </span>
                      )}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right Slide-Over Date Inspector Card */}
      <CalendarDateInspector
        selectedDate={selectedDate}
        events={selectedDayEvents}
        tags={tags}
        items={items}
        isLightboxOpen={isLightboxOpen}
        onClose={() => onSelectDate(null)}
        onOpenEventDetail={onOpenEventDetail}
        onCreateEventForDate={(iso) => onCreateEvent(iso)}
        onOpenLightbox={onOpenLightbox}
      />
    </div>
  );
}
