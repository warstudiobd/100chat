import { useState } from 'react';
import { Gift } from 'lucide-react';
import { Modal } from '../ui';
import type { GiftDefinition } from '../../lib/types';
import type { GiftCategoryConfig, GiftConfig } from '../../lib/admin';

type GiftTrayProps = {
  coins: number;
  gifts: GiftDefinition[];
  categories?: GiftCategoryConfig[];
  onClose: () => void;
  onSend: (giftId: string) => void;
};

export function GiftTray({ coins, gifts, categories, onClose, onSend }: GiftTrayProps) {
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const knownCategories = categories?.filter((category) => gifts.some((gift) => (gift as GiftConfig).category === category.id)) ?? [];
  const visibleGifts = knownCategories.length > 0 && activeCategory
    ? gifts.filter((gift) => (gift as GiftConfig).category === activeCategory)
    : gifts;
  return (
    <Modal
      open
      onClose={onClose}
      title="Send a gift"
      subtitle="A small gesture that lands in the whole room."
      width={520}
    >
      <div className="gift-balance">
        <span>Available</span>
        <strong>{coins}</strong>
        <span>coins</span>
        <Gift size={16} className="gift-balance-icon" />
      </div>
      {knownCategories.length > 1 && (
        <div className="gift-categories">
          <button
            type="button"
            className={`gift-category ${activeCategory === null ? 'is-active' : ''}`}
            onClick={() => setActiveCategory(null)}
          >
            All
          </button>
          {knownCategories.map((category) => (
            <button
              key={category.id}
              type="button"
              className={`gift-category ${activeCategory === category.id ? 'is-active' : ''}`}
              onClick={() => setActiveCategory(category.id)}
            >
              {category.icon ? `${category.icon} ` : ''}
              {category.name}
            </button>
          ))}
        </div>
      )}
      <div className="gift-grid">
        {visibleGifts.map((gift) => (
          <button
            key={gift.id}
            type="button"
            className={`gift-card ${coins < gift.cost ? 'is-disabled' : ''}`}
            disabled={coins < gift.cost}
            onClick={() => onSend(gift.id)}
          >
            <span className="gift-emoji">{gift.emoji}</span>
            <strong>{gift.name}</strong>
            <span className="gift-cost">{gift.cost} coins</span>
          </button>
        ))}
      </div>
      <p className="gift-note">
        Gifts are public — everyone in the room sees them. Everyone else also receives a small coin thank-you.
      </p>
    </Modal>
  );
}
