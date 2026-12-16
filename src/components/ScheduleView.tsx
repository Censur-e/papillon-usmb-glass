import { useMemo, useRef, useState } from 'react';
import { Calendar, Check, ChevronLeft, ChevronRight, Coffee, List, MoreHorizontal, Settings2, Users, Utensils } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { fetchAndSyncAde } from '../lib/adeSync';
import { deserializeEvents, matchesUsmbGroup, serializeEvents } from '../lib/icsParser';
import { RT1_GROUP_CALENDARS, TEACHER_CALENDARS, type TeacherCalendar } from '../lib/teachersAde';
import {
  addDays,
  formatDuration,
  formatFullDate,
  formatMonthDay,
  startOfWeekMonday,
  toDateKey,
} from '../lib/dateUtils';
import type { CourseEvent } from '../types';
import { CourseCard } from './CourseCard';

interface ScheduleViewProps {
  events: CourseEvent[];
  allEvents: CourseEvent[];
  availableGroups: string[];
  onSelectCourse: (course: CourseEvent) => void;
  onOpenSettings: () => void;
}

const FRIEND_URL_KEY = 'usmb-friend-ade-url-v1';
const FRIEND_LABEL_KEY = 'usmb-friend-label-v1';

export function ScheduleView({ events, allEvents, availableGroups, onSelectCourse, onOpenSettings }: ScheduleViewProps) {
  const [selectedDate, setSelectedDate] = useState<Date>(() => {
    const now = new Date();
    if (now.getDay() === 0) return addDays(now, 1);
    return now;
  });
  const [viewMode, setViewMode] = useState<'list' | 'week'>('list');
  const [showCalendarPopover, setShowCalendarPopover] = useState(false);
  const [showMenuPopover, setShowMenuPopover] = useState(false);
  const [showGroupPopover, setShowGroupPopover] = useState(false);
  const [peekMode, setPeekMode] = useState<'me' | 'friend' | string>('me');
  const [friendUrl, setFriendUrl] = useState(() => localStorage.getItem(FRIEND_URL_KEY) ?? '');
  const [friendLabel, setFriendLabel] = useState(() => localStorage.getItem(FRIEND_LABEL_KEY) ?? 'A2');
  const [friendEvents, setFriendEvents] = useState<CourseEvent[]>([]);
  const [loadingFriend, setLoadingFriend] = useState(false);
  const [activeTeacher, setActiveTeacher] = useState<TeacherCalendar | null>(null);
  const [teacherEvents, setTeacherEvents] = useState<CourseEvent[]>([]);
  const [loadingTeacherId, setLoadingTeacherId] = useState<string | null>(null);
  const [calendarMonth, setCalendarMonth] = useState<Date>(
    () => new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1),
  );
  const dayDirRef = useRef(1);

  const shiftDate = (days: number) => {
    dayDirRef.current = days >= 0 ? 1 : -1;
    setSelectedDate((d) => addDays(d, days));
  };

  const weekStart = useMemo(() => startOfWeekMonday(selectedDate), [selectedDate]);
  const weekDays = useMemo(() => Array.from({ length: 6 }, (_, i) => addDays(weekStart, i)), [weekStart]);

  const activeEvents = useMemo(() => {
    if (peekMode === 'me') return events;
    if (peekMode === 'friend') return friendEvents;
    if (peekMode.startsWith('teacher:')) return teacherEvents;
    return allEvents.filter((ev) => matchesUsmbGroup(ev.groups, peekMode));
  }, [peekMode, events, friendEvents, teacherEvents, allEvents]);

  const handleSelectTeacher = async (teacher: TeacherCalendar) => {
    const cacheKey = `usmb-teacher-cache-${teacher.id}-v1`;
    const TTL = 2 * 60 * 60 * 1000; // 2 hours cache per teacher
    try {
      const raw = localStorage.getItem(cacheKey);
      if (raw) {
        const parsed = JSON.parse(raw) as { ts: number; data: string };
        if (Date.now() - parsed.ts < TTL) {
          setTeacherEvents(deserializeEvents(parsed.data));
          setActiveTeacher(teacher);
          setPeekMode(`teacher:${teacher.id}`);
          setShowGroupPopover(false);
          return;
        }
      }
    } catch {
      // ignore
    }

    setLoadingTeacherId(teacher.id);
    const res = await fetchAndSyncAde(teacher.url, [], { force: true, skipMainCache: true });
    setTeacherEvents(res.events);
    setActiveTeacher(teacher);
    setPeekMode(`teacher:${teacher.id}`);
    setLoadingTeacherId(null);
    setShowGroupPopover(false);
    if (res.events.length > 0) {
      try {
        localStorage.setItem(cacheKey, JSON.stringify({ ts: Date.now(), data: serializeEvents(res.events) }));
      } catch {
        // ignore
      }
    }
  };

  const handleLoadFriendUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = friendUrl.trim();
    if (!cleaned) return;
    localStorage.setItem(FRIEND_URL_KEY, cleaned);
    localStorage.setItem(FRIEND_LABEL_KEY, friendLabel.trim() || 'A2');
    setLoadingFriend(true);
    const res = await fetchAndSyncAde(cleaned, [], { force: true, skipMainCache: true });
    setFriendEvents(res.events);
    setPeekMode('friend');
    setLoadingFriend(false);
    setShowGroupPopover(false);
  };

  const eventsByDay = useMemo(() => {
    const map = new Map<string, CourseEvent[]>();
    for (const ev of activeEvents) {
      const k = toDateKey(ev.start);
      const list = map.get(k) ?? [];
      list.push(ev);
      map.set(k, list);
    }
    return map;
  }, [activeEvents]);

  const selectedKey = toDateKey(selectedDate);
  const selectedDayEvents = eventsByDay.get(selectedKey) ?? [];
  const now = new Date();

  const monthGrid = useMemo(() => {
    const first = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), 1);
    const startOffset = (first.getDay() + 6) % 7;
    const daysInMonth = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 0).getDate();
    const cells: (Date | null)[] = [];
    for (let i = 0; i < startOffset; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), d));
    }
    return cells;
  }, [calendarMonth]);

  const monthLabel = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' }).format(calendarMonth);

  return (
    <div style={{ padding: 'calc(12px + env(safe-area-inset-top, 0px)) 14px 18px', position: 'relative', display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Exact Papillon Schedule Top Bar: [Calendar]   lundi 7 décembre   [...] */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'relative' }}>
        <button
          type="button"
          className="circle-btn"
          aria-label="Ouvrir le calendrier"
          aria-expanded={showCalendarPopover}
          onClick={() => {
            setShowMenuPopover(false);
            setShowGroupPopover(false);
            setCalendarMonth(new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1));
            setShowCalendarPopover((v) => !v);
          }}
        >
          <Calendar size={18} />
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <button
            type="button"
            onClick={() => shiftDate(viewMode === 'week' ? -7 : -1)}
            aria-label="Jour précédent"
            style={{ border: 'none', background: 'transparent', color: 'var(--text-secondary)', cursor: 'pointer', padding: '4px' }}
          >
            <ChevronLeft size={16} />
          </button>
          <span style={{ fontSize: '15.5px', fontWeight: 700, textTransform: 'lowercase' }}>
            {viewMode === 'week' ? `Semaine du ${formatMonthDay(weekStart)}` : formatFullDate(selectedDate)}
          </span>
          <button
            type="button"
            onClick={() => shiftDate(viewMode === 'week' ? 7 : 1)}
            aria-label="Jour suivant"
            style={{ border: 'none', background: 'transparent', color: 'var(--text-secondary)', cursor: 'pointer', padding: '4px' }}
          >
            <ChevronRight size={16} />
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <button
            type="button"
            className="circle-btn"
            aria-label="Voir un autre groupe"
            onClick={() => {
              setShowCalendarPopover(false);
              setShowMenuPopover(false);
              setShowGroupPopover((v) => !v);
            }}
            style={{
              width: peekMode === 'me' ? '38px' : 'auto',
              padding: peekMode === 'me' ? 0 : '0 10px',
              gap: '5px',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              borderColor: peekMode !== 'me' ? 'var(--accent)' : undefined,
              color: peekMode !== 'me' ? 'var(--accent)' : undefined,
              fontSize: '12px',
              fontWeight: 700,
            }}
          >
            <Users size={16} />
            {peekMode !== 'me' && (
              <span>
                {peekMode === 'friend'
                  ? friendLabel || 'A2'
                  : peekMode.startsWith('teacher:')
                    ? activeTeacher?.name ?? 'Prof'
                    : peekMode}
              </span>
            )}
          </button>

          <button
            type="button"
            className="circle-btn"
            aria-label="Options d'affichage"
            aria-expanded={showMenuPopover}
            onClick={() => {
              setShowCalendarPopover(false);
              setShowGroupPopover(false);
              setShowMenuPopover((v) => !v);
            }}
          >
            <MoreHorizontal size={18} />
          </button>
        </div>

        {/* Discreet Group / Friend Switcher Popover */}
        <AnimatePresence>
          {showGroupPopover && (
            <motion.div
              className="popover-panel"
              style={{ right: 0, width: '255px', padding: '12px', transformOrigin: 'top right' }}
              initial={{ opacity: 0, scale: 0.92, y: -6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: -4 }}
              transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
            >
              <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '8px' }}>
                Emploi du temps affiché
              </div>
              <button
                type="button"
                onClick={() => {
                  setPeekMode('me');
                  setShowGroupPopover(false);
                }}
                style={{
                  width: '100%',
                  border: 'none',
                  background: peekMode === 'me' ? 'var(--accent-soft)' : 'transparent',
                  color: peekMode === 'me' ? 'var(--accent)' : 'var(--text-primary)',
                  padding: '8px 10px',
                  borderRadius: '10px',
                  textAlign: 'left',
                  fontSize: '13px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'flex',
                  justifyContent: 'space-between',
                }}
              >
                <span>Mon emploi du temps</span>
                {peekMode === 'me' && <Check size={14} />}
              </button>

              {availableGroups.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => {
                    setPeekMode(g);
                    setShowGroupPopover(false);
                  }}
                  style={{
                    width: '100%',
                    border: 'none',
                    background: peekMode === g ? 'var(--accent-soft)' : 'transparent',
                    color: peekMode === g ? 'var(--accent)' : 'var(--text-primary)',
                    padding: '7px 10px',
                    borderRadius: '10px',
                    textAlign: 'left',
                    fontSize: '13px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'flex',
                    justifyContent: 'space-between',
                  }}
                >
                  <span>Groupe {g}</span>
                  {peekMode === g && <Check size={14} />}
                </button>
              ))}

              <div style={{ height: '1px', background: 'var(--border-subtle)', margin: '8px 0' }} />

              <div style={{ fontSize: '11.5px', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '6px' }}>
                Groupes RT1 (Initiaux · cache 2h)
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '5px', marginBottom: '8px' }}>
                {RT1_GROUP_CALENDARS.map((g) => {
                  const isSel = peekMode === `teacher:${g.id}`;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      disabled={loadingTeacherId === g.id}
                      onClick={() => void handleSelectTeacher(g)}
                      style={{
                        border: '1px solid var(--border-subtle)',
                        borderRadius: '999px',
                        padding: '5px 4px',
                        fontSize: '12px',
                        fontWeight: 700,
                        cursor: 'pointer',
                        background: isSel ? 'var(--accent)' : 'var(--bg-canvas)',
                        color: isSel ? '#fff' : 'var(--text-primary)',
                      }}
                    >
                      {loadingTeacherId === g.id ? '...' : g.name}
                    </button>
                  );
                })}
              </div>

              <div style={{ fontSize: '11.5px', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '6px' }}>
                Emploi du temps Profs (cache 2h)
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px', marginBottom: '8px' }}>
                {TEACHER_CALENDARS.map((t) => {
                  const isSel = peekMode === `teacher:${t.id}`;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      disabled={loadingTeacherId === t.id}
                      onClick={() => void handleSelectTeacher(t)}
                      style={{
                        border: '1px solid var(--border-subtle)',
                        borderRadius: '999px',
                        padding: '4px 9px',
                        fontSize: '11.5px',
                        fontWeight: 700,
                        cursor: 'pointer',
                        background: isSel ? 'var(--accent)' : 'var(--bg-canvas)',
                        color: isSel ? '#fff' : 'var(--text-primary)',
                      }}
                    >
                      {loadingTeacherId === t.id ? '...' : t.name}
                    </button>
                  );
                })}
              </div>

              <div style={{ height: '1px', background: 'var(--border-subtle)', margin: '8px 0' }} />

              <form onSubmit={handleLoadFriendUrl} style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <span style={{ fontSize: '11.5px', fontWeight: 700, color: 'var(--text-secondary)' }}>
                  Autre groupe (ex: TP A2)
                </span>
                <input
                  className="ios-input"
                  style={{ padding: '6px 9px', fontSize: '16px' }}
                  placeholder="Nom (ex: A2)"
                  value={friendLabel}
                  onChange={(e) => setFriendLabel(e.target.value)}
                />
                <input
                  className="ios-input"
                  style={{ padding: '6px 9px', fontSize: '16px' }}
                  type="url"
                  placeholder="Lien ADE iCal du groupe..."
                  value={friendUrl}
                  onChange={(e) => setFriendUrl(e.target.value)}
                />
                <button type="submit" className="btn-accent" style={{ padding: '8px 10px', fontSize: '12.5px' }} disabled={loadingFriend}>
                  {loadingFriend ? 'Chargement...' : `Voir ${friendLabel || 'A2'}`}
                </button>
              </form>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Monthly Calendar Popover (origin-aware from top left) */}
        <AnimatePresence>
          {showCalendarPopover && (
            <motion.div
              className="popover-panel"
              style={{ left: 0, width: '312px', padding: '18px 16px 14px', transformOrigin: 'top left' }}
              initial={{ opacity: 0, scale: 0.92, y: -6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: -4 }}
              transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
            >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
              <span style={{ fontSize: '16px', fontWeight: 700, textTransform: 'capitalize' }}>
                {monthLabel}
              </span>
              <div style={{ display: 'flex', gap: '10px' }}>
                <button
                  type="button"
                  onClick={() => setCalendarMonth((m) => new Date(m.getFullYear(), m.getMonth() - 1, 1))}
                  style={{ border: 'none', background: 'transparent', color: 'var(--text-primary)', cursor: 'pointer' }}
                >
                  <ChevronLeft size={18} />
                </button>
                <button
                  type="button"
                  onClick={() => setCalendarMonth((m) => new Date(m.getFullYear(), m.getMonth() + 1, 1))}
                  style={{ border: 'none', background: 'transparent', color: 'var(--text-primary)', cursor: 'pointer' }}
                >
                  <ChevronRight size={18} />
                </button>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', textAlign: 'center', fontSize: '11px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '8px' }}>
              {['LUN.', 'MAR.', 'MER.', 'JEU.', 'VEN.', 'SAM.', 'DIM.'].map((d) => (
                <span key={d}>{d}</span>
              ))}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '5px', textAlign: 'center' }}>
              {monthGrid.map((cell, i) => {
                if (!cell) return <span key={`empty-${i}`} />;
                const key = toDateKey(cell);
                const isSelected = key === selectedKey;
                const isToday = key === toDateKey(now);
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setSelectedDate(cell);
                      setShowCalendarPopover(false);
                    }}
                    style={{
                      width: '36px',
                      height: '36px',
                      margin: 'auto',
                      borderRadius: '999px',
                      border: 'none',
                      cursor: 'pointer',
                      fontSize: '15px',
                      fontWeight: isSelected || isToday ? 700 : 500,
                      background: isSelected
                        ? 'var(--text-primary)'
                        : isToday
                          ? 'rgba(239, 68, 68, 0.14)'
                          : 'transparent',
                      color: isSelected
                        ? 'var(--bg-canvas)'
                        : isToday
                          ? '#dc2626'
                          : 'var(--text-primary)',
                    }}
                  >
                    {cell.getDate()}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                const today = new Date();
                setSelectedDate(today);
                setCalendarMonth(new Date(today.getFullYear(), today.getMonth(), 1));
                setShowCalendarPopover(false);
              }}
              style={{
                marginTop: '12px',
                width: '100%',
                border: 'none',
                background: 'transparent',
                color: '#c2410c',
                fontSize: '14.5px',
                fontWeight: 600,
                cursor: 'pointer',
                padding: '6px',
              }}
            >
              Aujourd&apos;hui
            </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Affichage Menu Popover (origin-aware from top right) */}
        <AnimatePresence>
          {showMenuPopover && (
            <motion.div
              className="popover-panel"
              style={{ right: 0, width: '215px', padding: '8px', transformOrigin: 'top right' }}
              initial={{ opacity: 0, scale: 0.92, y: -6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: -4 }}
              transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
            >
            <div style={{ padding: '6px 12px', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>
              Affichage
            </div>
            <button
              type="button"
              onClick={() => {
                setViewMode('list');
                setShowMenuPopover(false);
              }}
              style={{
                width: '100%',
                border: 'none',
                background: 'transparent',
                color: 'var(--text-primary)',
                padding: '10px 12px',
                borderRadius: '12px',
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                fontSize: '14px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <span style={{ width: '16px' }}>{viewMode === 'list' && <Check size={15} />}</span>
              <List size={16} />
              Liste
            </button>
            <button
              type="button"
              onClick={() => {
                setViewMode('week');
                setShowMenuPopover(false);
              }}
              style={{
                width: '100%',
                border: 'none',
                background: 'transparent',
                color: 'var(--text-primary)',
                padding: '10px 12px',
                borderRadius: '12px',
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                fontSize: '14px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <span style={{ width: '16px' }}>{viewMode === 'week' && <Check size={15} />}</span>
              <Calendar size={16} />
              Semaine
            </button>
            <div style={{ height: '1px', background: 'var(--border-subtle)', margin: '6px 8px' }} />
            <button
              type="button"
              onClick={() => {
                setShowMenuPopover(false);
                onOpenSettings();
              }}
              style={{
                width: '100%',
                border: 'none',
                background: 'transparent',
                color: 'var(--text-primary)',
                padding: '10px 12px',
                borderRadius: '12px',
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                fontSize: '14px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <span style={{ width: '16px' }} />
              <Settings2 size={16} />
              Gestion des iCal
            </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* List View with swipe + directional spring transition */}
      {viewMode === 'list' && (
        <AnimatePresence mode="popLayout" initial={false} custom={dayDirRef.current}>
          <motion.div
            key={selectedKey}
            custom={dayDirRef.current}
            initial={{ opacity: 0, x: dayDirRef.current * 28 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: dayDirRef.current * -28 }}
            transition={{ type: 'spring', bounce: 0, duration: 0.25 }}
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.16}
            onDragEnd={(_, info) => {
              if (info.offset.x < -55 || info.velocity.x < -300) {
                shiftDate(1);
              } else if (info.offset.x > 55 || info.velocity.x > 300) {
                shiftDate(-1);
              }
            }}
            style={{ touchAction: 'pan-y' }}
          >
            {selectedDayEvents.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {selectedDayEvents.map((course, idx) => {
                  const prev = idx > 0 ? selectedDayEvents[idx - 1] : null;
                  const gapMs = prev ? course.start.getTime() - prev.end.getTime() : 0;
                  const isLunch =
                    prev &&
                    prev.end.getHours() >= 11 &&
                    prev.end.getHours() <= 13 &&
                    gapMs >= 45 * 60 * 1000;
                  const isCurrent = course.start <= now && course.end > now;

                  return (
                    <div key={course.id} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      {gapMs >= 25 * 60 * 1000 && (
                        <div className="course-row">
                          <div />
                          <div
                            className="ios-card"
                            style={{
                              padding: '10px 14px',
                              borderRadius: '999px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              fontSize: '13.5px',
                              fontWeight: 600,
                            }}
                          >
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                              {isLunch ? <Utensils size={15} /> : <Coffee size={15} />}
                              {isLunch ? 'Pause méridienne' : 'Pause'}
                            </span>
                            <span style={{ color: 'var(--text-secondary)', fontSize: '12.5px' }}>
                              {formatDuration(gapMs)}
                            </span>
                          </div>
                        </div>
                      )}
                      <CourseCard course={course} isCurrent={isCurrent} onSelect={onSelectCourse} />
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="ios-card" style={{ padding: '28px 18px', textAlign: 'center', color: 'var(--text-secondary)' }}>
                <div style={{ fontSize: '15px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '4px' }}>
                  Aucun cours ce jour
                </div>
                <div style={{ fontSize: '13px' }}>Glisse à gauche/droite ou utilise le calendrier.</div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      )}

      {/* Week View */}
      {viewMode === 'week' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {weekDays.map((day) => {
            const key = toDateKey(day);
            const list = eventsByDay.get(key) ?? [];
            return (
              <div key={key} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 4px' }}>
                  <span style={{ fontSize: '14px', fontWeight: 800, textTransform: 'capitalize' }}>
                    {formatFullDate(day)}
                  </span>
                  <span style={{ fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 600 }}>
                    {list.length} cours
                  </span>
                </div>
                {list.length > 0 ? (
                  list.map((c) => (
                    <CourseCard
                      key={c.id}
                      course={c}
                      isCurrent={c.start <= now && c.end > now}
                      onSelect={onSelectCourse}
                    />
                  ))
                ) : (
                  <div className="ios-card" style={{ padding: '10px 14px', fontSize: '13px', color: 'var(--text-muted)' }}>
                    Aucun cours
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
