import { useState } from 'react';
import { ArrowLeft, LogOut } from 'lucide-react';
import { Button, Modal, Spinner } from '../ui';
import { RoomHeader } from './RoomHeader';
import { ParticipantGrid } from './ParticipantGrid';
import { ChatPanel } from './ChatPanel';
import { ParticipantsPanel } from './ParticipantsPanel';
import { ControlBar } from './ControlBar';
import { GiftTray } from './GiftTray';
import { GiftBurst } from './GiftBurst';
import { ReactionsLayer } from './ReactionsLayer';
import { RoomLobby } from './RoomLobby';
import { useHuddle } from '../../App';
import { GIFTS } from '../../lib/gifts';
import { matchRoom, navigate, usePathname } from '../../lib/router';

export function RoomPage() {
  const {
    room: liveRoom,
    rooms,
    roomsLoading,
    peers,
    messages,
    role,
    micMuted,
    pttActive,
    deafened,
    cameraOn,
    handRaised,
    giftPulse,
    reactions,
    status,
    engine,
    coins,
    toggleMic,
    pushToTalk,
    toggleDeafen,
    toggleCamera,
    toggleHand,
    hostAction,
    shareRoom,
    leaveRoom,
    sendChat,
    sendGift,
    sendReaction,
    joinRoom,
    user,
  } = useHuddle();
  const pathname = usePathname();
  const roomId = matchRoom(pathname);
  const roomFromList = roomId ? rooms.find((item) => item.id === roomId) : undefined;
  const room = liveRoom ?? roomFromList;
  const [mobilePanel, setMobilePanel] = useState<'chat' | 'people' | null>(null);
  const [giftOpen, setGiftOpen] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);

  if (!room) {
    if (roomsLoading) {
      return (
        <div className="page-wrap">
          <div className="loading-panel"><Spinner /> Opening the room…</div>
        </div>
      );
    }
    return (
      <div className="page-wrap">
        <div className="not-found">
          <div className="empty-icon"><LogOut size={20} /></div>
          <h1>This room has gone quiet</h1>
          <p>The room may have been closed, or you may not have the right link.</p>
          <Button variant="ghost" onClick={() => navigate('/')}>
            <ArrowLeft size={15} /> Back to live rooms
          </Button>
        </div>
      </div>
    );
  }

  if (!liveRoom) {
    return <RoomLobby room={room} onBack={() => navigate('/')} onJoin={(id, options) => joinRoom(id, options)} />;
  }

  const members = liveRoom.members ?? [];
  const listeners = liveRoom.listenerCount ?? members.length;
  const host = members.find((member) => member.isHost) ?? members[0];

  return (
    <div className="room-page">
      <RoomHeader
        room={liveRoom}
        role={role}
        onLeave={() => setLeaveOpen(true)}
        onShare={shareRoom}
        onOpenChat={() => setMobilePanel('chat')}
        onOpenPeople={() => setMobilePanel('people')}
      />

      <div className="room-content">
        <main className="room-stage">
          {status !== 'open' && (
            <div className="reconnect-banner">
              <Spinner /> Reconnecting to the room…
            </div>
          )}
          <ParticipantGrid
            members={members}
            peers={peers}
            selfId={user.id}
            micMuted={micMuted}
            cameraOn={cameraOn}
          />
          <div className="stage-caption">
            <span className="live-dot" />
            <span>{listeners} {listeners === 1 ? 'person' : 'people'} in the room</span>
            {host && <span className="stage-host">Host · {host.name}</span>}
            {engine && <span className="stage-tech">Full-mesh WebRTC</span>}
          </div>
        </main>

        <aside className={`room-sidebar ${mobilePanel ? 'is-open' : ''}`}>
          <ChatPanel
            messages={messages}
            senderId={user.id}
            senderName={user.name}
            onSend={sendChat}
          />
          <ParticipantsPanel
            members={members}
            peers={peers}
            selfId={user.id}
            role={role}
            locked={Boolean(liveRoom.locked)}
            onMuteAll={() => hostAction('mute-all')}
            onLock={() => hostAction('lock')}
            onUnlock={() => hostAction('unlock')}
            onKick={(id) => hostAction('kick', id)}
          />
        </aside>
      </div>

      <ControlBar
        micMuted={micMuted}
        pttActive={pttActive}
        deafened={deafened}
        cameraOn={cameraOn}
        handRaised={handRaised}
        onToggleMic={toggleMic}
        onPttDown={() => pushToTalk(true)}
        onPttUp={() => pushToTalk(false)}
        onToggleDeafen={toggleDeafen}
        onToggleCamera={toggleCamera}
        onToggleHand={toggleHand}
        onOpenGifts={() => setGiftOpen(true)}
        onSendReaction={sendReaction}
      />

      <ReactionsLayer reactions={reactions} />
      {giftPulse > 0 && <GiftBurst key={giftPulse} />}

      <Modal
        open={leaveOpen}
        onClose={() => setLeaveOpen(false)}
        title="Leave this room?"
        subtitle="Your microphone and camera will turn off, and the room will move on without you."
        width={440}
      >
        <div className="leave-copy">
          <span className="leave-icon"><LogOut size={18} /></span>
          <p>You can rejoin any time with the room link. Nobody will be offended — probably.</p>
        </div>
        <div className="modal-actions">
          <Button variant="ghost" onClick={() => setLeaveOpen(false)}>Stay in the room</Button>
          <Button variant="danger" onClick={() => { setLeaveOpen(false); leaveRoom(); }}>Leave room</Button>
        </div>
      </Modal>

      {giftOpen && (
        <GiftTray
          coins={coins}
          gifts={GIFTS}
          onClose={() => setGiftOpen(false)}
          onSend={(giftId) => {
            setGiftOpen(false);
            sendGift(giftId);
          }}
        />
      )}

      {mobilePanel && <div className="sheet-backdrop" onClick={() => setMobilePanel(null)} />}
    </div>
  );
}
