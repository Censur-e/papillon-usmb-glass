import type { CourseEvent, CourseType, RoomInfo, SubjectPalette } from '../types';

export const DEFAULT_USMB_ADE_URL =
  'https://ade-usmb-ro.grenet.fr/jsp/custom/modules/plannings/direct_cal.jsp?data=b5cfb898a9c27be94975c12c6eb30e9233bdfae22c1b52e2cd88eb944acf5364c69e3e5921f4a6ebe36e93ea9658a08f,1&resources=3749&projectId=1&calType=ical&lastDate=2042-08-14';

// Curated Papillon-style subject palettes (high-contrast text + soft pastel card tint)
export const SUBJECT_PALETTES: SubjectPalette[] = [
  {
    id: 'amber',
    accent: '#C67A12',
    bgLight: '#FDF1DC',
    bgDark: 'rgba(198, 122, 18, 0.16)',
    textLight: '#9A5B06',
    textDark: '#FCD34D',
    borderLight: 'rgba(198, 122, 18, 0.18)',
    borderDark: 'rgba(252, 211, 77, 0.22)',
  },
  {
    id: 'teal',
    accent: '#1B8B94',
    bgLight: '#DDF3F5',
    bgDark: 'rgba(27, 139, 148, 0.17)',
    textLight: '#116970',
    textDark: '#5EEAD4',
    borderLight: 'rgba(27, 139, 148, 0.18)',
    borderDark: 'rgba(94, 234, 212, 0.22)',
  },
  {
    id: 'coral',
    accent: '#C03524',
    bgLight: '#FDE3E0',
    bgDark: 'rgba(192, 53, 36, 0.17)',
    textLight: '#9E2314',
    textDark: '#FCA5A5',
    borderLight: 'rgba(192, 53, 36, 0.18)',
    borderDark: 'rgba(252, 165, 165, 0.22)',
  },
  {
    id: 'emerald',
    accent: '#158058',
    bgLight: '#DCF4EA',
    bgDark: 'rgba(21, 128, 88, 0.17)',
    textLight: '#0F6344',
    textDark: '#6EE7B7',
    borderLight: 'rgba(21, 128, 88, 0.18)',
    borderDark: 'rgba(110, 231, 183, 0.22)',
  },
  {
    id: 'blue',
    accent: '#1D6FD8',
    bgLight: '#E0EDFD',
    bgDark: 'rgba(29, 111, 216, 0.17)',
    textLight: '#1453A8',
    textDark: '#93C5FD',
    borderLight: 'rgba(29, 111, 216, 0.18)',
    borderDark: 'rgba(147, 197, 253, 0.22)',
  },
  {
    id: 'plum',
    accent: '#8B3CC9',
    bgLight: '#EFE3FA',
    bgDark: 'rgba(139, 60, 201, 0.17)',
    textLight: '#6B24A6',
    textDark: '#D8B4FE',
    borderLight: 'rgba(139, 60, 201, 0.18)',
    borderDark: 'rgba(216, 180, 254, 0.22)',
  },
];

export function paletteForSubject(code: string): SubjectPalette {
  const clean = code.trim().toUpperCase();
  let hash = 0;
  for (let i = 0; i < clean.length; i++) {
    hash = (hash * 31 + clean.charCodeAt(i)) >>> 0;
  }
  return SUBJECT_PALETTES[hash % SUBJECT_PALETTES.length];
}

export function isAlternantEvent(ev: Pick<CourseEvent, 'groups' | 'summary' | 'rawDescription'>): boolean {
  const haystack = `${ev.groups.join(' ')} ${ev.summary} ${ev.rawDescription}`;
  return /(\b(ALT|ALTERNANT|ALTERNANCE|FA|APP|APPRENTI)\b|_ALT\b|\bALT_|\bRT\d*_?FA\b)/i.test(haystack);
}

export function matchesUsmbGroup(eventGroups: string[], selectedGroup: string): boolean {
  if (selectedGroup === 'ALL' || eventGroups.length === 0) return true;
  if (eventGroups.includes(selectedGroup)) return true;

  // Hierarchy support for USMB groups like B1_RT1 -> B_RT1 -> RT1
  const m = selectedGroup.match(/^([A-Z]+)\d+_([A-Z0-9]+)$/i);
  if (m) {
    const tdGroup = `${m[1]}_${m[2]}`.toUpperCase();
    const promoGroup = m[2].toUpperCase();
    return eventGroups.some((g) => {
      const gu = g.toUpperCase();
      return gu === tdGroup || gu === promoGroup;
    });
  }
  const mTd = selectedGroup.match(/^[A-Z]+_([A-Z0-9]+)$/i);
  if (mTd) {
    const promoGroup = mTd[1].toUpperCase();
    return eventGroups.some((g) => g.toUpperCase() === promoGroup);
  }
  return false;
}

export function colorForSubject(code: string): string {
  return paletteForSubject(code).accent;
}

export function emojiForSubject(title: string, summary: string): string {
  const t = `${title} ${summary}`.toLowerCase();
  if (/math|algèbre|calcul|proba|stat/.test(t)) return '📐';
  if (/réseau|internet|vlan|routage|ip|telecom|télécom|wifi/.test(t)) return '🌐';
  if (/donnée|data|traitement|python|dev|prog|info|web|système/.test(t)) return '💻';
  if (/physique|signal|électro|ondes|mesure/.test(t)) return '⚡';
  if (/anglais|langue|english|comm|expression|ppp/.test(t)) return '🗣️';
  if (/sae|projet|soutenance|rapport/.test(t)) return '🧩';
  if (/exam|partiel|ds/.test(t)) return '📝';
  return '📘';
}

function unfoldIcsLines(raw: string): string[] {
  const normalized = raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = normalized.split('\n');
  const unfolded: string[] = [];
  for (const line of lines) {
    if ((line.startsWith(' ') || line.startsWith('\t')) && unfolded.length > 0) {
      unfolded[unfolded.length - 1] += line.slice(1);
    } else {
      unfolded.push(line);
    }
  }
  return unfolded;
}

function unescapeIcsText(text: string): string {
  return text
    .replace(/\\n/gi, '\n')
    .replace(/\\,/g, ',')
    .replace(/\\;/g, ';')
    .replace(/\\\\/g, '\\');
}

function parseIcsDate(value: string): Date | null {
  const v = value.trim();
  const m = v.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z)?$/);
  if (m) {
    const [, y, mo, d, h, mi, s, z] = m;
    if (z === 'Z') {
      return new Date(Date.UTC(+y, +mo - 1, +d, +h, +mi, +s));
    }
    return new Date(+y, +mo - 1, +d, +h, +mi, +s);
  }
  const dOnly = v.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (dOnly) {
    const [, y, mo, d] = dOnly;
    return new Date(+y, +mo - 1, +d, 8, 0, 0);
  }
  return null;
}

function parseRooms(locationRaw: string): RoomInfo[] {
  if (!locationRaw.trim()) return [];
  return locationRaw
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const m = part.match(/^(.+?)\s*\(([^)]+)\)\s*$/);
      if (m) {
        return { name: m[1].trim(), capacity: m[2].trim() };
      }
      return { name: part };
    });
}

function extractCourseType(summary: string, firstDescLine: string): CourseType {
  const combined = `${summary} ${firstDescLine}`.toUpperCase();
  if (/\bEXAM/.test(combined) || /\bDS\b/.test(combined) || /\bPARTIEL/.test(combined)) {
    return 'EXAM';
  }
  if (/\(TP\)/.test(combined) || /\bTP\d*/.test(summary.toUpperCase())) return 'TP';
  if (/\(TD\)/.test(combined) || /\bTD\d*/.test(summary.toUpperCase())) return 'TD';
  if (/\(CM\)/.test(combined) || /\bCM\b/.test(summary.toUpperCase())) return 'CM';
  return 'AUTRE';
}

function extractSubjectCode(summary: string, firstDescLine: string): string {
  const descCode = firstDescLine.match(/^([A-Z]{2,5}\s*\d{2,4})/);
  if (descCode) return descCode[1].replace(/\s+/g, '');
  const sumCode = summary.match(/^([A-Z]{2,5}\s*\d{2,4})/);
  if (sumCode) return sumCode[1].replace(/\s+/g, '');
  return summary.split(/[\s_]/)[0] || 'COURS';
}

function parseUsmbDescription(desc: string, summary: string) {
  const lines = desc.split('\n').map((l) => l.trim());
  const firstLine = lines[0] ?? '';

  let title = firstLine
    .replace(/\((CM|TD|TP|EXAM)\)\s*$/i, '')
    .replace(/^[A-Z]{2,5}\s*\d{2,4}[A-Z]?\s*/i, '')
    .trim();

  if (!title) {
    title = summary.replace(/_[A-Z0-9]+/g, '').trim() || summary;
  }

  const courseType = extractCourseType(summary, firstLine);
  const subjectCode = extractSubjectCode(summary, firstLine);

  const middleLines: string[] = [];
  for (let i = 1; i < lines.length; i++) {
    const l = lines[i];
    if (!l) continue;
    if (l.startsWith('(Exporté le:') || l.startsWith('(Exported')) break;
    middleLines.push(l);
  }

  const groups: string[] = [];
  const teachers: string[] = [];

  for (const item of middleLines) {
    if (/^[A-Z0-9]{1,6}(_[A-Z0-9]{1,8})+$/i.test(item) || /^(RT\d+|G\d+|TD\d+|TP\d+)$/i.test(item)) {
      groups.push(item);
    } else {
      teachers.push(item);
    }
  }

  return { subjectCode, subjectTitle: title, courseType, groups, teachers };
}

export function parseAdeFeed(rawText: string): CourseEvent[] {
  const trimmed = rawText.trim();
  if (trimmed.startsWith('<')) {
    return parseRssFallback(trimmed);
  }
  return parseIcs(trimmed);
}

function parseIcs(raw: string): CourseEvent[] {
  const lines = unfoldIcsLines(raw);
  const events: CourseEvent[] = [];

  let inEvent = false;
  let current: Record<string, string> = {};

  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') {
      inEvent = true;
      current = {};
      continue;
    }
    if (line === 'END:VEVENT') {
      inEvent = false;
      const start = current.DTSTART ? parseIcsDate(current.DTSTART) : null;
      const end = current.DTEND ? parseIcsDate(current.DTEND) : null;
      if (start && end) {
        const summary = unescapeIcsText(current.SUMMARY ?? 'Cours');
        const location = unescapeIcsText(current.LOCATION ?? '');
        const description = unescapeIcsText(current.DESCRIPTION ?? '');
        const uid = current.UID ?? `${start.toISOString()}-${summary}`;
        const meta = parseUsmbDescription(description, summary);
        const palette = paletteForSubject(meta.subjectCode);

        events.push({
          id: `${uid}-${start.getTime()}`,
          uid,
          summary,
          subjectCode: meta.subjectCode,
          subjectTitle: meta.subjectTitle,
          courseType: meta.courseType,
          emoji: emojiForSubject(meta.subjectTitle, summary),
          palette,
          start,
          end,
          rooms: parseRooms(location),
          groups: meta.groups,
          teachers: meta.teachers,
          rawDescription: description,
          colorHex: palette.accent,
        });
      }
      continue;
    }

    if (!inEvent) continue;
    const colonIdx = line.indexOf(':');
    if (colonIdx === -1) continue;
    const keyPart = line.slice(0, colonIdx);
    const key = keyPart.split(';')[0].toUpperCase();
    const val = line.slice(colonIdx + 1);
    current[key] = val;
  }

  return events.sort((a, b) => a.start.getTime() - b.start.getTime());
}

function parseRssFallback(xmlText: string): CourseEvent[] {
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(xmlText, 'text/xml');
    const items = Array.from(doc.querySelectorAll('item'));
    const events: CourseEvent[] = [];

    items.forEach((item, idx) => {
      const title = item.querySelector('title')?.textContent?.trim() ?? 'Cours';
      const desc = item.querySelector('description')?.textContent?.trim() ?? '';
      const pubDate = item.querySelector('pubDate')?.textContent?.trim();
      const start = pubDate ? new Date(pubDate) : new Date();
      if (Number.isNaN(start.getTime())) return;
      const end = new Date(start.getTime() + 90 * 60 * 1000);
      const code = title.split(/[\s_]/)[0] || 'COURS';
      const palette = paletteForSubject(code);

      events.push({
        id: `rss-${idx}-${start.getTime()}`,
        uid: `rss-${idx}`,
        summary: title,
        subjectCode: code,
        subjectTitle: title,
        courseType: extractCourseType(title, desc),
        emoji: emojiForSubject(title, desc),
        palette,
        start,
        end,
        rooms: [],
        groups: [],
        teachers: [],
        rawDescription: desc,
        colorHex: palette.accent,
      });
    });

    return events.sort((a, b) => a.start.getTime() - b.start.getTime());
  } catch {
    return [];
  }
}

export function serializeEvents(events: CourseEvent[]): string {
  return JSON.stringify(
    events.map((e) => ({
      ...e,
      start: e.start.toISOString(),
      end: e.end.toISOString(),
    })),
  );
}

export function deserializeEvents(json: string): CourseEvent[] {
  try {
    const arr = JSON.parse(json) as Array<Omit<CourseEvent, 'start' | 'end'> & { start: string; end: string }>;
    return arr.map((e) => {
      const palette = e.palette ?? paletteForSubject(e.subjectCode);
      return {
        ...e,
        palette,
        emoji: e.emoji ?? emojiForSubject(e.subjectTitle, e.summary),
        start: new Date(e.start),
        end: new Date(e.end),
      };
    });
  } catch {
    return [];
  }
}
