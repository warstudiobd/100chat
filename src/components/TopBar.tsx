import { Gift, Plus, Settings } from 'lucide-react';
import { Avatar, Button } from './ui';
import { Logo } from './brand';
import type { User } from '../lib/types';

type TopBarProps = {
  user: User;
  inRoom: boolean;
  roomName?: string;
  coins: number;
  onHome: () => void;
  onCreate: () => void;
  onProfile: () => void;
  onGift: () => void;
  onStore?: () => void;
  onAdmin?: () => void;
};

export function TopBar({ user, inRoom, roomName, coins, onHome, onCreate, onProfile, onGift, onStore, onAdmin }: TopBarProps) {
  return (
    <header className="topbar">
      <div className="topbar-inner">
        <button type="button" className="brand" onClick={onHome} aria-label="lol home">
          <Logo size={34} />
          <span className="brand-word">lol</span>
          {inRoom && <span className="brand-live"><span className="live-dot" /> in room</span>}
        </button>
        <div className="topbar-context">
          {inRoom ? (
            <>
              <span className="topbar-crumb">{roomName}</span>
              <span className="topbar-sep">/</span>
              <span className="topbar-sub">live voice room</span>
            </>
          ) : (
            <span className="topbar-sub">Live voice rooms for real conversation</span>
          )}
        </div>
        <div className="topbar-actions">
          {inRoom && (
            <button type="button" className="coin-pill" onClick={onGift} aria-label="Open gift tray">
              <span className="coin-dot" />
              {coins}
            </button>
          )}
          {onStore && (
            <button type="button" className="icon-button" onClick={onStore} aria-label="Gift shop" title="Gift shop">
              <Gift size={16} />
            </button>
          )}
          {onAdmin && (
            <button type="button" className="icon-button" onClick={onAdmin} aria-label="Admin console" title="Admin console">
              <Settings size={16} />
            </button>
          )}
          <Button variant="primary" size="sm" onClick={onCreate} className="topbar-create">
            <Plus size={14} /><span>Create room</span>
          </Button>
          <button type="button" className="profile-button" onClick={onProfile} aria-label="Open profile">
            <Avatar name={user.name} color={user.color} size="sm" />
          </button>
        </div>
      </div>
    </header>
  );
}
