import { ArrowUpRight, Calendar, CheckSquare, ChevronDown, DoorOpen, LayoutGrid, Palette, RefreshCw } from 'lucide-react';
import { formatFullDate, formatTime, startOfWeekMonday, toDateKey } from '../lib/dateUtils';
import type { CourseEvent, HomeworkTask, UserProfile } from '../types';
import { CourseCard } from './CourseCard';

interface HomeViewProps {
  profile: UserProfile;
  events: CourseEvent[];
  tasks: HomeworkTask[];
  isSyncing: boolean;
  syncError: string | null;
  onSync: () => void;
  onSelectCourse: (course: CourseEvent) => void;
  onToggleTask: (id: string) => void;
  onNavigateTab: (tab: 'schedule' | 'tasks' | 'settings') => void;
  onOpenWidgetsPreview: () => void;
  onOpenProfile: () => void;
  onOpenFreeRooms: () => void;
}

export function HomeView({
  profile,
  events,
  tasks,
  isSyncing,
  syncError,
  onSync,
  onSelectCourse,
  onToggleTask,
  onNavigateTab,
  onOpenWidgetsPreview,
  onOpenProfile,
  onOpenFreeRooms,
}: HomeViewProps) {
  const now = new Date();
  const currentCourse = events.find((e) => e.start <= now && e.end > now) ?? null;
  const nextCourse = events.find((e) => e.start > now) ?? null;
  const heroCourse = currentCourse ?? nextCourse;

  const todayKey = toDateKey(now);
  const todayCourses = events.filter((e) => toDateKey(e.start) === todayKey);

  const nextDayKey = nextCourse ? toDateKey(nextCourse.start) : null;
  const displayCourses =
    todayCourses.length > 0
      ? todayCourses
      : nextDayKey
        ? events.filter((e) => toDateKey(e.start) === nextDayKey)
        : [];
  const isShowingTomorrow = todayCourses.length === 0 && displayCourses.length > 0;
  const weekStart = startOfWeekMonday(now);
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekEnd.getDate() + 7);
  const weekCourseCount = events.filter((e) => e.start >= weekStart && e.start < weekEnd).length;

  const pendingTasks = tasks.filter((t) => !t.completed);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      {/* Soft Top Atmospheric Header (matching Papillon Image 1) */}
      <div className="home-top-wash" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <button
            type="button"
            onClick={onOpenProfile}
            className="pressable"
            style={{
              border: 'none',
              background: 'transparent',
              padding: 0,
              display: 'flex',
              alignItems: 'center',
              gap: '9px',
              color: 'var(--text-primary)',
            }}
          >
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '999px',
                background: 'var(--accent-soft)',
                display: 'grid',
                placeItems: 'center',
                fontSize: '19px',
              }}
            >
              {profile.avatarEmoji}
            </div>
            <div
              className="glass-pill-tile"
              style={{
                padding: '7px 13px',
                borderRadius: '999px',
                fontSize: '13.5px',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
              }}
            >
              {profile.firstName || 'USMB Annecy'}
              <ChevronDown size={14} style={{ opacity: 0.7 }} />
            </div>
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
            <button
              type="button"
              className="circle-btn"
              aria-label="Aperçu des Widgets iOS"
              onClick={onOpenWidgetsPreview}
            >
              <LayoutGrid size={16} />
            </button>
            <button
              type="button"
              className="circle-btn"
              aria-label="Personnaliser"
              onClick={() => onNavigateTab('settings')}
            >
              <Palette size={16} />
            </button>
            <button
              type="button"
              className="circle-btn"
              aria-label="Actualiser ADE"
              onClick={onSync}
              disabled={isSyncing}
            >
              <RefreshCw size={16} className={isSyncing ? 'spin' : undefined} />
            </button>
          </div>
        </div>

        {/* 2x2 Frosted Quick Info Pills */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
          <button
            type="button"
            onClick={() => (heroCourse ? onSelectCourse(heroCourse) : onNavigateTab('schedule'))}
            className="glass-pill-tile pressable"
            style={{
              padding: '11px 13px',
              textAlign: 'left',
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
            }}
          >
            <span style={{ fontSize: '21px' }}>{heroCourse?.emoji ?? '📅'}</span>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: '13.5px', fontWeight: 700 }}>Prochain cours</div>
              <div
                style={{
                  fontSize: '12px',
                  color: 'var(--text-secondary)',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {heroCourse ? `${formatTime(heroCourse.start)} · ${heroCourse.rooms[0]?.name ?? 'ADE'}` : 'Aucun'}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('schedule')}
            className="glass-pill-tile pressable"
            style={{
              padding: '11px 13px',
              textAlign: 'left',
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
            }}
          >
            <Calendar size={21} style={{ color: '#007aff', flexShrink: 0 }} />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: '13.5px', fontWeight: 700 }}>Semaine</div>
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                {weekCourseCount} cours
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenFreeRooms}
            className="glass-pill-tile pressable"
            style={{
              padding: '11px 13px',
              textAlign: 'left',
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
            }}
          >
            <DoorOpen size={21} style={{ color: '#0284c7', flexShrink: 0 }} />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: '13.5px', fontWeight: 700 }}>Salles libres</div>
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>IUT Annecy</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('tasks')}
            className="glass-pill-tile pressable"
            style={{
              padding: '11px 13px',
              textAlign: 'left',
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
            }}
          >
            <CheckSquare size={21} style={{ color: 'var(--accent)', flexShrink: 0 }} />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: '13.5px', fontWeight: 700 }}>Tâches</div>
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                {pendingTasks.length > 0 ? `${pendingTasks.length} à faire` : 'Aucune tâche'}
              </div>
            </div>
          </button>
        </div>
      </div>

      {/* Main White Grouped Card: Demain / Aujourd'hui */}
      <div style={{ padding: '0 14px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <section className="ios-card" style={{ padding: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Calendar size={17} style={{ color: 'var(--text-secondary)' }} />
              <span style={{ fontSize: '15px', fontWeight: 700, textTransform: 'capitalize' }}>
                {isShowingTomorrow && nextCourse
                  ? formatFullDate(nextCourse.start).split(' ')[0]
                  : "Aujourd'hui"}
              </span>
            </div>

            <button
              type="button"
              onClick={() => onNavigateTab('schedule')}
              className="btn-secondary"
              style={{ padding: '5px 11px', borderRadius: '999px', fontSize: '12px' }}
            >
              Afficher plus <ArrowUpRight size={13} />
            </button>
          </div>

          {displayCourses.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {displayCourses.slice(0, 4).map((c) => (
                <CourseCard
                  key={c.id}
                  course={c}
                  isCurrent={currentCourse?.id === c.id}
                  onSelect={onSelectCourse}
                />
              ))}
            </div>
          ) : (
            <div style={{ padding: '18px 8px', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '13.5px' }}>
              {syncError ? syncError : 'Aucun cours prévu.'}
            </div>
          )}
        </section>

        {/* Tâches Card */}
        <section className="ios-card" style={{ padding: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <CheckSquare size={17} style={{ color: 'var(--text-secondary)' }} />
              <span style={{ fontSize: '15px', fontWeight: 700 }}>Tâches</span>
            </div>

            <button
              type="button"
              onClick={() => onNavigateTab('tasks')}
              className="btn-secondary"
              style={{ padding: '5px 11px', borderRadius: '999px', fontSize: '12px' }}
            >
              Afficher plus <ArrowUpRight size={13} />
            </button>
          </div>

          {pendingTasks.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {pendingTasks.slice(0, 3).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onToggleTask(t.id)}
                  style={{
                    border: 'none',
                    background: 'transparent',
                    textAlign: 'left',
                    padding: '4px 2px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    cursor: 'pointer',
                    color: 'var(--text-primary)',
                  }}
                >
                  <span style={{ fontSize: '14px', fontWeight: 600 }}>{t.title}</span>
                  <span style={{ fontSize: '12px', color: t.colorHex, fontWeight: 700 }}>{t.subjectCode}</span>
                </button>
              ))}
            </div>
          ) : (
            <div style={{ fontSize: '13px', color: 'var(--text-secondary)', padding: '6px 2px' }}>
              Aucune tâche en attente.
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
