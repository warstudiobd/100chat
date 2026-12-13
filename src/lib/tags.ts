import type { LucideIcon } from 'lucide-react';
import {
  Clapperboard,
  Gamepad2,
  GraduationCap,
  Languages,
  MessagesSquare,
  Music2,
} from 'lucide-react';
import type { Tag } from './types';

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
  language: { icon: Languages, blurb: 'Practice out loud' },
  comedy: { icon: Clapperboard, blurb: 'Open stage' },
};

export function tagMeta(tagId: string) {
  return META[tagId] ?? META['just-chat'];
}

export function tagLabel(tagId: string) {
  return TAGS.find((tag) => tag.id === tagId)?.label ?? 'Just Chat';
}

export function tagColor(tagId: string) {
  return TAGS.find((tag) => tag.id === tagId)?.color ?? '#C8FF4D';
}
