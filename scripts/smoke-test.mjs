// End-to-end smoke test for the HTTP API and WebSocket signaling server.
// Run with: npm test (the server must be listening on :4000).
import assert from 'node:assert/strict';
import WebSocket from 'ws';

const BASE = process.env.API_BASE ?? 'http://127.0.0.1:4000';
const WS_URL = process.env.WS_URL ?? 'ws://127.0.0.1:4000/ws';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Fresh user ids per run keep the coin assertions deterministic: the server
// keeps balances in memory, so reusing ids would accumulate gifts across runs.
const RUN = Date.now().toString(36);
const USER_A = `smoke-user-${RUN}`;
const USER_B = `smoke-user-2-${RUN}`;
const USER_C = `smoke-user-3-${RUN}`;
const clients = [];

function createClient(name) {
  const ws = new WebSocket(WS_URL);
  const client = {
    name,
    ws,
    messages: [],
    waiters: [],
    peerId: null,
    async open() {
      await new Promise((resolve, reject) => {
        ws.once('open', resolve);
        ws.once('error', reject);
      });
    },
    onMessage(handler) {
      ws.on('message', (raw) => {
        const message = JSON.parse(raw.toString());
        client.messages.push(message);
        for (const waiter of [...client.waiters]) {
          if (waiter.predicate(message)) {
            client.waiters.splice(client.waiters.indexOf(waiter), 1);
            waiter.resolve(message);
          }
        }
        if (handler) handler(message);
      });
    },
    waitFor(predicate, timeout = 3000) {
      const existing = client.messages.find(predicate);
      if (existing) return Promise.resolve(existing);
      return new Promise((resolve, reject) => {
        const waiter = { predicate, resolve };
        client.waiters.push(waiter);
        setTimeout(() => {
          client.waiters.splice(client.waiters.indexOf(waiter), 1);
          reject(new Error(`${name}: timed out waiting for message`));
        }, timeout);
      });
    },
    send(message) {
      ws.send(JSON.stringify(message));
    },
    close() {
      ws.close();
    },
  };
  clients.push(client);
  return client;
}

async function join(client, roomId, profile) {
  client.send({ type: 'join', roomId, profile });
  const message = await client.waitFor((m) => m.type === 'joined');
  client.peerId = message.localPeerId;
  return message;
}

async function main() {
  // HTTP surface
  const health = await fetch(`${BASE}/api/health`).then((r) => r.json());
  assert.equal(health.ok, true);
  assert.ok(health.rooms > 0);

  const rooms = await fetch(`${BASE}/api/rooms`).then((r) => r.json());
  assert.ok(Array.isArray(rooms) && rooms.length > 0);

  // Admin catalogue API: sign-in, CRUD, and restoration of the seed list.
  const login = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@lol.chat', password: 'admin1234' }),
  }).then((r) => r.json());
  assert.ok(login.token, 'admin login should return a token');
  const authHeaders = { Authorization: `Bearer ${login.token}`, 'Content-Type': 'application/json' };
  const config = await fetch(`${BASE}/api/config`).then((r) => r.json());
  assert.ok(Array.isArray(config.tabs) && config.tabs.length > 0);
  assert.ok(Array.isArray(config.categories) && config.categories.length > 0);
  assert.ok(Array.isArray(config.gifts) && config.gifts.length > 0);
  const createdTab = await fetch(`${BASE}/api/admin/tabs`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ id: 'smoke-tab', label: 'Smoke', icon: 'chat', enabled: true }),
  }).then((r) => r.json());
  assert.equal(createdTab.id, 'smoke-tab');
  const withTab = await fetch(`${BASE}/api/config`).then((r) => r.json());
  assert.ok(withTab.tabs.some((tab) => tab.id === 'smoke-tab'));
  await fetch(`${BASE}/api/admin/tabs/smoke-tab`, { method: 'DELETE', headers: authHeaders });
  const restored = await fetch(`${BASE}/api/config`).then((r) => r.json());
  assert.ok(!restored.tabs.some((tab) => tab.id === 'smoke-tab'));
  assert.equal((await fetch(`${BASE}/api/admin/tabs`)).status, 401);
  assert.equal((await fetch(`${BASE}/api/admin/tabs`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })).status, 401);

  const created = await fetch(`${BASE}/api/rooms`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Smoke Test Room',
      tag: 'just-chat',
      description: 'A temporary room used to verify the signaling stack.',
      userId: USER_A,
    }),
  }).then((r) => r.json());
  assert.equal(created.listenerCount, 1);
  const roomId = created.id;

  // First participant hosts the room.
  const a = createClient('A');
  await a.open();
  a.onMessage();
  const joinedA = await join(a, roomId, { userId: USER_A, name: 'Smoke Host', color: '#C8FF4D' });
  assert.equal(joinedA.role, 'host');
  assert.equal(joinedA.peers.length, 0);
  assert.equal(joinedA.room.listenerCount, 1);

  // Second participant joins; both should discover each other.
  const b = createClient('B');
  await b.open();
  b.onMessage();
  const joinedB = await join(b, roomId, { userId: USER_B, name: 'Smoke Guest', color: '#8B6CFF' });
  assert.equal(joinedB.peers.length, 1);
  assert.equal(joinedB.room.listenerCount, 2);

  const peerJoined = await a.waitFor((m) => m.type === 'peer-joined');
  assert.equal(peerJoined.peer.userId, USER_B);
  const presenceB = await b.waitFor((m) => m.type === 'presence');
  assert.equal(presenceB.members.length, 2);

  // Presence flags (mute / hand / camera) stay in sync for everyone.
  a.send({ type: 'mute', muted: true });
  const mutedPresence = await a.waitFor(
    (m) => m.type === 'presence' && m.members.some((member) => member.userId === USER_A && member.muted === true),
  );
  assert.equal(mutedPresence.members.find((member) => member.userId === USER_A).muted, true);
  a.send({ type: 'mute', muted: false });
  await a.waitFor(
    (m) => m.type === 'presence' && m.members.some((member) => member.userId === USER_A && member.muted === false),
  );

  a.send({ type: 'hand', raised: true });
  const raisedHand = await a.waitFor(
    (m) => m.type === 'presence' && m.members.some((member) => member.userId === USER_A && member.hand === true),
  );
  assert.equal(raisedHand.members.find((member) => member.userId === USER_A).hand, true);
  a.send({ type: 'hand', raised: false });

  a.send({ type: 'camera', on: true });
  const cameraOn = await a.waitFor(
    (m) => m.type === 'presence' && m.members.some((member) => member.userId === USER_A && member.camera === true),
  );
  assert.equal(cameraOn.members.find((member) => member.userId === USER_A).camera, true);
  a.send({ type: 'camera', on: false });

  // Chat delivery
  a.send({ type: 'chat', text: 'hello from the smoke test' });
  const chatB = await b.waitFor((m) => m.type === 'chat');
  assert.equal(chatB.message.text, 'hello from the smoke test');
  assert.equal(chatB.message.name, 'Smoke Host');

  // Gift economy
  b.send({ type: 'gift', giftId: 'rose' });
  const giftA = await a.waitFor((m) => m.type === 'gift');
  const giftB = await b.waitFor((m) => m.type === 'gift');
  assert.equal(giftA.gift.emoji, '🌹');
  assert.equal(giftB.gift.from.name, 'Smoke Guest');
  const coinsB = await b.waitFor((m) => m.type === 'coins');
  const coinsA = await a.waitFor((m) => m.type === 'coins');
  assert.equal(coinsB.balances[USER_B], 110);
  assert.equal(coinsA.balances[USER_A], 123);

  // Signaling relay
  b.send({ type: 'signal', to: a.peerId, data: { type: 'ice', candidate: { candidate: 'candidate:test' } } });
  const signalA = await a.waitFor((m) => m.type === 'signal');
  assert.equal(signalA.from, b.peerId);

  // Host controls
  a.send({ type: 'host-action', action: 'lock' });
  const locked = await b.waitFor((m) => m.type === 'presence' && m.locked === true);
  assert.equal(locked.locked, true);

  // Host moderation: mute-all reaches every non-host member.
  a.send({ type: 'host-action', action: 'mute-all' });
  const mutedAll = await b.waitFor(
    (m) => m.type === 'presence' && m.members.some((member) => member.userId === USER_B && member.muted === true),
  );
  assert.equal(mutedAll.members.find((member) => member.userId === USER_A).muted, false);
  b.send({ type: 'mute', muted: false });

  const c = createClient('C');
  await c.open();
  c.onMessage();
  c.send({ type: 'join', roomId, profile: { userId: USER_C, name: 'Smoke Locked', color: '#5EE7FF' } });
  const cError = await c.waitFor((m) => m.type === 'error');
  assert.match(cError.message, /locked/i);
  c.close();

  // Host moderation: kicking a member notifies them and drops them from the room.
  a.send({ type: 'host-action', action: 'kick', userId: USER_B });
  const kicked = await b.waitFor((m) => m.type === 'kicked');
  assert.match(kicked.message, /removed/i);
  await sleep(200);
  assert.equal(b.ws.readyState, WebSocket.CLOSED, 'kicked socket should close');
  const peerLeft = await a.waitFor((m) => m.type === 'peer-left');
  assert.equal(peerLeft.peerId, b.peerId);
  const presenceAfter = await a.waitFor((m) => m.type === 'presence' && m.members.length === 1);
  assert.equal(presenceAfter.members[0].name, 'Smoke Host');

  a.send({ type: 'leave' });
  await sleep(150);
  const roomAfter = await fetch(`${BASE}/api/rooms`).then((r) => r.json());
  const persisted = roomAfter.find((item) => item.id === roomId);
  assert.ok(persisted);
  assert.equal(persisted.listenerCount, 0);

  a.close();
  b.close();
  console.log('All smoke tests passed.');
}

main().catch((error) => {
  console.error(error);
  for (const client of clients) client.close();
  process.exit(1);
});
