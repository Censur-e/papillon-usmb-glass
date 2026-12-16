export interface SibraStop {
  id: string;
  name: string;
}

export interface SibraRoute {
  id: string;
  short: string;
  long: string;
  color: string;
  textColor: string;
  dirs: Record<string, string>;
}

export interface SibraGtfsDataset {
  stops: SibraStop[];
  routes: SibraRoute[];
  headsigns: string[];
  dates: Record<string, number[]>;
  // [routeIdx, dirId, svcIdx, headsignIdx, [stopIdx, min, stopIdx, min, ...]]
  trips: Array<[number, number, number, number, number[]]>;
}

export interface SibraPassage {
  route: SibraRoute;
  directionId: number;
  headsign: string;
  depMin: number;
  arrMin?: number;
}

let cachedDataset: SibraGtfsDataset | null = null;

export async function loadSibraDataset(): Promise<SibraGtfsDataset> {
  if (cachedDataset) return cachedDataset;
  const res = await fetch('/sibra-gtfs.json');
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  cachedDataset = (await res.json()) as SibraGtfsDataset;
  return cachedDataset;
}

export function formatMinutes(totalMin: number): string {
  const mNorm = ((totalMin % 1440) + 1440) % 1440;
  const h = Math.floor(mNorm / 60);
  const m = mNorm % 60;
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
}

export function todayGtfsKey(now: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: 'Europe/Paris',
  }).formatToParts(now);
  const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const m = parts.find((p) => p.type === 'month')?.value ?? '12';
  const d = parts.find((p) => p.type === 'day')?.value ?? '07';
  return `${y}${m}${d}`;
}

export function currentParisMinutes(now: Date): number {
  const parts = new Intl.DateTimeFormat('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Europe/Paris',
  }).formatToParts(now);
  const h = Number(parts.find((p) => p.type === 'hour')?.value ?? '0');
  const m = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
  return h * 60 + m;
}

export function getStopsForRoute(data: SibraGtfsDataset, routeIdx: number): number[] {
  const seen = new Set<number>();
  const ordered: number[] = [];
  for (const trip of data.trips) {
    if (trip[0] !== routeIdx) continue;
    const pts = trip[4];
    for (let i = 0; i < pts.length; i += 2) {
      const sIdx = pts[i];
      if (!seen.has(sIdx)) {
        seen.add(sIdx);
        ordered.push(sIdx);
      }
    }
  }
  return ordered.sort((a, b) => data.stops[a].name.localeCompare(data.stops[b].name));
}

export function findSibraPassages(
  data: SibraGtfsDataset,
  fromStopIdx: number,
  toStopIdx: number | null,
  routeFilterIdx: number | null,
  directionFilter: number | null,
  now: Date,
): SibraPassage[] {
  const dateKey = todayGtfsKey(now);
  let activeServices = new Set(data.dates[dateKey] ?? []);

  if (activeServices.size === 0) {
    const firstKey = Object.keys(data.dates)[0];
    if (firstKey) activeServices = new Set(data.dates[firstKey]);
  }

  const nowMin = currentParisMinutes(now);
  const results: SibraPassage[] = [];

  for (const trip of data.trips) {
    const [rIdx, dirId, svcIdx, hsIdx, pts] = trip;
    if (!activeServices.has(svcIdx)) continue;
    if (routeFilterIdx !== null && rIdx !== routeFilterIdx) continue;
    if (toStopIdx === null && directionFilter !== null && dirId !== directionFilter) continue;

    let depMin: number | null = null;
    let arrMin: number | null = null;

    for (let i = 0; i < pts.length; i += 2) {
      const sIdx = pts[i];
      const tMin = pts[i + 1];
      if (sIdx === fromStopIdx && depMin === null) {
        depMin = tMin;
      } else if (toStopIdx !== null && sIdx === toStopIdx && depMin !== null) {
        arrMin = tMin;
        break;
      }
    }

    if (depMin === null) continue;
    if (toStopIdx !== null && arrMin === null) continue;
    if (depMin < nowMin - 2) continue;

    results.push({
      route: data.routes[rIdx],
      directionId: dirId,
      headsign: data.headsigns[hsIdx] ?? '',
      depMin,
      arrMin: arrMin ?? undefined,
    });
  }

  return results.sort((a, b) => a.depMin - b.depMin);
}

export const SIBRA_PREFS_KEYS = {
  stopA: 'usmb-sibra-stop-a-v1',
  stopB: 'usmb-sibra-stop-b-v1',
  routeId: 'usmb-sibra-route-v1',
  dir: 'usmb-sibra-dir-v1',
} as const;

export const SIBRA_PREFS_EVENT = 'usmb-sibra-prefs-changed';

export function notifySibraPrefsChanged(): void {
  window.dispatchEvent(new Event(SIBRA_PREFS_EVENT));
}

export interface SibraSavedSelection {
  stopAIdx: number;
  stopBIdx: number;
  routeFilterIdx: number | null;
  directionMode: 'aller' | 'retour';
}

/** Resolve persisted SIBRA stop/line/direction indices against a loaded GTFS dataset. */
export function resolveSibraSelection(data: SibraGtfsDataset): SibraSavedSelection {
  const savedA = localStorage.getItem(SIBRA_PREFS_KEYS.stopA);
  const savedB = localStorage.getItem(SIBRA_PREFS_KEYS.stopB);
  const savedRoute = localStorage.getItem(SIBRA_PREFS_KEYS.routeId);
  const savedDir = localStorage.getItem(SIBRA_PREFS_KEYS.dir);

  const idxA = savedA
    ? data.stops.findIndex((s) => s.id === savedA)
    : data.stops.findIndex((s) => s.name.toUpperCase() === 'IUT');
  const stopAIdx = idxA >= 0 ? idxA : 0;

  let stopBIdx = -1;
  if (savedB === 'NONE') {
    stopBIdx = -1;
  } else if (savedB) {
    const idxB = data.stops.findIndex((s) => s.id === savedB);
    stopBIdx = idxB >= 0 ? idxB : -1;
  } else {
    const gareIdx = data.stops.findIndex((s) => s.name.toUpperCase().includes('GARE QUAI'));
    stopBIdx = gareIdx >= 0 ? gareIdx : -1;
  }

  let routeFilterIdx: number | null = null;
  if (savedRoute && savedRoute !== 'ALL') {
    const rIdx = data.routes.findIndex((r) => r.id === savedRoute);
    routeFilterIdx = rIdx >= 0 ? rIdx : null;
  }

  const directionMode: 'aller' | 'retour' = savedDir === 'retour' ? 'retour' : 'aller';
  return { stopAIdx, stopBIdx, routeFilterIdx, directionMode };
}

/** Compute next SIBRA departures using saved stop/line preferences. */
export function findSavedSibraPassages(
  data: SibraGtfsDataset,
  now: Date,
  minDepartureMin?: number,
): {
  fromName: string;
  toName: string | null;
  route: SibraRoute | null;
  passages: SibraPassage[];
} {
  const { stopAIdx, stopBIdx, routeFilterIdx, directionMode } = resolveSibraSelection(data);
  const fromIdx = directionMode === 'aller' ? stopAIdx : stopBIdx >= 0 ? stopBIdx : stopAIdx;
  const toIdx =
    directionMode === 'aller'
      ? stopBIdx >= 0
        ? stopBIdx
        : null
      : stopBIdx >= 0
        ? stopAIdx
        : null;
  const dirFilter = stopBIdx >= 0 ? null : directionMode === 'aller' ? 0 : 1;

  const all = findSibraPassages(data, fromIdx, toIdx, routeFilterIdx, dirFilter, now);
  const minThreshold = minDepartureMin ?? currentParisMinutes(now) - 2;
  const passages = all.filter((p) => p.depMin >= minThreshold);

  return {
    fromName: data.stops[fromIdx]?.name ?? 'IUT',
    toName: toIdx !== null ? data.stops[toIdx]?.name ?? null : null,
    route: routeFilterIdx !== null ? data.routes[routeFilterIdx] ?? null : null,
    passages,
  };
}
