// Backend-owned catalogue for every configurable surface in the app: the
// discovery tabs, room categories (with subcategories), the gift shop,
// loyalty tiers and animation effects. The frontend reads a snapshot from
// GET /api/config; super admins edit the lists through the admin API.

export const DEFAULT_TABS = [
  { id: 'all', label: 'All rooms', icon: 'all', enabled: true, order: 0 },
  { id: 'just-chat', label: 'Just Chat', icon: 'chat', enabled: true, order: 1 },
  { id: 'music', label: 'Music', icon: 'music', enabled: true, order: 2 },
  { id: 'gaming', label: 'Gaming', icon: 'gamepad', enabled: true, order: 3 },
  { id: 'study', label: 'Study', icon: 'book', enabled: true, order: 4 },
  { id: 'language', label: 'Language', icon: 'globe', enabled: true, order: 5 },
  { id: 'comedy', label: 'Comedy', icon: 'smile', enabled: true, order: 6 },
];

export const DEFAULT_CATEGORIES = [
  {
    id: 'just-chat',
    name: 'Just Chat',
    description: 'Unfiltered conversation for people who like talking.',
    icon: '💬',
    color: '#C8FF4D',
    subcategories: [
      { id: 'general', name: 'General' },
      { id: 'deep-talks', name: 'Deep talks' },
      { id: 'memes', name: 'Meme hour' },
    ],
  },
  {
    id: 'music',
    name: 'Music',
    description: 'Listening sessions, requests and low-volume jams.',
    icon: '🎧',
    color: '#8B6CFF',
    subcategories: [
      { id: 'lofi', name: 'Lo-fi' },
      { id: 'requests', name: 'Requests' },
      { id: 'vinyl', name: 'Vinyl night' },
    ],
  },
  {
    id: 'gaming',
    name: 'Gaming',
    description: 'Lobbies, co-op runs and ranked banter.',
    icon: '🎮',
    color: '#5EE7FF',
    subcategories: [
      { id: 'ranked', name: 'Ranked' },
      { id: 'coop', name: 'Co-op' },
      { id: 'retro', name: 'Retro' },
    ],
  },
  {
    id: 'study',
    name: 'Study',
    description: 'Quiet company for deep work and exam prep.',
    icon: '📚',
    color: '#FFB86B',
    subcategories: [
      { id: 'silent', name: 'Silent study' },
      { id: 'together', name: 'Study together' },
      { id: 'exam-prep', name: 'Exam prep' },
    ],
  },
  {
    id: 'language',
    name: 'Language',
    description: 'Practice out loud with learners and native speakers.',
    icon: '🌍',
    color: '#5EEAD4',
    subcategories: [
      { id: 'bengali', name: 'Bengali' },
      { id: 'english', name: 'English' },
      { id: 'other', name: 'Other languages' },
    ],
  },
  {
    id: 'comedy',
    name: 'Comedy',
    description: 'An open stage for jokes, impressions and crowd work.',
    icon: '🎤',
    color: '#FF7A9C',
    subcategories: [
      { id: 'open-mic', name: 'Open mic' },
      { id: 'jokes', name: 'Joke circle' },
      { id: 'stories', name: 'Funny stories' },
    ],
  },
];

export const DEFAULT_GIFT_CATEGORIES = [
  { id: 'cute', name: 'Cute', icon: '🌸', order: 0 },
  { id: 'fun', name: 'Party', icon: '🎉', order: 1 },
  { id: 'luxury', name: 'Luxury', icon: '💎', order: 2 },
  { id: 'legendary', name: 'Legendary', icon: '👑', order: 3 },
];

export const DEFAULT_GIFTS = [
  { id: 'rose', name: 'Rose', emoji: '🌹', cost: 10, category: 'cute', effect: 'rose', order: 0 },
  { id: 'balloon', name: 'Balloon', emoji: '🎈', cost: 5, category: 'cute', effect: 'float', order: 1 },
  { id: 'confetti', name: 'Confetti', emoji: '🎉', cost: 25, category: 'fun', effect: 'confetti', order: 2 },
  { id: 'sparkle', name: 'Sparkle', emoji: '✨', cost: 30, category: 'fun', effect: 'sparkle', order: 3 },
  { id: 'diamond', name: 'Diamond', emoji: '💎', cost: 50, category: 'luxury', effect: 'float', order: 4 },
  { id: 'champagne', name: 'Champagne', emoji: '🥂', cost: 75, category: 'luxury', effect: 'pop', order: 5 },
  { id: 'crown', name: 'Crown', emoji: '👑', cost: 100, category: 'legendary', effect: 'crown', order: 6 },
];

export const DEFAULT_TIERS = [
  {
    id: 'normal',
    name: 'Normal',
    badge: '🌱',
    color: '#9AA3B2',
    order: 0,
    price: 0,
    benefits: ['Standard room access', 'Send gifts with coins'],
  },
  {
    id: 'vip',
    name: 'VIP',
    badge: '⭐',
    color: '#FFD166',
    order: 1,
    price: 500,
    benefits: ['VIP badge and entry effect', 'Priority room entry', 'Extra 20 coins per day'],
  },
  {
    id: 'svip',
    name: 'SVIP',
    badge: '👑',
    color: '#C8FF4D',
    order: 2,
    price: 1500,
    benefits: ['Everything in VIP', 'Crown entry animation', 'Host tools highlight'],
  },
];

export const DEFAULT_EFFECTS = [
  {
    id: 'confetti',
    name: 'Confetti burst',
    type: 'burst',
    json: { colors: ['#C8FF4D', '#5EE7FF', '#FF7A9C', '#FFD166'], count: 26, duration: 1400 },
  },
  {
    id: 'sparkle',
    name: 'Sparkle trail',
    type: 'burst',
    json: { colors: ['#FFFFFF', '#C8FF4D', '#5EE7FF'], count: 16, duration: 1100 },
  },
  {
    id: 'float',
    name: 'Floating hearts',
    type: 'float',
    json: { emoji: '💖', count: 12, duration: 1800 },
  },
  {
    id: 'rose',
    name: 'Rose petals',
    type: 'float',
    json: { emoji: '🌹', count: 10, duration: 2000 },
  },
  {
    id: 'crown',
    name: 'Crown glow',
    type: 'burst',
    json: { colors: ['#C8FF4D', '#FFD166'], count: 32, duration: 1600 },
  },
  {
    id: 'pop',
    name: 'Champagne pop',
    type: 'burst',
    json: { colors: ['#FFFFFF', '#FFD166', '#5EE7FF'], count: 20, duration: 1200 },
  },
];

export const DEFAULT_ENTRY_EFFECTS = [
  {
    id: 'welcome',
    name: 'Welcome shimmer',
    type: 'glow',
    json: { color: '#C8FF4D', duration: 1200 },
  },
  {
    id: 'vip-entry',
    name: 'VIP entrance',
    type: 'burst',
    json: { colors: ['#FFD166', '#C8FF4D', '#FFFFFF'], count: 24, duration: 1500 },
  },
];

// Mutable, in-memory configuration. Restarting the server restores the
// defaults above; admins edit these lists at runtime.
export const CONFIG = {
  tabs: structuredClone(DEFAULT_TABS),
  categories: structuredClone(DEFAULT_CATEGORIES),
  giftCategories: structuredClone(DEFAULT_GIFT_CATEGORIES),
  gifts: structuredClone(DEFAULT_GIFTS),
  tiers: structuredClone(DEFAULT_TIERS),
  effects: structuredClone(DEFAULT_EFFECTS),
  entryEffects: structuredClone(DEFAULT_ENTRY_EFFECTS),
};

export const CONFIG_SECTIONS = [
  'tabs',
  'categories',
  'giftCategories',
  'gifts',
  'tiers',
  'effects',
  'entryEffects',
];

export function configSnapshot() {
  return structuredClone(CONFIG);
}

export function listConfig(section) {
  if (!CONFIG_SECTIONS.includes(section)) return [];
  return CONFIG[section];
}

export function findConfigItem(section, id) {
  if (!CONFIG_SECTIONS.includes(section) || !id) return null;
  return CONFIG[section].find((item) => item.id === id) ?? null;
}

export function replaceConfigItem(section, id, patch) {
  const item = findConfigItem(section, id);
  if (!item) return null;
  Object.assign(item, patch);
  return item;
}

export function deleteConfigItem(section, id) {
  if (!CONFIG_SECTIONS.includes(section)) return false;
  const before = CONFIG[section].length;
  CONFIG[section] = CONFIG[section].filter((item) => item.id !== id);
  return CONFIG[section].length !== before;
}

export function replaceConfigSection(section, items) {
  if (!CONFIG_SECTIONS.includes(section)) return false;
  CONFIG[section] = structuredClone(items);
  return true;
}

export function addConfigItem(section, item) {
  if (!CONFIG_SECTIONS.includes(section)) return null;
  CONFIG[section].push(structuredClone(item));
  return item;
}

/** Normalise an incoming config item and reject unusable payloads. */
export function normaliseConfigItem(section, input) {
  const item = input && typeof input === 'object' ? { ...input } : {};
  const id = String(item.id ?? '').trim().toLowerCase();
  if (!id) return { error: 'Every item needs an id.' };
  if (!/^[a-z0-9][a-z0-9._-]*$/.test(id)) {
    return { error: 'Ids may only contain lowercase letters, numbers, dots, dashes or underscores.' };
  }
  const displayName = section === 'tabs' ? item.label : item.name;
  if (typeof displayName !== 'string' || !displayName.trim()) {
    return { error: 'A display name is required.' };
  }
  item.id = id;
  if (section === 'tabs') {
    item.label = displayName.trim().slice(0, 60);
  } else {
    item.name = displayName.trim().slice(0, 60);
  }
  for (const key of ['label', 'emoji', 'icon', 'badge', 'color', 'description', 'type', 'effect']) {
    if (typeof item[key] === 'string') item[key] = item[key].trim().slice(0, 80);
  }
  if (section === 'gifts') {
    const cost = Number(item.cost);
    if (!Number.isFinite(cost) || cost < 0) return { error: 'Gift cost must be a positive number.' };
    item.cost = Math.round(cost);
    if (typeof item.category !== 'string' || !item.category) return { error: 'Pick a gift category.' };
  }
  if (section === 'tiers') {
    const order = Number(item.order);
    if (!Number.isFinite(order)) item.order = 0;
    item.order = Math.round(order);
    const price = Number(item.price);
    if (!Number.isFinite(price) || price < 0) item.price = 0;
    item.price = Math.round(price);
  }
  if (Array.isArray(item.subcategories)) {
    item.subcategories = item.subcategories
      .filter((sub) => sub && typeof sub.name === 'string' && sub.name.trim())
      .map((sub, index) => ({
        id: String(sub.id ?? `sub-${index + 1}`).trim().toLowerCase(),
        name: sub.name.trim().slice(0, 40),
      }));
  }
  if (Array.isArray(item.benefits)) {
    item.benefits = item.benefits
      .filter((benefit) => typeof benefit === 'string' && benefit.trim())
      .map((benefit) => benefit.trim().slice(0, 80));
  }
  return { item };
}

export function configValidation(section, item) {
  if (!CONFIG_SECTIONS.includes(section)) return { error: 'Unknown section.' };
  const result = normaliseConfigItem(section, item);
  if (result.error) return result;
  const duplicate = CONFIG[section].some((existing) => existing.id === result.item.id);
  if (duplicate) return { error: 'An item with that id already exists.' };
  return result;
}
