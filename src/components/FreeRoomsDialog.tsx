import { useEffect, useMemo, useRef, useState } from 'react';
import { DoorOpen, MapPin, X } from 'lucide-react';
import { formatTime } from '../lib/dateUtils';
import type { CourseEvent } from '../types';

interface FreeRoomsDialogProps {
  open: boolean;
  events: CourseEvent[];
  onClose: () => void;
}

export function FreeRoomsDialog({ open, events, onClose }: FreeRoomsDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [buildingFilter, setBuildingFilter] = useState<'ALL' | 'C' | 'F' | 'G'>('ALL');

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

  const roomStatuses = useMemo(() => {
    const now = new Date();
    const roomMap = new Map<string, { name: string; capacity?: string; busyNow: CourseEvent | null; nextUse: CourseEvent | null }>();

    for (const ev of events) {
      for (const r of ev.rooms) {
        if (!roomMap.has(r.name)) {
          roomMap.set(r.name, { name: r.name, capacity: r.capacity, busyNow: null, nextUse: null });
        }
        const entry = roomMap.get(r.name)!;
        if (ev.start <= now && ev.end > now) {
          entry.busyNow = ev;
        } else if (ev.start > now && (!entry.nextUse || ev.start < entry.nextUse.start)) {
          entry.nextUse = ev;
        }
      }
    }

    return Array.from(roomMap.values())
      .filter((r) => buildingFilter === 'ALL' || r.name.toUpperCase().startsWith(buildingFilter))
      .sort((a, b) => {
        if (Boolean(a.busyNow) !== Boolean(b.busyNow)) return a.busyNow ? 1 : -1;
        return a.name.localeCompare(b.name);
      });
  }, [events, buildingFilter]);

  return (
    <dialog
      ref={dialogRef}
      className="papillon-dialog"
      aria-labelledby="freerooms-title"
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = '';
        onClose();
      }}
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <div style={{ padding: '18px 16px 22px', display: 'flex', flexDirection: 'column', gap: '12px', maxHeight: '85dvh', overflowY: 'auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <DoorOpen size={19} style={{ color: 'var(--accent)' }} />
            <h1 id="freerooms-title" style={{ margin: 0, fontSize: '18px', fontWeight: 800 }}>
              Salles libres (IUT)
            </h1>
          </div>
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

        <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
          Basé sur ton planning ADE (salles sans cours pour ton groupe en ce moment).
        </div>

        <div style={{ display: 'flex', gap: '6px' }}>
          {(['ALL', 'C', 'F', 'G'] as const).map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => setBuildingFilter(b)}
              style={{
                flex: 1,
                border: '1px solid var(--border-subtle)',
                borderRadius: '999px',
                padding: '6px 8px',
                fontSize: '12.5px',
                fontWeight: 700,
                cursor: 'pointer',
                background: buildingFilter === b ? 'var(--accent)' : 'var(--surface-card)',
                color: buildingFilter === b ? '#fff' : 'var(--text-primary)',
              }}
            >
              {b === 'ALL' ? 'Toutes' : `Bât. ${b}`}
            </button>
          ))}
        </div>

        <div className="ios-card" style={{ overflow: 'hidden' }}>
          {roomStatuses.length > 0 ? (
            roomStatuses.map((room, idx) => (
              <div
                key={room.name}
                style={{
                  padding: '11px 14px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  borderBottom: idx < roomStatuses.length - 1 ? '1px solid var(--border-subtle)' : undefined,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <MapPin size={15} style={{ color: room.busyNow ? '#dc2626' : 'var(--accent)' }} />
                  <div>
                    <div style={{ fontSize: '14px', fontWeight: 700 }}>
                      {room.name} {room.capacity ? <span style={{ fontWeight: 500, color: 'var(--text-secondary)', fontSize: '12px' }}>({room.capacity})</span> : null}
                    </div>
                    <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                      {room.busyNow
                        ? `Occupée jusqu'à ${formatTime(room.busyNow.end)}`
                        : room.nextUse
                          ? `Prochain cours à ${formatTime(room.nextUse.start)}`
                          : 'Libre selon ADE'}
                    </div>
                  </div>
                </div>

                <span
                  style={{
                    fontSize: '11.5px',
                    fontWeight: 700,
                    padding: '3px 9px',
                    borderRadius: '999px',
                    background: room.busyNow ? 'rgba(220,38,38,0.14)' : 'var(--accent-soft)',
                    color: room.busyNow ? '#dc2626' : 'var(--accent)',
                  }}
                >
                  {room.busyNow ? 'Occupée' : 'Libre'}
                </span>
              </div>
            ))
          ) : (
            <div style={{ padding: '18px', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '13px' }}>
              Aucune salle détectée pour ce filtre.
            </div>
          )}
        </div>
      </div>
    </dialog>
  );
}
