// Module-level store for notifications passed between pages.
// Used because react-router-dom state can't serialize complex notification objects.
import type { Notification } from './api/types';
let currentNotification: Notification | null = null;

export function setNotificationForView(n: Notification | null): void {
  console.log('[notifStore] setNotificationForView', n?.id, 'type:', typeof n, 'keys:', n ? Object.keys(n) : 'null');
  currentNotification = n;
}

export function getNotificationForView(): Notification | null {
  const result = currentNotification;
  console.log('[notifStore] getNotificationForView returning:', result?.id ?? 'null', 'current:', typeof currentNotification);
  return result;
}

/** Call once when you first use the notification to mark it as consumed. */
export function clearNotificationForView(): void {
  currentNotification = null;
}
