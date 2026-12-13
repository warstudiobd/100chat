import { Crown, MicOff, Video } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Avatar, VoiceMeter, Waveform } from '../ui';
import { useStreamLevel } from '../../lib/level';
import { useHuddle } from '../../App';

type ParticipantTileProps = {
  member: {
    userId: string;
    name: string;
    color: string;
    isHost?: boolean;
    isBot?: boolean;
    muted?: boolean;
  };
  peerId: string | null;
  isSelf: boolean;
  micMuted: boolean;
  cameraOn: boolean;
};

export function ParticipantTile({ member, peerId, isSelf, micMuted, cameraOn }: ParticipantTileProps) {
  const { engine } = useHuddle();
  const stream = (isSelf ? engine?.getLocalStream() : peerId ? engine?.getRemoteStream(peerId) : null) ?? null;
  const level = useStreamLevel(stream);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (videoRef.current) videoRef.current.srcObject = stream;
  }, [stream]);

  const hasVideo = Boolean(stream?.getVideoTracks().length);
  const speaking = isSelf ? (!micMuted && level > 0.05) : (!member.muted && level > 0.05);

  return (
    <div className={`participant ${speaking ? 'is-speaking' : ''} ${isSelf ? 'is-self' : ''} ${member.isBot ? 'is-bot' : ''}`}>
      <div className="participant-media">
        {hasVideo ? (
          <video ref={videoRef} autoPlay playsInline muted className="participant-video" />
        ) : (
          <Avatar name={member.name} color={member.color} size="lg" className="participant-avatar" />
        )}
        <div className="participant-shade" />
        <div className="participant-top">
          <span className="participant-name">{member.name}</span>
          {isSelf && <span className="you-badge">You</span>}
          {member.isHost && !isSelf && <Crown size={13} className="host-crown" />}
        </div>
        <div className="participant-bottom">
          {isSelf ? (
            <>
              {micMuted ? <MicOff size={15} /> : <VoiceMeter level={level} bars={9} />}
              {cameraOn && <span className="camera-badge"><Video size={12} /> On camera</span>}
            </>
          ) : member.isBot ? (
            <>
              <Waveform bars={11} active />
              <span className="listening-label">Listening</span>
            </>
          ) : member.muted ? (
            <MicOff size={15} />
          ) : (
            <VoiceMeter level={level} bars={11} />
          )}
          {!isSelf && !member.isBot && member.muted === false && (
            <span className="live-audio-dot" title="Audio is live" />
          )}
        </div>
      </div>
    </div>
  );
}
