import { useEffect, useRef, useState } from 'react';
import { ChevronLeft } from 'lucide-react';
import type { AccentId, AppSettings, UserProfile } from '../types';

interface OnboardingModalProps {
  open: boolean;
  profile: UserProfile;
  settings: AppSettings;
  availableGroups: string[];
  onSave: (profile: UserProfile, settingsPatch: Partial<AppSettings>) => void;
  onClose: () => void;
}

const AVATARS = ['🎓', '🦋', '🦊', '🚀', '💻', '⚡', '🎧', '🏔️'];
const ACCENTS: { id: AccentId; color: string }[] = [
  { id: 'rose', color: '#db2777' },
  { id: 'amber', color: '#d97706' },
  { id: 'emerald', color: '#18a576' },
  { id: 'violet', color: '#7c3aed' },
  { id: 'blue', color: '#007aff' },
];

export function OnboardingModal({
  open,
  profile,
  settings,
  availableGroups,
  onSave,
  onClose,
}: OnboardingModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [firstName, setFirstName] = useState(profile.firstName || 'Étudiant');
  const [avatarEmoji, setAvatarEmoji] = useState(profile.avatarEmoji || '🎓');
  const [accent, setAccent] = useState<AccentId>(settings.accent);
  const [selectedGroup, setSelectedGroup] = useState(settings.selectedGroup);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setFirstName(profile.firstName || '');
      setAvatarEmoji(profile.avatarEmoji || '🎓');
      setAccent(settings.accent);
      setSelectedGroup(settings.selectedGroup);
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open, profile, settings]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(
      {
        firstName: firstName.trim() || 'Étudiant',
        avatarEmoji,
        onboarded: true,
      },
      { accent, selectedGroup },
    );
    dialogRef.current?.close();
    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      className="papillon-dialog"
      aria-labelledby="onboarding-title"
      onClose={onClose}
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <form onSubmit={handleSubmit} style={{ padding: '18px 20px 24px', display: 'flex', flexDirection: 'column', gap: '16px', textAlign: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label="Fermer"
            className="circle-btn"
            style={{ width: '34px', height: '34px' }}
          >
            <ChevronLeft size={18} />
          </button>
          <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-secondary)' }}>Profil Papillon</span>
          <div style={{ width: '34px' }} />
        </div>

        <div
          style={{
            width: '72px',
            height: '72px',
            margin: '4px auto 0',
            borderRadius: '999px',
            background: 'var(--accent-soft)',
            display: 'grid',
            placeItems: 'center',
            fontSize: '36px',
          }}
        >
          {avatarEmoji}
        </div>

        <div>
          <div style={{ fontSize: '14px', color: 'var(--text-secondary)', fontWeight: 500 }}>
            Bonjour{firstName.trim() ? `, ${firstName.trim()}` : ''} !
          </div>
          <h1 id="onboarding-title" style={{ margin: '4px 0 0', fontSize: '22px', fontWeight: 800 }}>
            Bienvenue sur Papillon !
          </h1>
        </div>

        {/* Avatar Picker */}
        <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', flexWrap: 'wrap' }}>
          {AVATARS.map((av) => (
            <button
              key={av}
              type="button"
              onClick={() => setAvatarEmoji(av)}
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '999px',
                border: avatarEmoji === av ? '2px solid var(--accent)' : '1px solid var(--border-subtle)',
                background: avatarEmoji === av ? 'var(--accent-soft)' : 'var(--surface-card)',
                fontSize: '18px',
                cursor: 'pointer',
              }}
            >
              {av}
            </button>
          ))}
        </div>

        <input
          className="ios-input"
          type="text"
          placeholder="Ton prénom (ex: Hugo)"
          value={firstName}
          onChange={(e) => setFirstName(e.target.value)}
          style={{ textAlign: 'center', fontWeight: 600 }}
        />

        {/* Favorite Color Picker (exact Image 2) */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <span style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
            Choisis ta couleur favorite :
          </span>
          <div style={{ display: 'flex', justifyContent: 'center', gap: '14px' }}>
            {ACCENTS.map((acc) => {
              const active = accent === acc.id;
              return (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => setAccent(acc.id)}
                  aria-label={acc.id}
                  style={{
                    width: '38px',
                    height: '38px',
                    borderRadius: '999px',
                    border: active ? `3px solid ${acc.color}` : '2px solid transparent',
                    padding: '3px',
                    background: 'transparent',
                    cursor: 'pointer',
                    display: 'grid',
                    placeItems: 'center',
                  }}
                >
                  <span style={{ width: '100%', height: '100%', borderRadius: '999px', background: acc.color }} />
                </button>
              );
            })}
          </div>
        </div>

        {availableGroups.length > 0 && (
          <select
            className="ios-select"
            value={selectedGroup}
            onChange={(e) => setSelectedGroup(e.target.value)}
          >
            <option value="ALL">Tous les groupes ADE</option>
            {availableGroups.map((g) => (
              <option key={g} value={g}>
                Groupe : {g}
              </option>
            ))}
          </select>
        )}

        <button type="submit" className="btn-accent" style={{ borderRadius: '999px', padding: '13px' }}>
          Continuer
        </button>
      </form>
    </dialog>
  );
}
