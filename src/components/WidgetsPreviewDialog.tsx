import { useEffect, useRef, useState } from 'react';
import { Clock, MapPin, X } from 'lucide-react';
import { formatCountdown, formatDayNumber, formatTime, toDateKey } from '../lib/dateUtils';
import type { CourseEvent } from '../types';

interface WidgetsPreviewDialogProps {
  open: boolean;
  events: CourseEvent[];
  onClose: () => void;
}

export function WidgetsPreviewDialog({ open, events, onClose }: WidgetsPreviewDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    if (!open) return;
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;

    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let pressedOutside = false;
    const onDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) dialog.close();
    };
    dialog.addEventListener('pointerdown', onDown);
    dialog.addEventListener('pointerup', onUp);
    return () => {
      dialog.removeEventListener('pointerdown', onDown);
      dialog.removeEventListener('pointerup', onUp);
    };
  }, []);

  const currentCourse = events.find((e) => e.start <= now && e.end > now) ?? null;
  const nextCourse = events.find((e) => e.start > now) ?? null;
  const heroCourse = currentCourse ?? nextCourse;

  const todayKey = toDateKey(now);
  const todayCourses = events.filter((e) => toDateKey(e.start) === todayKey);
  const nextDayKey = nextCourse ? toDateKey(nextCourse.start) : null;
  const widgetCourses =
    todayCourses.length > 0
      ? todayCourses
      : nextDayKey
        ? events.filter((e) => toDateKey(e.start) === nextDayKey)
        : [];
  const isTomorrow = todayCourses.length === 0 && widgetCourses.length > 0;

  const progressPct = currentCourse
    ? Math.min(
        100,
        Math.max(
          0,
          ((now.getTime() - currentCourse.start.getTime()) /
            (currentCourse.end.getTime() - currentCourse.start.getTime())) *
            100,
        ),
      )
    : 18;

  const lockDateStr = new Intl.DateTimeFormat('fr-FR', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(now);

  return (
    <dialog
      ref={dialogRef}
      className="papillon-dialog"
      aria-labelledby="widgets-preview-title"
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = '';
        onClose();
      }}
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <div style={{ padding: '18px 16px 22px', display: 'flex', flexDirection: 'column', gap: '18px', maxHeight: '86dvh', overflowY: 'auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <h1 id="widgets-preview-title" style={{ margin: 0, fontSize: '18px', fontWeight: 800 }}>
            Widgets iOS (Aperçu)
          </h1>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label="Fermer"
            className="circle-btn"
            style={{ width: '32px', height: '32px' }}
          >
            <X size={16} />
          </button>
        </div>

        {/* 1. iOS Lock Screen (Widget sous l'heure + Live Activity, matching Image 6) */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-secondary)' }}>
            1. Écran verrouillé (Widget + Live Activity)
          </span>

          <div
            style={{
              borderRadius: '28px',
              padding: '18px 14px 16px',
              background:
                'radial-gradient(circle at 30% 15%, #5c4b3b 0%, #2a221c 45%, #121012 100%)',
              color: '#ffffff',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '12px',
              boxShadow: '0 18px 36px -12px rgba(0,0,0,0.45)',
            }}
          >
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: '13px', fontWeight: 600, opacity: 0.9, textTransform: 'capitalize' }}>
                {lockDateStr}
              </div>
              <div
                style={{
                  fontSize: '54px',
                  fontWeight: 700,
                  lineHeight: 1,
                  letterSpacing: '-0.03em',
                  background: 'linear-gradient(180deg, #fff5e6 0%, #d6bfa9 100%)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {formatTime(now)}
              </div>
            </div>

            {/* Lock Screen Rectangular Widget (Prochain cours + Salle + Heures) */}
            {heroCourse && (
              <div
                style={{
                  width: '100%',
                  borderRadius: '16px',
                  padding: '9px 12px',
                  background: 'rgba(255, 255, 255, 0.14)',
                  backdropFilter: 'blur(16px)',
                  WebkitBackdropFilter: 'blur(16px)',
                  border: '1px solid rgba(255, 255, 255, 0.2)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: '12.5px', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {heroCourse.emoji} {heroCourse.subjectTitle}
                  </div>
                  <div style={{ fontSize: '11.5px', opacity: 0.85, display: 'flex', alignItems: 'center', gap: '6px', marginTop: '2px' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                      <Clock size={11} />
                      {formatTime(heroCourse.start)} – {formatTime(heroCourse.end)}
                    </span>
                    <span>·</span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                      <MapPin size={11} />
                      {heroCourse.rooms[0]?.name ?? 'ADE'}
                    </span>
                  </div>
                </div>
                <span style={{ fontSize: '11px', fontWeight: 700, opacity: 0.85, flexShrink: 0 }}>
                  {heroCourse.courseType}
                </span>
              </div>
            )}

            {/* Live Activity (exact match of Image 6) */}
            {heroCourse && (
              <div
                style={{
                  width: '100%',
                  borderRadius: '22px',
                  padding: '13px 15px',
                  background: 'rgba(18, 14, 10, 0.78)',
                  backdropFilter: 'blur(20px)',
                  WebkitBackdropFilter: 'blur(20px)',
                  border: '1px solid rgba(255, 255, 255, 0.14)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '24px' }}>{heroCourse.emoji}</span>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '11px', color: '#fbbf24', fontWeight: 600 }}>
                      {currentCourse ? 'Se termine dans' : 'Commence dans'}
                    </div>
                    <div style={{ fontSize: '18px', fontWeight: 800, color: '#fde68a', fontVariantNumeric: 'tabular-nums' }}>
                      {currentCourse
                        ? formatCountdown(currentCourse.end.getTime() - now.getTime())
                        : formatCountdown(heroCourse.start.getTime() - now.getTime())}
                    </div>
                  </div>
                </div>

                <div style={{ marginTop: '8px', fontSize: '14px', fontWeight: 700 }}>
                  {heroCourse.subjectTitle}
                </div>
                <div style={{ fontSize: '12px', color: '#fcd34d', opacity: 0.9, marginTop: '2px' }}>
                  {heroCourse.rooms[0]?.name ?? 'ADE'}
                  {heroCourse.teachers[0] ? ` · ${heroCourse.teachers[0]}` : ''} · {formatTime(heroCourse.start)}
                </div>

                <div style={{ marginTop: '10px', height: '4px', borderRadius: '999px', background: 'rgba(255,255,255,0.18)', overflow: 'hidden' }}>
                  <div
                    style={{
                      width: `${progressPct}%`,
                      height: '100%',
                      borderRadius: '999px',
                      background: '#fde68a',
                    }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* 2. Home Screen Medium Widget (exact match of Image 7) */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-secondary)' }}>
            2. Widget Écran d&apos;accueil (Moyen)
          </span>

          <div
            style={{
              borderRadius: '26px',
              padding: '16px',
              background: 'linear-gradient(155deg, #b89f8d 0%, #5e4b3c 100%)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <div
              style={{
                width: '100%',
                borderRadius: '22px',
                padding: '14px 16px',
                background: 'rgba(255, 249, 242, 0.94)',
                color: '#111827',
                boxShadow: '0 10px 24px rgba(0,0,0,0.18)',
                display: 'grid',
                gridTemplateColumns: '62px 1fr',
                gap: '10px',
                alignItems: 'start',
              }}
            >
              <div>
                <div style={{ fontSize: '10.5px', fontWeight: 800, color: '#9a5b06', letterSpacing: '0.03em' }}>
                  {isTomorrow ? 'DEMAIN' : "AUJ."}
                </div>
                <div style={{ fontSize: '28px', fontWeight: 600, lineHeight: 1.08 }}>
                  {widgetCourses[0] ? formatDayNumber(widgetCourses[0].start) : now.getDate()}
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '9px', minWidth: 0 }}>
                {widgetCourses.length > 0 ? (
                  widgetCourses.slice(0, 3).map((c) => (
                    <div key={c.id} style={{ display: 'flex', alignItems: 'stretch', gap: '8px' }}>
                      <div style={{ width: '3.5px', borderRadius: '999px', background: c.palette.accent, flexShrink: 0 }} />
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: '13px', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {c.subjectTitle}
                        </div>
                        <div style={{ fontSize: '11.5px', color: '#6b7280', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {formatTime(c.start)} – {formatTime(c.end)} · {c.rooms[0]?.name ?? 'ADE'}
                          {c.teachers[0] ? ` · ${c.teachers[0]}` : ''}
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <div style={{ fontSize: '13px', color: '#6b7280' }}>Aucun cours prévu</div>
                )}
              </div>
            </div>
            <span style={{ fontSize: '11.5px', fontWeight: 600, color: '#ffffff' }}>Papillon</span>
          </div>
        </div>
      </div>
    </dialog>
  );
}
