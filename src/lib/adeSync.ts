import type { CourseEvent } from '../types';
import { deserializeEvents, parseAdeFeed, serializeEvents } from './icsParser';

const CACHE_EVENTS_KEY = 'usmb-ade-events-v1';
const CACHE_SYNC_KEY = 'usmb-ade-last-sync-v1';

export interface SyncResult {
  events: CourseEvent[];
  syncedAt: number;
  fromCache: boolean;
  changedCount: number;
  error?: string;
}

export function loadCachedEvents(): { events: CourseEvent[]; syncedAt: number | null } {
  try {
    const raw = localStorage.getItem(CACHE_EVENTS_KEY);
    const ts = localStorage.getItem(CACHE_SYNC_KEY);
    if (!raw) return { events: [], syncedAt: null };
    return {
      events: deserializeEvents(raw),
      syncedAt: ts ? Number(ts) : null,
    };
  } catch {
    return { events: [], syncedAt: null };
  }
}

function detectChanges(prev: CourseEvent[], next: CourseEvent[]): { events: CourseEvent[]; changedCount: number } {
  if (prev.length === 0) return { events: next, changedCount: 0 };
  const prevByUid = new Map<string, CourseEvent>();
  for (const ev of prev) {
    prevByUid.set(ev.id, ev);
  }

  let changedCount = 0;
  const annotated = next.map((ev) => {
    const old = prevByUid.get(ev.id);
    if (!old) return ev;
    const oldRooms = old.rooms.map((r) => r.name).join(',');
    const newRooms = ev.rooms.map((r) => r.name).join(',');
    if (oldRooms !== newRooms) {
      changedCount++;
      return {
        ...ev,
        recentlyChanged: true,
        changeNote: `Salle modifiée (${oldRooms || 'aucune'} → ${newRooms || 'aucune'})`,
      };
    }
    return ev;
  });

  return { events: annotated, changedCount };
}

export async function fetchAndSyncAde(adeUrl: string, previousEvents: CourseEvent[]): Promise<SyncResult> {
  const isCapacitorNative =
    typeof window !== 'undefined' &&
    Boolean((window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.());

  const fetchTarget = isCapacitorNative
    ? adeUrl
    : `/api/fetch-ics?url=${encodeURIComponent(adeUrl)}`;

  try {
    const res = await fetch(fetchTarget, { cache: 'no-store' });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const text = await res.text();
    const parsed = parseAdeFeed(text);
    if (parsed.length === 0) {
      throw new Error('Aucun cours trouvé dans le flux ADE');
    }

    const { events, changedCount } = detectChanges(previousEvents, parsed);
    const syncedAt = Date.now();

    try {
      localStorage.setItem(CACHE_EVENTS_KEY, serializeEvents(events));
      localStorage.setItem(CACHE_SYNC_KEY, String(syncedAt));
    } catch {
      // Ignore quota errors
    }

    return {
      events,
      syncedAt,
      fromCache: false,
      changedCount,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erreur réseau';
    return {
      events: previousEvents,
      syncedAt: Date.now(),
      fromCache: true,
      changedCount: 0,
      error: `Mode hors-ligne actif (${message})`,
    };
  }
}
