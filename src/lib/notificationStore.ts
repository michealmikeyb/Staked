// Module-level store for notifications passed between pages.
// Used because react-router-dom state can't serialize complex notification objects.
import type { Notification } from './api/types';

let currentNotification: Notification | null = null;

export function setNotificationForView(n: Notification): void {
  currentNotification = n;
}

export function getNotificationForView(): Notification | null {
  return currentNotification;
}

export function clearNotificationForView(): void {
  currentNotification = null;
}

/** Serialize the essential fields of a notification to a compact string for URL passing. */
export function serializeNotification(n: Notification): string {
  const json = JSON.stringify({
    id: n.id,
    kind: n.kind,
    post: n.post ? { id: n.post.id, permalink: n.post.permalink, title: n.post.title } : undefined,
    comment: n.comment ? { id: n.comment.id, permalink: n.comment.permalink } : undefined,
    actor: n.actor ? { displayName: n.actor.displayName, handle: n.actor.handle } : undefined,
    receivedAt: n.receivedAt,
    read: n.read,
  });
  return btoa(unescape(encodeURIComponent(json)));
}

/** Deserialize a notification from a URL-encoded string. */
export function deserializeNotification(s: string): Partial<Notification> | null {
  try {
    const json = decodeURIComponent(escape(atob(s)));
    return JSON.parse(json);
  } catch {
    return null;
  }
}
