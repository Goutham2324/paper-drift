/**
 * Universal Web Game Portal SDK Bridge (CrazyGames v3 + Poki SDK + Standalone).
 * Auto-detects the host portal SDK if injected in index.html; otherwise runs
 * cleanly with zero runtime errors on Cloudflare Pages, GitHub Pages, or itch.io.
 */

interface CrazyGamesSDK {
  init?: () => Promise<void>;
  game?: {
    gameplayStart?: () => void;
    gameplayStop?: () => void;
    happytime?: () => void;
    loadingStart?: () => void;
    loadingStop?: () => void;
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

declare global {
  interface Window {
    CrazyGames?: { SDK?: CrazyGamesSDK };
    PokiSDK?: PokiSDK;
  }
}

export type PortalProvider = 'crazygames' | 'poki' | 'standalone';

class PortalSDKBridge {
  private provider: PortalProvider = 'standalone';
  private initPromise: Promise<void> | null = null;
  private isGameplayActive = false;

  init(): Promise<void> {
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      if (window.CrazyGames?.SDK) {
        this.provider = 'crazygames';
        try {
          // CrazyGames SDK v3 requires awaiting init() before calling any module
          await window.CrazyGames.SDK.init?.();
          window.CrazyGames.SDK.game?.loadingStart?.();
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

  async loadingFinished(): Promise<void> {
    if (this.initPromise) {
      await this.initPromise;
    }
    try {
      if (this.provider === 'crazygames') {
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
      if (this.provider === 'crazygames') {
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
      if (this.provider === 'crazygames') {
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

  /**
   * Triggers a portal Rewarded Video Ad (on CrazyGames / Poki) and grants reward.
   * On standalone hosts (Cloudflare / GitHub / itch.io), grants the daily/cooldown
   * supporter bonus cleanly so the Hangar feature always feels responsive!
   */
  async requestRewardedBonus(
    onPauseAudio: (muted: boolean) => void
  ): Promise<boolean> {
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

    // Standalone web build: grant bonus smoothly
    return true;
  }

  async requestMidgameBreak(onPauseAudio: (muted: boolean) => void): Promise<void> {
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
