import type { ClientMessage, ServerMessage } from './types';

export type SocketStatus = 'connecting' | 'open' | 'closed';

type MessageListener = (message: ServerMessage) => void;
type StatusListener = (status: SocketStatus) => void;

function socketUrl(): string {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/ws`;
}

/**
 * Small WebSocket wrapper with reconnection. The server assigns a peer id to
 * every connection; reconnecting produces a new id, which forces the voice
 * engine to rebuild its peer connections.
 */
export class HuddleSocket {
  private socket: WebSocket | null = null;
  private status: SocketStatus = 'closed';
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private reconnectDelay = 900;
  private manuallyClosed = false;
  private messageListeners = new Set<MessageListener>();
  private statusListeners = new Set<StatusListener>();
  private openResolvers: Array<() => void> = [];
  private queued: string[] = [];

  constructor() {
    this.connect();
  }

  getStatus(): SocketStatus {
    return this.status;
  }

  onMessage(listener: MessageListener) {
    this.messageListeners.add(listener);
    return () => this.messageListeners.delete(listener);
  }

  onStatus(listener: StatusListener) {
    this.statusListeners.add(listener);
    listener(this.status);
    return () => this.statusListeners.delete(listener);
  }

  waitOpen(): Promise<void> {
    if (this.status === 'open') return Promise.resolve();
    return new Promise((resolve) => this.openResolvers.push(resolve));
  }

  send(message: ClientMessage) {
    const payload = JSON.stringify(message);
    if (this.status === 'open' && this.socket) {
      this.socket.send(payload);
    } else {
      this.queued.push(payload);
    }
  }

  close() {
    this.manuallyClosed = true;
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.socket?.close();
    this.setStatus('closed');
  }

  private connect() {
    if (this.manuallyClosed) return;
    this.setStatus('connecting');
    let socket: WebSocket;
    try {
      socket = new WebSocket(socketUrl());
    } catch {
      this.scheduleReconnect();
      return;
    }
    this.socket = socket;

    socket.onopen = () => {
      this.reconnectDelay = 900;
      this.setStatus('open');
      const queued = this.queued.splice(0);
      for (const payload of queued) socket.send(payload);
    };

    socket.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data) as ServerMessage;
        for (const listener of this.messageListeners) listener(message);
      } catch {
        // Ignore malformed frames.
      }
    };

    socket.onclose = () => {
      this.socket = null;
      if (!this.manuallyClosed) {
        this.setStatus('connecting');
        this.scheduleReconnect();
      }
    };

    socket.onerror = () => {
      socket.close();
    };
  }

  private scheduleReconnect() {
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, this.reconnectDelay);
    this.reconnectDelay = Math.min(4000, Math.round(this.reconnectDelay * 1.5));
  }

  private setStatus(status: SocketStatus) {
    if (this.status === status) return;
    this.status = status;
    if (status === 'open') {
      const resolvers = this.openResolvers.splice(0);
      for (const resolve of resolvers) resolve();
    }
    for (const listener of this.statusListeners) listener(status);
  }
}
