import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { toDateKey } from './dateUtils';
import { currentParisMinutes } from './sibraGtfs';

export const DEFAULT_ROOMS_ADE_URL =
  'https://ade-usmb-ro.grenet.fr/jsp/custom/modules/plannings/direct_cal.jsp?data=b5cfb898a9c27be94975c12c6eb30e9233bdfae22c1b52e2cd88eb944acf5364c69e3e5921f4a6ebe36e93ea9658a08f,1&resources=1821,6567,2514,21&projectId=1&calType=ical&lastDate=2042-08-14';

const CACHE_KEY = 'usmb-free-rooms-cache-v1';
const CACHE_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours

export interface RoomBusyInterval {
  startMin: number;
  endMin: number;
}

export interface RoomsSnapshot {
  dateKey: string;
  fetchedAt: number;
  rooms: Array<{ name: string; capacity?: string }>;
  busyByRoom: Record<string, RoomBusyInterval[]>;
}

export function loadCachedRoomsSnapshot(): RoomsSnapshot | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const snap = JSON.parse(raw) as RoomsSnapshot;
    const todayKey = toDateKey(new Date());
    if (snap.dateKey !== todayKey) return null;
    if (Date.now() - snap.fetchedAt > CACHE_TTL_MS) return null;
    return snap;
  } catch {
    return null;
  }
}

async function fetchRawRoomsIcs(url: string): Promise<string> {
  if (Capacitor.isNativePlatform()) {
    try {
      const res = await CapacitorHttp.get({
        url,
        headers: { Accept: 'text/calendar, */*' },
      });
      if (res.status >= 200 && res.status < 300 && res.data) {
        return typeof res.data === 'string' ? res.data : JSON.stringify(res.data);
      }
      throw new Error(`HTTP ${res.status}`);
    } catch {
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.text();
    }
  }
  const res = await fetch(`/api/fetch-ics?url=${encodeURIComponent(url)}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return await res.text();
}

function parseIcsDateQuick(val: string): Date | null {
  const m = val.trim().match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z)?$/);
  if (!m) return null;
  const [, y, mo, d, h, mi, s, z] = m;
  return z === 'Z'
    ? new Date(Date.UTC(+y, +mo - 1, +d, +h, +mi, +s))
    : new Date(+y, +mo - 1, +d, +h, +mi, +s);
}

/**
 * Ultra-lightweight streaming parser: extracts all unique room names
 * and ONLY today's busy intervals (discards events from other days immediately).
 */
export function parseRoomsSnapshot(raw: string, now: Date): RoomsSnapshot {
  const todayKey = toDateKey(now);
  const todayCompact = todayKey.replace(/-/g, '');
  const roomMap = new Map<string, string | undefined>();
  const busyByRoom: Record<string, RoomBusyInterval[]> = {};

  const lines = raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  let inEvent = false;
  let dtStart = '';
  let dtEnd = '';
  let location = '';
  let lastKey = '';

  const flushEvent = () => {
    if (!location) return;
    const cleanLoc = location.replace(/\\,/g, ',').replace(/\\;/g, ';').trim();
    const parsedRooms = cleanLoc
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean)
      .map((p) => {
        const m = p.match(/^(.+?)\s*\(([^)]+)\)\s*$/);
        return m ? { name: m[1].trim(), capacity: m[2].trim() } : { name: p };
      });

    for (const r of parsedRooms) {
      if (!roomMap.has(r.name) || (r.capacity && !roomMap.get(r.name))) {
        roomMap.set(r.name, r.capacity);
      }
    }

    // Fast date pre-check before Date allocation
    if (!dtStart.startsWith(todayCompact)) return;

    const start = parseIcsDateQuick(dtStart);
    const end = parseIcsDateQuick(dtEnd);
    if (!start || !end) return;
    if (toDateKey(start) !== todayKey) return;

    const startMin = currentParisMinutes(start);
    const endMin = currentParisMinutes(end);
    if (endMin <= startMin) return;

    for (const r of parsedRooms) {
      if (!busyByRoom[r.name]) busyByRoom[r.name] = [];
      busyByRoom[r.name].push({ startMin, endMin });
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if ((line.startsWith(' ') || line.startsWith('\t')) && inEvent) {
      if (lastKey === 'LOCATION') location += line.slice(1);
      continue;
    }
    if (line === 'BEGIN:VEVENT') {
      inEvent = true;
      dtStart = '';
      dtEnd = '';
      location = '';
      lastKey = '';
      continue;
    }
    if (line === 'END:VEVENT') {
      inEvent = false;
      flushEvent();
      continue;
    }
    if (!inEvent) continue;

    if (line.startsWith('DTSTART')) {
      const idx = line.indexOf(':');
      if (idx !== -1) dtStart = line.slice(idx + 1);
      lastKey = 'DTSTART';
    } else if (line.startsWith('DTEND')) {
      const idx = line.indexOf(':');
      if (idx !== -1) dtEnd = line.slice(idx + 1);
      lastKey = 'DTEND';
    } else if (line.startsWith('LOCATION')) {
      const idx = line.indexOf(':');
      if (idx !== -1) location = line.slice(idx + 1);
      lastKey = 'LOCATION';
    } else {
      lastKey = '';
    }
  }

  for (const key of Object.keys(busyByRoom)) {
    busyByRoom[key].sort((a, b) => a.startMin - b.startMin);
  }

  const rooms = Array.from(roomMap.entries())
    .map(([name, capacity]) => ({ name, capacity }))
    .sort((a, b) => a.name.localeCompare(b.name));

  return {
    dateKey: todayKey,
    fetchedAt: Date.now(),
    rooms,
    busyByRoom,
  };
}

export async function syncRoomsSnapshot(url = DEFAULT_ROOMS_ADE_URL): Promise<RoomsSnapshot> {
  const raw = await fetchRawRoomsIcs(url);
  const snap = parseRoomsSnapshot(raw, new Date());
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(snap));
  } catch {
    // ignore quota
  }
  return snap;
}
