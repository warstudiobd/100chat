import { ArrowUpRight, Users } from 'lucide-react';
import { Avatar } from './ui';
import { tagColor, tagLabel, tagMeta } from '../lib/tags';
import { rgba } from '../lib/utils';
import type { Room } from '../lib/types';

type RoomCardProps = {
  room: Room;
  inRoom?: boolean;
  onOpen: () => void;
};

export function RoomCard({ room, inRoom = false, onOpen }: RoomCardProps) {
  const meta = tagMeta(room.tag);
  const color = tagColor(room.tag);
  const Icon = meta.icon;
  const members = room.members ?? [];
  const listeners = room.listenerCount ?? members.length;
  const host = members.find((member) => member.isHost) ?? members[0];
  const visibleMembers = members.slice(0, 6);

  return (
    <article
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onOpen();
        }
      }}
      className={`room-card group ${inRoom ? 'is-current' : ''}`}
      aria-label={`Open ${room.name}`}
    >
      <div
        className="room-card-cover"
        style={{
          background: `linear-gradient(145deg, ${rgba(color, 0.32)}, ${rgba(color, 0.06)} 60%, transparent), #111119`,
        }}
      >
        <div className="room-card-cover-top">
          <span className="cover-icon"><Icon size={18} /></span>
          <span className="cover-tag">{tagLabel(room.tag)}</span>
        </div>
        <div className="room-card-wave">
          <span className="wave-bars" style={{ color: rgba(color, 0.8) }}>
            {Array.from({ length: 22 }, (_, index) => (
              <span
                key={index}
                style={{
                  height: `${12 + ((index * 7) % 48)}px`,
                  animationDelay: `${(index % 6) * 110}ms`,
                }}
              />
            ))}
          </span>
        </div>
        <span className="room-card-live"><span className="live-dot" /> {listeners} listening</span>
      </div>

      <div className="room-card-body">
        <div className="room-card-host">
          {host ? <Avatar name={host.name} color={host.color} size="xs" /> : null}
          <span>{host ? `Hosted by ${host.name}` : 'Live now'}</span>
        </div>
        <h3 className="room-card-title">
          {room.name}
          {inRoom && <span className="current-pill">You're in</span>}
        </h3>
        <p className="room-card-description">{room.description}</p>
        <div className="room-card-footer">
          <div className="avatar-stack">
            {visibleMembers.map((member) => (
              <Avatar key={member.userId} name={member.name} color={member.color} size="xs" />
            ))}
            {listeners > visibleMembers.length && (
              <span className="avatar avatar-xs avatar-count">+{listeners - visibleMembers.length}</span>
            )}
          </div>
          <div className="room-card-footer-right">
            <span className="listener-count"><Users size={13} /> {listeners}</span>
            <span className={`enter-pill ${inRoom ? 'enter-pill--current' : ''}`}>
              {inRoom ? 'Open room' : 'Enter room'}
              <ArrowUpRight size={13} />
            </span>
          </div>
        </div>
      </div>
    </article>
  );
}
