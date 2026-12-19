import * as THREE from 'three';

export type ZoneId = 'bedroom' | 'office' | 'city';

export type LightingMood = 'morning' | 'golden' | 'twilight';

export type CameraMode = 'chase' | 'cinematic' | 'nose';

export type GameMode = 'journey' | 'freeflight';

export type GamePhase = 'title' | 'playing' | 'paused' | 'crashed' | 'completed';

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
  direction: THREE.Vector3; // normalized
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
  boostEnergy: number; // 0..100
  inThermal: boolean;
  inWindTunnel: boolean;
  nearMissFlash: number; // timestamp or counter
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
  nextRingAngle: number | null; // relative yaw in radians to next uncollected ring
  nextRingDist: number | null;
  nextRingPitch: number | null;
  elapsedSeconds: number;
  crashReason: string;
}
