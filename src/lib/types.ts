export type Tag = {
  id: string;
  label: string;
  color: string;
};

export type RoomMember = {
  userId: string;
  name: string;
  color: string;
  isHost?: boolean;
  isBot?: boolean;
  muted?: boolean;
  hand?: boolean;
  camera?: boolean;
  tierId?: string;
};

export type Room = {
  id: string;
  name: string;
  tag: string;
  subcategory?: string | null;
  description: string;
  hostId: string;
  hostName: string;
  hostColor?: string;
  createdAt?: number;
  locked?: boolean;
  maxListeners?: number;
  listenerCount?: number;
  members: RoomMember[];
};

export type ChatMessage = {
  id: string;
  type: 'chat' | 'system' | 'gift';
  userId?: string;
  name?: string;
  color?: string;
  text?: string;
  emoji?: string;
  giftName?: string;
  cost?: number;
  from?: { userId: string; name: string; color: string };
  ts: number;
};

export type Peer = {
  peerId: string;
  userId: string;
  name: string;
  color: string;
};

export type GiftDefinition = {
  id: string;
  emoji: string;
  name: string;
  cost: number;
};

export type User = {
  id: string;
  name: string;
  color: string;
};

export type Toast = {
  id: number;
  message: string;
  tone?: 'info' | 'success' | 'error';
};

export type ServerMessage =
  | { type: 'joined'; room: Room; peers: Peer[]; localPeerId: string; messages: ChatMessage[]; coins: number; tierId?: string; role: 'host' | 'member' }
  | { type: 'presence'; roomId: string; hostId: string; locked: boolean; members: RoomMember[] }
  | { type: 'peer-joined'; peer: Peer }
  | { type: 'peer-left'; peerId: string }
  | { type: 'signal'; from: string; data: RTCSessionDescriptionInit | RTCIceCandidateInit }
  | { type: 'chat'; message: ChatMessage }
  | { type: 'gift'; gift: ChatMessage }
  | { type: 'coins'; balances: Record<string, number> }
  | { type: 'reaction'; emoji: string; userId: string; name: string; ts: number }
  | { type: 'error'; message: string }
  | { type: 'kicked'; message: string };

export type ClientMessage =
  | { type: 'join'; roomId: string; profile: { userId: string; name: string; color: string } }
  | { type: 'leave' }
  | { type: 'signal'; to: string; data: unknown }
  | { type: 'chat'; text: string }
  | { type: 'gift'; giftId: string }
  | { type: 'reaction'; emoji: string }
  | { type: 'mute'; muted: boolean }
  | { type: 'hand'; raised: boolean }
  | { type: 'camera'; on: boolean }
  | { type: 'host-action'; action: string; userId?: string }
  | { type: 'profile'; profile: { userId: string; name: string; color: string } };
