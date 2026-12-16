import type { CSSProperties } from 'react';
import { MapPin, User } from 'lucide-react';
import { formatDuration, formatTime } from '../lib/dateUtils';
import type { CourseEvent } from '../types';

interface CourseCardProps {
  course: CourseEvent;
  onSelect: (course: CourseEvent) => void;
  isCurrent?: boolean;
}

export function CourseCard({ course, onSelect, isCurrent = false }: CourseCardProps) {
  const duration = formatDuration(course.end.getTime() - course.start.getTime());
  const roomText = course.rooms.length > 0 ? course.rooms.map((r) => r.name).join(', ') : 'Salle à confirmer';
  const teacherText = course.teachers.length > 0 ? course.teachers[0] : null;
  const p = course.palette;

  const cardStyle = {
    '--card-bg': `linear-gradient(180deg, color-mix(in srgb, light-dark(${p.bgLight}, ${p.bgDark}) 78%, light-dark(#ffffff, #121212)) 0%, light-dark(${p.bgLight}, ${p.bgDark}) 100%)`,
    '--card-border': isCurrent ? p.accent : `light-dark(${p.borderLight}, ${p.borderDark})`,
    '--card-text': `light-dark(${p.textLight}, ${p.textDark})`,
  } as CSSProperties;

  return (
    <div className="course-row">
      {/* Left Time Column (outside card) */}
      <div className="course-time-col">
        <span style={{ fontSize: '14.5px', fontWeight: 700, color: 'var(--text-primary)' }}>
          {formatTime(course.start)}
        </span>
        <span style={{ fontSize: '12px', fontWeight: 500, color: 'var(--text-secondary)' }}>
          {formatTime(course.end)}
        </span>
      </div>

      {/* Clean Pastel Papillon Card */}
      <button type="button" onClick={() => onSelect(course)} className="course-card" style={cardStyle}>
        <div className="course-bar" style={{ backgroundColor: p.accent }} />

        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <div
            style={{
              fontSize: '15.5px',
              fontWeight: 700,
              color: 'var(--card-text)',
              lineHeight: 1.25,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {course.subjectTitle}
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '13px',
              fontWeight: 600,
              color: 'var(--card-text)',
              opacity: 0.92,
              minWidth: 0,
              overflow: 'hidden',
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              <MapPin size={13} style={{ flexShrink: 0 }} />
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{roomText}</span>
            </span>
            {teacherText && (
              <>
                <span style={{ opacity: 0.4, flexShrink: 0 }}>|</span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  <User size={13} style={{ flexShrink: 0 }} />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{teacherText}</span>
                </span>
              </>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '2px' }}>
            {course.recentlyChanged && (
              <span
                style={{
                  background: 'light-dark(#ffffff, rgba(255,255,255,0.16))',
                  color: 'var(--card-text)',
                  padding: '2px 9px',
                  borderRadius: '999px',
                  fontSize: '11.5px',
                  fontWeight: 700,
                }}
              >
                Cours modifié
              </span>
            )}
            <span style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--card-text)', opacity: 0.8 }}>
              {duration}
            </span>
          </div>
        </div>
      </button>
    </div>
  );
}
