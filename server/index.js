import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { WebSocketServer } from 'ws';
import {
  GIFTS,
  MAX_LISTENERS,
  SEED_ROOMS,
  STARTING_COINS,
  TAGS,
} from './state.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 4000);
const DIST_DIR = path.join(__dirname, '..', 'dist');

const app = express();
app.use(express.json({ limit: '64kb' }));

// ---------------------------------------------------------------------------
// In-memory state
// ---------------------------------------------------------------------------

const rooms = new Map();
const users = new Map(); // userId -> { coins, giftsReceived, roomsJoined }
const socketsById = new Map(); // peerId -> ws
const socketByUser = new Map(); // userId -> ws

let peerSeq = 0;
let messageSeq = 0;

const nextId = (prefix) => `${prefix}-${Date.now().toString(36)}-${(messageSeq++).toString(36)}`;

function ensureUser(userId) {
  if (!users.has(userId)) {
    users.set(userId, { coins: STARTING_COINS, giftsReceived: 0, roomsJoined: 0 });
  }
  return users.get(userId);
}

function seedRooms() {
  for (const seed of SEED_ROOMS) {
    const members = new Map();
    for (const m of seed.members) {
      members.set(m.userId, { ...m, isHost: m.userId === seed.hostId, isBot: true, muted: false, hand: false, camera: false });
    }
    rooms.set(seed.id, {
      id: seed.id,
      name: seed.name,
      tag: seed.tag,
      description: seed.description,
      hostId: seed.hostId,
      createdAt: seed.createdAt,
      locked: false,
      maxListeners: MAX_LISTENERS,
      members,
      sockets: new Set(),
      messages: seed.messages.map((m) => ({ ...m })),
    });
  }
}
seedRooms();

// ---------------------------------------------------------------------------
// Serialization helpers
// ---------------------------------------------------------------------------

function memberSnapshot(member) {
  return {
    userId: member.userId,
    name: member.name,
    color: member.color,
    isHost: member.isHost,
    isBot: member.isBot,
    muted: member.muted,
    hand: member.hand,
    camera: member.camera,
  };
}

function roomSnapshot(room) {
  const members = [...room.members.values()];
  const host = members.find((m) => m.userId === room.hostId) || members[0];
  return {
    id: room.id,
    name: room.name,
    tag: room.tag,
    description: room.description,
    hostId: room.hostId,
    hostName: host?.name ?? 'Host',
    hostColor: host?.color ?? '#9A9AAE',
    createdAt: room.createdAt,
    locked: room.locked,
    maxListeners: room.maxListeners,
    listenerCount: members.length,
    members: members.map(memberSnapshot),
  };
}

function presencePayload(room) {
  return {
    type: 'presence',
    roomId: room.id,
    hostId: room.hostId,
    locked: room.locked,
    members: [...room.members.values()].map(memberSnapshot),
  };
}

function pushSystem(room, text) {
  room.messages.push({ id: nextId('sys'), type: 'system', text, ts: Date.now() });
  if (room.messages.length > 240) room.messages.splice(0, room.messages.length - 240);
}

function send(ws, payload) {
  if (ws.readyState === ws.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcast(room, payload, exclude = null) {
  for (const socket of room.sockets) {
    if (socket !== exclude) send(socket, payload);
  }
}

function error(ws, message) {
  send(ws, { type: 'error', message });
}

// ---------------------------------------------------------------------------
// Membership
// ---------------------------------------------------------------------------

function removeMember(ws, room) {
  if (!ws?.user || !room) return;
  const member = room.members.get(ws.userId);
  if (!member) return;

  room.members.delete(ws.userId);
  room.sockets.delete(ws);
  if (socketByUser.get(ws.userId) === ws) socketByUser.delete(ws.userId);
  ws.user.rooms.delete(room.id);

  for (const socket of room.sockets) {
    send(socket, { type: 'peer-left', peerId: ws.peerId });
  }

  if (member.isHost) {
    for (const m of room.members.values()) m.isHost = false;
    const next = room.members.values().next().value;
    if (next) {
      next.isHost = true;
      room.hostId = next.userId;
    }
  }

  broadcast(room, presencePayload(room));
  pushSystem(room, `${member.name} left the room`);
}

function dropMember(room, userId) {
  const member = room.members.get(userId);
  if (!member) return;
  room.members.delete(userId);
  if (member.isHost) {
    for (const m of room.members.values()) m.isHost = false;
    const next = room.members.values().next().value;
    if (next) {
      next.isHost = true;
      room.hostId = next.userId;
    }
  }
  broadcast(room, presencePayload(room));
  pushSystem(room, `${member.name} was removed from the room`);
}

function joinRoom(ws, roomId, profile) {
  const room = rooms.get(roomId);
  if (!room) {
    error(ws, 'That room no longer exists.');
    return;
  }

  if (!ws.user) ws.user = { userId: profile.userId, name: profile.name, color: profile.color, rooms: new Set() };
  ws.userId = profile.userId;
  ws.user.userId = profile.userId;
  ws.user.name = profile.name;
  ws.user.color = profile.color;

  // A browser session belongs to one room at a time.
  for (const id of [...ws.user.rooms]) {
    if (id !== roomId) {
      const other = rooms.get(id);
      if (other) removeMember(ws, other);
    }
  }

  if (room.locked && !room.members.has(ws.userId)) {
    error(ws, 'This room is locked. Ask the host for an invite.');
    return;
  }
  if (room.members.size >= room.maxListeners && !room.members.has(ws.userId)) {
    error(ws, 'This room is full right now.');
    return;
  }

  ensureUser(ws.userId);
  const existing = room.members.get(ws.userId);
  if (existing) {
    existing.name = profile.name;
    existing.color = profile.color;
  } else {
    room.members.set(ws.userId, {
      userId: ws.userId,
      name: profile.name,
      color: profile.color,
      isHost: room.hostId === ws.userId,
      isBot: false,
      muted: false,
      hand: false,
      camera: false,
    });
    users.get(ws.userId).roomsJoined += 1;
    pushSystem(room, `${profile.name} joined the room`);
  }

  room.sockets.add(ws);
  ws.user.rooms.add(roomId);
  socketByUser.set(ws.userId, ws);

  const peers = [];
  for (const socket of room.sockets) {
    if (socket !== ws) {
      peers.push({
        peerId: socket.peerId,
        userId: socket.userId,
        name: socket.user.name,
        color: socket.user.color,
      });
    }
  }

  send(ws, {
    type: 'joined',
    room: roomSnapshot(room),
    peers,
    localPeerId: ws.peerId,
    messages: room.messages.slice(-60),
    coins: users.get(ws.userId).coins,
    role: room.hostId === ws.userId ? 'host' : 'member',
  });

  broadcast(room, presencePayload(room));
  for (const socket of room.sockets) {
    if (socket !== ws) {
      send(socket, {
        type: 'peer-joined',
        peer: { peerId: ws.peerId, userId: ws.userId, name: ws.user.name, color: ws.user.color },
      });
    }
  }
}

// ---------------------------------------------------------------------------
// Room actions
// ---------------------------------------------------------------------------

function currentRoom(ws) {
  for (const id of ws.user?.rooms ?? []) {
    const room = rooms.get(id);
    if (room) return room;
  }
  return null;
}

function handleChat(ws, text) {
  const room = currentRoom(ws);
  if (!room) return;
  const body = String(text ?? '').trim();
  if (!body || body.length > 500) return;
  const now = Date.now();
  if (now - (ws.lastChatAt ?? 0) < 180) return;
  ws.lastChatAt = now;
  const message = {
    id: nextId('msg'),
    type: 'chat',
    userId: ws.userId,
    name: ws.user.name,
    color: ws.user.color,
    text: body,
    ts: now,
  };
  room.messages.push(message);
  if (room.messages.length > 240) room.messages.splice(0, room.messages.length - 240);
  broadcast(room, { type: 'chat', message });
}

function handleGift(ws, giftId) {
  const room = currentRoom(ws);
  const gift = GIFTS.find((g) => g.id === giftId);
  if (!room || !gift) return;
  const user = users.get(ws.userId);
  if (user.coins < gift.cost) {
    error(ws, 'Not enough coins for that gift.');
    return;
  }

  user.coins -= gift.cost;
  const balances = { [ws.userId]: user.coins };
  for (const member of room.members.values()) {
    if (member.userId === ws.userId) continue;
    const recipient = ensureUser(member.userId);
    recipient.coins += 3;
    recipient.giftsReceived += 1;
    balances[member.userId] = recipient.coins;
  }

  const payload = {
    id: nextId('gift'),
    type: 'gift',
    emoji: gift.emoji,
    giftName: gift.name,
    cost: gift.cost,
    from: { userId: ws.userId, name: ws.user.name, color: ws.user.color },
    ts: Date.now(),
  };
  room.messages.push(payload);
  broadcast(room, { type: 'gift', gift: payload });
  broadcast(room, { type: 'coins', balances });
}

function handleReaction(ws, emoji) {
  const room = currentRoom(ws);
  if (!room) return;
  const safe = String(emoji ?? '').slice(0, 4);
  if (!safe) return;
  broadcast(room, {
    type: 'reaction',
    emoji: safe,
    userId: ws.userId,
    name: ws.user.name,
    ts: Date.now(),
  });
}

function handlePresenceAction(ws, key, value) {
  const room = currentRoom(ws);
  const member = room?.members.get(ws.userId);
  if (!room || !member) return;
  member[key] = Boolean(value);
  broadcast(room, presencePayload(room));
}

function handleHostAction(ws, action, targetUserId) {
  const room = currentRoom(ws);
  if (!room) return;
  if (room.hostId !== ws.userId) {
    error(ws, 'Only the host can do that.');
    return;
  }
  if (action === 'mute-all') {
    for (const member of room.members.values()) {
      if (!member.isHost) member.muted = true;
    }
    broadcast(room, presencePayload(room));
  } else if (action === 'lock') {
    room.locked = true;
    broadcast(room, presencePayload(room));
  } else if (action === 'unlock') {
    room.locked = false;
    broadcast(room, presencePayload(room));
  } else if (action === 'kick' && targetUserId && targetUserId !== ws.userId) {
    const targetSocket = socketByUser.get(targetUserId);
    if (targetSocket) {
      send(targetSocket, { type: 'kicked', message: 'The host removed you from this room.' });
      removeMember(targetSocket, room);
      targetSocket.close();
    } else dropMember(room, targetUserId);
  }
}

function handleProfile(ws, profile) {
  const user = ensureUser(ws.userId);
  const room = currentRoom(ws);
  if (room) {
    const member = room.members.get(ws.userId);
    if (member) {
      member.name = profile.name;
      member.color = profile.color;
    }
    broadcast(room, presencePayload(room));
  }
  ws.user.name = profile.name;
  ws.user.color = profile.color;
}

// ---------------------------------------------------------------------------
// HTTP API
// ---------------------------------------------------------------------------

app.get('/api/health', (_req, res) => {
  let listeners = 0;
  for (const room of rooms.values()) listeners += room.members.size;
  res.json({ ok: true, rooms: rooms.size, listeners });
});

app.get('/api/tags', (_req, res) => {
  res.json(TAGS);
});

app.get('/api/rooms', (_req, res) => {
  const list = [...rooms.values()].map(roomSnapshot);
  res.json(list);
});

app.post('/api/rooms', (req, res) => {
  const name = String(req.body?.name ?? '').trim().slice(0, 40);
  const description = String(req.body?.description ?? '').trim().slice(0, 140);
  const tag = TAGS.some((t) => t.id === req.body?.tag) ? req.body.tag : 'just-chat';
  if (name.length < 2) {
    res.status(400).json({ error: 'Give your room a name (2–40 characters).' });
    return;
  }
  const userId = String(req.body?.userId ?? '').trim();
  if (!userId) {
    res.status(400).json({ error: 'Missing user id.' });
    return;
  }
  ensureUser(userId);
  const id = `room-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const room = {
    id,
    name,
    tag,
    description,
    hostId: userId,
    createdAt: Date.now(),
    locked: false,
    maxListeners: MAX_LISTENERS,
    members: new Map([
      [userId, { userId, name: 'You', color: '#C8FF4D', isHost: true, isBot: false, muted: false, hand: false, camera: false }],
    ]),
    sockets: new Set(),
    messages: [],
  };
  rooms.set(id, room);
  pushSystem(room, 'You created the room');
  res.status(201).json(roomSnapshot(room));
});

// ---------------------------------------------------------------------------
// WebSocket
// ---------------------------------------------------------------------------

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

function connectionHandler(ws) {
  ws.isAlive = true;
  const peerId = `p${++peerSeq}`;
  ws.peerId = peerId;
  ws.user = null;
  socketsById.set(peerId, ws);

  ws.on('pong', () => {
    ws.isAlive = true;
  });

  ws.on('message', (raw) => {
    let message;
    try {
      message = JSON.parse(raw.toString());
    } catch {
      return;
    }
    try {
      switch (message.type) {
        case 'join':
          if (message.profile) joinRoom(ws, message.roomId, message.profile);
          break;
        case 'leave':
          for (const id of [...(ws.user?.rooms ?? [])]) {
            const room = rooms.get(id);
            if (room) removeMember(ws, room);
          }
          break;
        case 'signal':
          if (message.to) {
            const target = socketsById.get(message.to);
            if (target && target !== ws) send(target, { type: 'signal', from: peerId, data: message.data });
          }
          break;
        case 'chat':
          handleChat(ws, message.text);
          break;
        case 'gift':
          handleGift(ws, message.giftId);
          break;
        case 'reaction':
          handleReaction(ws, message.emoji);
          break;
        case 'mute':
          handlePresenceAction(ws, 'muted', message.muted);
          break;
        case 'hand':
          handlePresenceAction(ws, 'hand', message.raised);
          break;
        case 'camera':
          handlePresenceAction(ws, 'camera', message.on);
          break;
        case 'host-action':
          handleHostAction(ws, message.action, message.userId);
          break;
        case 'profile':
          if (message.profile) handleProfile(ws, message.profile);
          break;
      }
    } catch (err) {
      console.error('WebSocket handler error:', err);
    }
  });

  ws.on('close', () => {
    socketsById.delete(peerId);
    for (const id of [...(ws.user?.rooms ?? [])]) {
      const room = rooms.get(id);
      if (room) removeMember(ws, room);
    }
    if (socketByUser.get(ws.userId) === ws) socketByUser.delete(ws.userId);
  });

  ws.on('error', () => {
    ws.terminate?.();
  });
}

wss.on('connection', connectionHandler);

const heartbeat = setInterval(() => {
  for (const ws of wss.clients) {
    if (ws.isAlive === false) {
      ws.terminate();
      continue;
    }
    ws.isAlive = false;
    ws.ping();
  }
}, 30_000);
wss.on('close', () => clearInterval(heartbeat));

// ---------------------------------------------------------------------------
// Static frontend (production)
// ---------------------------------------------------------------------------

if (fs.existsSync(path.join(DIST_DIR, 'index.html'))) {
  app.use(express.static(DIST_DIR));
  app.get('*', (_req, res) => res.sendFile(path.join(DIST_DIR, 'index.html')));
}

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Huddle server listening on http://0.0.0.0:${PORT}`);
});
