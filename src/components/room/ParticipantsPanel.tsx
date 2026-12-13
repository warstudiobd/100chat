import { Camera, Crown, Hand, Lock, Mic, MicOff, Trash2, Unlock } from 'lucide-react';
import { Avatar } from '../ui';
import { useHuddle } from '../../App';

type ParticipantsPanelProps = {
  members: Array<{
    userId: string;
    name: string;
    color: string;
    isHost?: boolean;
    isBot?: boolean;
    muted?: boolean;
    hand?: boolean;
    camera?: boolean;
  }>;
  peers: Array<{ peerId: string; userId: string }>;
  selfId: string;
  role: 'host' | 'member' | null;
  locked: boolean;
  onMuteAll: () => void;
  onLock: () => void;
  onUnlock: () => void;
  onKick: (userId: string) => void;
};

export function ParticipantsPanel({
  members,
  peers,
  selfId,
  role,
  locked,
  onMuteAll,
  onLock,
  onUnlock,
  onKick,
}: ParticipantsPanelProps) {
  const { engine, togglePeerMute } = useHuddle();
  const ordered = [...members].sort((a, b) => {
    const rank = (member: (typeof members)[number]) => {
      if (member.userId === selfId) return 0;
      if (member.isHost) return 1;
      if (member.isBot) return 3;
      return 2;
    };
    return rank(a) - rank(b);
  });

  return (
    <section className="participants-panel">
      <div className="panel-head">
        <div>
          <h2>In the room</h2>
          <p>{members.length} {members.length === 1 ? 'person' : 'people'} connected</p>
        </div>
        {locked && <span className="lock-pill"><Lock size={12} /> Locked</span>}
      </div>

      {role === 'host' && (
        <div className="host-banner">
          <div className="host-banner-copy">
            <span className="host-banner-icon"><Crown size={15} /></span>
            <div>
              <strong>You're hosting this room</strong>
              <span>Keep the vibe on track.</span>
            </div>
          </div>
          <div className="host-banner-actions">
            <button type="button" className="mini-button" onClick={onMuteAll}>
              <MicOff size={13} /> Mute all
            </button>
            <button type="button" className="mini-button" onClick={locked ? onUnlock : onLock}>
              {locked ? <Unlock size={13} /> : <Lock size={13} />}
              {locked ? 'Unlock' : 'Lock'}
            </button>
          </div>
        </div>
      )}

      <div className="participant-list">
        {ordered.map((member) => {
          const isSelf = member.userId === selfId;
          const peer = peers.find((candidate) => candidate.userId === member.userId);
          const peerMuted = peer ? engine?.isPeerMuted(peer.peerId) ?? false : false;
          return (
            <div key={member.userId} className={`participant-row ${isSelf ? 'is-self' : ''}`}>
              <Avatar name={member.name} color={member.color} size="sm" />
              <div className="participant-row-main">
                <div className="participant-row-name">
                  <span>{member.name}</span>
                  {isSelf && <span className="you-badge you-badge--small">You</span>}
                  {member.isHost && !isSelf && <Crown size={11} className="row-crown" />}
                  {member.hand && <Hand size={12} className="row-flag" />}
                  {member.camera && <Camera size={12} className="row-flag" />}
                </div>
                <div className="participant-row-status">
                  {member.isBot ? (
                    <span className="listening-label">Listening</span>
                  ) : member.muted ? (
                    <span className="muted-label"><MicOff size={11} /> Mic off</span>
                  ) : peer ? (
                    <span className="live-label"><span className="live-dot" /> Audio live</span>
                  ) : (
                    <span className="muted-label">Connecting…</span>
                  )}
                  {member.isHost && !isSelf && <span className="host-label">Host</span>}
                </div>
              </div>
              {!isSelf && !member.isBot && peer && (
                <button
                  type="button"
                  className="row-mute"
                  aria-label={peerMuted ? 'Unmute this person' : 'Mute this person'}
                  title={peerMuted ? 'Unmute' : 'Mute'}
                  onClick={() => togglePeerMute(peer.peerId)}
                >
                  {peerMuted ? <Mic size={13} /> : <MicOff size={13} />}
                </button>
              )}
              {role === 'host' && !isSelf && !member.isBot && (
                <button
                  type="button"
                  className="row-kick"
                  aria-label={`Remove ${member.name}`}
                  title="Remove from room"
                  onClick={() => onKick(member.userId)}
                >
                  <Trash2 size={13} />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
