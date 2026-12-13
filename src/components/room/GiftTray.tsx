import { Gift } from 'lucide-react';
import { Modal } from '../ui';
import type { GiftDefinition } from '../../lib/types';

type GiftTrayProps = {
  coins: number;
  gifts: GiftDefinition[];
  onClose: () => void;
  onSend: (giftId: string) => void;
};

export function GiftTray({ coins, gifts, onClose, onSend }: GiftTrayProps) {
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
      <div className="gift-grid">
        {gifts.map((gift) => (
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
