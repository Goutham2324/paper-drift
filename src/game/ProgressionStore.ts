import {
  MedalRank,
  PLANE_CATALOG,
  PlaneId,
  PlaneSpec,
  ProgressionState,
  TRAIL_CATALOG,
  TrailId,
  TrailSpec,
  UpgradeKey,
} from './types';

const STORAGE_KEY = 'paper_drift_progression_v1';

const DEFAULT_STATE: ProgressionState = {
  starBank: 5, // friendly starter stars so players feel immediate momentum!
  unlockedPlanes: ['classic'],
  selectedPlane: 'classic',
  unlockedTrails: ['ivory'],
  selectedTrail: 'ivory',
  upgrades: { lift: 0, draft: 0, speed: 0 },
  bestScore: 0,
  bestTimeSeconds: null,
  bestMedal: 'none',
  completedRuns: 0,
};

export const UPGRADE_COSTS = [8, 18, 32] as const;

export const UPGRADE_INFO: Record<UpgradeKey, { label: string; desc: string }> = {
  lift: { label: 'Wing Lift', desc: 'Stronger thermal rise & gentler glide sink' },
  draft: { label: 'Draft Tank', desc: 'Longer speed boost & faster recharge' },
  speed: { label: 'Aerodynamics', desc: 'Higher cruise speed & sharper banking' },
};

const MEDAL_ORDER: Record<MedalRank, number> = {
  none: 0,
  bronze: 1,
  silver: 2,
  gold: 3,
};

export function computeJourneyMedal(elapsedSeconds: number, score: number): {
  medal: MedalRank;
  bonusStars: number;
} {
  if (elapsedSeconds <= 75 || score >= 4600) {
    return { medal: 'gold', bonusStars: 16 };
  }
  if (elapsedSeconds <= 105 || score >= 3400) {
    return { medal: 'silver', bonusStars: 10 };
  }
  return { medal: 'bronze', bonusStars: 6 };
}

/**
 * Persistent Hangar & Progression store with safe storage fallback
 * for sandboxed web-portal iframes (CrazyGames, Poki, itch.io).
 */
export class ProgressionStore {
  private state: ProgressionState;

  constructor() {
    this.state = this.load();
  }

  private load(): ProgressionState {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return this.cloneState(DEFAULT_STATE);
      const parsed = JSON.parse(raw) as Partial<ProgressionState>;
      return {
        starBank: typeof parsed.starBank === 'number' ? parsed.starBank : DEFAULT_STATE.starBank,
        unlockedPlanes: Array.isArray(parsed.unlockedPlanes) && parsed.unlockedPlanes.length > 0
          ? (parsed.unlockedPlanes as PlaneId[])
          : ['classic'],
        selectedPlane: parsed.selectedPlane ?? 'classic',
        unlockedTrails: Array.isArray(parsed.unlockedTrails) && parsed.unlockedTrails.length > 0
          ? (parsed.unlockedTrails as TrailId[])
          : ['ivory'],
        selectedTrail: parsed.selectedTrail ?? 'ivory',
        upgrades: {
          lift: parsed.upgrades?.lift ?? 0,
          draft: parsed.upgrades?.draft ?? 0,
          speed: parsed.upgrades?.speed ?? 0,
        },
        bestScore: typeof parsed.bestScore === 'number' ? parsed.bestScore : 0,
        bestTimeSeconds: typeof parsed.bestTimeSeconds === 'number' ? parsed.bestTimeSeconds : null,
        bestMedal: parsed.bestMedal ?? 'none',
        completedRuns: typeof parsed.completedRuns === 'number' ? parsed.completedRuns : 0,
      };
    } catch {
      return this.cloneState(DEFAULT_STATE);
    }
  }

  private save(): void {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      // Sandboxed iframe without localStorage; keep in-memory progression smoothly
    }
  }

  private cloneState(s: ProgressionState): ProgressionState {
    return {
      ...s,
      unlockedPlanes: [...s.unlockedPlanes],
      unlockedTrails: [...s.unlockedTrails],
      upgrades: { ...s.upgrades },
    };
  }

  getSnapshot(): ProgressionState {
    return this.cloneState(this.state);
  }

  getSelectedPlaneSpec(): PlaneSpec {
    return PLANE_CATALOG.find((p) => p.id === this.state.selectedPlane) ?? PLANE_CATALOG[0];
  }

  getSelectedTrailSpec(): TrailSpec {
    return TRAIL_CATALOG.find((t) => t.id === this.state.selectedTrail) ?? TRAIL_CATALOG[0];
  }

  addStars(amount: number): void {
    this.state.starBank += Math.max(0, Math.round(amount));
    this.save();
  }

  selectOrBuyPlane(id: PlaneId): boolean {
    const spec = PLANE_CATALOG.find((p) => p.id === id);
    if (!spec) return false;
    if (this.state.unlockedPlanes.includes(id)) {
      this.state.selectedPlane = id;
      this.save();
      return true;
    }
    if (this.state.starBank < spec.cost) return false;
    this.state.starBank -= spec.cost;
    this.state.unlockedPlanes.push(id);
    this.state.selectedPlane = id;
    this.save();
    return true;
  }

  selectOrBuyTrail(id: TrailId): boolean {
    const spec = TRAIL_CATALOG.find((t) => t.id === id);
    if (!spec) return false;
    if (this.state.unlockedTrails.includes(id)) {
      this.state.selectedTrail = id;
      this.save();
      return true;
    }
    if (this.state.starBank < spec.cost) return false;
    this.state.starBank -= spec.cost;
    this.state.unlockedTrails.push(id);
    this.state.selectedTrail = id;
    this.save();
    return true;
  }

  buyUpgrade(key: UpgradeKey): boolean {
    const lvl = this.state.upgrades[key];
    if (lvl >= UPGRADE_COSTS.length) return false;
    const cost = UPGRADE_COSTS[lvl];
    if (this.state.starBank < cost) return false;
    this.state.starBank -= cost;
    this.state.upgrades[key] = lvl + 1;
    this.save();
    return true;
  }

  recordJourneyCompletion(elapsedSeconds: number, score: number): {
    medal: MedalRank;
    bonusStars: number;
    isNewBest: boolean;
  } {
    const { medal, bonusStars } = computeJourneyMedal(elapsedSeconds, score);
    let isNewBest = false;

    if (score > this.state.bestScore) {
      this.state.bestScore = score;
      isNewBest = true;
    }
    if (this.state.bestTimeSeconds === null || elapsedSeconds < this.state.bestTimeSeconds) {
      this.state.bestTimeSeconds = Math.round(elapsedSeconds * 10) / 10;
      isNewBest = true;
    }
    if (MEDAL_ORDER[medal] > MEDAL_ORDER[this.state.bestMedal]) {
      this.state.bestMedal = medal;
    }
    this.state.completedRuns += 1;
    this.state.starBank += bonusStars;
    this.save();

    return { medal, bonusStars, isNewBest };
  }
}
