import { Gift } from 'lucide-react';
import { useState } from 'react';
import { useHuddle } from '../App';
import type { GiftConfig } from '../lib/admin';
import { navigate } from '../lib/router';

export function StorePage() {
  const { config, coins, room, sendGift, pushToast } = useHuddle();
  const [category, setCategory] = useState<string | null>(null);
  const gifts = (config?.gifts ?? []) as GiftConfig[];
  const categories = config?.giftCategories ?? [];
  const knownCategories = categories.filter((item) => gifts.some((gift) => gift.category === item.id));
  const visible = category ? gifts.filter((gift) => gift.category === category) : gifts;

  const send = (gift: GiftConfig) => {
    if (!room) {
      pushToast('Join a room first — gifts are sent live to the room.', 'error');
      navigate('/');
      return;
    }
    sendGift(gift.id);
  };

  return (
    <div className="store-page">
      <header className="store-header">
        <div>
          <span className="eyebrow eyebrow--quiet">Gift shop</span>
          <h1>Send something to the room.</h1>
          <p>Gifts are cosmetic and public — everyone in the room sees the effect. Each gift also sends a small coin thank-you to the other members.</p>
        </div>
        <div className="store-balance">
          <span>Available</span>
          <strong>{coins}</strong>
          <span>coins</span>
        </div>
      </header>

      <div className="store-categories">
        <button type="button" className={`chip ${category === null ? 'chip--active' : ''}`} onClick={() => setCategory(null)}>
          All gifts
        </button>
        {knownCategories.map((item) => (
          <button key={item.id} type="button" className={`chip ${category === item.id ? 'chip--active' : ''}`} onClick={() => setCategory(item.id)}>
            {item.icon ? `${item.icon} ` : ''}
            {item.name}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon"><Gift size={20} /></div>
          <h3>No gifts in this category yet</h3>
          <p>An admin can add gifts in the backend console.</p>
        </div>
      ) : (
        <div className="store-grid">
          {visible.map((gift) => (
            <button
              key={gift.id}
              type="button"
              className={`store-card ${coins < gift.cost ? 'is-disabled' : ''}`}
              disabled={coins < gift.cost}
              onClick={() => send(gift)}
            >
              <span className="store-emoji">{gift.emoji}</span>
              <strong>{gift.name}</strong>
              <span className="store-cost">{gift.cost} coins</span>
              <span className="store-effect">{gift.effect ? `${gift.effect} effect` : 'Default effect'}</span>
            </button>
          ))}
        </div>
      )}

      {!room && <p className="store-note">Open a room to send a gift — the effect lands in front of everyone.</p>}
    </div>
  );
}
