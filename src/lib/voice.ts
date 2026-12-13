export type VoiceSignal =
  | { type: 'offer'; sdp: string }
  | { type: 'answer'; sdp: string }
  | { type: 'ice'; candidate: RTCIceCandidateInit };

export type VoiceEngineOptions = {
  localPeerId: string;
  /** Sends a signaling message to a peer id. */
  onSignal: (peerId: string, data: VoiceSignal) => void;
  onMediaChange?: () => void;
};

type PeerState = {
  peerId: string;
  pc: RTCPeerConnection;
  audio: HTMLAudioElement;
  stream: MediaStream | null;
  muted: boolean;
  volume: number;
  remoteDescriptionSet: boolean;
  pendingCandidates: RTCIceCandidateInit[];
  connected: boolean;
  renegotiating: boolean;
  needsNegotiation: boolean;
  earlySignals: VoiceSignal[];
};

const ICE_SERVERS = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }];

function peerNumber(peerId: string) {
  const match = /^p(\d+)$/.exec(peerId);
  return match ? Number(match[1]) : Number.MAX_SAFE_INTEGER;
}

/**
 * Manages one full-mesh WebRTC graph for the current room. Every participant
 * gets a peer connection to every other participant; this is intentionally
 * simple for up to ~8 people and keeps the demo dependency-free. Production
 * scale would move to an SFU.
 */
export class VoiceEngine {
  private localPeerId: string;
  private onSignal: VoiceEngineOptions['onSignal'];
  private onMediaChange?: () => void;
  private peers = new Map<string, PeerState>();
  private earlySignals = new Map<string, VoiceSignal[]>();
  private localStream: MediaStream | null = null;
  private micMuted = false;
  private deafened = false;
  private videoTrack: MediaStreamTrack | null = null;
  private container: HTMLDivElement;

  constructor(options: VoiceEngineOptions) {
    this.localPeerId = options.localPeerId;
    this.onSignal = options.onSignal;
    this.onMediaChange = options.onMediaChange;
    this.container = document.createElement('div');
    this.container.style.cssText =
      'position:fixed;left:-9999px;top:0;width:1px;height:1px;overflow:hidden;pointer-events:none;';
    document.body.appendChild(this.container);
  }

  getLocalStream() {
    return this.localStream;
  }

  isMicMuted() {
    return this.micMuted;
  }

  isDeafened() {
    return this.deafened;
  }

  getRemoteStream(peerId: string) {
    return this.peers.get(peerId)?.stream ?? null;
  }

  isPeerConnected(peerId: string) {
    const peer = this.peers.get(peerId);
    return Boolean(peer?.connected && peer.pc.connectionState === 'connected');
  }

  hasVideo(peerId: string) {
    return Boolean(this.peers.get(peerId)?.stream?.getVideoTracks().length);
  }

  async ensureMic(deviceId?: string): Promise<MediaStream | null> {
    if (this.localStream) return this.localStream;
    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
            ...(deviceId ? { deviceId: { exact: deviceId } } : {}),
          },
        });
      } catch (error) {
        if (!deviceId) throw error;
        stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        });
      }
      this.localStream = stream;
      this.attachAudio(stream);
      return stream;
    } catch {
      return null;
    }
  }

  setMicStream(stream: MediaStream) {
    this.localStream = stream;
    this.attachAudio(stream);
  }

  stopLocalStream() {
    for (const track of this.localStream?.getTracks() ?? []) track.stop();
    this.localStream = null;
  }

  setMuted(muted: boolean) {
    this.micMuted = muted;
    const track = this.localStream?.getAudioTracks()[0];
    if (track) track.enabled = !muted;
  }

  /** Push-to-talk: gates the live track without changing the mute preference. */
  setTransmitting(transmitting: boolean) {
    const track = this.localStream?.getAudioTracks()[0];
    if (track) track.enabled = transmitting;
  }

  setDeafened(deafened: boolean) {
    this.deafened = deafened;
    for (const peer of this.peers.values()) {
      peer.audio.volume = deafened ? 0 : peer.volume;
    }
  }

  setPeerVolume(peerId: string, volume: number) {
    const peer = this.peers.get(peerId);
    if (!peer) return;
    peer.volume = Math.max(0, Math.min(1, volume));
    peer.audio.volume = this.deafened ? 0 : peer.volume;
  }

  setPeerMuted(peerId: string, muted: boolean) {
    const peer = this.peers.get(peerId);
    if (!peer) return;
    peer.muted = muted;
    peer.audio.muted = muted;
  }

  isPeerMuted(peerId: string) {
    return this.peers.get(peerId)?.muted ?? false;
  }

  togglePeerMuted(peerId: string) {
    const peer = this.peers.get(peerId);
    if (!peer) return;
    this.setPeerMuted(peerId, !peer.muted);
  }

  async enableCamera(deviceId?: string) {
    if (this.videoTrack) return;
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 1280 },
          height: { ideal: 720 },
          ...(deviceId ? { deviceId: { exact: deviceId } } : {}),
        },
      });
    } catch (error) {
      if (!deviceId) throw error;
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
      });
    }
    const track = stream.getVideoTracks()[0];
    if (!track) return;
    this.videoTrack = track;
    for (const peer of this.peers.values()) this.attachVideo(peer, track);
  }

  disableCamera() {
    this.videoTrack?.stop();
    this.videoTrack = null;
    for (const peer of this.peers.values()) {
      const sender = peer.pc.getSenders().find((s) => s.track?.kind === 'video');
      if (sender) sender.replaceTrack(null);
    }
  }

  connect(peerId: string) {
    if (this.peers.has(peerId)) return;
    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    const audio = document.createElement('audio');
    audio.autoplay = true;
    audio.volume = this.deafened ? 0 : 0.85;
    audio.style.display = 'none';
    this.container.appendChild(audio);

    const peer: PeerState = {
      peerId,
      pc,
      audio,
      stream: null,
      muted: false,
      volume: 0.85,
      remoteDescriptionSet: false,
      pendingCandidates: [],
      connected: false,
      renegotiating: false,
      needsNegotiation: false,
      earlySignals: [],
    };
    this.peers.set(peerId, peer);

    if (this.localStream) {
      const track = this.localStream.getAudioTracks()[0];
      if (track) pc.addTrack(track, this.localStream);
    }
    if (this.videoTrack) {
      pc.addTrack(this.videoTrack, new MediaStream([this.videoTrack]));
    }

    pc.onicecandidate = (event) => {
      if (event.candidate) this.onSignal(peerId, { type: 'ice', candidate: event.candidate });
    };
    pc.ontrack = (event) => {
      this.handleTrack(peer, event);
    };
    pc.onconnectionstatechange = () => {
      const state = peer.pc.connectionState;
      if (state === 'failed' || state === 'closed') {
        this.closePeer(peerId);
      }
    };

    if (peerNumber(this.localPeerId) < peerNumber(peerId)) {
      void this.negotiate(peer);
    }

    const early = this.earlySignals.get(peerId);
    if (early) {
      this.earlySignals.delete(peerId);
      for (const signal of early) void this.handleSignal(peerId, signal);
    }
  }

  closePeer(peerId: string) {
    const peer = this.peers.get(peerId);
    if (!peer) return;
    peer.pc.close();
    peer.audio.pause();
    peer.audio.srcObject = null;
    peer.audio.remove();
    this.peers.delete(peerId);
  }

  closeAll() {
    for (const peerId of [...this.peers.keys()]) this.closePeer(peerId);
  }

  destroy() {
    this.closeAll();
    this.container.remove();
  }

  private attachAudio(stream: MediaStream) {
    const track = stream.getAudioTracks()[0];
    if (!track) return;
    track.enabled = !this.micMuted;
    for (const peer of this.peers.values()) {
      const sender = peer.pc.getSenders().find((s) => s.track?.kind === 'audio');
      if (sender) {
        sender.replaceTrack(track);
      } else {
        peer.pc.addTrack(track, stream);
        void this.negotiate(peer);
      }
    }
  }

  private attachVideo(peer: PeerState, track: MediaStreamTrack) {
    const sender = peer.pc.getSenders().find((s) => s.track?.kind === 'video');
    if (sender) {
      sender.replaceTrack(track);
    } else {
      peer.pc.addTrack(track, new MediaStream([track]));
      void this.negotiate(peer);
    }
  }

  private handleTrack(peer: PeerState, event: RTCTrackEvent) {
    if (!peer.stream) peer.stream = new MediaStream();
    const incoming = event.streams[0]?.getTracks() ?? [event.track];
    for (const track of incoming) {
      const existing = peer.stream.getTracks().find((t) => t.kind === track.kind);
      if (existing) peer.stream.removeTrack(existing);
      peer.stream.addTrack(track);
      if (track.kind === 'video') {
        track.onended = () => {
          if (peer.stream?.getTracks().includes(track)) peer.stream.removeTrack(track);
          this.onMediaChange?.();
        };
      }
    }
    const audioTracks = peer.stream.getTracks().filter((track) => track.kind === 'audio');
    if (audioTracks.length > 0) peer.audio.srcObject = new MediaStream(audioTracks);
    peer.connected = true;
    void peer.audio.play().catch(() => {
      // Autoplay can be blocked until a user gesture; the UI still works.
    });
    this.onMediaChange?.();
  }

  private async negotiate(peer: PeerState) {
    if (peer.renegotiating) {
      peer.needsNegotiation = true;
      return;
    }
    if (peer.pc.signalingState !== 'stable') {
      peer.needsNegotiation = true;
      return;
    }
    peer.renegotiating = true;
    try {
      const offer = await peer.pc.createOffer();
      await peer.pc.setLocalDescription(offer);
      this.onSignal(peer.peerId, { type: 'offer', sdp: peer.pc.localDescription?.sdp ?? '' });
    } catch {
      // Ignore transient negotiation failures; the connection will retry.
    } finally {
      peer.renegotiating = false;
      if (peer.needsNegotiation) {
        peer.needsNegotiation = false;
        void this.negotiate(peer);
      }
    }
  }

  receiveSignal(peerId: string, signal: VoiceSignal) {
    void this.handleSignal(peerId, signal);
  }

  private async handleSignal(peerId: string, signal: VoiceSignal) {
    const peer = this.peers.get(peerId);
    if (!peer) {
      const queue = this.earlySignals.get(peerId) ?? [];
      queue.push(signal);
      this.earlySignals.set(peerId, queue);
      return;
    }

    if (signal.type === 'ice') {
      if (peer.remoteDescriptionSet) {
        try {
          await peer.pc.addIceCandidate(signal.candidate);
        } catch {
          // Ignore stale candidates.
        }
      } else {
        peer.pendingCandidates.push(signal.candidate);
      }
      return;
    }

    if (signal.type === 'offer') {
      try {
        await peer.pc.setRemoteDescription({ type: 'offer', sdp: signal.sdp });
        peer.remoteDescriptionSet = true;
        const pending = peer.pendingCandidates.splice(0);
        for (const candidate of pending) {
          try {
            await peer.pc.addIceCandidate(candidate);
          } catch {
            // Ignore stale candidates.
          }
        }
        const answer = await peer.pc.createAnswer();
        await peer.pc.setLocalDescription(answer);
        this.onSignal(peerId, { type: 'answer', sdp: peer.pc.localDescription?.sdp ?? '' });
      } catch {
        // Ignore negotiation races.
      }
    } else if (signal.type === 'answer') {
      try {
        await peer.pc.setRemoteDescription({ type: 'answer', sdp: signal.sdp });
        peer.remoteDescriptionSet = true;
        const pending = peer.pendingCandidates.splice(0);
        for (const candidate of pending) {
          try {
            await peer.pc.addIceCandidate(candidate);
          } catch {
            // Ignore stale candidates.
          }
        }
      } catch {
        // Ignore negotiation races.
      }
    }
  }
}
