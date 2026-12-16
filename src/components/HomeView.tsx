import { useEffect, useState } from 'react';
import { ArrowUpRight, Bus, Calendar, CheckSquare, ChevronDown, DoorOpen, LayoutGrid, Palette, QrCode, RefreshCw } from 'lucide-react';
import { formatFullDate, formatTime, toDateKey } from '../lib/dateUtils';
import {
  SIBRA_PREFS_EVENT,
  currentParisMinutes,
  findSavedSibraPassages,
  formatMinutes,
  loadSibraDataset,
  type SibraGtfsDataset,
} from '../lib/sibraGtfs';
import type { CourseEvent, HomeworkTask, UserProfile } from '../types';
import { CourseCard } from './CourseCard';

interface HomeViewProps {
  profile: UserProfile;
  events: CourseEvent[];
  tasks: HomeworkTask[];
  endOfDayBusEnabled: boolean;
  isSyncing: boolean;
  syncError: string | null;
  onSync: () => void;
  onSelectCourse: (course: CourseEvent) => void;
  onToggleTask: (id: string) => void;
  onNavigateTab: (tab: 'schedule' | 'tasks' | 'settings') => void;
  onOpenWidgetsPreview: () => void;
  onOpenProfile: () => void;
  onOpenFreeRooms: () => void;
  onOpenSibraBus: () => void;
  onOpenShareCompare: () => void;
}

export function HomeView({
  profile,
  events,
  tasks,
  endOfDayBusEnabled,
  isSyncing,
  syncError,
  onSync,
  onSelectCourse,
  onToggleTask,
  onNavigateTab,
  onOpenWidgetsPreview,
  onOpenProfile,
  onOpenFreeRooms,
  onOpenSibraBus,
  onOpenShareCompare,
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

  const pendingTasks = tasks.filter((t) => !t.completed);

  const lastTodayCourse =
    todayCourses.length > 0
      ? todayCourses.reduce((latest, cur) => (cur.end.getTime() > latest.end.getTime() ? cur : latest), todayCourses[0])
      : null;

  const isEndOfDay =
    lastTodayCourse !== null &&
    now.getTime() >= lastTodayCourse.end.getTime() - 35 * 60_000 &&
    now.getTime() <= lastTodayCourse.end.getTime() + 180 * 60_000;

  const [sibraData, setSibraData] = useState<SibraGtfsDataset | null>(null);
  const [sibraPrefsTick, setSibraPrefsTick] = useState(0);

  useEffect(() => {
    const onPrefs = () => setSibraPrefsTick((t) => t + 1);
    window.addEventListener(SIBRA_PREFS_EVENT, onPrefs);
    return () => window.removeEventListener(SIBRA_PREFS_EVENT, onPrefs);
  }, []);

  useEffect(() => {
    if (!endOfDayBusEnabled || !isEndOfDay || sibraData) return;
    let active = true;
    void loadSibraDataset()
      .then((d) => {
        if (active) setSibraData(d);
      })
      .catch(() => {
        // ignore silent failure on home card
      });
    return () => {
      active = false;
    };
  }, [endOfDayBusEnabled, isEndOfDay, sibraData]);

  const endOfDayBus = (() => {
    if (!endOfDayBusEnabled || !isEndOfDay || !sibraData || !lastTodayCourse) return null;
    void sibraPrefsTick;
    const nowMin = currentParisMinutes(now);
    const lastEndMin = currentParisMinutes(lastTodayCourse.end);
    const minDep = Math.max(nowMin - 1, lastEndMin);
    return {
      nowMin,
      lastEnd: lastTodayCourse.end,
      ...findSavedSibraPassages(sibraData, now, minDep),
    };
  })();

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

        {/* 2x2 Papillon Liquid Glass Quick Info Tiles (matching HomeHeaderButton.ios.tsx) */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
          <button
            type="button"
            onClick={() => (heroCourse ? onSelectCourse(heroCourse) : onNavigateTab('schedule'))}
            className="glass-pill-tile pressable"
            style={{
              '--tile-tint': 'rgba(200, 0, 173, 0.08)',
              padding: '10px',
              textAlign: 'left',
              display: 'flex',
              alignItems: 'center',
              gap: '9px',
            } as React.CSSProperties}
          >
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '999px',
                background: 'rgba(200, 0, 173, 0.14)',
                display: 'grid',
                placeItems: 'center',
                fontSize: '19px',
                flexShrink: 0,
              }}
            >
              {heroCourse?.emoji ?? '📅'}
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: '13.5px', fontWeight: 700, opacity: 0.92 }}>Prochain cours</div>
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
            onClick={onOpenSibraBus}
            className="glass-pill-tile pressable"
            style={{
              '--tile-tint': 'rgba(0, 128, 255, 0.08)',
              padding: '10px',
              textAlign: 'left',
              display: 'flex',
              alignItems: 'center',
              gap: '9px',
            } as React.CSSProperties}
          >
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '999px',
                background: 'rgba(0, 128, 255, 0.14)',
                display: 'grid',
                placeItems: 'center',
                flexShrink: 0,
              }}
            >
              <Bus size={20} style={{ color: '#0080ff' }} />
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: '13.5px', fontWeight: 700, opacity: 0.92 }}>Bus SIBRA</div>
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                Arrêt IUT
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenFreeRooms}
            className="glass-pill-tile pressable"
            style={{
              '--tile-tint': 'rgba(70, 199, 0, 0.08)',
              padding: '10px',
              textAlign: 'left',
              display: 'flex',
              alignItems: 'center',
              gap: '9px',
            } as React.CSSProperties}
          >
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '999px',
                background: 'rgba(70, 199, 0, 0.16)',
                display: 'grid',
                placeItems: 'center',
                flexShrink: 0,
              }}
            >
              <DoorOpen size={20} style={{ color: '#34a800' }} />
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: '13.5px', fontWeight: 700, opacity: 0.92 }}>Salles libres</div>
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>IUT Annecy</div>
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenShareCompare}
            className="glass-pill-tile pressable"
            style={{
              '--tile-tint': 'rgba(41, 148, 122, 0.09)',
              padding: '10px',
              textAlign: 'left',
              display: 'flex',
              alignItems: 'center',
              gap: '9px',
            } as React.CSSProperties}
          >
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '999px',
                background: 'var(--accent-soft)',
                display: 'grid',
                placeItems: 'center',
                flexShrink: 0,
              }}
            >
              <QrCode size={20} style={{ color: 'var(--accent)' }} />
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: '13.5px', fontWeight: 700, opacity: 0.92 }}>Potes &amp; QR</div>
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                Créneaux libres
              </div>
            </div>
          </button>
        </div>
      </div>

      {/* Main White Grouped Card: Demain / Aujourd'hui */}
      <div style={{ padding: '0 14px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
        {endOfDayBus && (
          <section className="ios-card" style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                {endOfDayBus.route ? (
                  <span
                    style={{
                      minWidth: '28px',
                      height: '24px',
                      padding: '0 7px',
                      borderRadius: '7px',
                      background: endOfDayBus.route.color,
                      color: endOfDayBus.route.textColor,
                      fontWeight: 800,
                      fontSize: '12px',
                      display: 'inline-grid',
                      placeItems: 'center',
                      flexShrink: 0,
                    }}
                  >
                    {endOfDayBus.route.short}
                  </span>
                ) : (
                  <Bus size={17} style={{ color: '#0284c7', flexShrink: 0 }} />
                )}
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: '14.5px', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    Fin de journée · {endOfDayBus.fromName}
                    {endOfDayBus.toName ? ` → ${endOfDayBus.toName}` : ''}
                  </div>
                  <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                    Dernier cours à {formatTime(endOfDayBus.lastEnd)}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={onOpenSibraBus}
                className="btn-secondary"
                style={{ padding: '5px 10px', borderRadius: '999px', fontSize: '12px', flexShrink: 0 }}
              >
                Ligne <ArrowUpRight size={13} />
              </button>
            </div>

            {endOfDayBus.passages.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {endOfDayBus.passages.slice(0, 3).map((p, idx) => {
                  const waitMin = p.depMin - endOfDayBus.nowMin;
                  return (
                    <button
                      key={`${p.route.id}-${p.depMin}-${idx}`}
                      type="button"
                      onClick={onOpenSibraBus}
                      style={{
                        border: '1px solid var(--border-subtle)',
                        borderRadius: '11px',
                        padding: '8px 10px',
                        background: 'var(--bg-canvas)',
                        color: 'var(--text-primary)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '8px',
                        cursor: 'pointer',
                        textAlign: 'left',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                        <span
                          style={{
                            minWidth: '28px',
                            height: '22px',
                            padding: '0 6px',
                            borderRadius: '6px',
                            background: p.route.color,
                            color: p.route.textColor,
                            fontWeight: 800,
                            fontSize: '11.5px',
                            display: 'grid',
                            placeItems: 'center',
                            flexShrink: 0,
                          }}
                        >
                          {p.route.short}
                        </span>
                        <span style={{ fontSize: '12.5px', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          dir. {p.headsign}
                        </span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px', flexShrink: 0 }}>
                        <span style={{ fontSize: '13.5px', fontWeight: 800, color: 'var(--accent)' }}>
                          {formatMinutes(p.depMin)}
                        </span>
                        <span style={{ fontSize: '11.5px', color: 'var(--text-secondary)', fontWeight: 600 }}>
                          {waitMin <= 0 ? 'Imminent' : `dans ${waitMin}m`}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)', textAlign: 'center', padding: '6px 0' }}>
                Plus de passage prévu après {formatTime(endOfDayBus.lastEnd)} sur cette ligne.
              </div>
            )}
          </section>
        )}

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
