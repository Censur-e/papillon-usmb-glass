import { SUBJECT_PALETTES } from './icsParser';
import type { CourseEvent, SubjectOverride } from '../types';

const OVERRIDES_KEY = 'usmb-subject-overrides-v1';

export type SubjectOverridesMap = Record<string, SubjectOverride>;

export function loadSubjectOverrides(): SubjectOverridesMap {
  try {
    const raw = localStorage.getItem(OVERRIDES_KEY);
    return raw ? (JSON.parse(raw) as SubjectOverridesMap) : {};
  } catch {
    return {};
  }
}

export function saveSubjectOverrides(map: SubjectOverridesMap): void {
  try {
    localStorage.setItem(OVERRIDES_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export function applySubjectOverrides(events: CourseEvent[], overrides: SubjectOverridesMap): CourseEvent[] {
  return events.map((ev) => {
    const ov = overrides[ev.subjectCode];
    if (!ov) return ev;
    const palette = ov.paletteId
      ? SUBJECT_PALETTES.find((p) => p.id === ov.paletteId) ?? ev.palette
      : ev.palette;
    return {
      ...ev,
      subjectTitle: ov.customTitle?.trim() || ev.subjectTitle,
      emoji: ov.customEmoji || ev.emoji,
      palette,
      colorHex: palette.accent,
    };
  });
}
