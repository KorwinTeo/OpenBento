import { useSyncExternalStore } from 'react';
import { fetchTrackPreview, resolvePlayableAudio } from './fetchMusicData';
import type { MusicPlatform, MusicPlayMode } from './types';

const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

export interface AudioState {
  activeKey: string | null;
  isPlaying: boolean;
  isLoading: boolean;
  progress: number;
  error: string | null;
}

export interface PlayRequest {
  key: string;
  platform?: MusicPlatform;
  trackId?: string;
  primaryUrl?: string;
  fallbackUrl?: string;
  title: string;
  artist: string;
  playMode?: MusicPlayMode;
  queue?: PlayRequest[];
}

class MusicAudioManager {
  private audio: HTMLAudioElement | null = null;
  private listeners = new Set<() => void>();
  private state: AudioState = {
    activeKey: null,
    isPlaying: false,
    isLoading: false,
    progress: 0,
    error: null,
  };
  private currentRequest: PlayRequest | null = null;
  private triedFallback = false;
  private autoPlayConsumed = false;
  private audioUnlocked = false;
  private unlocking = false;
  private pendingGestureCleanup: (() => void) | null = null;
  private registeredCards = new Map<string, PlayRequest>();

  registerCard(key: string, request: PlayRequest): () => void {
    this.registeredCards.set(key, request);
    return () => {
      this.registeredCards.delete(key);
    };
  }

  updateActivePlayMode(key: string, mode: MusicPlayMode) {
    if (this.currentRequest && this.currentRequest.key === key) {
      this.currentRequest = { ...this.currentRequest, playMode: mode };
    }
  }

  private emit() {
    for (const listener of this.listeners) listener();
  }

  private setState(patch: Partial<AudioState>) {
    this.state = { ...this.state, ...patch };
    this.emit();
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = (): AudioState => this.state;

  private unlockForGesture(el: HTMLAudioElement) {
    if (this.audioUnlocked || this.unlocking) return;
    this.unlocking = true;
    const prevMuted = el.muted;
    el.muted = true;
    el.src = SILENT_WAV_DATA_URI;
    const finish = () => {
      if (el.getAttribute('src') === SILENT_WAV_DATA_URI) {
        el.pause();
      }
      el.muted = prevMuted;
      this.unlocking = false;
      this.audioUnlocked = true;
    };
    const p = el.play();
    if (p && typeof p.then === 'function') {
      void p.then(finish, finish);
    } else {
      finish();
    }
  }

  private ensureAudio(): HTMLAudioElement {
    if (this.audio) return this.audio;
    const el = new Audio();
    el.preload = 'none';

    el.addEventListener('play', () => {
      if (this.unlocking) return;
      this.setState({ isPlaying: true, isLoading: false, error: null });
    });
    el.addEventListener('pause', () => {
      if (this.unlocking) return;
      this.setState({ isPlaying: false });
    });
    el.addEventListener('waiting', () => {
      if (this.unlocking) return;
      if (this.state.activeKey) this.setState({ isLoading: true });
    });
    el.addEventListener('canplay', () => {
      if (this.unlocking) return;
      this.setState({ isLoading: false });
    });
    el.addEventListener('timeupdate', () => {
      const duration = el.duration;
      if (Number.isFinite(duration) && duration > 0) {
        this.setState({ progress: Math.min(1, el.currentTime / duration) });
      }
    });
    el.addEventListener('ended', () => {
      if (this.unlocking) return;
      const req = this.currentRequest;
      const mode: MusicPlayMode = req?.playMode ?? 'once';

      if (mode === 'loop' && el.getAttribute('src')) {
        el.currentTime = 0;
        this.setState({ progress: 0 });
        void el.play().catch(() => {
          this.setState({ isPlaying: false });
        });
        return;
      }

      if (mode === 'list' && req) {
        if (req.queue && req.queue.length > 1) {
          const idx = req.queue.findIndex((item) => item.key === req.key);
          const next = req.queue[(idx + 1 + req.queue.length) % req.queue.length];
          if (next) {
            void this.startTrack({ ...next, playMode: 'list', queue: req.queue });
            return;
          }
        }
        const cards = Array.from(this.registeredCards.values());
        if (cards.length > 1) {
          const idx = cards.findIndex((item) => item.key === req.key);
          const next = cards[(idx + 1 + cards.length) % cards.length];
          if (next) {
            void this.startTrack({ ...next, playMode: 'list' });
            return;
          }
        }
      }

      this.setState({ isPlaying: false, progress: 0 });
    });
    el.addEventListener('error', () => {
      if (this.unlocking) return;
      void this.handlePlaybackError();
    });

    this.audio = el;
    return el;
  }

  private async handlePlaybackError() {
    const req = this.currentRequest;
    if (!req || this.state.activeKey !== req.key) return;
    if (!this.audio?.getAttribute('src')) return;

    if (!this.triedFallback) {
      this.triedFallback = true;
      const fallback =
        req.fallbackUrl && req.fallbackUrl !== req.primaryUrl
          ? req.fallbackUrl
          : await fetchTrackPreview(req.title, req.artist);

      if (fallback && this.state.activeKey === req.key) {
        const el = this.ensureAudio();
        el.muted = false;
        el.src = fallback;
        try {
          await el.play();
          return;
        } catch {
          // Fall through to error state
        }
      }
    }

    this.setState({
      isPlaying: false,
      isLoading: false,
      error: '暂时无法播放',
    });
  }

  private async startTrack(request: PlayRequest) {
    const el = this.ensureAudio();
    if (this.pendingGestureCleanup) {
      this.pendingGestureCleanup();
      this.pendingGestureCleanup = null;
    }

    el.pause();
    el.removeAttribute('src');
    el.load();

    this.currentRequest = request;
    this.triedFallback = false;
    this.setState({
      activeKey: request.key,
      isPlaying: false,
      isLoading: true,
      progress: 0,
      error: null,
    });

    let src: string | undefined;
    const shouldResolveFull =
      (request.platform === 'netease' || request.platform === 'qq') &&
      Boolean(request.trackId);

    if (shouldResolveFull) {
      src =
        (await resolvePlayableAudio({
          platform: request.platform,
          trackId: request.trackId,
          title: request.title,
          artist: request.artist,
        })) ?? undefined;
    } else {
      src = request.primaryUrl || request.fallbackUrl;
    }

    if (!src) {
      this.triedFallback = true;
      src =
        (await resolvePlayableAudio({
          platform: request.platform,
          trackId: request.trackId,
          title: request.title,
          artist: request.artist,
        })) ?? undefined;
    }

    if (this.state.activeKey !== request.key) return;

    if (!src) {
      this.setState({
        isPlaying: false,
        isLoading: false,
        error: '暂无试听音源',
      });
      return;
    }

    el.muted = false;
    el.src = src;
    try {
      await el.play();
    } catch {
      await this.handlePlaybackError();
    }
  }

  async toggleTrack(request: PlayRequest) {
    const el = this.ensureAudio();
    if (this.pendingGestureCleanup) {
      this.pendingGestureCleanup();
      this.pendingGestureCleanup = null;
    }

    if (this.state.activeKey === request.key) {
      this.currentRequest = {
        ...request,
        playMode: request.playMode ?? this.currentRequest?.playMode,
        queue: request.queue ?? this.currentRequest?.queue,
      };
      if (this.state.isPlaying) {
        el.pause();
      } else if (
        el.getAttribute('src') &&
        !el.error &&
        !this.state.error &&
        el.networkState !== HTMLMediaElement.NETWORK_NO_SOURCE
      ) {
        this.unlockForGesture(el);
        this.setState({ error: null, isLoading: true });
        try {
          await el.play();
        } catch {
          await this.handlePlaybackError();
        }
      } else {
        this.unlockForGesture(el);
        await this.startTrack(request);
      }
      return;
    }

    this.unlockForGesture(el);
    await this.startTrack(request);
  }

  async autoPlayTrack(request: PlayRequest) {
    if (this.autoPlayConsumed || this.state.activeKey) return;
    this.autoPlayConsumed = true;

    const el = this.ensureAudio();
    this.currentRequest = request;
    this.triedFallback = false;
    this.setState({
      activeKey: request.key,
      isPlaying: false,
      isLoading: false,
      progress: 0,
      error: null,
    });

    let src: string | undefined;
    const shouldResolveFull =
      (request.platform === 'netease' || request.platform === 'qq') &&
      Boolean(request.trackId);

    if (shouldResolveFull) {
      src =
        (await resolvePlayableAudio({
          platform: request.platform,
          trackId: request.trackId,
          title: request.title,
          artist: request.artist,
        })) ?? undefined;
    } else {
      src = request.primaryUrl || request.fallbackUrl;
    }

    if (!src) {
      this.triedFallback = true;
      src =
        (await resolvePlayableAudio({
          platform: request.platform,
          trackId: request.trackId,
          title: request.title,
          artist: request.artist,
        })) ?? undefined;
    }

    if (this.state.activeKey !== request.key || !src) {
      if (this.state.activeKey === request.key && !src) {
        this.currentRequest = null;
        this.setState({ activeKey: null, isPlaying: false, isLoading: false, error: null });
      }
      return;
    }

    el.src = src;
    try {
      await el.play();
    } catch {
      // Browser autoplay policy blocked playback before first gesture.
      // Silently wait for the first user interaction instead of showing an error.
      if (this.state.activeKey !== request.key) return;
      this.setState({ isPlaying: false, isLoading: false, error: null });

      if (typeof window !== 'undefined') {
        const retryOnGesture = (e?: Event) => {
          cleanup();
          if (e?.target instanceof Element && e.target.closest('button')) {
            return;
          }
          if (this.state.activeKey === request.key && !this.state.isPlaying && el.getAttribute('src')) {
            void el.play().catch(() => {});
          }
        };
        const cleanup = () => {
          window.removeEventListener('pointerdown', retryOnGesture);
          window.removeEventListener('keydown', retryOnGesture);
          if (this.pendingGestureCleanup === cleanup) {
            this.pendingGestureCleanup = null;
          }
        };
        this.pendingGestureCleanup = cleanup;
        window.addEventListener('pointerdown', retryOnGesture, { once: true });
        window.addEventListener('keydown', retryOnGesture, { once: true });
      }
    }
  }

  seek(key: string, ratio: number) {
    if (this.state.activeKey !== key || !this.audio) return;
    const duration = this.audio.duration;
    if (!Number.isFinite(duration) || duration <= 0) return;
    const clamped = Math.max(0, Math.min(1, ratio));
    this.audio.currentTime = clamped * duration;
    this.setState({ progress: clamped });
  }
}

const manager = new MusicAudioManager();

export function useAudioPlayer() {
  const state = useSyncExternalStore(
    manager.subscribe,
    manager.getSnapshot,
    manager.getSnapshot,
  );
  return {
    ...state,
    toggleTrack: (req: PlayRequest) => manager.toggleTrack(req),
    autoPlayTrack: (req: PlayRequest) => manager.autoPlayTrack(req),
    registerCard: (key: string, req: PlayRequest) => manager.registerCard(key, req),
    updateActivePlayMode: (key: string, mode: MusicPlayMode) =>
      manager.updateActivePlayMode(key, mode),
    seek: (key: string, ratio: number) => manager.seek(key, ratio),
  };
}
