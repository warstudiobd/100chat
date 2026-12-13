import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { HuddleSocket, type SocketStatus } from './lib/socket';
import { VoiceEngine, type VoiceSignal } from './lib/voice';
import { api } from './lib/api';
import { AVATAR_COLORS, uid } from './lib/utils';
import type {
  ChatMessage,
  Peer,
  Room,
  Toast,
  User,
} from './lib/types';
import type { ServerMessage } from './lib/types';
import { GIFTS } from './lib/gifts';
import { setTagOverrides } from './lib/tags';
import type { AppConfig } from './lib/admin';
import { TopBar } from './components/TopBar';
import { HomePage } from './pages/HomePage';
import { RoomPage } from './components/room/RoomPage';
import { CreateRoomModal } from './components/CreateRoomModal';
import { ProfileModal } from './components/ProfileModal';
import { LeaveModal } from './components/LeaveModal';
import { AdminPage } from './pages/AdminPage';
import { StorePage } from './pages/StorePage';
import { GiftTray } from './components/room/GiftTray';
import { matchRoom, navigate, usePathname } from './lib/router';

const USER_KEY = 'huddle.user';

type Reaction = {
  id: string;
  emoji: string;
  key: string;
};

type JoinOptions = {
  muted?: boolean;
  stream?: MediaStream;
  deviceId?: string;
  cameraDeviceId?: string;
};

function loadUser(): User {
  try {
    const raw = window.localStorage.getItem(USER_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<User>;
      if (parsed.id && parsed.name) {
        return {
          id: String(parsed.id),
          name: String(parsed.name),
          color: String(parsed.color || AVATAR_COLORS[0]),
        };
      }
    }
  } catch {
    // Fall through to a fresh guest profile.
  }
  const user: User = {
    id: `u_${uid()}`,
    name: 'Guest',
    color: AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)],
  };
  try {
    window.localStorage.setItem(USER_KEY, JSON.stringify(user));
  } catch {
    // Storage can be unavailable in private contexts.
  }
  return user;
}

type HuddleContextValue = {
  user: User;
  config: AppConfig | null;
  rooms: Room[];
  roomsLoading: boolean;
  status: SocketStatus;
  room: Room | null;
  peers: Peer[];
  messages: ChatMessage[];
  coins: number;
  tierId: string | null;
  role: 'host' | 'member' | null;
  micMuted: boolean;
  pttActive: boolean;
  deafened: boolean;
  cameraOn: boolean;
  handRaised: boolean;
  reactions: Reaction[];
  giftPulse: number;
  mediaTick: number;
  engine: VoiceEngine | null;
  joinRoom: (roomId: string, options?: JoinOptions) => Promise<void>;
  leaveRoom: () => void;
  toggleMic: () => void;
  pushToTalk: (down: boolean) => void;
  toggleDeafen: () => void;
  toggleCamera: () => void;
  toggleHand: () => void;
  sendChat: (text: string) => void;
  sendGift: (giftId: string) => void;
  sendReaction: (emoji: string) => void;
  hostAction: (action: string, userId?: string) => void;
  togglePeerMute: (peerId: string) => void;
  updateProfile: (name: string, color: string) => void;
  shareRoom: () => void;
  toasts: Toast[];
  dismissToast: (id: number) => void;
  refreshRooms: () => Promise<void>;
  pushToast: (message: string, tone?: Toast['tone']) => void;
};

const HuddleContext = createContext<HuddleContextValue | null>(null);

export function useHuddle() {
  const context = useContext(HuddleContext);
  if (!context) throw new Error('useHuddle must be used inside AppProvider');
  return context;
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User>(loadUser);
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [roomsLoading, setRoomsLoading] = useState(true);
  const [status, setStatus] = useState<SocketStatus>('closed');
  const [room, setRoom] = useState<Room | null>(null);
  const [peers, setPeers] = useState<Peer[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [coins, setCoins] = useState(120);
  const [tierId, setTierId] = useState<string | null>(null);
  const [role, setRole] = useState<'host' | 'member' | null>(null);
  const [micMuted, setMicMuted] = useState(true);
  const [pttActive, setPttActive] = useState(false);
  const [deafened, setDeafened] = useState(false);
  const [cameraOn, setCameraOn] = useState(false);
  const [handRaised, setHandRaised] = useState(false);
  const [reactions, setReactions] = useState<Reaction[]>([]);
  const [giftPulse, setGiftPulse] = useState(0);
  const [mediaTick, setMediaTick] = useState(0);
  const [toasts, setToasts] = useState<Toast[]>([]);

  const socketRef = useRef<HuddleSocket | null>(null);
  const engineRef = useRef<VoiceEngine | null>(null);
  const currentRoomRef = useRef<Room | null>(null);
  const joinedRef = useRef(false);
  const localStreamRef = useRef<MediaStream | null>(null);
  const pendingStreamRef = useRef<MediaStream | null>(null);
  const pendingCameraDeviceRef = useRef('');
  const joinMutedRef = useRef(true);
  const micMutedRef = useRef(true);
  const userRef = useRef(user);
  const toastSeq = useRef(0);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  const pushToast = useCallback((message: string, tone: Toast['tone'] = 'info') => {
    const id = (toastSeq.current += 1);
    setToasts((previous) => [...previous.slice(-2), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((previous) => previous.filter((toast) => toast.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((previous) => previous.filter((toast) => toast.id !== id));
  }, []);

  const refreshRooms = useCallback(async () => {
    try {
      const list = await api.getRooms();
      setRooms(list);
    } catch {
      // The discovery grid can recover on the next refresh.
    } finally {
      setRoomsLoading(false);
    }
  }, []);

  useEffect(() => {
    let alive = true;
    void api.getConfig().then((data) => {
      if (!alive) return;
      setConfig(data);
      setTagOverrides(
        Object.fromEntries(
          data.categories.map((category) => [
            category.id,
            {
              label: category.name,
              color: category.color ?? '#C8FF4D',
              icon: category.icon,
              description: category.description,
            },
          ]),
        ),
      );
    }).catch(() => {
      // The static fallback catalogue keeps the page usable.
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    void refreshRooms();
    const interval = window.setInterval(() => {
      void refreshRooms();
    }, 20_000);
    const onFocus = () => {
      void refreshRooms();
    };
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, [refreshRooms]);

  const teardownRoom = useCallback(() => {
    engineRef.current?.destroy();
    engineRef.current = null;
    localStreamRef.current?.getTracks().forEach((track) => track.stop());
    localStreamRef.current = null;
    pendingStreamRef.current = null;
    setRoom(null);
    currentRoomRef.current = null;
    setPeers([]);
    setMessages([]);
    joinedRef.current = false;
    setTierId(null);
    setMicMuted(true);
    setPttActive(false);
    micMutedRef.current = true;
    setHandRaised(false);
    setDeafened(false);
    setCameraOn(false);
  }, []);

  const handleServerMessage = useCallback(
    (message: ServerMessage) => {
      switch (message.type) {
        case 'joined': {
          engineRef.current?.destroy();
          const engine = new VoiceEngine({
            localPeerId: message.localPeerId,
            onSignal: (peerId, data) => {
              socketRef.current?.send({ type: 'signal', to: peerId, data });
            },
            onMediaChange: () => setMediaTick((value) => value + 1),
          });
          engineRef.current = engine;

          const testStream = pendingStreamRef.current;
          if (testStream) {
            engine.setMicStream(testStream);
            localStreamRef.current = testStream;
            pendingStreamRef.current = null;
          } else if (localStreamRef.current) {
            engine.setMicStream(localStreamRef.current);
          } else if (!joinMutedRef.current) {
            void engine.ensureMic().then((stream) => {
              if (engineRef.current !== engine) return;
              if (!stream) {
                engine.setMuted(true);
                micMutedRef.current = true;
                setMicMuted(true);
                socketRef.current?.send({ type: 'mute', muted: true });
                pushToast('Microphone unavailable — you can still listen.', 'error');
                return;
              }
              localStreamRef.current = stream;
            });
          }

          if (joinMutedRef.current) {
            engine.setMuted(true);
            micMutedRef.current = true;
            setMicMuted(true);
          } else {
            micMutedRef.current = false;
            setMicMuted(false);
          }
          joinMutedRef.current = false;

          for (const peer of message.peers) engine.connect(peer.peerId);

          setRoom(message.room);
          currentRoomRef.current = message.room;
          setPeers(message.peers);
          setMessages(message.messages);
          setCoins(message.coins);
          setTierId(message.tierId ?? 'normal');
          setRole(message.role);
          setHandRaised(false);
          setDeafened(false);
          setCameraOn(false);
          engine.setDeafened(false);
          joinedRef.current = true;
          break;
        }
        case 'presence': {
          setRoom((previous) =>
            previous
              ? {
                  ...previous,
                  members: message.members,
                  locked: message.locked,
                  hostId: message.hostId,
                }
              : previous,
          );
          setRole((previous) => (message.hostId === userRef.current.id ? 'host' : (previous === 'host' ? 'member' : previous)));
          break;
        }
        case 'peer-joined': {
          setPeers((previous) =>
            previous.some((peer) => peer.peerId === message.peer.peerId)
              ? previous
              : [...previous, message.peer],
          );
          engineRef.current?.connect(message.peer.peerId);
          break;
        }
        case 'peer-left': {
          setPeers((previous) => previous.filter((peer) => peer.peerId !== message.peerId));
          engineRef.current?.closePeer(message.peerId);
          break;
        }
        case 'signal': {
          engineRef.current?.receiveSignal(message.from, message.data as VoiceSignal);
          break;
        }
        case 'chat': {
          setMessages((previous) => [...previous, message.message].slice(-240));
          break;
        }
        case 'gift': {
          setMessages((previous) => [...previous, message.gift].slice(-240));
          setGiftPulse((value) => value + 1);
          pushToast(`${message.gift.from?.name ?? 'Someone'} sent a ${message.gift.emoji}`, 'success');
          break;
        }
        case 'coins': {
          setCoins((previous) => message.balances[userRef.current.id] ?? previous);
          break;
        }
        case 'reaction': {
          const id = uid('reaction');
          setReactions((previous) => [...previous, { id, emoji: message.emoji, key: uid('reaction') }]);
          window.setTimeout(() => {
            setReactions((previous) => previous.filter((reaction) => reaction.id !== id));
          }, 2600);
          break;
        }
        case 'error':
          pushToast(message.message, 'error');
          break;
        case 'kicked':
          // The host removed us; stop reconnecting so the socket does not
          // immediately rejoin and bounce again.
          socketRef.current?.close();
          teardownRoom();
          navigate('/');
          pushToast(message.message, 'error');
          void refreshRooms();
          break;
      }
    },
    [pushToast, teardownRoom, refreshRooms],
  );

  useEffect(() => {
    const socket = new HuddleSocket();
    socketRef.current = socket;
    const offMessage = socket.onMessage(handleServerMessage);
    const offStatus = socket.onStatus((nextStatus) => {
      setStatus(nextStatus);
      if (nextStatus !== 'open') {
        engineRef.current?.closeAll();
      }
      if (nextStatus === 'open' && joinedRef.current && currentRoomRef.current) {
        socket.send({
          type: 'join',
          roomId: currentRoomRef.current.id,
          profile: { userId: userRef.current.id, name: userRef.current.name, color: userRef.current.color },
        });
      }
    });
    return () => {
      offMessage();
      offStatus();
      socket.close();
    };
  }, [handleServerMessage]);

  const joinRoom = useCallback(
    async (roomId: string, options: JoinOptions = {}) => {
      const current = currentRoomRef.current;
      if (current && current.id !== roomId) {
        socketRef.current?.send({ type: 'leave' });
        engineRef.current?.destroy();
        engineRef.current = null;
        localStreamRef.current?.getTracks().forEach((track) => track.stop());
        localStreamRef.current = null;
        setRoom(null);
        currentRoomRef.current = null;
        setPeers([]);
        setMessages([]);
        joinedRef.current = false;
      }

      joinMutedRef.current = Boolean(options.muted);
      pendingCameraDeviceRef.current = options.cameraDeviceId ?? '';
      pendingStreamRef.current = options.stream ?? null;
      if (options.stream) localStreamRef.current = options.stream;

      if (!options.muted && !options.stream && !(current?.id === roomId && localStreamRef.current)) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({
            audio: {
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true,
              ...(options.deviceId ? { deviceId: { exact: options.deviceId } } : {}),
            },
          });
          localStreamRef.current = stream;
          pendingStreamRef.current = stream;
        } catch {
          joinMutedRef.current = true;
          pushToast('Microphone unavailable — you can still listen.', 'error');
        }
      }

      const socket = socketRef.current;
      if (!socket) return;
      await socket.waitOpen();
      socket.send({ type: 'join', roomId, profile: { userId: userRef.current.id, name: userRef.current.name, color: userRef.current.color } });
    },
    [pushToast],
  );

  const leaveRoom = useCallback(() => {
    if (joinedRef.current) socketRef.current?.send({ type: 'leave' });
    teardownRoom();
    navigate('/');
    void refreshRooms();
  }, [teardownRoom, refreshRooms]);

  const toggleMic = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const next = !micMutedRef.current;
    if (next && !engine.getLocalStream()) {
      void engine.ensureMic().then((stream) => {
        if (!stream) {
          pushToast('Microphone unavailable.', 'error');
          return;
        }
        localStreamRef.current = stream;
        engine.setMuted(false);
        micMutedRef.current = false;
        setMicMuted(false);
        socketRef.current?.send({ type: 'mute', muted: false });
      });
      return;
    }
    engine.setMuted(next);
    micMutedRef.current = next;
    setMicMuted(next);
    socketRef.current?.send({ type: 'mute', muted: next });
  }, [pushToast]);

  const pushToTalk = useCallback(
    (down: boolean) => {
      const engine = engineRef.current;
      if (!engine) {
        setPttActive(false);
        return;
      }
      setPttActive(down);
      if (down) {
        if (engine.getLocalStream()) {
          engine.setTransmitting(true);
          return;
        }
        void engine.ensureMic().then((stream) => {
          if (engineRef.current !== engine) return;
          if (!stream) {
            setPttActive(false);
            pushToast('Microphone unavailable.', 'error');
            return;
          }
          localStreamRef.current = stream;
          engine.setTransmitting(true);
        });
        return;
      }
      engine.setTransmitting(!micMutedRef.current);
    },
    [pushToast],
  );

  useEffect(() => {
    if (!room) return;
    const isTypingTarget = (target: EventTarget | null) => {
      const element = target as HTMLElement | null;
      if (!element) return false;
      const tag = element.tagName;
      return element.isContentEditable || tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON';
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== 'Space' || event.repeat || isTypingTarget(event.target)) return;
      event.preventDefault();
      pushToTalk(true);
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code !== 'Space') return;
      pushToTalk(false);
    };
    const onBlur = () => pushToTalk(false);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [room, pushToTalk]);

  const toggleDeafen = useCallback(() => {
    const next = !deafened;
    engineRef.current?.setDeafened(next);
    setDeafened(next);
  }, [deafened]);

  const toggleCamera = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    if (cameraOn) {
      engine.disableCamera();
      setCameraOn(false);
      socketRef.current?.send({ type: 'camera', on: false });
      return;
    }
    void engine.enableCamera(pendingCameraDeviceRef.current || undefined).then(() => {
      setCameraOn(true);
      socketRef.current?.send({ type: 'camera', on: true });
    }).catch(() => {
      pushToast('Camera unavailable in this browser.', 'error');
    });
  }, [cameraOn, pushToast]);

  const toggleHand = useCallback(() => {
    const next = !handRaised;
    setHandRaised(next);
    socketRef.current?.send({ type: 'hand', raised: next });
  }, [handRaised]);

  const sendChat = useCallback((text: string) => {
    const trimmed = text.trim();
    if (trimmed) socketRef.current?.send({ type: 'chat', text: trimmed });
  }, []);

  const togglePeerMute = useCallback((peerId: string) => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.togglePeerMuted(peerId);
  }, []);

  const sendGift = useCallback((giftId: string) => {
    socketRef.current?.send({ type: 'gift', giftId });
  }, []);

  const sendReaction = useCallback((emoji: string) => {
    socketRef.current?.send({ type: 'reaction', emoji });
  }, []);

  const hostAction = useCallback((action: string, userId?: string) => {
    socketRef.current?.send({ type: 'host-action', action, userId });
  }, []);

  const updateProfile = useCallback((name: string, color: string) => {
    const next = { ...user, name, color };
    setUser(next);
    try {
      window.localStorage.setItem(USER_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage failures.
    }
    socketRef.current?.send({
      type: 'profile',
      profile: { userId: next.id, name: next.name, color: next.color },
    });
  }, [user]);

  const shareRoom = useCallback(() => {
    if (!room) return;
    const url = `${window.location.origin}${window.location.pathname}`;
    if (!navigator.clipboard) {
      pushToast('Copying is not available in this browser.', 'error');
      return;
    }
    void navigator.clipboard.writeText(url).then(
      () => pushToast('Invite link copied.', 'success'),
      () => pushToast('Could not copy the link.', 'error'),
    );
  }, [room, pushToast]);

  const value: HuddleContextValue = {
    user,
    config,
    rooms,
    roomsLoading,
    status,
    room,
    peers,
    messages,
    coins,
    tierId,
    role,
    micMuted,
    pttActive,
    deafened,
    cameraOn,
    handRaised,
    reactions,
    giftPulse,
    mediaTick,
    engine: engineRef.current,
    joinRoom,
    leaveRoom,
    toggleMic,
    pushToTalk,
    toggleDeafen,
    toggleCamera,
    toggleHand,
    sendChat,
    sendGift,
    sendReaction,
    hostAction,
    togglePeerMute,
    updateProfile,
    shareRoom,
    toasts,
    dismissToast,
    refreshRooms,
    pushToast,
  };

  return <HuddleContext.Provider value={value}>{children}</HuddleContext.Provider>;
}


function Shell() {
  const {
    room,
    user,
    config,
    coins,
    leaveRoom,
    sendGift,
  } = useHuddle();
  const pathname = usePathname();
  const roomId = matchRoom(pathname);
  const [createOpen, setCreateOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [giftOpen, setGiftOpen] = useState(false);

  useEffect(() => {
    if (room && (!roomId || roomId !== room.id)) {
      leaveRoom();
    }
  }, [pathname, roomId, room, leaveRoom]);

  const handleHome = () => {
    if (room) {
      setLeaveOpen(true);
    } else {
      navigate('/');
    }
  };

  return (
    <>
      <TopBar
        user={user}
        inRoom={Boolean(room)}
        roomName={room?.name}
        coins={coins}
        onHome={handleHome}
        onCreate={() => setCreateOpen(true)}
        onProfile={() => setProfileOpen(true)}
        onGift={() => setGiftOpen(true)}
        onStore={() => navigate('/store')}
        onAdmin={() => navigate('/admin')}
      />
      {pathname === '/admin' ? (
        <AdminPage />
      ) : pathname === '/store' ? (
        <StorePage />
      ) : roomId ? (
        <RoomPage />
      ) : (
        <HomePage onCreate={() => setCreateOpen(true)} />
      )}
      {createOpen && <CreateRoomModal onClose={() => setCreateOpen(false)} />}
      {profileOpen && <ProfileModal onClose={() => setProfileOpen(false)} />}
      {leaveOpen && (
        <LeaveModal
          roomName={room?.name ?? 'this room'}
          onClose={() => setLeaveOpen(false)}
          onConfirm={() => {
            setLeaveOpen(false);
            leaveRoom();
          }}
        />
      )}
      {giftOpen && room && (
        <GiftTray
          coins={coins}
          gifts={config?.gifts ?? GIFTS}
          categories={config?.giftCategories}
          onClose={() => setGiftOpen(false)}
          onSend={(giftId) => {
            setGiftOpen(false);
            sendGift(giftId);
          }}
        />
      )}
    </>
  );
}

export default function App() {
  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  );
}
