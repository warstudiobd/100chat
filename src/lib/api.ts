import type { Room, Tag } from './types';
import type { AppConfig } from './admin';

const BASE = import.meta.env.VITE_API_BASE ?? '';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${BASE}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });
  if (!response.ok) {
    let message = 'Something went wrong.';
    try {
      const body = await response.json();
      message = body?.error ?? message;
    } catch {
      // Ignore malformed error bodies.
    }
    throw new Error(message);
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export const api = {
  getRooms: () => request<Room[]>('/api/rooms'),
  getTags: () => request<Tag[]>('/api/tags'),
  getConfig: () => request<AppConfig>('/api/config'),
  getHealth: () => request<{ ok: boolean; rooms: number; listeners: number }>('/api/health'),
  createRoom: (input: { name: string; tag: string; subcategory?: string; description: string; userId: string }) =>
    request<Room>('/api/rooms', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
};
