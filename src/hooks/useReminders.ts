import { useCallback, useMemo, useState } from 'react';
import type { CalendarEvent, Person } from '../types/models';
import { formatDaysRemainingUk } from '../utils/date';
import { computeUpcomingReminders, type UpcomingReminder } from '../utils/reminders';

export type BrowserNotificationPermissionState =
  | 'unsupported'
  | 'default'
  | 'granted'
  | 'denied';

/**
 * Abstraction layer for reminder delivery.
 * In web mode uses the Browser Notification API (when permitted);
 * in Stage 5 Electron builds this bridge can dispatch to native tray/OS notifications.
 */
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
  remindersEnabled: boolean
): UseRemindersResult {
  const [notificationPermission, setNotificationPermission] =
    useState<BrowserNotificationPermissionState>(() => readNotificationPermission());

  const upcomingReminders = useMemo(
    () => computeUpcomingReminders(events, person, 7),
    [events, person]
  );

  const badgeCount = remindersEnabled ? upcomingReminders.length : 0;

  const requestAndTestNotification = useCallback(async () => {
    const firstReminder = upcomingReminders[0];
    const title = firstReminder
      ? `Keepsake · ${formatDaysRemainingUk(firstReminder.daysUntil)}`
      : 'Keepsake · Тестове нагадування';
    const body = firstReminder
      ? `${firstReminder.event.title}${person ? ` (${person.name})` : ''}`
      : 'Нагадування про важливі дати працюють коректно.';

    // Stage 5 desktop hook: prefer Electron native bridge when present
    const electronBridge = getElectronNotificationBridge();
    if (electronBridge?.sendReminder) {
      await electronBridge.sendReminder({ title, body });
      return {
        ok: true,
        message: 'Системне сповіщення надіслано',
        type: 'success' as const,
      };
    }

    if (typeof window === 'undefined' || typeof Notification === 'undefined') {
      setNotificationPermission('unsupported');
      return {
        ok: false,
        message: 'Сповіщення браузера недоступні в цьому середовищі',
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
          message: 'Тестове сповіщення надіслано',
          type: 'success' as const,
        };
      } catch {
        return {
          ok: false,
          message: 'Браузер заблокував показ сповіщення у поточному вікні',
          type: 'info' as const,
        };
      }
    }

    setNotificationPermission(permission);
    return {
      ok: false,
      message:
        permission === 'denied'
          ? 'Дозвіл на сповіщення відхилено у налаштуваннях браузера'
          : 'Дозвіл на сповіщення не надано',
      type: 'info' as const,
    };
  }, [upcomingReminders, person]);

  return {
    upcomingReminders,
    badgeCount,
    notificationPermission,
    requestAndTestNotification,
  };
}
