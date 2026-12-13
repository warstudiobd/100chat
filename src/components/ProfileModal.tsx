import { useEffect, useState } from 'react';
import { Avatar, Button, Modal } from './ui';
import { AVATAR_COLORS } from '../lib/utils';
import { useHuddle } from '../App';

export function ProfileModal({ onClose }: { onClose: () => void }) {
  const { user, updateProfile, pushToast, room, coins, config, tierId } = useHuddle();
  const tier = config?.tiers.find((item) => item.id === (tierId ?? 'normal')) ?? config?.tiers[0] ?? null;
  const [name, setName] = useState(user.name);
  const [color, setColor] = useState(user.color);

  useEffect(() => {
    setName(user.name);
    setColor(user.color);
  }, [user]);

  const save = () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    updateProfile(trimmed, color);
    pushToast('Display name updated.', 'success');
    onClose();
  };

  const listeners = room ? (room.listenerCount ?? room.members.length) : 0;

  return (
    <Modal open onClose={onClose} title="Your profile" subtitle="This is how people in the room will see you." width={460}>
      <div className="profile-summary">
        <div className="profile-avatar-button">
          <Avatar name={name || user.name} color={color} size="xl" />
        </div>
        <div className="profile-summary-copy">
          <input
            className="profile-name-input"
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={24}
            aria-label="Display name"
            placeholder="Your name"
          />
          <p>{room ? `Currently in ${room.name}` : 'Not in a room right now'}</p>
        </div>
      </div>

      {tier && (
        <div className="profile-tier">
          <span className="tier-pill" style={{ color: tier.color ?? 'var(--accent)' }}>
            {tier.badge} {tier.name}
          </span>
          {tier.benefits?.[0] ? <p>{tier.benefits[0]}</p> : null}
        </div>
      )}

      <div className="profile-field">
        <span className="field-label">Name</span>
        <input value={name} onChange={(event) => setName(event.target.value)} maxLength={24} placeholder="Your name" />
        <span className="field-hint">2–24 characters. Shown in chat and next to your messages.</span>
      </div>

      <div className="profile-field">
        <span className="field-label">Avatar color</span>
        <div className="swatch-row">
          {AVATAR_COLORS.map((swatch) => (
            <button
              key={swatch}
              type="button"
              className={`swatch ${color === swatch ? 'is-active' : ''}`}
              style={{ background: swatch }}
              onClick={() => setColor(swatch)}
              aria-label={`Use color ${swatch}`}
            />
          ))}
        </div>
      </div>

      <div className="profile-stats">
        <div>
          <span>Coin balance</span>
          <strong>{coins}</strong>
        </div>
        <div>
          <span>In this room</span>
          <strong>{room ? `${listeners}` : '—'}</strong>
        </div>
      </div>

      <div className="modal-actions">
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button variant="primary" onClick={save} disabled={!name.trim()}>Save profile</Button>
      </div>
    </Modal>
  );
}
