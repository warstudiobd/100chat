// Shared speaking-level bus so tiles and the control bar can agree on who is
// the active speaker without threading props through the whole tree.
type Listener = () => void;

const levels = new Map<string, number>();
const listeners = new Set<Listener>();

export function setSpeakingLevel(key: string, level: number) {
  levels.set(key, level);
  for (const listener of listeners) listener();
}

export function getSpeakingLevel(key: string) {
  return levels.get(key) ?? 0;
}

export function subscribeToLevels(listener: Listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
