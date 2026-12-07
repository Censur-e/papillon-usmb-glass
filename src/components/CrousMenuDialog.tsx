import { useEffect, useRef, useState } from 'react';
import { RefreshCw, Utensils, X } from 'lucide-react';
import { fetchAnnecyCrousMenu, getAnnecyRestaurants, type CrousDayMenu } from '../lib/crousMenu';

interface CrousMenuDialogProps {
  open: boolean;
  onClose: () => void;
}

export function CrousMenuDialog({ open, onClose }: CrousMenuDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const restaurants = getAnnecyRestaurants();
  const [selectedResto, setSelectedResto] = useState(restaurants[0].name);
  const [menu, setMenu] = useState<CrousDayMenu | null>(null);
  const [loading, setLoading] = useState(false);

  const loadMenu = async (restoName: string) => {
    setLoading(true);
    const data = await fetchAnnecyCrousMenu(restoName, new Date());
    setMenu(data);
    setLoading(false);
  };

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      void loadMenu(selectedResto);
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open, selectedResto]);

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

  return (
    <dialog
      ref={dialogRef}
      className="papillon-dialog"
      aria-labelledby="crous-title"
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = '';
        onClose();
      }}
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <div style={{ padding: '18px 16px 22px', display: 'flex', flexDirection: 'column', gap: '14px', maxHeight: '85dvh', overflowY: 'auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Utensils size={19} style={{ color: '#65a30d' }} />
            <h1 id="crous-title" style={{ margin: 0, fontSize: '18px', fontWeight: 800 }}>
              Menu CROUS Annecy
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

        <select
          className="ios-select"
          value={selectedResto}
          onChange={(e) => {
            setSelectedResto(e.target.value);
            void loadMenu(e.target.value);
          }}
        >
          {restaurants.map((r) => (
            <option key={r.id} value={r.name}>
              {r.name}
            </option>
          ))}
        </select>

        {loading ? (
          <div className="ios-card" style={{ padding: '24px', textAlign: 'center', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
            <RefreshCw size={16} className="spin" /> Chargement du menu...
          </div>
        ) : menu && menu.categories.length > 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'capitalize' }}>
              {menu.dateLabel}
            </div>
            {menu.categories.map((cat) => (
              <div key={cat.name} className="ios-card" style={{ padding: '12px 14px', borderRadius: '18px' }}>
                <div style={{ fontSize: '13px', fontWeight: 800, color: 'var(--accent)', marginBottom: '6px' }}>
                  {cat.name}
                </div>
                <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '13.5px', lineHeight: 1.45 }}>
                  {cat.dishes.map((d, i) => (
                    <li key={i}>{d}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        ) : (
          <div className="ios-card" style={{ padding: '20px 14px', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '13.5px' }}>
            {menu?.note ?? 'Menu indisponible.'}
          </div>
        )}
      </div>
    </dialog>
  );
}
