import {
  MISSION_CATALOG,
  MedalRank,
  MissionId,
  PLANE_CATALOG,
  PlaneId,
  PlaneSpec,
  ProgressionState,
  StageRecord,
  TRAIL_CATALOG,
  TrailId,
  TrailSpec,
  UpgradeKey,
} from './types';
import { STAGES, StageSpec } from './Stages';
import { portalSDK } from './PortalSDK';

const STORAGE_KEY = 'paper_drift_progression_v2';

const DEFAULT_MISSIONS: Record<MissionId, number> = {
  thermal_rider: 0,
  daredevil_skim: 0,
  star_collector: 0,
  bridge_underpass: 0,
  ring_streak: 0,
  gold_aviator: 0,
};

const DEFAULT_STATE: ProgressionState = {
  starBank: 6,
  unlockedPlanes: ['classic'],
  selectedPlane: 'classic',
  unlockedTrails: ['ivory'],
  selectedTrail: 'ivory',
  upgrades: { lift: 0, draft: 0, speed: 0 },
  bestScore: 0,
  bestEndlessScore: 0,
  bestEndlessRings: 0,
  bestTimeSeconds: null,
  bestMedal: 'none',
  completedRuns: 0,
  unlockedStages: STAGES.length,
  stageRecords: {},
  missionProgress: { ...DEFAULT_MISSIONS },
  completedMissions: [],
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

export function computeStageMedal(
  stage: StageSpec,
  elapsedSeconds: number
): { medal: MedalRank; bonusStars: number } {
  if (elapsedSeconds <= stage.goldSeconds) {
    return { medal: 'gold', bonusStars: stage.goldBonusStars };
  }
  if (elapsedSeconds <= stage.silverSeconds) {
    return { medal: 'silver', bonusStars: stage.silverBonusStars };
  }
  return { medal: 'bronze', bonusStars: stage.bronzeBonusStars };
}

/**
 * Persistent Hangar, 5-Stage Records & Mini-Missions Store
 * with safe in-memory fallback for sandboxed web-portal iframes.
 */
export class ProgressionStore {
  private state: ProgressionState;

  constructor() {
    this.state = this.load();
  }

  /**
   * Hydrates cloud save from CrazyGames SDK Data Module or Playgama Bridge Storage
   * once portalSDK.init() resolves.
   */
  async syncFromPortal(): Promise<void> {
    const cloudRaw = await portalSDK.readCloudDataAsync(STORAGE_KEY);
    if (!cloudRaw) return;
    try {
      const parsed = JSON.parse(cloudRaw) as Partial<ProgressionState>;
      this.state = this.mergeParsed(parsed);
    } catch {
      // Keep local state if cloud payload is invalid
    }
  }

  private mergeParsed(parsed: Partial<ProgressionState>): ProgressionState {
    return {
      starBank: typeof parsed.starBank === 'number' ? parsed.starBank : DEFAULT_STATE.starBank,
      unlockedPlanes:
        Array.isArray(parsed.unlockedPlanes) && parsed.unlockedPlanes.length > 0
          ? (parsed.unlockedPlanes as PlaneId[])
          : ['classic'],
      selectedPlane: parsed.selectedPlane ?? 'classic',
      unlockedTrails:
        Array.isArray(parsed.unlockedTrails) && parsed.unlockedTrails.length > 0
          ? (parsed.unlockedTrails as TrailId[])
          : ['ivory'],
      selectedTrail: parsed.selectedTrail ?? 'ivory',
      upgrades: {
        lift: parsed.upgrades?.lift ?? 0,
        draft: parsed.upgrades?.draft ?? 0,
        speed: parsed.upgrades?.speed ?? 0,
      },
      bestScore: typeof parsed.bestScore === 'number' ? parsed.bestScore : 0,
      bestEndlessScore: typeof parsed.bestEndlessScore === 'number' ? parsed.bestEndlessScore : 0,
      bestEndlessRings: typeof parsed.bestEndlessRings === 'number' ? parsed.bestEndlessRings : 0,
      bestTimeSeconds: typeof parsed.bestTimeSeconds === 'number' ? parsed.bestTimeSeconds : null,
      bestMedal: parsed.bestMedal ?? 'none',
      completedRuns: typeof parsed.completedRuns === 'number' ? parsed.completedRuns : 0,
      unlockedStages: STAGES.length,
      stageRecords:
        parsed.stageRecords && typeof parsed.stageRecords === 'object' ? parsed.stageRecords : {},
      missionProgress: {
        ...DEFAULT_MISSIONS,
        ...(parsed.missionProgress ?? {}),
      },
      completedMissions: Array.isArray(parsed.completedMissions)
        ? (parsed.completedMissions as MissionId[])
        : [],
    };
  }

  private load(): ProgressionState {
    // Playgama 3.2.1: never read browser localStorage when running on Playgama (Bridge Storage only)
    if (portalSDK.getProvider() === 'playgama' || (typeof window !== 'undefined' && Boolean(window.bridge))) {
      return this.cloneState(DEFAULT_STATE);
    }
    try {
      const raw =
        portalSDK.readCloudData(STORAGE_KEY) ||
        window.localStorage.getItem(STORAGE_KEY) ||
        window.localStorage.getItem('paper_drift_progression_v1');
      if (!raw) return this.cloneState(DEFAULT_STATE);
      return this.mergeParsed(JSON.parse(raw) as Partial<ProgressionState>);
    } catch {
      return this.cloneState(DEFAULT_STATE);
    }
  }

  private save(): void {
    const serialized = JSON.stringify(this.state);
    portalSDK.writeCloudData(STORAGE_KEY, serialized);
    // Playgama 3.2.1: progress goes through Bridge Storage only on Playgama
    if (portalSDK.getProvider() === 'playgama') return;
    try {
      window.localStorage.setItem(STORAGE_KEY, serialized);
    } catch {
      // Sandboxed iframe fallback
    }
  }

  private cloneState(s: ProgressionState): ProgressionState {
    const recordsCopy: Record<string, StageRecord> = {};
    for (const [k, v] of Object.entries(s.stageRecords)) {
      recordsCopy[k] = { ...v };
    }
    return {
      ...s,
      unlockedPlanes: [...s.unlockedPlanes],
      unlockedTrails: [...s.unlockedTrails],
      upgrades: { ...s.upgrades },
      stageRecords: recordsCopy,
      missionProgress: { ...s.missionProgress },
      completedMissions: [...s.completedMissions],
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

  recordEndlessRun(score: number, ringsCleared: number): { isNewBest: boolean } {
    const isNewBest = score > this.state.bestEndlessScore;
    if (score > this.state.bestEndlessScore) this.state.bestEndlessScore = score;
    if (score > this.state.bestScore) this.state.bestScore = score;
    if (ringsCleared > this.state.bestEndlessRings) this.state.bestEndlessRings = ringsCleared;
    this.state.completedRuns += 1;
    this.save();
    return { isNewBest };
  }

  /**
   * Advances or sets a mission counter. If newly completed, grants stars and returns the completed title.
   */
  progressMission(id: MissionId, amount = 1, mode: 'add' | 'max' = 'add'): {
    completedNow: boolean;
    title: string;
    rewardStars: number;
  } | null {
    if (this.state.completedMissions.includes(id)) return null;
    const spec = MISSION_CATALOG.find((m) => m.id === id);
    if (!spec) return null;

    const prev = this.state.missionProgress[id] ?? 0;
    const next = mode === 'add' ? prev + amount : Math.max(prev, amount);
    this.state.missionProgress[id] = Math.min(spec.target, next);

    if (this.state.missionProgress[id] >= spec.target) {
      this.state.completedMissions.push(id);
      this.state.starBank += spec.rewardStars;
      this.save();
      return { completedNow: true, title: spec.title, rewardStars: spec.rewardStars };
    }

    if (next !== prev) {
      this.save();
    }
    return null;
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

  recordStageCompletion(
    stage: StageSpec,
    elapsedSeconds: number,
    score: number
  ): {
    medal: MedalRank;
    bonusStars: number;
    isNewBest: boolean;
    goldMissionReward: { title: string; rewardStars: number } | null;
  } {
    const { medal, bonusStars } = computeStageMedal(stage, elapsedSeconds);
    const roundedTime = Math.round(elapsedSeconds * 10) / 10;

    const prevRec: StageRecord = this.state.stageRecords[stage.id] ?? {
      bestMedal: 'none',
      bestTimeSeconds: null,
      bestScore: 0,
    };

    let isNewBest = false;
    if (score > prevRec.bestScore) {
      prevRec.bestScore = score;
      isNewBest = true;
    }
    if (prevRec.bestTimeSeconds === null || roundedTime < prevRec.bestTimeSeconds) {
      prevRec.bestTimeSeconds = roundedTime;
      isNewBest = true;
    }
    if (MEDAL_ORDER[medal] > MEDAL_ORDER[prevRec.bestMedal]) {
      prevRec.bestMedal = medal;
    }
    this.state.stageRecords[stage.id] = prevRec;

    // Unlock the next progressive stage!
    if (stage.number >= this.state.unlockedStages && stage.number < STAGES.length) {
      this.state.unlockedStages = stage.number + 1;
    }

    // Global bests
    if (score > this.state.bestScore) this.state.bestScore = score;
    if (MEDAL_ORDER[medal] > MEDAL_ORDER[this.state.bestMedal]) {
      this.state.bestMedal = medal;
    }
    if (this.state.bestTimeSeconds === null || roundedTime < this.state.bestTimeSeconds) {
      this.state.bestTimeSeconds = roundedTime;
    }

    this.state.completedRuns += 1;
    this.state.starBank += bonusStars;

    let goldMissionReward: { title: string; rewardStars: number } | null = null;
    if (medal === 'gold') {
      const m = this.progressMission('gold_aviator', 1, 'max');
      if (m) {
        goldMissionReward = { title: m.title, rewardStars: m.rewardStars };
      }
    }

    this.save();
    return { medal, bonusStars, isNewBest, goldMissionReward };
  }
}
