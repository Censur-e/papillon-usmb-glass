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
