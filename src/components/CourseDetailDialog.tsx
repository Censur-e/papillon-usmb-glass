import { useEffect, useRef } from 'react';
import { ChevronLeft, Clock, LogIn, LogOut, MapPin, PlusCircle, User, Users } from 'lucide-react';
import { formatCountdown, formatDuration, formatFullDate, formatTime } from '../lib/dateUtils';
import type { CourseEvent } from '../types';

interface CourseDetailDialogProps {
  course: CourseEvent | null;
  onClose: () => void;
  onAddTaskForCourse: (course: CourseEvent) => void;
}

export function CourseDetailDialog({ course, onClose, onAddTaskForCourse }: CourseDetailDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (course && !dialog.open) {
      dialog.showModal();
    } else if (!course && dialog.open) {
      dialog.close();
    }
  }, [course]);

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

  const now = new Date();

  return (
    <dialog
      ref={dialogRef}
      className="papillon-dialog"
      aria-labelledby="course-dialog-title"
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = '';
        onClose();
      }}
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      {course && (
        <div style={{ display: 'flex', flexDirection: 'column', maxHeight: '86dvh', overflowY: 'auto' }}>
          {/* Papillon Subject-Tinted Top Header (matching Image 5) */}
          <div
            style={{
              padding: '16px 18px 22px',
              background: `linear-gradient(180deg, light-dark(${course.palette.bgLight}, ${course.palette.bgDark}) 0%, transparent 100%)`,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              textAlign: 'center',
              gap: '8px',
            }}
          >
            <div style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <button
                type="button"
                onClick={() => dialogRef.current?.close()}
                aria-label="Retour"
                className="circle-btn"
                style={{ width: '34px', height: '34px' }}
              >
                <ChevronLeft size={18} />
              </button>
              <span style={{ fontSize: '14px', fontWeight: 700 }}>Mon cours</span>
              <div style={{ width: '34px' }} />
            </div>

            <div
              style={{
                width: '48px',
                height: '48px',
                borderRadius: '999px',
                background: `light-dark(${course.palette.bgLight}, ${course.palette.bgDark})`,
                border: `1px solid light-dark(${course.palette.borderLight}, ${course.palette.borderDark})`,
                display: 'grid',
                placeItems: 'center',
                fontSize: '24px',
                marginTop: '6px',
              }}
            >
              {course.emoji}
            </div>

            <h1
              id="course-dialog-title"
              style={{
                margin: 0,
                fontSize: '19px',
                fontWeight: 800,
                color: `light-dark(${course.palette.textLight}, ${course.palette.textDark})`,
                lineHeight: 1.25,
              }}
            >
              {course.subjectTitle}
            </h1>

            <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'capitalize' }}>
              {formatFullDate(course.start)} à {formatTime(course.start)}
            </div>
          </div>

          {/* Inset Grouped Sections */}
          <div style={{ padding: '0 16px 20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div>
              <div style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--text-secondary)', margin: '0 0 6px 6px' }}>
                Horaires du cours
              </div>
              <div className="ios-card" style={{ borderRadius: '18px', overflow: 'hidden' }}>
                <div style={{ padding: '12px 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--border-subtle)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <LogIn size={17} style={{ color: 'var(--text-secondary)' }} />
                    <div>
                      <div style={{ fontSize: '14px', fontWeight: 700 }}>Début</div>
                      {course.start > now && (
                        <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                          {formatCountdown(course.start.getTime() - now.getTime())}
                        </div>
                      )}
                    </div>
                  </div>
                  <span style={{ fontSize: '15px', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                    {formatTime(course.start)}
                  </span>
                </div>

                <div style={{ padding: '12px 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <LogOut size={17} style={{ color: 'var(--text-secondary)' }} />
                    <div style={{ fontSize: '14px', fontWeight: 700 }}>Fin</div>
                  </div>
                  <span style={{ fontSize: '15px', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                    {formatTime(course.end)}
                  </span>
                </div>
              </div>
            </div>

            <div>
              <div style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--text-secondary)', margin: '0 0 6px 6px' }}>
                Détails du cours
              </div>
              <div className="ios-card" style={{ borderRadius: '18px', overflow: 'hidden' }}>
                <div style={{ padding: '12px 14px', display: 'flex', alignItems: 'center', gap: '10px', borderBottom: '1px solid var(--border-subtle)' }}>
                  <User size={17} style={{ color: 'var(--text-secondary)' }} />
                  <div>
                    <div style={{ fontSize: '14px', fontWeight: 700 }}>Enseignant</div>
                    <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                      {course.teachers.length > 0 ? course.teachers.join(', ') : 'Non précisé'}
                    </div>
                  </div>
                </div>

                <div style={{ padding: '12px 14px', display: 'flex', alignItems: 'center', gap: '10px', borderBottom: '1px solid var(--border-subtle)' }}>
                  <MapPin size={17} style={{ color: 'var(--text-secondary)' }} />
                  <div>
                    <div style={{ fontSize: '14px', fontWeight: 700 }}>Salle</div>
                    <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                      {course.rooms.length > 0
                        ? course.rooms.map((r) => (r.capacity ? `${r.name} (${r.capacity})` : r.name)).join(', ')
                        : 'Non précisée'}
                    </div>
                  </div>
                </div>

                <div style={{ padding: '12px 14px', display: 'flex', alignItems: 'center', gap: '10px', borderBottom: course.groups.length > 0 ? '1px solid var(--border-subtle)' : undefined }}>
                  <Clock size={17} style={{ color: 'var(--text-secondary)' }} />
                  <div>
                    <div style={{ fontSize: '14px', fontWeight: 700 }}>Durée</div>
                    <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                      {formatDuration(course.end.getTime() - course.start.getTime())} · {course.courseType} ({course.subjectCode})
                    </div>
                  </div>
                </div>

                {course.groups.length > 0 && (
                  <div style={{ padding: '12px 14px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <Users size={17} style={{ color: 'var(--text-secondary)' }} />
                    <div>
                      <div style={{ fontSize: '14px', fontWeight: 700 }}>Groupes</div>
                      <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                        {course.groups.join(', ')}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <button
              type="button"
              className="btn-accent"
              onClick={() => {
                onAddTaskForCourse(course);
                dialogRef.current?.close();
              }}
            >
              <PlusCircle size={17} />
              Ajouter une tâche pour {course.subjectCode}
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
