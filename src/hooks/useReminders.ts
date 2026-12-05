import { useCallback, useMemo, useState } from 'react';
import type { AppLanguage } from '../i18n/types';
import { translate } from '../i18n/useI18n';
import type { CalendarEvent, Person } from '../types/models';
import { formatDaysRemaining } from '../utils/date';
import { computeUpcomingReminders, type UpcomingReminder } from '../utils/reminders';

export type BrowserNotificationPermissionState =
  | 'unsupported'
  | 'default'
  | 'granted'
  | 'denied';

interface ElectronNotificationBridge {
  sendReminder?: (payload: { title: string; body: string }) => Promise<void> | void;
}

function getElectronNotificationBridge(): ElectronNotificationBridge | null {
  if (typeof window === 'undefined') return null;
  const win = window as Window & { electronNotifications?: ElectronNotificationBridge };
  return win.electronNotifications ?? null;
}

function readNotificationPermission(): BrowserNotificationPermissionState {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return 'unsupported';
  }
  return Notification.permission;
}

export interface UseRemindersResult {
  upcomingReminders: UpcomingReminder[];
  badgeCount: number;
  notificationPermission: BrowserNotificationPermissionState;
  requestAndTestNotification: () => Promise<{
    ok: boolean;
    message: string;
    type: 'success' | 'info' | 'error';
  }>;
}

export function useReminders(
  events: CalendarEvent[],
  person: Person | null,
  remindersEnabled: boolean,
  language: AppLanguage = 'uk'
): UseRemindersResult {
  const [notificationPermission, setNotificationPermission] =
    useState<BrowserNotificationPermissionState>(() => readNotificationPermission());

  const upcomingReminders = useMemo(
    () => computeUpcomingReminders(events, person, 7, language),
    [events, person, language]
  );

  const badgeCount = remindersEnabled ? upcomingReminders.length : 0;

  const requestAndTestNotification = useCallback(async () => {
    const firstReminder = upcomingReminders[0];
    const title = firstReminder
      ? `Keepsake · ${formatDaysRemaining(firstReminder.daysUntil, language)}`
      : translate(language, 'reminders.testNotifTitle');
    const body = firstReminder
      ? `${firstReminder.event.title}${person ? ` (${person.name})` : ''}`
      : translate(language, 'reminders.testNotifBody');

    const electronBridge = getElectronNotificationBridge();
    if (electronBridge?.sendReminder) {
      await electronBridge.sendReminder({ title, body });
      return {
        ok: true,
        message: translate(language, 'reminders.testNotifSentDesktop'),
        type: 'success' as const,
      };
    }

    if (typeof window === 'undefined' || typeof Notification === 'undefined') {
      setNotificationPermission('unsupported');
      return {
        ok: false,
        message: translate(language, 'reminders.testNotifUnsupported'),
        type: 'info' as const,
      };
    }

    let permission = Notification.permission;
    if (permission === 'default') {
      try {
        permission = await Notification.requestPermission();
      } catch {
        permission = Notification.permission;
      }
      setNotificationPermission(permission);
    }

    if (permission === 'granted') {
      try {
        new Notification(title, { body });
        return {
          ok: true,
          message: translate(language, 'reminders.testNotifSentBrowser'),
          type: 'success' as const,
        };
      } catch {
        return {
          ok: false,
          message: translate(language, 'reminders.testNotifBlockedWindow'),
          type: 'info' as const,
        };
      }
    }

    setNotificationPermission(permission);
    return {
      ok: false,
      message:
        permission === 'denied'
          ? translate(language, 'reminders.testNotifDenied')
          : translate(language, 'reminders.testNotifNotGranted'),
      type: 'info' as const,
    };
  }, [upcomingReminders, person, language]);

  return {
    upcomingReminders,
    badgeCount,
    notificationPermission,
    requestAndTestNotification,
  };
}
