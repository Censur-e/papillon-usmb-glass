import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, QrCode, RefreshCw, Users, X } from 'lucide-react';
import { fetchAndSyncAde } from '../lib/adeSync';
import { addDays, formatDuration, formatFullDate, formatTime, toDateKey } from '../lib/dateUtils';
import { RT1_GROUP_CALENDARS } from '../lib/teachersAde';
import type { CourseEvent } from '../types';
import { IosBottomSheet } from './IosBottomSheet';

interface ShareCompareDialogProps {
  open: boolean;
  adeUrl: string;
  myEvents: CourseEvent[];
  onClose: () => void;
}

const FRIEND_URL_KEY = 'usmb-friend-ade-url-v1';

interface FreeSlot {
  start: Date;
  end: Date;
}

function computeCommonFreeSlots(myEvents: CourseEvent[], friendEvents: CourseEvent[], day: Date): FreeSlot[] {
  const key = toDateKey(day);
  const dayStart = new Date(day);
  dayStart.setHours(8, 0, 0, 0);
  const dayEnd = new Date(day);
  dayEnd.setHours(18, 30, 0, 0);

  const busy = [...myEvents, ...friendEvents]
    .filter((e) => toDateKey(e.start) === key)
    .map((e) => ({
      start: Math.max(e.start.getTime(), dayStart.getTime()),
      end: Math.min(e.end.getTime(), dayEnd.getTime()),
    }))
    .filter((b) => b.end > b.start)
    .sort((a, b) => a.start - b.start);

  // Merge overlapping busy intervals
  const merged: Array<{ start: number; end: number }> = [];
  for (const b of busy) {
    const last = merged[merged.length - 1];
    if (!last || b.start > last.end) {
      merged.push({ ...b });
    } else {
      last.end = Math.max(last.end, b.end);
    }
  }

  const free: FreeSlot[] = [];
  let cursor = dayStart.getTime();
  for (const b of merged) {
    if (b.start - cursor >= 30 * 60 * 1000) {
      free.push({ start: new Date(cursor), end: new Date(b.start) });
    }
    cursor = Math.max(cursor, b.end);
  }
  if (dayEnd.getTime() - cursor >= 30 * 60 * 1000) {
    free.push({ start: new Date(cursor), end: new Date(dayEnd.getTime()) });
  }
  return free;
}

export function ShareCompareDialog({ open, adeUrl, myEvents, onClose }: ShareCompareDialogProps) {
  const [mode, setMode] = useState<'share' | 'compare'>('share');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [friendUrl, setFriendUrl] = useState(() => {
    try {
      return localStorage.getItem(FRIEND_URL_KEY) ?? '';
    } catch {
      return '';
    }
  });
  const [friendEvents, setFriendEvents] = useState<CourseEvent[]>([]);
  const [loadingFriend, setLoadingFriend] = useState(false);
  const [friendError, setFriendError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !adeUrl) return;
    void QRCode.toDataURL(adeUrl, {
      width: 220,
      margin: 1,
      color: { dark: '#0f172a', light: '#ffffff' },
    }).then(setQrDataUrl);
  }, [open, adeUrl]);

  const handleLoadFriend = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = friendUrl.trim();
    if (!cleaned) return;
    try {
      localStorage.setItem(FRIEND_URL_KEY, cleaned);
    } catch {
      // ignore
    }
    setLoadingFriend(true);
    setFriendError(null);
    const res = await fetchAndSyncAde(cleaned, [], { force: true, skipMainCache: true });
    if (res.error && res.events.length === 0) {
      setFriendError(res.error);
    } else {
      setFriendEvents(res.events);
    }
    setLoadingFriend(false);
  };

  const upcomingDays = useMemo(() => {
    const base = new Date();
    return Array.from({ length: 5 }, (_, i) => addDays(base, i)).filter((d) => d.getDay() !== 0 && d.getDay() !== 6);
  }, []);

  return (
    <IosBottomSheet open={open} onClose={onClose} ariaLabelledBy="share-compare-title">
      <div style={{ padding: '10px 16px 28px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Users size={19} style={{ color: 'var(--accent)' }} />
            <h1 id="share-compare-title" style={{ margin: 0, fontSize: '18px', fontWeight: 800 }}>
              Partage & Potes
            </h1>
          </div>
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

        {/* Mode Switcher */}
        <div className="ios-card" style={{ padding: '4px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px', borderRadius: '999px' }}>
          <button
            type="button"
            onClick={() => setMode('share')}
            style={{
              border: 'none',
              borderRadius: '999px',
              padding: '8px 10px',
              fontSize: '13px',
              fontWeight: 700,
              cursor: 'pointer',
              background: mode === 'share' ? 'var(--accent)' : 'transparent',
              color: mode === 'share' ? '#fff' : 'var(--text-secondary)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
            }}
          >
            <QrCode size={14} /> Mon QR / Lien
          </button>
          <button
            type="button"
            onClick={() => setMode('compare')}
            style={{
              border: 'none',
              borderRadius: '999px',
              padding: '8px 10px',
              fontSize: '13px',
              fontWeight: 700,
              cursor: 'pointer',
              background: mode === 'compare' ? 'var(--accent)' : 'transparent',
              color: mode === 'compare' ? '#fff' : 'var(--text-secondary)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
            }}
          >
            <Users size={14} /> Créneaux communs
          </button>
        </div>

        {mode === 'share' ? (
          <div className="ios-card" style={{ padding: '18px 16px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px', textAlign: 'center' }}>
            {qrDataUrl && (
              <div style={{ padding: '12px', borderRadius: '20px', background: '#ffffff', boxShadow: '0 4px 16px rgba(0,0,0,0.08)' }}>
                <img src={qrDataUrl} alt="QR Code emploi du temps ADE" style={{ width: '180px', height: '180px', display: 'block' }} />
              </div>
            )}
            <div style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
              Fais scanner ce QR Code à un pote pour qu&apos;il compare ses créneaux libres avec les tiens.
            </div>
            <button
              type="button"
              className="btn-accent"
              style={{ width: '100%' }}
              onClick={() => {
                void navigator.clipboard?.writeText(adeUrl);
                setCopiedLink(true);
                setTimeout(() => setCopiedLink(false), 2000);
              }}
            >
              {copiedLink ? <Check size={16} /> : <Copy size={16} />}
              {copiedLink ? 'Lien ADE copié !' : 'Copier mon lien ADE'}
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <form onSubmit={handleLoadFriend} className="ios-card" style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <label style={{ fontSize: '13px', fontWeight: 700 }}>
                Lien ADE iCal d&apos;un pote (ou groupe RT1)
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px' }}>
                {RT1_GROUP_CALENDARS.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    className="btn-secondary"
                    style={{ padding: '6px 4px', fontSize: '12px' }}
                    onClick={() => setFriendUrl(g.url)}
                  >
                    {g.name}
                  </button>
                ))}
              </div>
              <input
                className="ios-input"
                type="url"
                required
                placeholder="https://ade-usmb-ro.grenet.fr/..."
                value={friendUrl}
                onChange={(e) => setFriendUrl(e.target.value)}
              />
              <button type="submit" className="btn-accent" disabled={loadingFriend}>
                <RefreshCw size={15} className={loadingFriend ? 'spin' : undefined} />
                {loadingFriend ? 'Analyse...' : 'Trouver nos créneaux libres'}
              </button>
              {friendError && (
                <div style={{ fontSize: '12px', color: '#dc2626', fontWeight: 600 }}>{friendError}</div>
              )}
            </form>

            {friendEvents.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {upcomingDays.map((day) => {
                  const slots = computeCommonFreeSlots(myEvents, friendEvents, day);
                  return (
                    <div key={toDateKey(day)} className="ios-card" style={{ padding: '12px 14px', borderRadius: '18px' }}>
                      <div style={{ fontSize: '13.5px', fontWeight: 800, textTransform: 'capitalize', marginBottom: '6px' }}>
                        {formatFullDate(day)}
                      </div>
                      {slots.length > 0 ? (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                          {slots.map((s, idx) => (
                            <span
                              key={idx}
                              style={{
                                padding: '4px 10px',
                                borderRadius: '999px',
                                background: 'var(--accent-soft)',
                                color: 'var(--accent)',
                                fontSize: '12px',
                                fontWeight: 700,
                              }}
                            >
                              {formatTime(s.start)} – {formatTime(s.end)} ({formatDuration(s.end.getTime() - s.start.getTime())})
                            </span>
                          ))}
                        </div>
                      ) : (
                        <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)' }}>Aucun créneau libre commun</div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </IosBottomSheet>
  );
}
