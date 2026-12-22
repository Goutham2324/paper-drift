import { LightingMood, ZoneId } from './types';

export interface StageRingDef {
  pos: [number, number, number];
  rotY?: number;
  radius?: number;
  zone: ZoneId;
  isGate?: boolean;
}

export interface StageSpec {
  id: string;
  number: number;
  name: string;
  subtitle: string;
  startZone: ZoneId;
  mood: LightingMood;
  goldSeconds: number;
  silverSeconds: number;
  goldBonusStars: number;
  silverBonusStars: number;
  bronzeBonusStars: number;
  rings: StageRingDef[];
}

const BEDROOM_RINGS: StageRingDef[] = [
  { pos: [0, 17, 20], zone: 'bedroom' },
  { pos: [-12, 16, 4], rotY: 0.25, zone: 'bedroom' },
  { pos: [-28, 19, -12], rotY: -0.35, zone: 'bedroom' },
  { pos: [8, 17, -26], rotY: 0.3, zone: 'bedroom' },
  { pos: [0, 14.5, -48], radius: 6.2, zone: 'bedroom', isGate: true },
];

const OFFICE_RINGS: StageRingDef[] = [
  { pos: [-8, 15, -68], rotY: 0.15, zone: 'office' },
  { pos: [14, 21, -84], rotY: -0.25, zone: 'office' },
  { pos: [18, 22, -106], rotY: 0.25, zone: 'office' },
  { pos: [-1, 18.5, -118], radius: 4.8, zone: 'office' },
  { pos: [6, 17, -138], rotY: -0.15, zone: 'office' },
  { pos: [0, 18, -156], radius: 7.4, zone: 'office', isGate: true },
];

const CITY_RINGS: StageRingDef[] = [
  { pos: [0, 20, -184], zone: 'city' },
  { pos: [0, 21, -215], radius: 6.8, zone: 'city' },
  { pos: [-26, 22, -252], rotY: 0.32, zone: 'city' },
  { pos: [-16, 26, -288], rotY: -0.35, zone: 'city' },
  { pos: [0, 20, -334], radius: 8.2, zone: 'city', isGate: true },
];

/**
 * 5 Progressive Portal-Ready Stages designed for 10+ minute repeat play sessions.
 */
export const STAGES: StageSpec[] = [
  {
    id: 'stage_1_loft',
    number: 1,
    name: 'Morning Loft Warmup',
    subtitle: 'Sunlit Bedroom Sprint · 5 Rings',
    startZone: 'bedroom',
    mood: 'morning',
    goldSeconds: 22,
    silverSeconds: 34,
    goldBonusStars: 10,
    silverBonusStars: 6,
    bronzeBonusStars: 4,
    rings: BEDROOM_RINGS,
  },
  {
    id: 'stage_2_study',
    number: 2,
    name: 'Studio Wind Tunnel',
    subtitle: "Architect's Office · 6 Rings",
    startZone: 'office',
    mood: 'morning',
    goldSeconds: 26,
    silverSeconds: 38,
    goldBonusStars: 12,
    silverBonusStars: 8,
    bronzeBonusStars: 5,
    rings: OFFICE_RINGS,
  },
  {
    id: 'stage_3_skyline',
    number: 3,
    name: 'Harbor Bridge Slalom',
    subtitle: 'Miniature Metropolis · 6 Rings',
    startZone: 'city',
    mood: 'golden',
    goldSeconds: 34,
    silverSeconds: 48,
    goldBonusStars: 14,
    silverBonusStars: 9,
    bronzeBonusStars: 6,
    rings: [
      { pos: [0, 15.8, -180], radius: 6.4, zone: 'city' },
      { pos: [0, 6.8, -217], radius: 7.4, zone: 'city' }, // Forgiving Bridge Underpass!
      { pos: [-20, 16.5, -254], rotY: 0.28, radius: 6.6, zone: 'city' },
      { pos: [-34, 24.5, -276], rotY: -0.22, radius: 6.8, zone: 'city' }, // Park Fountain Thermal Climb!
      { pos: [10, 22, -306], rotY: 0.22, radius: 6.8, zone: 'city' },
      { pos: [0, 20, -334], radius: 9.0, zone: 'city', isGate: true },
    ],
  },
  {
    id: 'stage_4_grand',
    number: 4,
    name: 'Grand Three-World Tour',
    subtitle: 'Bedroom → Office → Skyline · 16 Rings',
    startZone: 'bedroom',
    mood: 'golden',
    goldSeconds: 74,
    silverSeconds: 104,
    goldBonusStars: 18,
    silverBonusStars: 12,
    bronzeBonusStars: 8,
    rings: [...BEDROOM_RINGS, ...OFFICE_RINGS, ...CITY_RINGS],
  },
  {
    id: 'stage_5_twilight',
    number: 5,
    name: 'Twilight Speed Trial',
    subtitle: 'Glowing Neon Skyline · 16 Rings',
    startZone: 'bedroom',
    mood: 'twilight',
    goldSeconds: 64,
    silverSeconds: 90,
    goldBonusStars: 24,
    silverBonusStars: 15,
    bronzeBonusStars: 10,
    rings: [...BEDROOM_RINGS, ...OFFICE_RINGS, ...CITY_RINGS],
  },
];

export function getStageById(id: string): StageSpec {
  return STAGES.find((s) => s.id === id) ?? STAGES[0];
}
