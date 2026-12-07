import { Bus, ExternalLink, MapPin, X } from 'lucide-react';
import { IosBottomSheet } from './IosBottomSheet';

interface SibraBusDialogProps {
  open: boolean;
  onClose: () => void;
}

const CAMPUS_LINES = [
  {
    line: 'Rythmo 2',
    color: '#0284c7',
    route: 'Campus / IUT ↔ Gare d’Annecy ↔ Seynod',
    freq: 'Toutes les 8–10 min en journée',
  },
  {
    line: 'Ligne 4',
    color: '#16a34a',
    route: 'Campus / IUT ↔ Parc des Glaisins ↔ Seynod',
    freq: 'Toutes les 15–20 min',
  },
  {
    line: 'Ligne 15',
    color: '#d97706',
    route: 'Campus / IUT ↔ Annecy-le-Vieux ↔ Pringy',
    freq: 'Toutes les 20–30 min',
  },
];

export function SibraBusDialog({ open, onClose }: SibraBusDialogProps) {
  return (
    <IosBottomSheet open={open} onClose={onClose} ariaLabelledBy="sibra-title">
      <div style={{ padding: '10px 16px 28px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Bus size={19} style={{ color: '#0284c7' }} />
            <h1 id="sibra-title" style={{ margin: 0, fontSize: '18px', fontWeight: 800 }}>
              Bus SIBRA · IUT Annecy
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

        <div className="ios-card" style={{ overflow: 'hidden' }}>
          {CAMPUS_LINES.map((item, idx) => (
            <div
              key={item.line}
              style={{
                padding: '13px 14px',
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                borderBottom: idx < CAMPUS_LINES.length - 1 ? '1px solid var(--border-subtle)' : undefined,
              }}
            >
              <span
                style={{
                  padding: '5px 10px',
                  borderRadius: '10px',
                  background: item.color,
                  color: '#fff',
                  fontSize: '12px',
                  fontWeight: 800,
                  flexShrink: 0,
                }}
              >
                {item.line}
              </span>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: '13.5px', fontWeight: 700 }}>{item.route}</div>
                <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                  {item.freq}
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="ios-card" style={{ padding: '12px 14px', fontSize: '12.5px', color: 'var(--text-secondary)', lineHeight: 1.45, display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
          <MapPin size={16} style={{ color: '#0284c7', flexShrink: 0, marginTop: '2px' }} />
          <span>
            Arrêts principaux : <strong>IUT</strong> &amp; <strong>Campus</strong>. La SIBRA ne proposant pas d&apos;API temps réel publique ouverte, consulte les prochains passages en direct sur le site officiel :
          </span>
        </div>

        <a
          href="https://www.sibra.fr/se-deplacer/horaires-en-temps-reel"
          target="_blank"
          rel="noopener noreferrer"
          className="btn-accent"
          style={{ textDecoration: 'none' }}
        >
          <ExternalLink size={16} />
          Voir les prochains passages SIBRA
        </a>
      </div>
    </IosBottomSheet>
  );
}
