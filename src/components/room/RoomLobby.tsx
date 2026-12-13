import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, Lock, Mic, Users } from 'lucide-react';
import { Avatar, LiveBadge, VoiceMeter } from '../ui';
import { useDevices } from '../../lib/devices';
import { useStreamLevel } from '../../lib/level';
import { tagColor, tagLabel } from '../../lib/tags';
import { useHuddle } from '../../App';
import type { Room } from '../../lib/types';

type RoomLobbyProps = {
  room: Room;
  onBack: () => void;
  onJoin: (roomId: string, options: { muted?: boolean; stream?: MediaStream; deviceId?: string; cameraDeviceId?: string }) => Promise<void>;
};

export function RoomLobby({ room, onBack, onJoin }: RoomLobbyProps) {
  const { pushToast } = useHuddle();
  const audioDevices = useDevices('audioinput');
  const videoDevices = useDevices('videoinput');
  const [deviceId, setDeviceId] = useState('');
  const [cameraDeviceId, setCameraDeviceId] = useState('');
  const [testStream, setTestStream] = useState<MediaStream | null>(null);
  const handedOffRef = useRef(false);
  const level = useStreamLevel(testStream);

  const host = room.members.find((member) => member.isHost) ?? room.members[0];
  const listeners = room.listenerCount ?? room.members.length;
  const locked = Boolean(room.locked);
  const full = listeners >= (room.maxListeners ?? 12);

  useEffect(() => {
    return () => {
      if (!handedOffRef.current) {
        testStream?.getTracks().forEach((track) => track.stop());
      }
    };
  }, [testStream]);

  const toggleTest = async () => {
    if (testStream) {
      testStream.getTracks().forEach((track) => track.stop());
      setTestStream(null);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          ...(deviceId ? { deviceId: { exact: deviceId } } : {}),
        },
      });
      setTestStream(stream);
    } catch {
      pushToast('Microphone permission was denied.', 'error');
    }
  };

  const handleJoin = (muted: boolean) => {
    if (testStream) {
      handedOffRef.current = true;
      void onJoin(room.id, { stream: testStream, muted });
      return;
    }
    void onJoin(room.id, { muted, deviceId, cameraDeviceId });
  };

  return (
    <div className="lobby-page">
      <button type="button" className="back-link" onClick={onBack}>
        <ArrowLeft size={15} /> Back to live rooms
      </button>
      <div className="lobby-card">
        <div className="lobby-cover" style={{ background: `linear-gradient(145deg, ${tagColor(room.tag)}33, ${tagColor(room.tag)}08 70%), #111119` }}>
          <div className="lobby-cover-top">
            <LiveBadge />
            <span className="cover-tag">{tagLabel(room.tag)}</span>
            {locked && <span className="lock-pill"><Lock size={12} /> Locked</span>}
          </div>
          <div className="lobby-stage">
            <div className="lobby-avatar">
              <Avatar name={host?.name ?? 'Host'} color={host?.color ?? tagColor(room.tag)} size="xl" />
            </div>
            <div className="lobby-avatars">
              {room.members.slice(0, 5).map((member) => (
                <Avatar key={member.userId} name={member.name} color={member.color} size="sm" />
              ))}
            </div>
          </div>
          <div className="lobby-wave">
            {Array.from({ length: 34 }, (_, index) => (
              <span key={index} style={{ height: `${10 + ((index * 9) % 46)}px`, animationDelay: `${(index % 6) * 90}ms` }} />
            ))}
          </div>
        </div>
        <div className="lobby-body">
          <div className="lobby-host">
            <Avatar name={host?.name ?? 'Host'} color={host?.color ?? tagColor(room.tag)} size="sm" />
            <span>Hosted by {host?.name ?? 'someone lovely'}</span>
            <span className="lobby-listeners"><Users size={13} /> {listeners} in the room</span>
          </div>
          <h1>{room.name}</h1>
          <p className="lobby-description">{room.description}</p>

          <div className="lobby-grid">
            <div className="lobby-controls">
              <label className="device-field">
                <span>Microphone</span>
                <select value={deviceId} onChange={(event) => setDeviceId(event.target.value)}>
                  <option value="">System default</option>
                  {audioDevices.map((device) => (
                    <option key={device.deviceId} value={device.deviceId}>{device.label || `Microphone ${audioDevices.indexOf(device) + 1}`}</option>
                  ))}
                </select>
              </label>
              <label className="device-field">
                <span>Camera</span>
                <select value={cameraDeviceId} onChange={(event) => setCameraDeviceId(event.target.value)}>
                  <option value="">System default</option>
                  {videoDevices.map((device) => (
                    <option key={device.deviceId} value={device.deviceId}>{device.label || `Camera ${videoDevices.indexOf(device) + 1}`}</option>
                  ))}
                </select>
              </label>
              <div className="mic-test">
                <div className="mic-test-head">
                  <span>Microphone check</span>
                  <button type="button" className="mini-button" onClick={toggleTest}>
                    {testStream ? 'Stop test' : 'Test mic'}
                  </button>
                </div>
                <div className="mic-test-meter">
                  {testStream ? <VoiceMeter level={level} bars={18} /> : (
                    <div className="mic-idle">
                      <Mic size={15} />
                      <span>Joining requests microphone access</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
            <div className="lobby-side">
              <div className="lobby-side-item">
                <span className="lobby-side-icon"><Mic size={15} /></span>
                <div><strong>Speak freely</strong><p>Mute or unmute any time. Your mic only sends audio after you join.</p></div>
              </div>
              <div className="lobby-side-item">
                <span className="lobby-side-icon"><Check size={15} /></span>
                <div><strong>Listen-only is fine</strong><p>Join muted and still follow every word in the chat.</p></div>
              </div>
              <div className="lobby-side-item">
                <span className="lobby-side-icon"><Users size={15} /></span>
                <div><strong>Room of {room.maxListeners ?? 12}</strong><p>Small enough for everyone to be heard. Big enough for a crowd.</p></div>
              </div>
            </div>
          </div>

          <div className="lobby-actions">
            <button
              type="button"
              className="btn btn-primary"
              disabled={locked || full}
              onClick={() => handleJoin(false)}
            >
              <Mic size={16} /> {locked ? 'Room is locked' : full ? 'Room is full' : 'Join with microphone'}
            </button>
            <button type="button" className="btn btn-ghost" disabled={locked || full} onClick={() => handleJoin(true)}>
              Join muted
            </button>
            <span className="lobby-note">You can change devices or leave at any time.</span>
          </div>
        </div>
      </div>
    </div>
  );
}
