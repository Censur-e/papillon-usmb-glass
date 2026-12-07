import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, Clock, LogIn, LogOut, MapPin, Palette, PlusCircle, RotateCcw, User, Users } from 'lucide-react';
import { formatCountdown, formatDuration, formatFullDate, formatTime } from '../lib/dateUtils';
import { SUBJECT_PALETTES } from '../lib/icsParser';
import type { CourseEvent, SubjectOverride } from '../types';

interface CourseDetailDialogProps {
  course: CourseEvent | null;
  currentOverride?: SubjectOverride;
  onClose: () => void;
  onAddTaskForCourse: (course: CourseEvent) => void;
  onSaveSubjectOverride: (subjectCode: string, override: SubjectOverride | null) => void;
}

const EMOJI_CHOICES = ['💻', '🌐', '📐', '⚡', '🗣️', '🧩', '📝', '📘', '📡', '📊', '🔬', '🛠️'];

export function CourseDetailDialog({
  course,
  currentOverride,
  onClose,
  onAddTaskForCourse,
  onSaveSubjectOverride,
}: CourseDetailDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [editingSubject, setEditingSubject] = useState(false);
  const [customTitle, setCustomTitle] = useState('');
  const [customEmoji, setCustomEmoji] = useState('');
  const [paletteId, setPaletteId] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (course && !dialog.open) {
      setEditingSubject(false);
      setCustomTitle(currentOverride?.customTitle ?? course.subjectTitle);
      setCustomEmoji(currentOverride?.customEmoji ?? course.emoji);
      setPaletteId(currentOverride?.paletteId ?? course.palette.id);
      dialog.showModal();
    } else if (!course && dialog.open) {
      dialog.close();
    }
  }, [course, currentOverride]);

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
          {/* Papillon Subject-Tinted Top Header */}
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
              <button
                type="button"
                onClick={() => setEditingSubject((v) => !v)}
                aria-label="Personnaliser la matière"
                className="circle-btn"
                style={{ width: '34px', height: '34px' }}
              >
                <Palette size={16} />
              </button>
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

          <div style={{ padding: '0 16px 20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {/* Subject Customization Panel */}
            {editingSubject && (
              <div className="ios-card" style={{ padding: '14px', borderRadius: '18px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '13.5px', fontWeight: 700 }}>Personnaliser {course.subjectCode}</span>
                  <button
                    type="button"
                    onClick={() => {
                      onSaveSubjectOverride(course.subjectCode, null);
                      setEditingSubject(false);
                    }}
                    style={{ border: 'none', background: 'transparent', color: 'var(--text-secondary)', fontSize: '12px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                  >
                    <RotateCcw size={12} /> Réinitialiser
                  </button>
                </div>

                <input
                  className="ios-input"
                  type="text"
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder="Nom personnalisé de la matière"
                />

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {EMOJI_CHOICES.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => setCustomEmoji(em)}
                      style={{
                        width: '32px',
                        height: '32px',
                        borderRadius: '10px',
                        border: customEmoji === em ? '2px solid var(--accent)' : '1px solid var(--border-subtle)',
                        background: 'var(--bg-canvas)',
                        cursor: 'pointer',
                        fontSize: '16px',
                      }}
                    >
                      {em}
                    </button>
                  ))}
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '6px' }}>
                  {SUBJECT_PALETTES.map((pal) => (
                    <button
                      key={pal.id}
                      type="button"
                      onClick={() => setPaletteId(pal.id)}
                      aria-label={pal.id}
                      style={{
                        flex: 1,
                        height: '28px',
                        borderRadius: '999px',
                        border: paletteId === pal.id ? `2.5px solid var(--text-primary)` : '1px solid transparent',
                        background: pal.accent,
                        cursor: 'pointer',
                      }}
                    />
                  ))}
                </div>

                <button
                  type="button"
                  className="btn-accent"
                  onClick={() => {
                    onSaveSubjectOverride(course.subjectCode, {
                      customTitle: customTitle.trim(),
                      customEmoji,
                      paletteId,
                    });
                    setEditingSubject(false);
                  }}
                >
                  Appliquer à tous les cours {course.subjectCode}
                </button>
              </div>
            )}

            {/* Horaires */}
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

            {/* Détails */}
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
