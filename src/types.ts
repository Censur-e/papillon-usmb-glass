export type CourseType = 'CM' | 'TD' | 'TP' | 'EXAM' | 'AUTRE';

export interface RoomInfo {
  name: string;
  capacity?: string;
}

export interface SubjectPalette {
  id: string;
  accent: string;
  bgLight: string;
  bgDark: string;
  textLight: string;
  textDark: string;
  borderLight: string;
  borderDark: string;
}

export interface SubjectOverride {
  customTitle?: string;
  customEmoji?: string;
  paletteId?: string;
}

export interface UserProfile {
  firstName: string;
  avatarEmoji: string;
  onboarded: boolean;
}

export interface CourseEvent {
  id: string;
  uid: string;
  summary: string;
  subjectCode: string;
  subjectTitle: string;
  courseType: CourseType;
  emoji: string;
  palette: SubjectPalette;
  start: Date;
  end: Date;
  rooms: RoomInfo[];
  groups: string[];
  teachers: string[];
  rawDescription: string;
  colorHex: string;
  recentlyChanged?: boolean;
  changeNote?: string;
}

export interface HomeworkTask {
  id: string;
  title: string;
  subjectCode: string;
  subjectTitle: string;
  colorHex: string;
  dueDate: string; // YYYY-MM-DD
  priority: 'normal' | 'urgent';
  completed: boolean;
  notes?: string;
  createdAt: number;
}

export type TabId = 'home' | 'schedule' | 'tasks' | 'settings';
export type ColorSchemePref = 'light dark' | 'light' | 'dark';
export type AccentId = 'emerald' | 'blue' | 'amber' | 'rose' | 'violet';

export interface AppSettings {
  adeUrl: string;
  refreshMinutes: number;
  selectedGroup: string;
  excludeAlternants: boolean;
  colorScheme: ColorSchemePref;
  accent: AccentId;
  phoneFrame: boolean;
  notificationsEnabled: boolean;
  endOfDayBusEnabled: boolean;
}
