import type { LucideIcon } from 'lucide-react';
import {
  BookOpen,
  Clapperboard,
  Gamepad2,
  Globe,
  GraduationCap,
  MessagesSquare,
  Mic,
  Music2,
  Smile,
  Sparkles,
  Star,
  Users,
} from 'lucide-react';
import type { Tag } from './types';

// Static fallbacks keep the app usable before the backend catalogue loads.
export const TAGS: Tag[] = [
  { id: 'just-chat', label: 'Just Chat', color: '#C8FF4D' },
  { id: 'music', label: 'Music', color: '#8B6CFF' },
  { id: 'gaming', label: 'Gaming', color: '#5EE7FF' },
  { id: 'study', label: 'Study', color: '#FFB86B' },
  { id: 'language', label: 'Language', color: '#5EEAD4' },
  { id: 'comedy', label: 'Comedy', color: '#FF7A9C' },
];

const META: Record<string, { icon: LucideIcon; blurb: string }> = {
  'just-chat': { icon: MessagesSquare, blurb: 'Unfiltered conversation' },
  music: { icon: Music2, blurb: 'Listening together' },
  gaming: { icon: Gamepad2, blurb: 'Lobbies and banter' },
  study: { icon: GraduationCap, blurb: 'Quiet company' },
  language: { icon: Globe, blurb: 'Practice out loud' },
  comedy: { icon: Clapperboard, blurb: 'Open stage' },
};

const ICONS: Record<string, LucideIcon> = {
  chat: MessagesSquare,
  messages: MessagesSquare,
  music: Music2,
  gamepad: Gamepad2,
  game: Gamepad2,
  book: BookOpen,
  study: BookOpen,
  globe: Globe,
  language: Globe,
  smile: Clapperboard,
  comedy: Clapperboard,
  stage: Clapperboard,
  mic: Mic,
  video: Mic,
  sparkles: Sparkles,
  star: Star,
  crown: Star,
  users: Users,
  gift: Star,
};

// Backend categories override the static list once /api/config resolves.
let overrides: Record<string, CategoryConfigShape> = {};

type CategoryConfigShape = {
  label: string;
  color: string;
  icon?: string;
  description?: string;
};

export function setTagOverrides(next: Record<string, CategoryConfigShape>) {
  overrides = next;
}

function iconFor(key?: string): LucideIcon {
  if (!key) return MessagesSquare;
  return ICONS[key.toLowerCase()] ?? MessagesSquare;
}

export function tagMeta(tagId: string) {
  const override = overrides[tagId];
  if (override) {
    return {
      icon: iconFor(override.icon),
      blurb: override.description?.trim() || META[tagId]?.blurb || 'Live conversation',
    };
  }
  return META[tagId] ?? META['just-chat'];
}

export function tagLabel(tagId: string) {
  return overrides[tagId]?.label ?? TAGS.find((tag) => tag.id === tagId)?.label ?? 'Just Chat';
}

export function tagColor(tagId: string) {
  return overrides[tagId]?.color ?? TAGS.find((tag) => tag.id === tagId)?.color ?? '#C8FF4D';
}

export function tagDescription(tagId: string) {
  return overrides[tagId]?.description ?? META[tagId]?.blurb ?? 'Live conversation';
}
