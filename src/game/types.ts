import * as THREE from 'three';

export type ZoneId = 'bedroom' | 'office' | 'city';

export type LightingMood = 'morning' | 'golden' | 'twilight';

export type CameraMode = 'chase' | 'cinematic' | 'nose';

export type GameMode = 'endless' | 'journey' | 'freeflight';

export interface ActiveBounty {
  id: string;
  title: string;
  progress: number;
  target: number;
  rewardStars: number;
}

export type GamePhase = 'title' | 'playing' | 'paused' | 'crashed' | 'completed';

export type PlaneId = 'classic' | 'swallowtail' | 'jet' | 'phoenix';

export type TrailId = 'ivory' | 'gold' | 'mint' | 'coral' | 'aurora';

export type MedalRank = 'none' | 'bronze' | 'silver' | 'gold';

export type UpgradeKey = 'lift' | 'draft' | 'speed';

export type MissionId =
  | 'thermal_rider'
  | 'daredevil_skim'
  | 'star_collector'
  | 'bridge_underpass'
  | 'ring_streak'
  | 'gold_aviator';

export interface MissionSpec {
  id: MissionId;
  title: string;
  desc: string;
  target: number;
  rewardStars: number;
}

export const MISSION_CATALOG: MissionSpec[] = [
  {
    id: 'thermal_rider',
    title: 'Thermal Rider',
    desc: 'Catch 3 warm updraft thermals',
    target: 3,
    rewardStars: 6,
  },
  {
    id: 'daredevil_skim',
    title: 'Daredevil Skim',
    desc: 'Pull off 3 Close Call skims',
    target: 3,
    rewardStars: 8,
  },
  {
    id: 'star_collector',
    title: 'Origami Hunter',
    desc: 'Collect 10 Origami Stars',
    target: 10,
    rewardStars: 8,
  },
  {
    id: 'bridge_underpass',
    title: 'Bridge Threader',
    desc: 'Fly underneath the Suspension Bridge',
    target: 1,
    rewardStars: 10,
  },
  {
    id: 'ring_streak',
    title: 'Flow State',
    desc: 'Reach a 6x Golden Ring combo',
    target: 6,
    rewardStars: 10,
  },
  {
    id: 'gold_aviator',
    title: 'Gold Aviator',
    desc: 'Earn a Gold Medal on any stage',
    target: 1,
    rewardStars: 15,
  },
];

export interface StageRecord {
  bestMedal: MedalRank;
  bestTimeSeconds: number | null;
  bestScore: number;
}

export interface PlaneSpec {
  id: PlaneId;
  assetName: 'paper_plane' | 'plane_swallowtail' | 'plane_jet' | 'plane_phoenix';
  name: string;
  tagline: string;
  cost: number;
  accent: string;
  speedRating: number;   // 1..5
  liftRating: number;    // 1..5
  agilityRating: number; // 1..5
  speedMult: number;
  liftMult: number;
  agilityMult: number;
  wingtipOffset: [number, number, number]; // [absX, y, z] for ribbon trail anchors
}

export interface TrailSpec {
  id: TrailId;
  name: string;
  cost: number;
  color: string;
  isAurora?: boolean;
}

export const PLANE_CATALOG: PlaneSpec[] = [
  {
    id: 'classic',
    assetName: 'paper_plane',
    name: 'Classic Dart',
    tagline: 'Balanced cream origami dart with coral trim',
    cost: 0,
    accent: '#e86a4a',
    speedRating: 3,
    liftRating: 3,
    agilityRating: 3,
    speedMult: 1.0,
    liftMult: 1.0,
    agilityMult: 1.0,
    wingtipOffset: [0.9, 0.22, 0.78],
  },
  {
    id: 'swallowtail',
    assetName: 'plane_swallowtail',
    name: 'Emerald Swallowtail',
    tagline: 'Wide gull-wings engineered for effortless thermal soaring',
    cost: 15,
    accent: '#28a782',
    speedRating: 3,
    liftRating: 5,
    agilityRating: 4,
    speedMult: 1.04,
    liftMult: 1.32,
    agilityMult: 1.15,
    wingtipOffset: [1.16, 0.08, 0.34],
  },
  {
    id: 'jet',
    assetName: 'plane_jet',
    name: 'Crimson Delta Jet',
    tagline: 'Supersonic twin-fin dart built for scorching speed runs',
    cost: 35,
    accent: '#dc3b3b',
    speedRating: 5,
    liftRating: 3,
    agilityRating: 4,
    speedMult: 1.24,
    liftMult: 1.05,
    agilityMult: 1.22,
    wingtipOffset: [0.78, 0.04, 0.84],
  },
  {
    id: 'phoenix',
    assetName: 'plane_phoenix',
    name: 'Gilded Phoenix',
    tagline: 'Royal obsidian-navy glider inlaid with 24k gold wings',
    cost: 60,
    accent: '#f5b83d',
    speedRating: 5,
    liftRating: 5,
    agilityRating: 5,
    speedMult: 1.28,
    liftMult: 1.35,
    agilityMult: 1.28,
    wingtipOffset: [1.05, 0.17, 0.18],
  },
];

export const TRAIL_CATALOG: TrailSpec[] = [
  { id: 'ivory', name: 'Ivory Mist', cost: 0, color: '#fff7e8' },
  { id: 'gold', name: 'Solar Gold', cost: 10, color: '#ffd166' },
  { id: 'mint', name: 'Mint Breeze', cost: 20, color: '#64f4d8' },
  { id: 'coral', name: 'Sunset Coral', cost: 30, color: '#ff785a' },
  { id: 'aurora', name: 'Aurora Prism', cost: 45, color: '#9df0ff', isAurora: true },
];

export interface ProgressionState {
  starBank: number;
  unlockedPlanes: PlaneId[];
  selectedPlane: PlaneId;
  unlockedTrails: TrailId[];
  selectedTrail: TrailId;
  upgrades: Record<UpgradeKey, number>; // 0..3 (displayed as Lv 1..4)
  bestScore: number;
  bestEndlessScore: number;
  bestEndlessRings: number;
  bestTimeSeconds: number | null;
  bestMedal: MedalRank;
  completedRuns: number;
  unlockedStages: number; // 1..5
  stageRecords: Record<string, StageRecord>;
  missionProgress: Record<MissionId, number>;
  completedMissions: MissionId[];
}

export interface ZoneDefinition {
  id: ZoneId;
  name: string;
  subtitle: string;
  zStart: number;
  zEnd: number;
  spawnPos: [number, number, number];
  spawnYaw: number;
  accentColor: string;
}

export const ZONES: Record<ZoneId, ZoneDefinition> = {
  bedroom: {
    id: 'bedroom',
    name: 'Morning Loft',
    subtitle: 'Sunlit Bedroom',
    zStart: 54,
    zEnd: -48,
    spawnPos: [0, 18.5, 38],
    spawnYaw: 0,
    accentColor: '#f5a962',
  },
  office: {
    id: 'office',
    name: "Architect's Study",
    subtitle: 'Creative Studio Office',
    zStart: -48,
    zEnd: -156,
    spawnPos: [0, 17, -56],
    spawnYaw: 0,
    accentColor: '#6ec6ca',
  },
  city: {
    id: 'city',
    name: 'Skyline Diorama',
    subtitle: 'Miniature Metropolis',
    zStart: -156,
    zEnd: -400,
    spawnPos: [0, 22, -166],
    spawnYaw: 0,
    accentColor: '#ff8a5b',
  },
};

export interface BoxCollider {
  min: THREE.Vector3;
  max: THREE.Vector3;
  label?: string;
}

export interface ThermalVolume {
  id: string;
  position: THREE.Vector3;
  radius: number;
  height: number;
  strength: number;
  color: string;
  label: string;
}

export interface WindTunnel {
  id: string;
  origin: THREE.Vector3;
  direction: THREE.Vector3;
  length: number;
  radius: number;
  strength: number;
}

export interface RingTarget {
  id: number;
  position: THREE.Vector3;
  rotationY: number;
  radius: number;
  zone: ZoneId;
  collected: boolean;
  isGate?: boolean;
  mesh: THREE.Group;
  checkpointPos: THREE.Vector3;
  checkpointYaw: number;
}

export interface StarCollectible {
  id: number;
  position: THREE.Vector3;
  zone: ZoneId;
  collected: boolean;
  mesh: THREE.Group;
  baseY: number;
  phase: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  mode: GameMode;
  zone: ZoneId;
  zoneName: string;
  zoneSubtitle: string;
  zoneBannerText: string | null;
  speed: number;
  altitude: number;
  boostEnergy: number;
  inThermal: boolean;
  inWindTunnel: boolean;
  nearMissFlash: number;
  nearMissCount: number;
  score: number;
  combo: number;
  ringsCollected: number;
  totalRings: number;
  starsCollected: number;
  totalStars: number;
  cameraMode: CameraMode;
  mood: LightingMood;
  muted: boolean;
  mouseSteer: boolean;
  nextRingAngle: number | null;
  nextRingDist: number | null;
  nextRingPitch: number | null;
  elapsedSeconds: number;
  crashReason: string;
  activeStageId: string;
  activeStageNumber: number;
  activeStageName: string;
  hasNextStage: boolean;
  runMedal: MedalRank;
  runBonusStars: number;
  runStarsDoubled: boolean;
  reviveUsedThisRun: boolean;
  isNewBest: boolean;
  missionToast: string | null;
  discoveredLandmarks: string[];
  sessionSeconds: number;
  hearts: number;
  maxHearts: number;
  shieldFlash: number;
  endlessTimeLeft: number;
  endlessWave: number;
  endlessRingsCleared: number;
  activeBounty: ActiveBounty | null;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  progression: ProgressionState;
}
