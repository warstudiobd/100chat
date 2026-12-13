// Admin accounts and bearer tokens. Passwords are hashed with scrypt; tokens
// are opaque random strings kept in memory (restarting the server signs
// every admin out, which is acceptable for a single-process demo).

import crypto from 'node:crypto';

export const ROLES = ['super', 'agency', 'seller', 'office'];
export const ROLE_LABELS = {
  super: 'Super admin',
  agency: 'Agency manager',
  seller: 'Coin seller',
  office: 'Office manager',
};
export const ORG_TYPES = ['agency', 'seller', 'office'];

const users = new Map(); // id -> user record
const tokens = new Map(); // token -> { userId, issuedAt }

const SCRYPT_KEYLEN = 64;
const TOKEN_BYTES = 32;

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, SCRYPT_KEYLEN);
  return `scrypt$${salt}$${derived.toString('hex')}`;
}

export function verifyPassword(password, stored) {
  if (typeof stored !== 'string' || !stored.startsWith('scrypt$')) return false;
  const [, salt, hex] = stored.split('$');
  if (!salt || !hex) return false;
  const expected = Buffer.from(hex, 'hex');
  const derived = crypto.scryptSync(String(password), salt, expected.length);
  return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
}

export function seedSuperAdmin({ email, password, name }) {
  if (users.size > 0) return null;
  const id = `admin-${crypto.randomBytes(6).toString('hex')}`;
  const user = {
    id,
    email: email.toLowerCase(),
    name: name || 'Super admin',
    role: 'super',
    orgId: null,
    orgType: null,
    passwordHash: hashPassword(password),
    createdAt: Date.now(),
  };
  users.set(id, user);
  return user;
}

export function createUser({ email, name, role, password, orgId = null, orgType = null }) {
  const normalizedEmail = String(email ?? '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    return { error: 'Enter a valid email address.' };
  }
  if (listUsers().some((existing) => existing.email === normalizedEmail)) {
    return { error: 'An account with that email already exists.' };
  }
  if (!ROLES.includes(role)) return { error: 'Unknown role.' };
  if (role !== 'super' && !orgId) return { error: 'Pick an organization for this account.' };
  if (!password || String(password).length < 6) {
    return { error: 'Passwords need at least 6 characters.' };
  }
  const id = `user-${crypto.randomBytes(6).toString('hex')}`;
  const user = {
    id,
    email: normalizedEmail,
    name: String(name ?? '').trim().slice(0, 40) || normalizedEmail.split('@')[0],
    role,
    orgId,
    orgType: role === 'super' ? null : orgType,
    passwordHash: hashPassword(password),
    createdAt: Date.now(),
  };
  users.set(id, user);
  return { user };
}

export function findUser(id) {
  return users.get(id) ?? null;
}

export function listUsers() {
  return [...users.values()];
}

export function emailKey(email) {
  return String(email ?? '').trim().toLowerCase();
}

export function updateUser(id, patch) {
  const user = users.get(id);
  if (!user) return { error: 'Account not found.' };
  const allowed = ['name', 'role', 'orgId', 'orgType'];
  for (const key of allowed) {
    if (patch[key] !== undefined) user[key] = patch[key];
  }
  if (user.role !== 'super') {
    user.orgId = user.orgId ?? null;
    user.orgType = user.orgType ?? null;
  } else {
    user.orgId = null;
    user.orgType = null;
  }
  return { user };
}

export function deleteUser(id) {
  const user = users.get(id);
  if (!user) return false;
  if (user.role === 'super') return false; // never remove the last super admin
  users.delete(id);
  for (const [token, record] of tokens) {
    if (record.userId === id) tokens.delete(token);
  }
  return true;
}

export function issueToken(userId) {
  const user = users.get(userId);
  if (!user) return null;
  const token = crypto.randomBytes(TOKEN_BYTES).toString('hex');
  tokens.set(token, { userId, issuedAt: Date.now() });
  return { token, user: publicUser(user) };
}

export function authenticate(token) {
  if (!token) return null;
  const record = tokens.get(token);
  if (!record) return null;
  const user = users.get(record.userId);
  if (!user) {
    tokens.delete(token);
    return null;
  }
  return { user, record };
}

export function revokeToken(token) {
  return tokens.delete(token);
}

export function publicUser(user) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    roleLabel: ROLE_LABELS[user.role] ?? user.role,
    orgId: user.orgId,
    orgType: user.orgType,
    createdAt: user.createdAt,
  };
}

export function canAccessSection(role, section) {
  return role === 'super';
}
