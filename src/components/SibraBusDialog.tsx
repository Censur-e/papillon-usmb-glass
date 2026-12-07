import { useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, Bus, ExternalLink, RefreshCw, X } from 'lucide-react';
import { currentParisMinutes, findSibraPassages, formatMinutes, loadSibraDataset, type SibraRoute, type SibraStop } from '../lib/sibraGtfs';
import { IosBottomSheet } from './IosBottomSheet';

interface SibraBusDialogProps {
  open: boolean;
  onClose: () => void;
}

const STOP_A_KEY = 'usmb-sibra-stop-a-v1';
const STOP_B_KEY = 'usmb-sibra-stop-b-v1';

export function SibraBusDialog({ open, onClose }: SibraBusDialogProps) {
  const [stops, setStops] = useState<SibraStop[]>([]);
  const [routes, setRoutes] = useState<SibraRoute[]>([]);
  const [dataset, setDataset] = useState<Awaited<ReturnType<typeof loadSibraDataset>> | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [stopAIdx, setStopAIdx] = useState<number>(0);
  const [stopBIdx, setStopBIdx] = useState<number>(-1); // -1 = tous les arrêts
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
        setStops(d.stops);
        setRoutes(d.routes);

        const savedA = localStorage.getItem(STOP_A_KEY);
        const savedB = localStorage.getItem(STOP_B_KEY);

        const idxA = savedA
          ? d.stops.findIndex((s) => s.id === savedA)
          : d.stops.findIndex((s) => s.name.toUpperCase() === 'IUT');
        setStopAIdx(idxA >= 0 ? idxA : 0);

        if (savedB === 'NONE') {
          setStopBIdx(-1);
        } else if (savedB) {
          const idxB = d.stops.findIndex((s) => s.id === savedB);
          setStopBIdx(idxB >= 0 ? idxB : -1);
        } else {
          const gareIdx = d.stops.findIndex((s) => s.name.toUpperCase().includes('GARE QUAI'));
          setStopBIdx(gareIdx >= 0 ? gareIdx : -1);
        }
        setLoading(false);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Erreur chargement GTFS');
        setLoading(false);
      });
  }, [open, dataset]);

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

  const passages = useMemo(() => {
    if (!dataset || activeFromIdx < 0) return [];
    return findSibraPassages(dataset, activeFromIdx, activeToIdx, routeFilterIdx, now);
  }, [dataset, activeFromIdx, activeToIdx, routeFilterIdx, now]);

  const filteredStopsA = useMemo(() => {
    const q = searchA.trim().toLowerCase();
    if (!q) return stops.slice(0, 60);
    return stops.filter((s) => s.name.toLowerCase().includes(q)).slice(0, 60);
  }, [stops, searchA]);

  const filteredStopsB = useMemo(() => {
    const q = searchB.trim().toLowerCase();
    if (!q) return stops.slice(0, 60);
    return stops.filter((s) => s.name.toLowerCase().includes(q)).slice(0, 60);
  }, [stops, searchB]);

  const stopAName = stops[stopAIdx]?.name ?? 'Arrêt A';
  const stopBName = stopBIdx >= 0 ? stops[stopBIdx]?.name ?? 'Arrêt B' : 'Toutes directions';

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
            {/* Stop A & Stop B Customizer */}
            <div className="ios-card" style={{ padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', gap: '8px', alignItems: 'center' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', minWidth: 0 }}>
                  <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-secondary)' }}>ARRÊT A (DÉPART)</span>
                  <input
                    className="ios-input"
                    style={{ padding: '7px 10px', fontSize: '16px' }}
                    placeholder="Filtrer arrêt A..."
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
                      if (stops[idx]) localStorage.setItem(STOP_A_KEY, stops[idx].id);
                    }}
                  >
                    {stops[stopAIdx] && !filteredStopsA.some((s) => s.id === stops[stopAIdx].id) && (
                      <option value={stopAIdx}>{stops[stopAIdx].name}</option>
                    )}
                    {filteredStopsA.map((s) => {
                      const realIdx = stops.findIndex((x) => x.id === s.id);
                      return (
                        <option key={s.id} value={realIdx}>
                          {s.name}
                        </option>
                      );
                    })}
                  </select>
                </div>

                <button
                  type="button"
                  aria-label="Inverser Aller / Retour"
                  onClick={() => setDirectionMode((m) => (m === 'aller' ? 'retour' : 'aller'))}
                  className="circle-btn"
                  style={{ width: '36px', height: '36px', marginTop: '16px' }}
                >
                  <ArrowLeftRight size={15} />
                </button>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', minWidth: 0 }}>
                  <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-secondary)' }}>ARRÊT B (ARRIVÉE)</span>
                  <input
                    className="ios-input"
                    style={{ padding: '7px 10px', fontSize: '16px' }}
                    placeholder="Filtrer arrêt B..."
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
                      localStorage.setItem(STOP_B_KEY, idx >= 0 && stops[idx] ? stops[idx].id : 'NONE');
                    }}
                  >
                    <option value={-1}>Toutes directions</option>
                    {stopBIdx >= 0 && stops[stopBIdx] && !filteredStopsB.some((s) => s.id === stops[stopBIdx].id) && (
                      <option value={stopBIdx}>{stops[stopBIdx].name}</option>
                    )}
                    {filteredStopsB.map((s) => {
                      const realIdx = stops.findIndex((x) => x.id === s.id);
                      return (
                        <option key={s.id} value={realIdx}>
                          {s.name}
                        </option>
                      );
                    })}
                  </select>
                </div>
              </div>

              {/* Aller / Retour Segmented Toggle */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                <button
                  type="button"
                  onClick={() => setDirectionMode('aller')}
                  style={{
                    border: 'none',
                    borderRadius: '999px',
                    padding: '8px 10px',
                    fontSize: '12.5px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    background: directionMode === 'aller' ? 'var(--accent)' : 'var(--bg-canvas)',
                    color: directionMode === 'aller' ? '#fff' : 'var(--text-primary)',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  Aller : {stopAName} → {stopBIdx >= 0 ? stopBName : '…'}
                </button>
                <button
                  type="button"
                  disabled={stopBIdx < 0}
                  onClick={() => setDirectionMode('retour')}
                  style={{
                    border: 'none',
                    borderRadius: '999px',
                    padding: '8px 10px',
                    fontSize: '12.5px',
                    fontWeight: 700,
                    cursor: stopBIdx >= 0 ? 'pointer' : 'not-allowed',
                    opacity: stopBIdx >= 0 ? 1 : 0.45,
                    background: directionMode === 'retour' ? 'var(--accent)' : 'var(--bg-canvas)',
                    color: directionMode === 'retour' ? '#fff' : 'var(--text-primary)',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  Retour : {stopBIdx >= 0 ? `${stopBName} → ${stopAName}` : 'Choisir B'}
                </button>
              </div>

              {/* Route Filter */}
              <select
                className="ios-select"
                style={{ padding: '8px 10px', fontSize: '16px' }}
                value={routeFilterIdx ?? -1}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setRouteFilterIdx(v >= 0 ? v : null);
                }}
              >
                <option value={-1}>Toutes les lignes ({routes.length})</option>
                {routes.map((r, i) => (
                  <option key={r.id} value={i}>
                    {r.long}
                  </option>
                ))}
              </select>
            </div>

            {/* Passages List */}
            <div className="ios-card" style={{ overflow: 'hidden' }}>
              {passages.length > 0 ? (
                passages.slice(0, 15).map((p, idx) => {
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
                        borderBottom: idx < Math.min(passages.length, 15) - 1 ? '1px solid var(--border-subtle)' : undefined,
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
                  Aucun passage direct trouvé entre ces deux arrêts pour le reste de la journée.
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
