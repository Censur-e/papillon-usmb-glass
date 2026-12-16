import { useState } from 'react';
import { Bell, Bus, Copy, Download, LayoutGrid, MonitorSmartphone, RefreshCw, RotateCcw, Users } from 'lucide-react';
import { DEFAULT_USMB_ADE_URL } from '../lib/icsParser';
import { getInstalledOtaVersion, type OtaManifest } from '../lib/otaUpdater';
import { RT1_GROUP_CALENDARS } from '../lib/teachersAde';
import type { AccentId, AppSettings, ColorSchemePref } from '../types';

interface SettingsViewProps {
  settings: AppSettings;
  availableGroups: string[];
  eventsCount: number;
  isSyncing: boolean;
  lastSyncAt: number | null;
  syncError: string | null;
  otaUpdate: OtaManifest | null;
  isCheckingOta: boolean;
  isApplyingOta: boolean;
  otaStatusMsg: string | null;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onForceSync: (customUrl?: string) => void;
  onOpenWidgetsPreview: () => void;
  onCheckOta: () => void;
  onApplyOta: () => void;
}

const PAPILLON_ACCENTS: { id: AccentId; label: string; color: string }[] = [
  { id: 'emerald', label: 'Papillon', color: '#18a576' },
  { id: 'blue', label: 'Bleu', color: '#007aff' },
  { id: 'amber', label: 'Ambre', color: '#d97706' },
  { id: 'rose', label: 'Rose', color: '#db2777' },
  { id: 'violet', label: 'Violet', color: '#7c3aed' },
];

export function SettingsView({
  settings,
  availableGroups,
  eventsCount,
  isSyncing,
  lastSyncAt,
  syncError,
  otaUpdate,
  isCheckingOta,
  isApplyingOta,
  otaStatusMsg,
  onUpdateSettings,
  onForceSync,
  onOpenWidgetsPreview,
  onCheckOta,
  onApplyOta,
}: SettingsViewProps) {
  const [urlDraft, setUrlDraft] = useState(settings.adeUrl);
  const [copiedSource, setCopiedSource] = useState(false);
  const sidestoreSourceUrl = 'https://raw.githubusercontent.com/Censur-e/papillon-usmb-glass/main/source.json';

  const handleApplyUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = urlDraft.trim();
    if (!cleaned) return;
    onUpdateSettings({ adeUrl: cleaned });
    onForceSync(cleaned);
  };

  return (
    <div style={{ padding: 'calc(14px + env(safe-area-inset-top, 0px)) 14px 20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <h1 style={{ margin: 0, fontSize: '24px', fontWeight: 800 }}>Réglages</h1>

      {/* ADE iCal Feed */}
      <form onSubmit={handleApplyUrl} className="ios-card" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 style={{ margin: 0, fontSize: '15.5px', fontWeight: 700 }}>Gestion des iCal ADE</h3>
          <span style={{ fontSize: '12px', color: syncError ? '#dc2626' : 'var(--text-secondary)', fontWeight: 600 }}>
            {syncError ? 'Erreur' : `${eventsCount} cours`}
            {lastSyncAt && !syncError ? ` · ${new Date(lastSyncAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}` : ''}
          </span>
        </div>
        {syncError && (
          <div style={{ fontSize: '12px', color: '#dc2626', fontWeight: 600 }}>
            {syncError}
          </div>
        )}

        <textarea
          className="ios-input"
          rows={3}
          value={urlDraft}
          onChange={(e) => setUrlDraft(e.target.value)}
          placeholder="Un ou plusieurs liens ADE (1 par ligne) : https://ade-usmb-ro.grenet.fr/..."
          aria-label="URL(s) du flux ADE"
          style={{ resize: 'vertical', lineHeight: 1.35 }}
        />

        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          {RT1_GROUP_CALENDARS.map((g) => (
            <button
              key={g.id}
              type="button"
              className="btn-secondary"
              style={{ flex: 1, padding: '7px 6px', fontSize: '12px' }}
              onClick={() => {
                setUrlDraft(g.url);
                onUpdateSettings({ adeUrl: g.url });
                onForceSync(g.url);
              }}
            >
              RT1 {g.name}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', gap: '8px' }}>
          <button type="submit" className="btn-accent" disabled={isSyncing} style={{ flex: 1 }}>
            <RefreshCw size={15} className={isSyncing ? 'spin' : undefined} />
            {isSyncing ? 'Synchro...' : 'Synchroniser'}
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              setUrlDraft(DEFAULT_USMB_ADE_URL);
              onUpdateSettings({ adeUrl: DEFAULT_USMB_ADE_URL });
              onForceSync(DEFAULT_USMB_ADE_URL);
            }}
          >
            <RotateCcw size={14} /> B1
          </button>
        </div>

        <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '13.5px', fontWeight: 600 }}>
          Rafraîchissement auto
          <select
            className="ios-select"
            style={{ width: 'auto', padding: '6px 10px' }}
            value={settings.refreshMinutes}
            onChange={(e) => onUpdateSettings({ refreshMinutes: Number(e.target.value) })}
          >
            <option value={15}>15 min</option>
            <option value={30}>30 min</option>
            <option value={60}>1 heure</option>
            <option value={0}>Manuel</option>
          </select>
        </label>
      </form>

      {/* Group Filter */}
      <div className="ios-card" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Users size={17} style={{ color: 'var(--text-secondary)' }} />
          <h3 style={{ margin: 0, fontSize: '15.5px', fontWeight: 700 }}>Groupe ADE</h3>
        </div>
        <select
          className="ios-select"
          value={settings.selectedGroup}
          onChange={(e) => onUpdateSettings({ selectedGroup: e.target.value })}
        >
          <option value="ALL">Tous les groupes ({availableGroups.length})</option>
          {availableGroups.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </select>

        <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '13.5px', fontWeight: 600 }}>
          <span>Initiaux uniquement (masquer alternants)</span>
          <input
            type="checkbox"
            checked={settings.excludeAlternants}
            onChange={(e) => onUpdateSettings({ excludeAlternants: e.target.checked })}
            style={{ width: '18px', height: '18px' }}
          />
        </label>
      </div>

      {/* Papillon Color Picker (matching Image 2) */}
      <div className="ios-card" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <h3 style={{ margin: 0, fontSize: '15.5px', fontWeight: 700 }}>Thème & Couleur favorite</h3>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' }}>
          {(
            [
              { id: 'light dark', label: 'Système' },
              { id: 'light', label: 'Clair' },
              { id: 'dark', label: 'Sombre' },
            ] as { id: ColorSchemePref; label: string }[]
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onUpdateSettings({ colorScheme: opt.id })}
              style={{
                border: '1px solid var(--border-subtle)',
                borderRadius: '12px',
                padding: '9px 6px',
                fontSize: '13px',
                fontWeight: 700,
                cursor: 'pointer',
                background: settings.colorScheme === opt.id ? 'var(--accent)' : 'var(--bg-canvas)',
                color: settings.colorScheme === opt.id ? '#fff' : 'var(--text-primary)',
              }}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-around', alignItems: 'center', padding: '4px 0' }}>
          {PAPILLON_ACCENTS.map((acc) => {
            const active = settings.accent === acc.id;
            return (
              <button
                key={acc.id}
                type="button"
                aria-label={acc.label}
                onClick={() => onUpdateSettings({ accent: acc.id })}
                style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '999px',
                  border: active ? `3px solid ${acc.color}` : '2px solid transparent',
                  padding: '3px',
                  background: 'transparent',
                  cursor: 'pointer',
                  display: 'grid',
                  placeItems: 'center',
                }}
              >
                <span
                  style={{
                    width: '100%',
                    height: '100%',
                    borderRadius: '999px',
                    background: acc.color,
                  }}
                />
              </button>
            );
          })}
        </div>

        <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '13.5px', fontWeight: 600 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
            <Bell size={16} /> Rappels 10 min avant cours
          </span>
          <input
            type="checkbox"
            checked={settings.notificationsEnabled}
            onChange={(e) => onUpdateSettings({ notificationsEnabled: e.target.checked })}
            style={{ width: '18px', height: '18px' }}
          />
        </label>

        <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '13.5px', fontWeight: 600 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
            <Bus size={16} /> Bus en fin de journée (dernier cours)
          </span>
          <input
            type="checkbox"
            checked={settings.endOfDayBusEnabled}
            onChange={(e) => onUpdateSettings({ endOfDayBusEnabled: e.target.checked })}
            style={{ width: '18px', height: '18px' }}
          />
        </label>

        <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '13.5px', fontWeight: 600 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
            <MonitorSmartphone size={16} /> Cadre iPhone (sur PC)
          </span>
          <input
            type="checkbox"
            checked={settings.phoneFrame}
            onChange={(e) => onUpdateSettings({ phoneFrame: e.target.checked })}
            style={{ width: '18px', height: '18px' }}
          />
        </label>
      </div>

      {/* iOS Widgets & Updates (OTA + SideStore) */}
      <div className="ios-card" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
          <div
            style={{
              width: '40px',
              height: '40px',
              borderRadius: '11px',
              background: 'var(--accent)',
              display: 'grid',
              placeItems: 'center',
              flexShrink: 0,
              padding: '7px',
            }}
          >
            <img src="/logo.png" alt="Logo Papillon USMB" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
          </div>
          <div style={{ fontSize: '13px', lineHeight: 1.45, color: 'var(--text-secondary)' }}>
            <strong style={{ color: 'var(--text-primary)' }}>Papillon USMB · Widgets & Mises à jour</strong>
            <br />
            Version OTA installée : <strong>{getInstalledOtaVersion()}</strong>
          </div>
        </div>

        <button type="button" className="btn-accent" onClick={onOpenWidgetsPreview}>
          <LayoutGrid size={16} />
          Voir l&apos;aperçu des Widgets iOS
        </button>

        {otaUpdate ? (
          <button type="button" className="btn-accent" onClick={onApplyOta} disabled={isApplyingOta}>
            <Download size={16} />
            {isApplyingOta ? 'Installation...' : `Installer la mise à jour ${otaUpdate.version}`}
          </button>
        ) : (
          <button type="button" className="btn-secondary" onClick={onCheckOta} disabled={isCheckingOta}>
            <RefreshCw size={15} className={isCheckingOta ? 'spin' : undefined} />
            {isCheckingOta ? 'Vérification...' : 'Vérifier les mises à jour OTA'}
          </button>
        )}

        {otaStatusMsg && (
          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 600 }}>
            {otaStatusMsg}
          </div>
        )}

        <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: '10px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <div style={{ fontSize: '12.5px', fontWeight: 700 }}>Source SideStore (pour les builds .ipa)</div>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              void navigator.clipboard?.writeText(sidestoreSourceUrl);
              setCopiedSource(true);
              setTimeout(() => setCopiedSource(false), 2000);
            }}
          >
            <Copy size={14} />
            {copiedSource ? 'Lien SideStore copié !' : 'Copier le lien source SideStore'}
          </button>
        </div>
      </div>
    </div>
  );
}
