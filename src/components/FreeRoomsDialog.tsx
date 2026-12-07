import { useEffect, useMemo, useState } from 'react';
import { DoorOpen, MapPin, RefreshCw, X } from 'lucide-react';
import { loadCachedRoomsSnapshot, syncRoomsSnapshot, type RoomsSnapshot } from '../lib/freeRoomsSync';
import { currentParisMinutes, formatMinutes } from '../lib/sibraGtfs';
import type { CourseEvent } from '../types';
import { IosBottomSheet } from './IosBottomSheet';

interface FreeRoomsDialogProps {
  open: boolean;
  events: CourseEvent[];
  onClose: () => void;
}

export function FreeRoomsDialog({ open, events, onClose }: FreeRoomsDialogProps) {
  const [buildingFilter, setBuildingFilter] = useState<'ALL' | 'AMPHI' | 'C' | 'F' | 'G'>('ALL');
  const [onlyFree, setOnlyFree] = useState(true);
  const [search, setSearch] = useState('');
  const [snapshot, setSnapshot] = useState<RoomsSnapshot | null>(() => loadCachedRoomsSnapshot());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runRefresh = async (force = false) => {
    if (!force) {
      const cached = loadCachedRoomsSnapshot();
      if (cached) {
        setSnapshot(cached);
        return;
      }
    }
    setLoading(true);
    setError(null);
    try {
      const snap = await syncRoomsSnapshot();
      setSnapshot(snap);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur réseau ADE');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open && !snapshot) {
      void runRefresh(false);
    }
  }, [open, snapshot]);

  const roomStatuses = useMemo(() => {
    const now = new Date();
    const nowMin = currentParisMinutes(now);

    if (snapshot) {
      return snapshot.rooms
        .map((r) => {
          const intervals = snapshot.busyByRoom[r.name] ?? [];
          const busyNow = intervals.find((iv) => iv.startMin <= nowMin && iv.endMin > nowMin) ?? null;
          const nextUse = intervals.find((iv) => iv.startMin > nowMin) ?? null;
          return {
            name: r.name,
            capacity: r.capacity,
            busyUntilMin: busyNow ? busyNow.endMin : null,
            nextStartMin: nextUse ? nextUse.startMin : null,
          };
        })
        .filter((r) => {
          if (onlyFree && r.busyUntilMin !== null) return false;
          const upper = r.name.toUpperCase();
          if (buildingFilter === 'AMPHI' && !upper.includes('AMPHI')) return false;
          if (buildingFilter !== 'ALL' && buildingFilter !== 'AMPHI' && !upper.startsWith(buildingFilter)) return false;
          if (search.trim() && !upper.includes(search.trim().toUpperCase())) return false;
          return true;
        });
    }

    // Fallback to personal events while loading
    const map = new Map<string, { name: string; capacity?: string; busyUntilMin: number | null; nextStartMin: number | null }>();
    for (const ev of events) {
      for (const r of ev.rooms) {
        if (!map.has(r.name)) {
          map.set(r.name, { name: r.name, capacity: r.capacity, busyUntilMin: null, nextStartMin: null });
        }
        const entry = map.get(r.name)!;
        if (ev.start <= now && ev.end > now) {
          entry.busyUntilMin = currentParisMinutes(ev.end);
        } else if (ev.start > now) {
          const m = currentParisMinutes(ev.start);
          if (entry.nextStartMin === null || m < entry.nextStartMin) entry.nextStartMin = m;
        }
      }
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [snapshot, events, buildingFilter, onlyFree, search]);

  return (
    <IosBottomSheet open={open} onClose={onClose} ariaLabelledBy="freerooms-title">
      <div style={{ padding: '10px 16px 28px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <DoorOpen size={19} style={{ color: 'var(--accent)' }} />
            <div>
              <h1 id="freerooms-title" style={{ margin: 0, fontSize: '18px', fontWeight: 800 }}>
                Salles libres (TD · TP · Amphi)
              </h1>
              {snapshot && (
                <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)', fontWeight: 600 }}>
                  {snapshot.rooms.length} salles · Cache {new Date(snapshot.fetchedAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
                </div>
              )}
            </div>
          </div>
          <div style={{ display: 'flex', gap: '6px' }}>
            <button
              type="button"
              onClick={() => void runRefresh(true)}
              disabled={loading}
              aria-label="Actualiser les salles"
              className="circle-btn"
              style={{ width: '34px', height: '34px' }}
            >
              <RefreshCw size={15} className={loading ? 'spin' : undefined} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer"
              className="circle-btn"
              style={{ width: '34px', height: '34px' }}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {error && (
          <div className="ios-card" style={{ padding: '10px 12px', color: '#dc2626', fontSize: '12.5px', fontWeight: 600 }}>
            {error}
          </div>
        )}

        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <input
            className="ios-input"
            style={{ padding: '8px 12px', fontSize: '16px', flex: 1 }}
            placeholder="Chercher une salle (ex: C276, Amphi...)"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <button
            type="button"
            onClick={() => setOnlyFree((v) => !v)}
            style={{
              border: '1px solid var(--border-subtle)',
              borderRadius: '13px',
              padding: '9px 12px',
              fontSize: '12.5px',
              fontWeight: 700,
              cursor: 'pointer',
              background: onlyFree ? 'var(--accent)' : 'var(--surface-card)',
              color: onlyFree ? '#fff' : 'var(--text-primary)',
              flexShrink: 0,
            }}
          >
            Libres
          </button>
        </div>

        <div style={{ display: 'flex', gap: '5px' }}>
          {(['ALL', 'C', 'F', 'G', 'AMPHI'] as const).map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => setBuildingFilter(b)}
              style={{
                flex: 1,
                border: '1px solid var(--border-subtle)',
                borderRadius: '999px',
                padding: '6px 6px',
                fontSize: '12px',
                fontWeight: 700,
                cursor: 'pointer',
                background: buildingFilter === b ? 'var(--accent)' : 'var(--surface-card)',
                color: buildingFilter === b ? '#fff' : 'var(--text-primary)',
              }}
            >
              {b === 'ALL' ? 'Toutes' : b === 'AMPHI' ? 'Amphi' : `Bât. ${b}`}
            </button>
          ))}
        </div>

        <div className="ios-card" style={{ overflow: 'hidden' }}>
          {loading && !snapshot ? (
            <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '13px' }}>
              Analyse des salles ADE (mise en cache 2h)...
            </div>
          ) : roomStatuses.length > 0 ? (
            roomStatuses.slice(0, 50).map((room, idx) => (
              <div
                key={room.name}
                style={{
                  padding: '11px 14px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  borderBottom: idx < Math.min(roomStatuses.length, 50) - 1 ? '1px solid var(--border-subtle)' : undefined,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                  <MapPin size={15} style={{ color: room.busyUntilMin !== null ? '#dc2626' : 'var(--accent)', flexShrink: 0 }} />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '14px', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {room.name}{' '}
                      {room.capacity ? (
                        <span style={{ fontWeight: 500, color: 'var(--text-secondary)', fontSize: '12px' }}>
                          ({room.capacity})
                        </span>
                      ) : null}
                    </div>
                    <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                      {room.busyUntilMin !== null
                        ? `Occupée jusqu'à ${formatMinutes(room.busyUntilMin)}`
                        : room.nextStartMin !== null
                          ? `Libre jusqu'à ${formatMinutes(room.nextStartMin)}`
                          : "Libre aujourd'hui"}
                    </div>
                  </div>
                </div>

                <span
                  style={{
                    fontSize: '11.5px',
                    fontWeight: 700,
                    padding: '3px 9px',
                    borderRadius: '999px',
                    background: room.busyUntilMin !== null ? 'rgba(220,38,38,0.14)' : 'var(--accent-soft)',
                    color: room.busyUntilMin !== null ? '#dc2626' : 'var(--accent)',
                    flexShrink: 0,
                  }}
                >
                  {room.busyUntilMin !== null ? 'Occupée' : 'Libre'}
                </span>
              </div>
            ))
          ) : (
            <div style={{ padding: '18px', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '13px' }}>
              Aucune salle trouvée pour ce filtre.
            </div>
          )}
        </div>
      </div>
    </IosBottomSheet>
  );
}
