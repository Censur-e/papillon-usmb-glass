import { useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, Bus, ExternalLink, RefreshCw, X } from 'lucide-react';
import {
  SIBRA_PREFS_KEYS,
  currentParisMinutes,
  findSibraPassages,
  formatMinutes,
  getStopsForRoute,
  loadSibraDataset,
  notifySibraPrefsChanged,
  resolveSibraSelection,
  type SibraGtfsDataset,
} from '../lib/sibraGtfs';
import { IosBottomSheet } from './IosBottomSheet';

interface SibraBusDialogProps {
  open: boolean;
  onClose: () => void;
}

export function SibraBusDialog({ open, onClose }: SibraBusDialogProps) {
  const [dataset, setDataset] = useState<SibraGtfsDataset | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [stopAIdx, setStopAIdx] = useState<number>(0);
  const [stopBIdx, setStopBIdx] = useState<number>(-1);
  const [directionMode, setDirectionMode] = useState<'aller' | 'retour'>('aller');
  const [routeFilterIdx, setRouteFilterIdx] = useState<number | null>(null);
  const [searchA, setSearchA] = useState('');
  const [searchB, setSearchB] = useState('');

  useEffect(() => {
    if (!open || dataset) return;
    setLoading(true);
    void loadSibraDataset()
      .then((d) => {
        setDataset(d);
        const sel = resolveSibraSelection(d);
        setStopAIdx(sel.stopAIdx);
        setStopBIdx(sel.stopBIdx);
        setRouteFilterIdx(sel.routeFilterIdx);
        setDirectionMode(sel.directionMode);
        setLoading(false);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Erreur chargement GTFS');
        setLoading(false);
      });
  }, [open, dataset]);

  const stops = dataset?.stops ?? [];
  const routes = dataset?.routes ?? [];

  // Restrict available stops to those served by the selected line (when a line is selected)
  const routeStopIndices = useMemo(() => {
    if (!dataset) return [];
    if (routeFilterIdx === null) return stops.map((_, i) => i);
    return getStopsForRoute(dataset, routeFilterIdx);
  }, [dataset, routeFilterIdx, stops]);

  const handleSelectRoute = (newRouteIdx: number | null) => {
    setRouteFilterIdx(newRouteIdx);
    if (dataset) {
      const routeId = newRouteIdx !== null ? dataset.routes[newRouteIdx]?.id ?? 'ALL' : 'ALL';
      localStorage.setItem(SIBRA_PREFS_KEYS.routeId, routeId);
      notifySibraPrefsChanged();
    }
    if (!dataset || newRouteIdx === null) return;
    const allowed = getStopsForRoute(dataset, newRouteIdx);
    if (allowed.length === 0) return;
    if (!allowed.includes(stopAIdx)) {
      const iutIdx = allowed.find((i) => dataset.stops[i].name.toUpperCase() === 'IUT');
      const nextA = iutIdx ?? allowed[0];
      setStopAIdx(nextA);
      if (dataset.stops[nextA]) {
        localStorage.setItem(SIBRA_PREFS_KEYS.stopA, dataset.stops[nextA].id);
        notifySibraPrefsChanged();
      }
    }
    if (stopBIdx >= 0 && !allowed.includes(stopBIdx)) {
      setStopBIdx(-1);
      localStorage.setItem(SIBRA_PREFS_KEYS.stopB, 'NONE');
      notifySibraPrefsChanged();
    }
  };

  const now = new Date();
  const nowMin = currentParisMinutes(now);

  const activeFromIdx = directionMode === 'aller' ? stopAIdx : stopBIdx >= 0 ? stopBIdx : stopAIdx;
  const activeToIdx =
    directionMode === 'aller'
      ? stopBIdx >= 0
        ? stopBIdx
        : null
      : stopBIdx >= 0
        ? stopAIdx
        : null;
  const dirFilter = stopBIdx >= 0 ? null : directionMode === 'aller' ? 0 : 1;

  const passages = useMemo(() => {
    if (!dataset || activeFromIdx < 0) return [];
    return findSibraPassages(dataset, activeFromIdx, activeToIdx, routeFilterIdx, dirFilter, now);
  }, [dataset, activeFromIdx, activeToIdx, routeFilterIdx, dirFilter, now]);

  const filteredStopIndicesA = useMemo(() => {
    const q = searchA.trim().toLowerCase();
    if (!q) return routeStopIndices;
    return routeStopIndices.filter((i) => stops[i].name.toLowerCase().includes(q));
  }, [routeStopIndices, stops, searchA]);

  const filteredStopIndicesB = useMemo(() => {
    const q = searchB.trim().toLowerCase();
    if (!q) return routeStopIndices;
    return routeStopIndices.filter((i) => stops[i].name.toLowerCase().includes(q));
  }, [routeStopIndices, stops, searchB]);

  const stopAName = stops[stopAIdx]?.name ?? 'Arrêt A';
  const stopBName = stopBIdx >= 0 ? stops[stopBIdx]?.name ?? 'Arrêt B' : 'Toutes directions';
  const selectedRoute = routeFilterIdx !== null ? routes[routeFilterIdx] : null;

  const allerLabel =
    stopBIdx >= 0
      ? `Aller : ${stopAName} → ${stopBName}`
      : selectedRoute?.dirs['0']
        ? `Aller : dir. ${selectedRoute.dirs['0']}`
        : `Aller (depuis ${stopAName})`;

  const retourLabel =
    stopBIdx >= 0
      ? `Retour : ${stopBName} → ${stopAName}`
      : selectedRoute?.dirs['1']
        ? `Retour : dir. ${selectedRoute.dirs['1']}`
        : `Retour (vers ${stopAName})`;

  return (
    <IosBottomSheet open={open} onClose={onClose} ariaLabelledBy="sibra-title">
      <div style={{ padding: '10px 16px 28px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Bus size={19} style={{ color: '#0284c7' }} />
            <h1 id="sibra-title" style={{ margin: 0, fontSize: '18px', fontWeight: 800 }}>
              Bus SIBRA · Annecy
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

        {loading && (
          <div className="ios-card" style={{ padding: '24px', textAlign: 'center', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
            <RefreshCw size={16} className="spin" /> Chargement des 32 lignes SIBRA...
          </div>
        )}

        {error && (
          <div className="ios-card" style={{ padding: '14px', color: '#dc2626', fontSize: '13px', fontWeight: 600 }}>
            {error}
          </div>
        )}

        {!loading && dataset && (
          <>
            <div className="ios-card" style={{ padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {/* Line Filter FIRST so selecting a line filters stops A & B */}
              <select
                className="ios-select"
                style={{ padding: '8px 10px', fontSize: '16px', fontWeight: 600 }}
                value={routeFilterIdx ?? -1}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  handleSelectRoute(v >= 0 ? v : null);
                }}
              >
                <option value={-1}>Toutes les lignes ({routes.length})</option>
                {routes.map((r, i) => (
                  <option key={r.id} value={i}>
                    {r.long}
                  </option>
                ))}
              </select>

              {/* Stop A & Stop B Customizer */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', gap: '8px', alignItems: 'center' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', minWidth: 0 }}>
                  <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-secondary)' }}>
                    ARRÊT A ({filteredStopIndicesA.length})
                  </span>
                  <input
                    className="ios-input"
                    style={{ padding: '7px 10px', fontSize: '16px' }}
                    placeholder="Chercher A..."
                    value={searchA}
                    onChange={(e) => setSearchA(e.target.value)}
                  />
                  <select
                    className="ios-select"
                    style={{ padding: '7px 8px', fontSize: '16px' }}
                    value={stopAIdx}
                    onChange={(e) => {
                      const idx = Number(e.target.value);
                      setStopAIdx(idx);
                      if (stops[idx]) {
                        localStorage.setItem(SIBRA_PREFS_KEYS.stopA, stops[idx].id);
                        notifySibraPrefsChanged();
                      }
                    }}
                  >
                    {stops[stopAIdx] && !filteredStopIndicesA.includes(stopAIdx) && (
                      <option value={stopAIdx}>{stops[stopAIdx].name}</option>
                    )}
                    {filteredStopIndicesA.map((idx) => (
                      <option key={stops[idx].id} value={idx}>
                        {stops[idx].name}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  aria-label="Inverser Aller / Retour"
                  onClick={() =>
                    setDirectionMode((m) => {
                      const next = m === 'aller' ? 'retour' : 'aller';
                      localStorage.setItem(SIBRA_PREFS_KEYS.dir, next);
                      notifySibraPrefsChanged();
                      return next;
                    })
                  }
                  className="circle-btn"
                  style={{ width: '36px', height: '36px', marginTop: '16px' }}
                >
                  <ArrowLeftRight size={15} />
                </button>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', minWidth: 0 }}>
                  <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-secondary)' }}>
                    ARRÊT B ({filteredStopIndicesB.length})
                  </span>
                  <input
                    className="ios-input"
                    style={{ padding: '7px 10px', fontSize: '16px' }}
                    placeholder="Chercher B..."
                    value={searchB}
                    onChange={(e) => setSearchB(e.target.value)}
                  />
                  <select
                    className="ios-select"
                    style={{ padding: '7px 8px', fontSize: '16px' }}
                    value={stopBIdx}
                    onChange={(e) => {
                      const idx = Number(e.target.value);
                      setStopBIdx(idx);
                      localStorage.setItem(
                        SIBRA_PREFS_KEYS.stopB,
                        idx >= 0 && stops[idx] ? stops[idx].id : 'NONE',
                      );
                      notifySibraPrefsChanged();
                    }}
                  >
                    <option value={-1}>Toutes directions</option>
                    {stopBIdx >= 0 && stops[stopBIdx] && !filteredStopIndicesB.includes(stopBIdx) && (
                      <option value={stopBIdx}>{stops[stopBIdx].name}</option>
                    )}
                    {filteredStopIndicesB.map((idx) => (
                      <option key={stops[idx].id} value={idx}>
                        {stops[idx].name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Aller / Retour Segmented Toggle */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                <button
                  type="button"
                  onClick={() => {
                    setDirectionMode('aller');
                    localStorage.setItem(SIBRA_PREFS_KEYS.dir, 'aller');
                    notifySibraPrefsChanged();
                  }}
                  style={{
                    border: 'none',
                    borderRadius: '999px',
                    padding: '8px 10px',
                    fontSize: '12px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    background: directionMode === 'aller' ? 'var(--accent)' : 'var(--bg-canvas)',
                    color: directionMode === 'aller' ? '#fff' : 'var(--text-primary)',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {allerLabel}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDirectionMode('retour');
                    localStorage.setItem(SIBRA_PREFS_KEYS.dir, 'retour');
                    notifySibraPrefsChanged();
                  }}
                  style={{
                    border: 'none',
                    borderRadius: '999px',
                    padding: '8px 10px',
                    fontSize: '12px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    background: directionMode === 'retour' ? 'var(--accent)' : 'var(--bg-canvas)',
                    color: directionMode === 'retour' ? '#fff' : 'var(--text-primary)',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {retourLabel}
                </button>
              </div>
            </div>

            {/* Passages List */}
            <div className="ios-card" style={{ overflow: 'hidden' }}>
              {passages.length > 0 ? (
                passages.slice(0, 20).map((p, idx) => {
                  const waitMin = p.depMin - nowMin;
                  const dirLabel = p.directionId === 0 ? 'Aller' : 'Retour';
                  return (
                    <div
                      key={`${p.route.id}-${p.depMin}-${idx}`}
                      style={{
                        padding: '11px 14px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '10px',
                        borderBottom: idx < Math.min(passages.length, 20) - 1 ? '1px solid var(--border-subtle)' : undefined,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                        <span
                          style={{
                            minWidth: '34px',
                            textAlign: 'center',
                            padding: '4px 7px',
                            borderRadius: '9px',
                            background: p.route.color,
                            color: p.route.textColor,
                            fontSize: '12.5px',
                            fontWeight: 800,
                            flexShrink: 0,
                          }}
                        >
                          {p.route.short}
                        </span>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: '13.5px', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {dirLabel} · dir. {p.headsign}
                          </div>
                          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', fontVariantNumeric: 'tabular-nums' }}>
                            Départ {formatMinutes(p.depMin)}
                            {p.arrMin !== undefined ? ` → Arrivée ${formatMinutes(p.arrMin)} (${p.arrMin - p.depMin} min)` : ''}
                          </div>
                        </div>
                      </div>

                      <span
                        style={{
                          fontSize: '12.5px',
                          fontWeight: 800,
                          color: waitMin <= 5 ? '#d97706' : 'var(--accent)',
                          flexShrink: 0,
                          fontVariantNumeric: 'tabular-nums',
                        }}
                      >
                        {waitMin <= 0 ? 'Imminent' : `dans ${waitMin} min`}
                      </span>
                    </div>
                  );
                })
              ) : (
                <div style={{ padding: '20px 14px', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '13px' }}>
                  Aucun passage trouvé pour cette ligne/direction sur le reste de la journée.
                </div>
              )}
            </div>

            <a
              href="https://www.sibra.fr/se-deplacer/horaires-en-temps-reel"
              target="_blank"
              rel="noopener noreferrer"
              className="btn-secondary"
              style={{ textDecoration: 'none' }}
            >
              <ExternalLink size={15} />
              Horaires théoriques GTFS · Voir le trafic live sur sibra.fr
            </a>
          </>
        )}
      </div>
    </IosBottomSheet>
  );
}
