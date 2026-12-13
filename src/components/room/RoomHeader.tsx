import { Crown, LogOut, MessagesSquare, Share2, Users } from 'lucide-react';
import { LiveBadge, TagPill } from '../ui';
import { tagColor, tagLabel } from '../../lib/tags';
import type { Room } from '../../lib/types';

type RoomHeaderProps = {
  room: Room;
  role: 'host' | 'member' | null;
  onLeave: () => void;
  onShare: () => void;
  onOpenChat: () => void;
  onOpenPeople: () => void;
};

export function RoomHeader({ room, role, onLeave, onShare, onOpenChat, onOpenPeople }: RoomHeaderProps) {
  const listeners = room.listenerCount ?? room.members.length;
  const host = room.members.find((member) => member.isHost) ?? room.members[0];

  return (
    <header className="room-header">
      <div className="room-title">
        <div className="room-title-top">
          <TagPill tag={tagLabel(room.tag)} color={tagColor(room.tag)} />
          {role === 'host' && <span className="host-chip"><Crown size={12} /> You're hosting</span>}
        </div>
        <h1>{room.name}</h1>
        <div className="room-meta">
          <LiveBadge />
          <span><Users size={13} /> {listeners} listening</span>
          <span className="meta-dot" />
          <span>{host ? `Hosted by ${host.name}` : 'Live now'}</span>
        </div>
      </div>
      <div className="room-actions">
        <button type="button" className="icon-action" onClick={onShare} aria-label="Copy invite link" title="Copy invite link">
          <Share2 size={17} />
        </button>
        <button type="button" className="icon-action" onClick={onLeave} aria-label="Leave room" title="Leave room">
          <LogOut size={17} />
        </button>
        <button type="button" className="icon-action room-panel-toggle" onClick={onOpenChat} aria-label="Open chat">
          <MessagesSquare size={17} />
        </button>
        <button type="button" className="icon-action room-panel-toggle" onClick={onOpenPeople} aria-label="Open people list">
          <MessagesSquare size={17} />
        </button>
      </div>
    </header>
  );
}
