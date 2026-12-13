import { ParticipantTile } from './ParticipantTile';

type ParticipantGridProps = {
  members: Array<{
    userId: string;
    name: string;
    color: string;
    isHost?: boolean;
    isBot?: boolean;
    muted?: boolean;
  }>;
  peers: Array<{ peerId: string; userId: string }>;
  selfId: string;
  micMuted: boolean;
  cameraOn: boolean;
};

export function ParticipantGrid({ members, peers, selfId, micMuted, cameraOn }: ParticipantGridProps) {
  return (
    <div className={`participant-grid ${members.length <= 1 ? 'is-single' : ''}`}>
      {members.map((member) => {
        const isSelf = member.userId === selfId;
        const peer = peers.find((candidate) => candidate.userId === member.userId);
        return (
          <ParticipantTile
            key={member.userId}
            member={member}
            peerId={isSelf ? null : peer?.peerId ?? null}
            isSelf={isSelf}
            micMuted={micMuted}
            cameraOn={cameraOn}
          />
        );
      })}
    </div>
  );
}
