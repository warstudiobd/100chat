import { Gift, Hand, Headphones, Mic, MicOff, Radio, Smile, Video, VideoOff } from 'lucide-react';
import { useState } from 'react';

const REACTIONS = ['👏', '👍', '❤️', '😂', '🎉', '🙌'];

type ControlBarProps = {
  micMuted: boolean;
  pttActive: boolean;
  deafened: boolean;
  cameraOn: boolean;
  handRaised: boolean;
  onToggleMic: () => void;
  onPttDown: () => void;
  onPttUp: () => void;
  onToggleDeafen: () => void;
  onToggleCamera: () => void;
  onToggleHand: () => void;
  onOpenGifts: () => void;
  onSendReaction: (emoji: string) => void;
};

export function ControlBar({
  micMuted,
  pttActive,
  deafened,
  cameraOn,
  handRaised,
  onToggleMic,
  onPttDown,
  onPttUp,
  onToggleDeafen,
  onToggleCamera,
  onToggleHand,
  onOpenGifts,
  onSendReaction,
}: ControlBarProps) {
  const [reactionsOpen, setReactionsOpen] = useState(false);

  return (
    <div className="control-bar">
      <button
        type="button"
        className={`control-button ${micMuted ? 'is-danger' : 'is-live'}`}
        onClick={onToggleMic}
        aria-label={micMuted ? 'Unmute microphone' : 'Mute microphone'}
        title={micMuted ? 'Unmute' : 'Mute'}
      >
        {micMuted ? <MicOff size={18} /> : <Mic size={18} />}
        <span className="control-label">{micMuted ? 'Muted' : 'Mic on'}</span>
      </button>
      <button
        type="button"
        className={`control-button ${deafened ? 'is-active' : ''}`}
        onClick={onToggleDeafen}
        aria-label={deafened ? 'Turn sound back on' : 'Deafen room'}
        title={deafened ? 'Turn sound on' : 'Deafen'}
      >
        <Headphones size={18} />
        <span className="control-label">{deafened ? 'Deafened' : 'Sound'}</span>
      </button>
      <button
        type="button"
        className={`control-button ${cameraOn ? 'is-active' : ''}`}
        onClick={onToggleCamera}
        aria-label={cameraOn ? 'Turn camera off' : 'Turn camera on'}
        title={cameraOn ? 'Camera on' : 'Camera off'}
      >
        {cameraOn ? <Video size={18} /> : <VideoOff size={18} />}
        <span className="control-label">{cameraOn ? 'Camera on' : 'Camera'}</span>
      </button>
      <button
        type="button"
        className={`control-button ${handRaised ? 'is-active' : ''}`}
        onClick={onToggleHand}
        aria-label={handRaised ? 'Lower hand' : 'Raise hand'}
        title={handRaised ? 'Lower hand' : 'Raise hand'}
      >
        <Hand size={18} />
        <span className="control-label">{handRaised ? 'Hand up' : 'Hand'}</span>
      </button>
      <button
        type="button"
        data-ptt
        className={`control-button ${pttActive ? 'is-ptt-active' : ''}`}
        aria-label="Push to talk"
        title="Hold to talk (or hold Space)"
        onPointerDown={(event) => {
          event.preventDefault();
          try {
            event.currentTarget.setPointerCapture?.(event.pointerId);
          } catch {
            // Pointer capture is a nicety; releases are still handled below.
          }
          onPttDown();
        }}
        onPointerUp={onPttUp}
        onPointerCancel={onPttUp}
        onLostPointerCapture={onPttUp}
        onKeyDown={(event) => {
          if (event.key === ' ' || event.key === 'Enter') {
            event.preventDefault();
            onPttDown();
          }
        }}
        onKeyUp={(event) => {
          if (event.key === ' ' || event.key === 'Enter') onPttUp();
        }}
        onContextMenu={(event) => event.preventDefault()}
      >
        <Radio size={18} />
        <span className="control-label">{pttActive ? 'Talking' : 'PTT'}</span>
      </button>
      <span className="control-divider" />
      <button
        type="button"
        className={`control-button ${reactionsOpen ? 'is-active' : ''}`}
        onClick={() => setReactionsOpen((open) => !open)}
        aria-label="Send a reaction"
        title="Reactions"
      >
        <Smile size={18} />
        <span className="control-label">React</span>
      </button>
      <button
        type="button"
        className="control-button control-gift"
        onClick={onOpenGifts}
        aria-label="Send a gift"
        title="Send a gift"
      >
        <Gift size={18} />
        <span className="control-label">Gift</span>
      </button>
      {reactionsOpen && (
        <div className="reaction-popover">
          {REACTIONS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => {
                onSendReaction(emoji);
                setReactionsOpen(false);
              }}
            >
              {emoji}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
