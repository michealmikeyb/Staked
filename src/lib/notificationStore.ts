// Module-level store for notifications passed between pages.
// Used because react-router-dom state can't serialize complex notification objects.
import type { Notification } from './api/types';
let currentNotification: Notification | null = null;

export function setNotificationForView(n: Notification | null): void {
  currentNotification = n;
}

export function getNotificationForView(): Notification | null {
  const n = currentNotification;
  currentNotification = null; // consumed
  return n;
}
