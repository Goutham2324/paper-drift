/**
 * Universal Web Game Portal SDK Bridge (Playgama Bridge v2 + CrazyGames v3 + Poki + Standalone).
 * Auto-detects whichever host portal SDK script is loaded in index.html;
 * otherwise runs cleanly with zero errors on Cloudflare Pages, GitHub Pages, or itch.io.
 */

interface CrazyGamesSettings {
  muteAudio?: boolean;
  disableChat?: boolean;
}

interface CrazyGamesSDK {
  init?: () => Promise<void>;
  data?: {
    getItem?: (key: string) => string | null;
    setItem?: (key: string, value: string) => void;
    removeItem?: (key: string) => void;
  };
  game?: {
    gameplayStart?: () => void;
    gameplayStop?: () => void;
    happytime?: () => void;
    loadingStart?: () => void;
    loadingStop?: () => void;
    settings?: CrazyGamesSettings;
    addSettingsChangeListener?: (cb: (settings: CrazyGamesSettings) => void) => void;
    removeSettingsChangeListener?: (cb: (settings: CrazyGamesSettings) => void) => void;
  };
  ad?: {
    requestAd?: (
      type: 'midgame' | 'rewarded',
      callbacks?: {
        adStarted?: () => void;
        adFinished?: () => void;
        adError?: (error: unknown) => void;
      }
    ) => void;
  };
}

interface PokiSDK {
  init?: () => Promise<void>;
  gameLoadingFinished?: () => void;
  gameplayStart?: () => void;
  gameplayStop?: () => void;
  commercialBreak?: () => Promise<void>;
  rewardedBreak?: () => Promise<boolean>;
}

interface PlaygamaBridge {
  EVENT_NAME?: {
    INTERSTITIAL_STATE_CHANGED?: string;
    REWARDED_STATE_CHANGED?: string;
    PAUSE_STATE_CHANGED?: string;
    AUDIO_STATE_CHANGED?: string;
  };
  initialize?: () => Promise<void>;
  platform?: {
    language?: string;
    isAudioEnabled?: boolean;
    sendMessage?: (message: string, options?: Record<string, unknown>) => Promise<void> | void;
    on?: (eventName: string, callback: (value: unknown) => void) => void;
  };
  game?: {
    isPaused?: boolean;
    on?: (eventName: string, callback: (value: unknown) => void) => void;
  };
  storage?: {
    get?: (keys: string | string[]) => Promise<Record<string, unknown> | unknown>;
    set?: (keys: Record<string, unknown> | string, value?: unknown) => Promise<void>;
  };
  advertisement?: {
    interstitialState?: string;
    rewardedState?: string;
    showInterstitial?: (placement?: string) => void;
    showRewarded?: (placement?: string) => void;
    on?: (eventName: string, callback: (state: string) => void) => void;
  };
}

declare global {
  interface Window {
    CrazyGames?: { SDK?: CrazyGamesSDK };
    PokiSDK?: PokiSDK;
    bridge?: PlaygamaBridge;
  }
}

export type PortalProvider = 'playgama' | 'crazygames' | 'poki' | 'standalone';

class PortalSDKBridge {
  private provider: PortalProvider = 'standalone';
  private initPromise: Promise<void> | null = null;
  private isGameplayActive = false;
  private portalMuteAudio = false;
  private muteListeners = new Set<(muted: boolean) => void>();
  private pauseListeners = new Set<(paused: boolean) => void>();

  init(): Promise<void> {
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      if (window.bridge && typeof window.bridge.initialize === 'function') {
        this.provider = 'playgama';
        try {
          await window.bridge.initialize();
          const b = window.bridge;

          // Respect initial platform audio state
          if (typeof b.platform?.isAudioEnabled === 'boolean') {
            this.setPortalMute(!b.platform.isAudioEnabled);
          }

          // Subscribe to Playgama AUDIO_STATE_CHANGED
          const audioEvent = b.EVENT_NAME?.AUDIO_STATE_CHANGED ?? 'audio_state_changed';
          b.platform?.on?.(audioEvent, (isEnabled) => {
            this.setPortalMute(!Boolean(isEnabled));
          });

          // Subscribe to Playgama PAUSE_STATE_CHANGED
          const pauseEvent = b.EVENT_NAME?.PAUSE_STATE_CHANGED ?? 'pause_state_changed';
          const handlePause = (paused: unknown) => {
            for (const cb of this.pauseListeners) cb(Boolean(paused));
          };
          b.platform?.on?.(pauseEvent, handlePause);
          b.game?.on?.(pauseEvent, handlePause);
        } catch {
          this.provider = 'standalone';
        }
      } else if (window.CrazyGames?.SDK) {
        this.provider = 'crazygames';
        try {
          await window.CrazyGames.SDK.init?.();
          window.CrazyGames.SDK.game?.loadingStart?.();

          const initialMute = Boolean(window.CrazyGames.SDK.game?.settings?.muteAudio);
          this.setPortalMute(initialMute);
          window.CrazyGames.SDK.game?.addSettingsChangeListener?.((settings) => {
            this.setPortalMute(Boolean(settings?.muteAudio));
          });
        } catch {
          this.provider = 'standalone';
        }
      } else if (window.PokiSDK) {
        this.provider = 'poki';
        try {
          await window.PokiSDK.init?.();
        } catch {
          this.provider = 'standalone';
        }
      }
    })();

    return this.initPromise;
  }

  getProvider(): PortalProvider {
    return this.provider;
  }

  private setPortalMute(muted: boolean): void {
    this.portalMuteAudio = muted;
    for (const cb of this.muteListeners) {
      cb(muted);
    }
  }

  isPortalAudioMuted(): boolean {
    return this.portalMuteAudio;
  }

  onPortalMuteChange(cb: (muted: boolean) => void): () => void {
    this.muteListeners.add(cb);
    cb(this.portalMuteAudio);
    return () => {
      this.muteListeners.delete(cb);
    };
  }

  onPortalPauseChange(cb: (paused: boolean) => void): () => void {
    this.pauseListeners.add(cb);
    return () => {
      this.pauseListeners.delete(cb);
    };
  }

  readCloudData(key: string): string | null {
    try {
      if (this.provider === 'crazygames' && window.CrazyGames?.SDK?.data?.getItem) {
        return window.CrazyGames.SDK.data.getItem(key);
      }
    } catch {
      // Fallback to localStorage
    }
    return null;
  }

  async readCloudDataAsync(key: string): Promise<string | null> {
    if (this.provider === 'playgama' && window.bridge?.storage?.get) {
      try {
        const res = await window.bridge.storage.get([key]);
        if (res && typeof res === 'object') {
          const val = (res as Record<string, unknown>)[key];
          if (typeof val === 'string') return val;
          if (val !== undefined && val !== null) return JSON.stringify(val);
        }
        return null;
      } catch {
        return null;
      }
    }
    return this.readCloudData(key);
  }

  writeCloudData(key: string, value: string): void {
    try {
      if (this.provider === 'playgama' && window.bridge?.storage?.set) {
        void window.bridge.storage.set({ [key]: value }).catch(() => {});
      } else if (this.provider === 'crazygames' && window.CrazyGames?.SDK?.data?.setItem) {
        window.CrazyGames.SDK.data.setItem(key, value);
      }
    } catch {
      // Ignore if disabled in QA
    }
  }

  async loadingFinished(): Promise<void> {
    if (this.initPromise) {
      await this.initPromise;
    }
    try {
      if (this.provider === 'playgama') {
        await window.bridge?.platform?.sendMessage?.('game_ready');
      } else if (this.provider === 'crazygames') {
        window.CrazyGames?.SDK?.game?.loadingStop?.();
      } else if (this.provider === 'poki') {
        window.PokiSDK?.gameLoadingFinished?.();
      }
    } catch {
      // Ignore portal exceptions
    }
  }

  gameplayStart(): void {
    if (this.isGameplayActive) return;
    this.isGameplayActive = true;
    try {
      if (this.provider === 'playgama') {
        void window.bridge?.platform?.sendMessage?.('gameplay_started');
      } else if (this.provider === 'crazygames') {
        window.CrazyGames?.SDK?.game?.gameplayStart?.();
      } else if (this.provider === 'poki') {
        window.PokiSDK?.gameplayStart?.();
      }
    } catch {
      // Ignore
    }
  }

  gameplayStop(): void {
    if (!this.isGameplayActive) return;
    this.isGameplayActive = false;
    try {
      if (this.provider === 'playgama') {
        void window.bridge?.platform?.sendMessage?.('gameplay_stopped');
      } else if (this.provider === 'crazygames') {
        window.CrazyGames?.SDK?.game?.gameplayStop?.();
      } else if (this.provider === 'poki') {
        window.PokiSDK?.gameplayStop?.();
      }
    } catch {
      // Ignore
    }
  }

  happytime(): void {
    try {
      if (this.provider === 'crazygames') {
        window.CrazyGames?.SDK?.game?.happytime?.();
      }
    } catch {
      // Ignore
    }
  }

  async requestRewardedBonus(onPauseAudio: (muted: boolean) => void): Promise<boolean> {
    if (this.provider === 'playgama' && window.bridge?.advertisement?.showRewarded) {
      const ad = window.bridge.advertisement;
      const evt = window.bridge.EVENT_NAME?.REWARDED_STATE_CHANGED ?? 'rewarded_state_changed';
      return new Promise<boolean>((resolve) => {
        let settled = false;
        let earned = false;
        const finish = (ok: boolean) => {
          if (settled) return;
          settled = true;
          onPauseAudio(false);
          resolve(ok);
        };
        const timer = window.setTimeout(() => finish(earned), 45_000);
        ad.on?.(evt, (state: string) => {
          if (state === 'opened') onPauseAudio(true);
          if (state === 'rewarded') earned = true;
          if (state === 'closed') {
            window.clearTimeout(timer);
            finish(earned);
          }
          if (state === 'failed') {
            window.clearTimeout(timer);
            finish(false);
          }
        });
        try {
          onPauseAudio(true);
          ad.showRewarded?.('bonus_stars');
        } catch {
          window.clearTimeout(timer);
          finish(false);
        }
      });
    }

    if (this.provider === 'crazygames' && window.CrazyGames?.SDK?.ad?.requestAd) {
      return new Promise<boolean>((resolve) => {
        window.CrazyGames?.SDK?.ad?.requestAd?.('rewarded', {
          adStarted: () => onPauseAudio(true),
          adFinished: () => {
            onPauseAudio(false);
            resolve(true);
          },
          adError: () => {
            onPauseAudio(false);
            resolve(false);
          },
        });
      });
    }

    if (this.provider === 'poki' && window.PokiSDK?.rewardedBreak) {
      onPauseAudio(true);
      try {
        const rewarded = await window.PokiSDK.rewardedBreak();
        onPauseAudio(false);
        return Boolean(rewarded);
      } catch {
        onPauseAudio(false);
        return false;
      }
    }

    return true;
  }

  async requestMidgameBreak(onPauseAudio: (muted: boolean) => void): Promise<void> {
    if (this.provider === 'playgama' && window.bridge?.advertisement?.showInterstitial) {
      const ad = window.bridge.advertisement;
      const evt =
        window.bridge.EVENT_NAME?.INTERSTITIAL_STATE_CHANGED ?? 'interstitial_state_changed';
      await new Promise<void>((resolve) => {
        let settled = false;
        const done = () => {
          if (settled) return;
          settled = true;
          onPauseAudio(false);
          resolve();
        };
        const timer = window.setTimeout(done, 15_000);
        ad.on?.(evt, (state: string) => {
          if (state === 'opened') onPauseAudio(true);
          if (state === 'closed' || state === 'failed') {
            window.clearTimeout(timer);
            done();
          }
        });
        try {
          ad.showInterstitial?.('stage_transition');
        } catch {
          window.clearTimeout(timer);
          done();
        }
      });
      return;
    }

    if (this.provider === 'crazygames' && window.CrazyGames?.SDK?.ad?.requestAd) {
      await new Promise<void>((resolve) => {
        window.CrazyGames?.SDK?.ad?.requestAd?.('midgame', {
          adStarted: () => onPauseAudio(true),
          adFinished: () => {
            onPauseAudio(false);
            resolve();
          },
          adError: () => {
            onPauseAudio(false);
            resolve();
          },
        });
      });
    } else if (this.provider === 'poki' && window.PokiSDK?.commercialBreak) {
      onPauseAudio(true);
      try {
        await window.PokiSDK.commercialBreak();
      } finally {
        onPauseAudio(false);
      }
    }
  }
}

export const portalSDK = new PortalSDKBridge();
