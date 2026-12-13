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
import {
  CONFIG,
  CONFIG_SECTIONS,
  addConfigItem,
  configSnapshot,
  configValidation,
  deleteConfigItem,
  findConfigItem,
  listConfig,
  normaliseConfigItem,
  replaceConfigItem,
} from './config.js';
import {
  ROLE_LABELS,
  ROLES,
  authenticate,
  createUser,
  deleteUser,
  issueToken,
  listUsers,
  publicUser,
  revokeToken,
  seedSuperAdmin,
  updateUser,
  verifyPassword,
} from './accounts.js';
import {
  createOrganization,
  deleteOrganization,
  listOrganizations,
  updateOrganization,
} from './organizations.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 4000);
const DIST_DIR = path.join(__dirname, '..', 'dist');

// A single-process demo ships with one super admin; override the seed with
// ADMIN_EMAIL / ADMIN_PASSWORD (and restart) to change it.
seedSuperAdmin({
  email: process.env.ADMIN_EMAIL ?? 'admin@lol.chat',
  password: process.env.ADMIN_PASSWORD ?? 'admin1234',
  name: 'Lol Admin',
});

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
    users.set(userId, { coins: STARTING_COINS, giftsReceived: 0, roomsJoined: 0, tierId: 'normal' });
  }
  return users.get(userId);
}

function seedRooms() {
  for (const seed of SEED_ROOMS) {
    const members = new Map();
    for (const m of seed.members) {
      members.set(m.userId, { ...m, isHost: m.userId === seed.hostId, isBot: true, muted: false, hand: false, camera: false, tierId: 'normal' });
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
    tierId: users.get(ws.userId).tierId ?? 'normal',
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
  res.json(
    CONFIG.categories.map((category) => ({
      id: category.id,
      label: category.name,
      color: category.color,
      icon: category.icon,
      description: category.description,
      subcategories: category.subcategories,
    })),
  );
});

app.get('/api/rooms', (_req, res) => {
  const list = [...rooms.values()].map(roomSnapshot);
  res.json(list);
});

app.post('/api/rooms', (req, res) => {
  const name = String(req.body?.name ?? '').trim().slice(0, 40);
  const description = String(req.body?.description ?? '').trim().slice(0, 140);
  if (CONFIG.categories.length === 0) {
    res.status(400).json({ error: 'No room categories are configured.' });
    return;
  }
  const category = CONFIG.categories.find((item) => item.id === req.body?.tag) ?? CONFIG.categories[0];
  const tag = category.id;
  const subcategory = String(req.body?.subcategory ?? '').trim();
  if (subcategory && !(category?.subcategories ?? []).some((sub) => sub.id === subcategory)) {
    res.status(400).json({ error: 'Pick a subcategory that belongs to this category.' });
    return;
  }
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
    subcategory: subcategory || null,
    description,
    hostId: userId,
    createdAt: Date.now(),
    locked: false,
    maxListeners: MAX_LISTENERS,
    members: new Map([
      [userId, { userId, name: 'You', color: '#C8FF4D', isHost: true, isBot: false, muted: false, hand: false, camera: false, tierId: 'normal' }],
    ]),
    sockets: new Set(),
    messages: [],
  };
  rooms.set(id, room);
  pushSystem(room, 'You created the room');
  res.status(201).json(roomSnapshot(room));
});

// ---------------------------------------------------------------------------
// Auth + admin API
// ---------------------------------------------------------------------------

function authFromRequest(req) {
  const header = req.get('authorization') ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  const record = authenticate(token);
  return record ? record.user : null;
}

function requireAdmin(req) {
  const user = authFromRequest(req);
  if (!user || !ROLES.includes(user.role)) return null;
  return user;
}

function requireSuper(req) {
  const user = authFromRequest(req);
  if (!user || user.role !== 'super') return null;
  return user;
}

function sendUnauthorized(res) {
  res.status(401).json({ error: 'Sign in as an administrator to continue.' });
}

function sendForbidden(res) {
  res.status(403).json({ error: 'This action needs super-admin access.' });
}

function resolveOrgType(orgId) {
  if (!orgId) return null;
  for (const type of ['agency', 'seller', 'office']) {
    if (listOrganizations(type).some((org) => org.id === orgId)) return type;
  }
  return null;
}

app.post('/api/auth/login', (req, res) => {
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const password = String(req.body?.password ?? '');
  const user = listUsers().find((candidate) => candidate.email === email);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    res.status(401).json({ error: 'Those credentials do not match.' });
    return;
  }
  const issued = issueToken(user.id);
  res.json({ token: issued.token, user: issued.user });
});

app.get('/api/auth/me', (req, res) => {
  const user = authFromRequest(req);
  if (!user) return sendUnauthorized(res);
  res.json({ user: publicUser(user) });
});

app.post('/api/auth/logout', (req, res) => {
  const header = req.get('authorization') ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (token) revokeToken(token);
  res.json({ ok: true });
});

// The public catalogue drives tabs, categories, the gift shop, tiers and
// effects on the client.
app.get('/api/config', (_req, res) => {
  res.json(configSnapshot());
});

app.get('/api/admin/overview', (req, res) => {
  const admin = requireAdmin(req);
  if (!admin) return sendUnauthorized(res);
  const users = listUsers();
  res.json({
    user: publicUser(admin),
    counts: {
      users: users.length,
      superAdmins: users.filter((user) => user.role === 'super').length,
      agencies: listOrganizations('agency').length,
      sellers: listOrganizations('seller').length,
      offices: listOrganizations('office').length,
      rooms: rooms.size,
      categories: CONFIG.categories.length,
      gifts: CONFIG.gifts.length,
      tiers: CONFIG.tiers.length,
    },
  });
});

app.get('/api/admin/scope', (req, res) => {
  const admin = requireAdmin(req);
  if (!admin) return sendUnauthorized(res);
  const org = admin.orgId ? listOrganizations(admin.orgType).find((item) => item.id === admin.orgId) ?? null : null;
  const members = admin.orgType === 'agency' && admin.orgId
    ? listUsers().filter((user) => user.orgId === admin.orgId).map(publicUser)
    : [];
  res.json({ user: publicUser(admin), org, members });
});

// ---------------------------------------------------------------------------
// Admin: accounts and organizations
// ---------------------------------------------------------------------------

app.get('/api/admin/users', (req, res) => {
  const admin = requireAdmin(req);
  if (!admin) return sendUnauthorized(res);
  res.json(listUsers().map(publicUser));
});

app.post('/api/admin/users', (req, res) => {
  const admin = requireAdmin(req);
  if (!admin) return sendUnauthorized(res);
  const orgId = req.body?.orgId ? String(req.body.orgId) : null;
  const orgType = req.body?.orgType || resolveOrgType(orgId);
  const created = createUser({
    email: req.body?.email,
    name: req.body?.name,
    role: req.body?.role ?? 'agency',
    password: req.body?.password,
    orgId,
    orgType,
  });
  if (created.error) return res.status(400).json({ error: created.error });
  res.status(201).json({ user: publicUser(created.user) });
});

app.patch('/api/admin/users/:id', (req, res) => {
  const admin = requireAdmin(req);
  if (!admin) return sendUnauthorized(res);
  const patch = { ...req.body };
  if (patch.role !== undefined && !ROLES.includes(patch.role)) {
    return res.status(400).json({ error: 'Unknown role.' });
  }
  if (patch.orgId !== undefined && patch.orgId) {
    const orgType = resolveOrgType(patch.orgId);
    if (!orgType) return res.status(400).json({ error: 'Organization not found.' });
    patch.orgType = orgType;
  }
  const updated = updateUser(req.params.id, patch);
  if (updated.error) return res.status(404).json({ error: updated.error });
  res.json({ user: publicUser(updated.user) });
});

app.delete('/api/admin/users/:id', (req, res) => {
  const admin = requireAdmin(req);
  if (!admin) return sendUnauthorized(res);
  if (req.params.id === admin.id) {
    return res.status(400).json({ error: 'You cannot remove your own account.' });
  }
  const removed = deleteUser(req.params.id);
  if (!removed) return res.status(404).json({ error: 'Account not found.' });
  res.json({ ok: true });
});

app.get('/api/admin/organizations', (req, res) => {
  const admin = requireAdmin(req);
  if (!admin) return sendUnauthorized(res);
  res.json(
    ['agency', 'seller', 'office'].map((type) => ({
      type,
      items: listOrganizations(type),
    })),
  );
});

app.post('/api/admin/organizations', (req, res) => {
  const admin = requireAdmin(req);
  if (!admin) return sendUnauthorized(res);
  const type = String(req.body?.type ?? '');
  const created = createOrganization(type, req.body);
  if (created.error) return res.status(400).json({ error: created.error });
  res.status(201).json(created.org);
});

app.get('/api/admin/organizations/:type', (req, res) => {
  const admin = requireAdmin(req);
  if (!admin) return sendUnauthorized(res);
  res.json(listOrganizations(req.params.type));
});

app.get('/api/admin/organizations/:type/:id', (req, res) => {
  const admin = requireAdmin(req);
  if (!admin) return sendUnauthorized(res);
  const org = listOrganizations(req.params.type).find((item) => item.id === req.params.id);
  if (!org) return res.status(404).json({ error: 'Organization not found.' });
  res.json(org);
});

app.patch('/api/admin/organizations/:type/:id', (req, res) => {
  const admin = requireAdmin(req);
  if (!admin) return sendUnauthorized(res);
  const updated = updateOrganization(req.params.type, req.params.id, req.body);
  if (updated.error) return res.status(404).json({ error: updated.error });
  res.json(updated.org);
});

app.delete('/api/admin/organizations/:type/:id', (req, res) => {
  const admin = requireAdmin(req);
  if (!admin) return sendUnauthorized(res);
  if (!deleteOrganization(req.params.type, req.params.id)) {
    return res.status(404).json({ error: 'Organization not found.' });
  }
  res.json({ ok: true });
});

// ---------------------------------------------------------------------------
// Admin: room members and tiers
// ---------------------------------------------------------------------------

app.get('/api/admin/members', (req, res) => {
  const admin = requireAdmin(req);
  if (!admin) return sendUnauthorized(res);
  res.json(
    [...users.entries()].map(([userId, record]) => ({
      userId,
      coins: record.coins,
      giftsReceived: record.giftsReceived,
      roomsJoined: record.roomsJoined,
      tierId: record.tierId ?? 'normal',
    })),
  );
});

app.patch('/api/admin/members/:userId', (req, res) => {
  const admin = requireAdmin(req);
  if (!admin) return sendUnauthorized(res);
  const record = users.get(req.params.userId);
  if (!record) return res.status(404).json({ error: 'Member not found.' });
  const tierId = String(req.body?.tierId ?? '');
  if (!CONFIG.tiers.some((tier) => tier.id === tierId)) {
    return res.status(400).json({ error: 'Pick a tier that exists.' });
  }
  record.tierId = tierId;
  for (const room of rooms.values()) {
    const member = room.members.get(req.params.userId);
    if (member) {
      member.tierId = tierId;
      broadcast(room, presencePayload(room));
    }
  }
  res.json({ ok: true, tierId });
});

// ---------------------------------------------------------------------------
// Admin: configurable catalogue
// ---------------------------------------------------------------------------

for (const section of CONFIG_SECTIONS) {
  app.get(`/api/admin/${section}`, (req, res) => {
    const admin = requireSuper(req);
    if (!admin) return authFromRequest(req) ? sendForbidden(res) : sendUnauthorized(res);
    res.json(listConfig(section));
  });

  app.post(`/api/admin/${section}`, (req, res) => {
    const admin = requireSuper(req);
    if (!admin) return authFromRequest(req) ? sendForbidden(res) : sendUnauthorized(res);
    const result = configValidation(section, req.body);
    if (result.error) return res.status(400).json({ error: result.error });
    if (section === 'gifts' && !listConfig('giftCategories').some((item) => item.id === result.item.category)) {
      return res.status(400).json({ error: 'Pick a gift category that exists.' });
    }
    if (section === 'categories') {
      const ids = result.item.subcategories.map((sub) => sub.id);
      if (new Set(ids).size !== ids.length) return res.status(400).json({ error: 'Subcategory ids must be unique.' });
    }
    addConfigItem(section, result.item);
    res.status(201).json(result.item);
  });

  app.put(`/api/admin/${section}/:id`, (req, res) => {
    const admin = requireSuper(req);
    if (!admin) return authFromRequest(req) ? sendForbidden(res) : sendUnauthorized(res);
    const existing = findConfigItem(section, req.params.id);
    if (!existing) return res.status(404).json({ error: 'Item not found.' });
    const merged = { ...existing, ...(req.body ?? {}), id: existing.id };
    const result = normaliseConfigItem(section, merged);
    if (result.error) return res.status(400).json({ error: result.error });
    if (section === 'gifts' && !listConfig('giftCategories').some((item) => item.id === result.item.category)) {
      return res.status(400).json({ error: 'Pick a gift category that exists.' });
    }
    if (section === 'categories') {
      const ids = result.item.subcategories.map((sub) => sub.id);
      if (new Set(ids).size !== ids.length) return res.status(400).json({ error: 'Subcategory ids must be unique.' });
    }
    Object.assign(existing, result.item);
    res.json(existing);
  });

  app.delete(`/api/admin/${section}/:id`, (req, res) => {
    const admin = requireSuper(req);
    if (!admin) return authFromRequest(req) ? sendForbidden(res) : sendUnauthorized(res);
    if (!deleteConfigItem(section, req.params.id)) {
      return res.status(404).json({ error: 'Item not found.' });
    }
    res.json({ ok: true });
  });
}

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
