import { Capacitor, CapacitorHttp } from '@capacitor/core';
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

async function fetchRawFeedText(adeUrl: string): Promise<string> {
  if (Capacitor.isNativePlatform()) {
    try {
      const response = await CapacitorHttp.get({
        url: adeUrl,
        headers: {
          Accept: 'text/calendar, text/xml, application/rss+xml, */*',
        },
      });
      if (response.status >= 200 && response.status < 300 && response.data) {
        return typeof response.data === 'string' ? response.data : JSON.stringify(response.data);
      }
      throw new Error(`HTTP ${response.status}`);
    } catch {
      // Fallback to patched fetch if CapacitorHttp.get fails
      const res = await fetch(adeUrl, { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.text();
    }
  }

  const res = await fetch(`/api/fetch-ics?url=${encodeURIComponent(adeUrl)}`, { cache: 'no-store' });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return await res.text();
}

export async function fetchAndSyncAde(
  adeUrlInput: string,
  previousEvents: CourseEvent[],
  options?: { force?: boolean; skipMainCache?: boolean },
): Promise<SyncResult> {
  // Cooldown: avoid hitting ADE more than once every 10 min on automatic refreshes
  if (!options?.force && previousEvents.length > 0) {
    try {
      const lastTs = Number(localStorage.getItem(CACHE_SYNC_KEY) ?? '0');
      if (lastTs > 0 && Date.now() - lastTs < 10 * 60 * 1000) {
        return {
          events: previousEvents,
          syncedAt: lastTs,
          fromCache: true,
          changedCount: 0,
        };
      }
    } catch {
      // ignore
    }
  }

  try {
    const urls = adeUrlInput
      .split(/[\n]+/)
      .map((u) => u.trim())
      .filter((u) => u.startsWith('http'));

    if (urls.length === 0) {
      throw new Error('Aucune URL ADE valide');
    }

    const allParsed: CourseEvent[] = [];
    const seenIds = new Set<string>();

    for (const url of urls) {
      const text = await fetchRawFeedText(url);
      const parsed = parseAdeFeed(text);
      for (const ev of parsed) {
        if (!seenIds.has(ev.id)) {
          seenIds.add(ev.id);
          allParsed.push(ev);
        }
      }
    }

    allParsed.sort((a, b) => a.start.getTime() - b.start.getTime());

    if (allParsed.length === 0) {
      throw new Error('Aucun cours trouvé dans le flux ADE');
    }

    const { events, changedCount } = detectChanges(previousEvents, allParsed);
    const syncedAt = Date.now();

    if (!options?.skipMainCache) {
      try {
        localStorage.setItem(CACHE_EVENTS_KEY, serializeEvents(events));
        localStorage.setItem(CACHE_SYNC_KEY, String(syncedAt));
      } catch {
        // Ignore quota errors
      }
    }

    return {
      events,
      syncedAt,
      fromCache: false,
      changedCount,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      events: previousEvents,
      syncedAt: Date.now(),
      fromCache: true,
      changedCount: 0,
      error: `Synchro ADE échouée : ${message}`,
    };
  }
}
