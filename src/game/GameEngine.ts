import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

import {
  ActiveBounty,
  CameraMode,
  GameMode,
  GamePhase,
  HudSnapshot,
  LightingMood,
  MedalRank,
  PlaneId,
  TrailId,
  UpgradeKey,
  ZONES,
  ZoneId,
} from './types';
import { ProceduralTextures } from './ProceduralTextures';
import { AssetLoader } from './AssetLoader';
import { AudioEngine } from './AudioEngine';
import { ColorGradeShader, createSkyDomeMaterial, MOOD_PALETTES } from './Shaders';
import { PaperPlaneModel } from './PaperPlaneModel';
import { FlightInput, FlightPhysics } from './FlightPhysics';
import { WorldBuilder } from './WorldBuilder';
import { ProgressionStore } from './ProgressionStore';
import { portalSDK, GAME_VERSION } from './PortalSDK';
import { getStageById, STAGES, StageSpec } from './Stages';

interface SparkBurst {
  points: THREE.Points;
  velocities: Float32Array;
  age: number;
  maxAge: number;
}

export class GameEngine {
  private container: HTMLElement;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private onAssetsReady?: () => void;
  private onLoadProgress?: (percent: number) => void;

  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer;
  private bloomPass: UnrealBloomPass;
  private gradePass: ShaderPass;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;

  private textures = new ProceduralTextures();
  private assets = new AssetLoader();
  private audio = new AudioEngine();
  private physics = new FlightPhysics();
  private progression = new ProgressionStore();
  private plane!: PaperPlaneModel;
  private world!: WorldBuilder;

  private skyMat!: THREE.ShaderMaterial;
  private sunLight!: THREE.DirectionalLight;
  private rimLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private pmremGenerator!: THREE.PMREMGenerator;
  private envRT: THREE.WebGLRenderTarget | null = null;
  private fog!: THREE.FogExp2;

  private phase: GamePhase = 'title';
  private mode: GameMode = 'journey';
  private mood: LightingMood = 'golden';
  private cameraMode: CameraMode = 'chase';
  private currentZone: ZoneId = 'bedroom';
  private mouseSteer = false;

  private score = 0;
  private combo = 0;
  private comboTimer = 0;
  private nearMissCount = 0;
  private nearMissFlash = 0;
  private elapsedSeconds = 0;
  private crashReason = '';
  private activeStage: StageSpec = STAGES[0];
  private runMedal: MedalRank = 'none';
  private runBonusStars = 0;
  private runStarsDoubled = false;
  private reviveUsedThisRun = false;
  private isNewBest = false;

  // Bounded 30s active-gameplay performance_sample accumulator
  private perfWindowStartMs = 0;
  private perfActiveMs = 0;
  private perfFrameTimes: number[] = [];
  private perfOver50 = 0;
  private perfOver100 = 0;
  private perfOver250 = 0;
  private perfOver500 = 0;
  private perfOver1000 = 0;
  private perfMaxFrameMs = 0;
  private qualityTier: 'high' | 'medium' | 'low' = 'high';
  private shadowFrameToggle = 0;
  private lowFpsAccumMs = 0;
  private lowFpsFrames = 0;
  private zoneBannerText: string | null = null;
  private zoneBannerTimer = 0;
  private missionToast: string | null = null;
  private missionToastTimer = 0;
  private wasInThermal = false;
  private discoveredLandmarks = new Set<string>();
  private sessionSeconds = 0;

  // v2.4.0 Retention Systems: 3 Paper-Shield Hearts, Endless Sky Drift & Rolling Micro-Bounties
  private readonly maxHearts = 3;
  private hearts = 3;
  private shieldFlash = 0;
  private ringsSinceHeartHeal = 0;

  private endlessTimeLeft = 45;
  private endlessWave = 1;
  private endlessRingsCleared = 0;
  private endlessNextSpawnIndex = 0;
  private endlessRingIdCounter = 0;

  private bountyIndex = 0;
  private bountyProgress = 0;
  private bountyScoreAnchor = 0;
  private readonly bountyPool: ReadonlyArray<{
    id: string;
    kind: 'rings' | 'speed' | 'bridge' | 'nearmiss' | 'stars' | 'wonder' | 'combo' | 'thermal' | 'score';
    title: string;
    target: number;
    rewardStars: number;
  }> = [
    { id: 'b_rings3', kind: 'rings', title: 'Clear 3 Golden Rings', target: 3, rewardStars: 3 },
    { id: 'b_speed', kind: 'speed', title: 'Hit 100 km/h Airspeed', target: 1, rewardStars: 3 },
    { id: 'b_bridge', kind: 'bridge', title: 'Fly Under Red Bridge', target: 1, rewardStars: 4 },
    { id: 'b_skim', kind: 'nearmiss', title: 'Pull Off a Close Call', target: 1, rewardStars: 3 },
    { id: 'b_rings5', kind: 'rings', title: 'Clear 5 Golden Rings', target: 5, rewardStars: 4 },
    { id: 'b_combo', kind: 'combo', title: 'Reach a 4x Ring Streak', target: 4, rewardStars: 4 },
    { id: 'b_thermal', kind: 'thermal', title: 'Ride a Thermal Updraft', target: 1, rewardStars: 3 },
    { id: 'b_wonder', kind: 'wonder', title: 'Find a Skyline Wonder', target: 1, rewardStars: 4 },
    { id: 'b_stars', kind: 'stars', title: 'Grab 2 Origami Stars', target: 2, rewardStars: 3 },
    { id: 'b_score', kind: 'score', title: 'Earn +1,200 Flight PTS', target: 1200, rewardStars: 5 },
  ];

  // Scenic 16-waypoint Jade Harbor + Bridge + 6-Wonder circuit for Endless Sky Drift
  private readonly endlessCircuit: ReadonlyArray<[number, number, number]> = [
    [0, 15.5, -190],
    [0, 7.6, -216],
    [-6, 17.5, -254],
    [-22, 24.0, -300],
    [-12, 30.0, -365],
    [28, 34.0, -445],
    [92, 36.0, -520],
    [160, 38.0, -570],
    [212, 35.0, -500],
    [186, 34.0, -410],
    [115, 32.0, -352],
    [18, 36.0, -382],
    [-92, 36.0, -440],
    [-172, 34.0, -390],
    [-122, 29.0, -295],
    [-40, 23.0, -218],
  ];

  private readonly landmarkSpots: ReadonlyArray<{ id: string; name: string; x: number; z: number; radius: number }> = [
    { id: 'TAJ', name: 'Taj Mahal', x: 0, z: -690, radius: 92 },
    { id: 'DEL', name: 'India Gate', x: -235, z: -690, radius: 74 },
    { id: 'LOTUS', name: 'Lotus Temple', x: 235, z: -690, radius: 74 },
    { id: 'HYD', name: 'Charminar', x: -260, z: -475, radius: 72 },
    { id: 'BOM', name: 'Gateway of India', x: 265, z: -465, radius: 72 },
    { id: 'BLR', name: 'Garden Skyline', x: -104, z: -236, radius: 64 },
  ];

  private lastCheckpointPos: [number, number, number] = [...ZONES.bedroom.spawnPos];
  private lastCheckpointYaw = 0;

  private keys = new Set<string>();
  private mouseNorm = { x: 0, y: 0 };
  private touchInput: FlightInput = { pitch: 0, turn: 0, boost: false };
  private userMutedPref = false;
  private unsubPortalMute: (() => void) | null = null;
  private unsubPortalPause: (() => void) | null = null;

  private camPos = new THREE.Vector3(0, 22, 46);
  private camLook = new THREE.Vector3(0, 17, 20);
  private sparkBursts: SparkBurst[] = [];
  private sparkTex: THREE.CanvasTexture | null = null;

  private rafId = 0;
  private lastFrameTime = 0;
  private clockTime = 0;
  private hudEmitAccum = 0;
  private disposed = false;
  private ready = false;

  constructor(
    container: HTMLElement,
    onHudUpdate: (snapshot: HudSnapshot) => void,
    onAssetsReady?: () => void,
    onLoadProgress?: (percent: number) => void
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.onAssetsReady = onAssetsReady;
    this.onLoadProgress = onLoadProgress;

    // Detect likely mobile/low-core devices upfront so first frames stay silky smooth
    const cores = typeof navigator !== 'undefined' ? (navigator.hardwareConcurrency || 6) : 6;
    const isTouch = typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0);
    if (isTouch || cores <= 4) {
      this.qualityTier = 'medium';
    }

    // 1. WebGLRenderer with ACES Filmic tone mapping & soft shadows
    this.renderer = new THREE.WebGLRenderer({ antialias: this.qualityTier === 'high', powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(this.qualityTier === 'high' ? Math.min(window.devicePixelRatio, 1.5) : 1.0);
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.98;
    container.appendChild(this.renderer.domElement);

    // 2. Scene, Camera, Fog & TRUE Outdoor Sky-Dome PMREM Environment (reflects real sun, sky & ocean!)
    this.scene = new THREE.Scene();
    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.rebuildSkyEnvironment(this.mood);
    this.scene.environmentIntensity = 0.72;

    const p = MOOD_PALETTES[this.mood];
    this.fog = new THREE.FogExp2(p.fogColor.getHex(), p.fogDensity);
    this.scene.fog = this.fog;

    this.camera = new THREE.PerspectiveCamera(
      62,
      container.clientWidth / Math.max(container.clientHeight, 1),
      0.2,
      2000
    );

    // 3. Fast 60-fps filmic post-processing: RenderPass -> Half-Res Bloom -> OutputPass -> Split-Tone Grade
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(
        Math.max(1, Math.round(container.clientWidth * 0.5)),
        Math.max(1, Math.round(container.clientHeight * 0.5))
      ),
      0.22,
      0.42,
      0.94
    );
    this.bloomPass.enabled = this.qualityTier === 'high';
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());
    this.gradePass = new ShaderPass(ColorGradeShader);
    this.gradePass.uniforms.uResolution.value.set(
      Math.max(1, container.clientWidth),
      Math.max(1, container.clientHeight)
    );
    this.composer.addPass(this.gradePass);

    // 4. Lighting & Custom GLSL Sky Dome
    this.setupLightingAndSky();

    // 5. Bind Input, Resize & Tab-Visibility (Portal QA requirement) Listeners
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('mousemove', this.handleMouseMove);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);

    // 6. Subscribe to portal platform muteAudio & pause listeners and preload assets
    this.unsubPortalMute = portalSDK.onPortalMuteChange((portalMuted) => {
      this.audio.setMuted(portalMuted || this.userMutedPref);
      this.emitHud();
    });
    this.unsubPortalPause = portalSDK.onPortalPauseChange((paused) => {
      if (paused) {
        this.audio.setMuted(true);
        if (this.phase === 'playing') this.pause();
      } else {
        this.audio.setMuted(portalSDK.isPortalAudioMuted() || this.userMutedPref);
      }
    });
    void this.initWorldAsync();
  }

  private setupLightingAndSky(): void {
    const p = MOOD_PALETTES[this.mood];

    this.skyMat = createSkyDomeMaterial(this.mood);
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(1650, 36, 24), this.skyMat);
    this.scene.add(skyDome);

    this.hemiLight = new THREE.HemisphereLight(p.hemiSky, p.hemiGround, p.hemiIntensity);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(p.sunColor, p.sunIntensity);
    this.sunLight.position.copy(p.sunDir).multiplyScalar(140);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 420;
    const d = 140;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.04;
    this.sunLight.shadow.radius = 2.6;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Cool opposite rim light (Unreal / Pixar 3-point hero separation on domes, spires & bridge legs!)
    this.rimLight = new THREE.DirectionalLight('#8ac4ff', this.mood === 'twilight' ? 0.85 : 0.62);
    this.rimLight.position.copy(p.sunDir).multiplyScalar(-120);
    this.rimLight.position.y = 55;
    this.scene.add(this.rimLight);
  }

  /**
   * Generates a REAL outdoor sky/horizon/ocean IBL cubemap so glossy skyscraper glass,
   * marble domes, brass finials, and paper wings reflect the actual sunset/twilight sky!
   */
  private rebuildSkyEnvironment(mood: LightingMood): void {
    const envScene = new THREE.Scene();
    const domeMat = createSkyDomeMaterial(mood);
    const envSphere = new THREE.Mesh(new THREE.SphereGeometry(40, 24, 16), domeMat);
    envScene.add(envSphere);

    // Bright soft warm bounce ring simulating sunlit harbor horizon reflection
    const p = MOOD_PALETTES[mood];
    const bounce = new THREE.Mesh(
      new THREE.PlaneGeometry(80, 80),
      new THREE.MeshBasicMaterial({ color: p.waterShallow, side: THREE.DoubleSide })
    );
    bounce.rotation.x = Math.PI * 0.5;
    bounce.position.y = -12;
    envScene.add(bounce);

    const nextRT = this.pmremGenerator.fromScene(envScene, 0.02);
    this.scene.environment = nextRT.texture;
    this.envRT?.dispose();
    this.envRT = nextRT;

    envSphere.geometry.dispose();
    domeMat.dispose();
    bounce.geometry.dispose();
    (bounce.material as THREE.Material).dispose();
  }

  private async initWorldAsync(): Promise<void> {
    // Playgama Bridge MUST initialize before loading assets (Required Startup Order)
    await portalSDK.init();
    if (this.disposed) return;

    await this.assets.preloadAll((pct) => {
      portalSDK.setLoadingProgress(pct);
      this.onLoadProgress?.(pct);
    });
    if (this.disposed) return;

    await this.progression.syncFromPortal();
    this.audio.setMuted(portalSDK.isPortalAudioMuted() || this.userMutedPref);

    this.world = new WorldBuilder(this.textures, this.assets, this.mood);
    this.scene.add(this.world.root);

    this.plane = new PaperPlaneModel(
      this.textures,
      this.assets,
      this.progression.getSelectedPlaneSpec(),
      this.progression.getSelectedTrailSpec()
    );
    this.scene.add(this.plane.group);
    this.scene.add(this.plane.trailGroup);
    this.applyProgressionTuning();

    // Start the panoramic title flyover RIGHT over the shimmering Golden Jade Harbor & Bridge!
    this.camPos.set(-14, 24, -174);
    this.camLook.set(0, 14, -225);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);

    this.physics.reset(ZONES.bedroom.spawnPos, ZONES.bedroom.spawnYaw);
    this.physics.applyToObject(this.plane.group);

    this.ready = true;
    portalSDK.setLoadingProgress(100);
    // Apply initial hardware quality tier before first render
    this.applyQualityTier(this.qualityTier);
    // Render one fast lightweight direct frame before game_ready so canvas is non-blank immediately
    this.renderer.render(this.scene, this.camera);
    void portalSDK.loadingFinished();
    this.onAssetsReady?.();
    this.emitHud();

    this.lastFrameTime = performance.now();
    this.loop(this.lastFrameTime);
  }

  private applyQualityTier(tier: 'high' | 'medium' | 'low'): void {
    this.qualityTier = tier;
    const w = this.container.clientWidth;
    const h = Math.max(this.container.clientHeight, 1);
    if (tier === 'high') {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
      this.bloomPass.enabled = true;
      this.renderer.shadowMap.autoUpdate = true;
      this.renderer.shadowMap.enabled = true;
      this.world?.waterSystem.setReflectionsEnabled(true);
    } else if (tier === 'medium') {
      this.renderer.setPixelRatio(1.0);
      this.bloomPass.enabled = false;
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.autoUpdate = false;
      this.renderer.shadowMap.needsUpdate = true;
      this.world?.waterSystem.setReflectionsEnabled(true);
    } else {
      // Low tier: keep crystal jade water + Voronoi caustics + koi, skip heavy planar pass & shadows!
      this.renderer.setPixelRatio(0.85);
      this.bloomPass.enabled = false;
      this.renderer.shadowMap.enabled = false;
      this.renderer.shadowMap.autoUpdate = false;
      this.world?.waterSystem.setReflectionsEnabled(false);
    }
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
  }

  private applyProgressionTuning(): void {
    const planeSpec = this.progression.getSelectedPlaneSpec();
    const prog = this.progression.getSnapshot();
    this.physics.setTuning({
      speedMult: planeSpec.speedMult * (1 + prog.upgrades.speed * 0.08),
      liftMult: planeSpec.liftMult * (1 + prog.upgrades.lift * 0.11),
      agilityMult: planeSpec.agilityMult * (1 + prog.upgrades.speed * 0.05),
      draftMult: 1 + prog.upgrades.draft * 0.22,
    });
    if (this.plane) {
      this.plane.setPlane(planeSpec);
      this.plane.setTrail(this.progression.getSelectedTrailSpec());
    }
  }

  // -------------------- Public Controls for React UI --------------------

  startGame(mode: GameMode, startZone: ZoneId = 'bedroom', stageId?: string): void {
    if (!this.ready) return;
    this.audio.init();
    this.mode = mode;
    this.phase = 'playing';
    this.score = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.nearMissCount = 0;
    this.elapsedSeconds = 0;
    this.crashReason = '';
    this.runMedal = 'none';
    this.runBonusStars = 0;
    this.runStarsDoubled = false;
    this.reviveUsedThisRun = false;
    this.isNewBest = false;
    this.wasInThermal = false;
    this.hearts = this.maxHearts;
    this.shieldFlash = 0;
    this.ringsSinceHeartHeal = 0;
    this.endlessTimeLeft = 45;
    this.endlessWave = 1;
    this.endlessRingsCleared = 0;
    this.endlessNextSpawnIndex = 0;
    this.endlessRingIdCounter = 0;
    this.bountyProgress = 0;
    this.bountyScoreAnchor = 0;
    this.resetPerfWindow();
    this.applyProgressionTuning();

    let launchZone = startZone;
    if (mode === 'endless') {
      launchZone = 'city';
      this.world.loadStageRings([]);
      for (let i = 0; i < 4; i++) {
        this.spawnNextEndlessRing();
      }
    } else if (mode === 'journey') {
      const chosen = stageId ? getStageById(stageId) : this.activeStage;
      this.activeStage = chosen;
      launchZone = chosen.startZone;
      this.setMood(chosen.mood);
      this.world.loadStageRings(chosen.rings);
    } else {
      this.world.loadStageRings(STAGES[3].rings);
    }
    this.world.resetCollectibles();

    const z = ZONES[launchZone];
    this.currentZone = launchZone;
    this.lastCheckpointPos = [...z.spawnPos];
    this.lastCheckpointYaw = z.spawnYaw;
    this.physics.reset(z.spawnPos, z.spawnYaw);
    this.physics.applyToObject(this.plane.group);
    this.plane.resetTrails();
    this.snapCameraBehindPlane();
    const banner =
      mode === 'endless'
        ? 'Endless Sky Drift · Wave 1'
        : mode === 'journey'
          ? `Stage ${this.activeStage.number} · ${this.activeStage.name}`
          : `${z.name} — ${z.subtitle}`;
    this.showZoneBanner(banner);
    this.audio.setZone(launchZone);
    portalSDK.gameplayStart();
    portalSDK.trackEvent('progression_started', {
      stage_id: mode === 'journey' ? this.activeStage.id : mode,
      stage_index: mode === 'journey' ? this.activeStage.number : 0,
      mode,
      zone: launchZone,
    });
    this.emitHud();
  }

  private spawnNextEndlessRing(): void {
    const len = this.endlessCircuit.length;
    const idx = this.endlessNextSpawnIndex % len;
    const nextIdx = (idx + 1) % len;
    const lap = Math.floor(this.endlessNextSpawnIndex / len);
    const base = this.endlessCircuit[idx];
    const next = this.endlessCircuit[nextIdx];

    // Subtle organic wave offset on later laps while keeping bridge underpass dead-center!
    const isBridge = idx === 1;
    const offsetX = isBridge ? 0 : Math.sin(this.endlessNextSpawnIndex * 1.3 + lap) * 5.5;
    const offsetY = isBridge ? 0 : Math.cos(this.endlessNextSpawnIndex * 0.9 + lap) * 2.2;
    const pos: [number, number, number] = [
      base[0] + offsetX,
      Math.max(7.4, base[1] + offsetY),
      base[2],
    ];
    const rotY = Math.atan2(next[0] - pos[0], next[2] - pos[2]);
    const isGate = this.endlessNextSpawnIndex > 0 && (this.endlessNextSpawnIndex + 1) % 8 === 0;

    this.world.appendRing(
      {
        pos,
        rotY,
        radius: isGate ? 8.2 : 7.4,
        zone: 'city',
        isGate,
      },
      this.endlessRingIdCounter++
    );
    this.endlessNextSpawnIndex += 1;
  }

  private advanceBounty(
    kind: 'rings' | 'speed' | 'bridge' | 'nearmiss' | 'stars' | 'wonder' | 'combo' | 'thermal' | 'score',
    amount: number,
    isAbsolute = false
  ): void {
    const spec = this.bountyPool[this.bountyIndex % this.bountyPool.length];
    if (!spec || spec.kind !== kind) return;
    if (isAbsolute) {
      this.bountyProgress = Math.max(this.bountyProgress, amount);
    } else {
      this.bountyProgress += amount;
    }
    if (this.bountyProgress >= spec.target) {
      this.progression.addStars(spec.rewardStars);
      this.score += 200;
      this.audio.playRingChime(6, true);
      this.spawnSparkBurst(this.physics.position, '#ffd166', 26);
      this.showMissionToast(`Bounty Complete: ${spec.title} (+${spec.rewardStars} ★)`);
      portalSDK.trackEvent('bounty_completed', {
        bounty_id: spec.id,
        reward_stars: spec.rewardStars,
      });
      this.bountyIndex += 1;
      this.bountyProgress = 0;
      this.bountyScoreAnchor = this.score;
    }
  }

  private getActiveBounty(): ActiveBounty {
    const spec = this.bountyPool[this.bountyIndex % this.bountyPool.length];
    return {
      id: spec.id,
      title: spec.title,
      progress: Math.min(spec.target, Math.floor(this.bountyProgress)),
      target: spec.target,
      rewardStars: spec.rewardStars,
    };
  }

  async playNextStage(): Promise<void> {
    if (!this.ready) return;
    const idx = STAGES.findIndex((s) => s.id === this.activeStage.id);
    const next = STAGES[idx + 1] ?? STAGES[0];
    await portalSDK.requestMidgameBreak((mute) => {
      this.audio.setMuted(mute || portalSDK.isPortalAudioMuted() || this.userMutedPref);
    }, 'next_stage');
    this.startGame('journey', next.startZone, next.id);
  }

  async restartCurrentRun(): Promise<void> {
    if (!this.ready) return;
    // Show interstitial at natural pause (completed, crashed, or pause replay); Bridge manages cadence!
    if (this.phase === 'completed' || this.phase === 'crashed' || this.phase === 'paused') {
      await portalSDK.requestMidgameBreak((mute) => {
        this.audio.setMuted(mute || portalSDK.isPortalAudioMuted() || this.userMutedPref);
      }, 'replay_stage');
    }
    if (this.mode === 'endless') {
      this.startGame('endless', 'city');
    } else {
      this.startGame(this.mode, this.activeStage.startZone, this.activeStage.id);
    }
  }

  async reviveWithAd(): Promise<boolean> {
    if (this.reviveUsedThisRun || (this.phase !== 'crashed' && !(this.phase === 'completed' && this.mode === 'endless'))) return false;
    this.audio.init();
    const granted = await portalSDK.requestRewardedBonus((mute) => {
      this.audio.setMuted(mute || portalSDK.isPortalAudioMuted() || this.userMutedPref);
    }, 'revive');
    if (granted) {
      this.reviveUsedThisRun = true;
      this.phase = 'playing';
      this.crashReason = '';
      this.hearts = this.maxHearts;
      if (this.mode === 'endless') {
        this.endlessTimeLeft = Math.max(this.endlessTimeLeft, 25);
      }
      // Keep ring combo alive + grant full Hearts, 100% boost & +5 Hangar Stars!
      this.physics.reset(this.lastCheckpointPos, this.lastCheckpointYaw);
      this.physics.boostEnergy = 100;
      this.progression.addStars(5);
      this.physics.applyToObject(this.plane.group);
      this.plane.resetTrails();
      this.snapCameraBehindPlane();
      this.audio.playRingChime(5, true);
      portalSDK.gameplayStart();
      portalSDK.trackEvent('revive_completed', {
        stage_id: this.mode === 'journey' ? this.activeStage.id : this.mode,
      });
      this.emitHud();
    }
    return granted;
  }

  trackHangarOpened(source: string): void {
    portalSDK.trackEvent('hangar_opened', { source });
  }

  async doubleRunBonusStars(): Promise<boolean> {
    if (this.runStarsDoubled || this.runBonusStars <= 0) return false;
    this.audio.init();
    const granted = await portalSDK.requestRewardedBonus((mute) => {
      this.audio.setMuted(mute || portalSDK.isPortalAudioMuted() || this.userMutedPref);
    });
    if (granted) {
      this.progression.addStars(this.runBonusStars);
      this.runStarsDoubled = true;
      this.audio.playRingChime(6, true);
      portalSDK.happytime();
      this.emitHud();
    }
    return granted;
  }

  // -------------------- Hangar & Portal SDK Controls --------------------

  selectOrBuyPlane(id: PlaneId): boolean {
    const ok = this.progression.selectOrBuyPlane(id);
    if (ok) {
      this.audio.init();
      this.audio.playStarSparkle();
      this.applyProgressionTuning();
      this.emitHud();
    }
    return ok;
  }

  selectOrBuyTrail(id: TrailId): boolean {
    const ok = this.progression.selectOrBuyTrail(id);
    if (ok) {
      this.audio.init();
      this.audio.playStarSparkle();
      this.applyProgressionTuning();
      this.emitHud();
    }
    return ok;
  }

  buyUpgrade(key: UpgradeKey): boolean {
    const ok = this.progression.buyUpgrade(key);
    if (ok) {
      this.audio.init();
      this.audio.playRingChime(3, false);
      this.applyProgressionTuning();
      this.emitHud();
    }
    return ok;
  }

  async claimRewardedStarBonus(): Promise<boolean> {
    this.audio.init();
    const granted = await portalSDK.requestRewardedBonus((mute) => {
      this.audio.setMuted(mute || portalSDK.isPortalAudioMuted() || this.userMutedPref);
    });
    if (granted) {
      this.progression.addStars(15);
      this.audio.playRingChime(5, true);
      this.emitHud();
    }
    return granted;
  }

  setTouchInput(pitch: number, turn: number, boost: boolean): void {
    this.touchInput.pitch = THREE.MathUtils.clamp(pitch, -1, 1);
    this.touchInput.turn = THREE.MathUtils.clamp(turn, -1, 1);
    this.touchInput.boost = boost;
  }

  teleportToZone(zone: ZoneId): void {
    if (!this.ready) return;
    this.audio.init();
    const z = ZONES[zone];
    this.currentZone = zone;
    this.lastCheckpointPos = [...z.spawnPos];
    this.lastCheckpointYaw = z.spawnYaw;
    this.physics.reset(z.spawnPos, z.spawnYaw);
    this.physics.applyToObject(this.plane.group);
    this.plane.resetTrails();
    this.snapCameraBehindPlane();
    if (this.phase === 'crashed' || this.phase === 'paused') {
      this.phase = 'playing';
    }
    this.showZoneBanner(`${z.name} — ${z.subtitle}`);
    this.audio.setZone(zone);
    this.emitHud();
  }

  respawnAtCheckpoint(): void {
    if (!this.ready) return;
    this.audio.init();
    this.phase = 'playing';
    this.crashReason = '';
    this.combo = 0;
    this.hearts = this.maxHearts;
    if (this.mode === 'endless' && this.endlessTimeLeft < 18) {
      this.endlessTimeLeft = 18;
    }
    this.physics.reset(this.lastCheckpointPos, this.lastCheckpointYaw);
    this.physics.applyToObject(this.plane.group);
    this.plane.resetTrails();
    this.snapCameraBehindPlane();
    portalSDK.gameplayStart();
    this.emitHud();
  }

  resume(): void {
    if (this.phase === 'paused') {
      this.phase = 'playing';
      portalSDK.gameplayStart();
      this.emitHud();
    }
  }

  pause(): void {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      portalSDK.gameplayStop();
      this.emitHud();
    }
  }

  async returnToTitle(): Promise<void> {
    if (this.phase === 'crashed' || this.phase === 'completed' || this.phase === 'paused') {
      await portalSDK.requestMidgameBreak((mute) => {
        this.audio.setMuted(mute || portalSDK.isPortalAudioMuted() || this.userMutedPref);
      }, 'return_menu');
    }
    this.phase = 'title';
    portalSDK.gameplayStop();
    this.emitHud();
  }

  setMood(mood: LightingMood): void {
    this.mood = mood;
    const p = MOOD_PALETTES[mood];

    this.skyMat.uniforms.uTopColor.value.copy(p.skyTop);
    this.skyMat.uniforms.uHorizonColor.value.copy(p.skyHorizon);
    this.skyMat.uniforms.uBottomColor.value.copy(p.skyBottom);
    this.skyMat.uniforms.uSunColor.value.copy(p.sunColor);
    this.skyMat.uniforms.uSunDir.value.copy(p.sunDir);

    this.sunLight.color.copy(p.sunColor);
    this.sunLight.intensity = p.sunIntensity;
    this.rimLight.position.copy(p.sunDir).multiplyScalar(-120);
    this.rimLight.position.y = 55;
    this.rimLight.intensity = mood === 'twilight' ? 0.85 : 0.62;
    this.hemiLight.color.copy(p.hemiSky);
    this.hemiLight.groundColor.copy(p.hemiGround);
    this.hemiLight.intensity = p.hemiIntensity;
    this.rebuildSkyEnvironment(mood);

    this.fog.color.copy(p.fogColor);
    this.fog.density = p.fogDensity;

    this.bloomPass.strength = mood === 'twilight' ? 0.34 : mood === 'golden' ? 0.28 : 0.22;

    if (this.world) {
      this.world.waterSystem.setMood(mood);
      for (const wm of this.world.waterMaterials) {
        wm.uniforms.uDeepColor.value.copy(p.waterDeep);
        wm.uniforms.uShallowColor.value.copy(p.waterShallow);
        wm.uniforms.uSunColor.value.copy(p.sunColor);
        wm.uniforms.uSunDir.value.copy(p.sunDir);
      }
      for (const bm of this.world.buildingEmissiveMats) {
        bm.emissiveIntensity = p.buildingGlow;
      }
    }
    this.emitHud();
  }

  cycleCameraMode(): void {
    const order: CameraMode[] = ['chase', 'cinematic', 'nose'];
    const idx = order.indexOf(this.cameraMode);
    this.cameraMode = order[(idx + 1) % order.length];
    this.emitHud();
  }

  toggleMute(): void {
    this.audio.init();
    this.userMutedPref = !this.userMutedPref;
    // CrazyGames platform muteAudio takes priority over in-game toggle
    this.audio.setMuted(portalSDK.isPortalAudioMuted() || this.userMutedPref);
    this.emitHud();
  }

  toggleMouseSteer(): void {
    this.mouseSteer = !this.mouseSteer;
    this.emitHud();
  }

  // -------------------- Input Handling --------------------

  private handleResize = (): void => {
    const w = this.container.clientWidth;
    const h = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    this.bloomPass.resolution.set(Math.max(1, Math.round(w * 0.5)), Math.max(1, Math.round(h * 0.5)));
    this.gradePass.uniforms.uResolution.value.set(Math.max(1, w), Math.max(1, h));
    this.world?.waterSystem.resize(w, h);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      e.preventDefault();
    }
    this.keys.add(code);

    // Playgama 1.5.2: do not bind Escape (browsers reserve Esc for exiting fullscreen). Use P to pause.
    if (code === 'KeyP') {
      if (this.phase === 'playing') this.pause();
      else if (this.phase === 'paused') this.resume();
    } else if ((code === 'Enter' || code === 'Space') && this.phase === 'crashed') {
      this.respawnAtCheckpoint();
    } else if (code === 'Enter' && this.phase === 'completed') {
      if (this.activeStage.number < STAGES.length) void this.playNextStage();
      else void this.restartCurrentRun();
    } else if (code === 'KeyC' && this.phase === 'playing') {
      this.cycleCameraMode();
    } else if (code === 'KeyR' && (this.phase === 'playing' || this.phase === 'crashed')) {
      this.respawnAtCheckpoint();
    } else if (code === 'KeyM' && this.phase === 'playing') {
      this.toggleMouseSteer();
    } else if (code === 'Digit1' && this.phase === 'playing') {
      this.teleportToZone('bedroom');
    } else if (code === 'Digit2' && this.phase === 'playing') {
      this.teleportToZone('office');
    } else if (code === 'Digit3' && this.phase === 'playing') {
      this.teleportToZone('city');
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private handleMouseMove = (e: MouseEvent): void => {
    const rect = this.container.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    this.mouseNorm.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.mouseNorm.y = ((e.clientY - rect.top) / rect.height) * 2 - 1;
  };

  private handleVisibilityChange = (): void => {
    if (document.hidden) {
      this.audio.setMuted(true);
      if (this.phase === 'playing') {
        this.pause();
      }
    } else {
      this.audio.setMuted(portalSDK.isPortalAudioMuted() || this.userMutedPref);
    }
  };

  private readInput(): FlightInput {
    let pitch = 0;
    let turn = 0;

    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) pitch += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) pitch -= 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) turn -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) turn += 1;

    // Blend mobile/tablet touch stick seamlessly
    if (Math.abs(this.touchInput.pitch) > 0.02) pitch = this.touchInput.pitch;
    if (Math.abs(this.touchInput.turn) > 0.02) turn = this.touchInput.turn;

    if (this.mouseSteer && pitch === 0 && turn === 0) {
      turn = THREE.MathUtils.clamp(this.mouseNorm.x * 1.4, -1, 1);
      pitch = THREE.MathUtils.clamp(-this.mouseNorm.y * 1.4, -1, 1);
    }

    const boost =
      this.keys.has('Space') ||
      this.keys.has('ShiftLeft') ||
      this.keys.has('ShiftRight') ||
      this.touchInput.boost;
    return { pitch, turn, boost };
  }

  // -------------------- Main Game Loop --------------------

  private loop = (now: number): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);

    const rawDtMs = Math.max(0, now - this.lastFrameTime);
    const dt = Math.max(0, Math.min(rawDtMs / 1000, 0.05));
    this.lastFrameTime = now;
    this.clockTime += dt;

    if (!this.ready) return;

    if (this.phase === 'playing' && !document.hidden) {
      this.recordPerfFrame(rawDtMs);
    }

    this.world.update(this.clockTime, dt);
    this.updateSparkBursts(dt);

    if (this.zoneBannerTimer > 0) {
      this.zoneBannerTimer -= dt;
      if (this.zoneBannerTimer <= 0) {
        this.zoneBannerText = null;
      }
    }
    if (this.missionToastTimer > 0) {
      this.missionToastTimer -= dt;
      if (this.missionToastTimer <= 0) {
        this.missionToast = null;
      }
    }

    if (this.phase === 'playing') {
      this.stepPlaying(dt);
    } else if (this.phase === 'title') {
      this.stepTitleFlyover(dt);
    } else {
      // Paused / crashed / completed — softly slow wind audio
      this.audio.updateFlight(this.physics.speed, 0, false, false);
    }

    // Keep shadow frustum anchored & dynamically fitted (tight indoors = razor-sharp mullion shadows!)
    const focusZ = this.phase === 'title' ? this.camLook.z : this.physics.position.z;
    const sunDir = MOOD_PALETTES[this.mood].sunDir;
    const targetHalfD = focusZ < -145 ? 128 : 68;
    const sc = this.sunLight.shadow.camera;
    if (Math.abs(sc.right - targetHalfD) > 0.5) {
      const nextD = THREE.MathUtils.lerp(sc.right, targetHalfD, Math.min(1, dt * 2.5));
      sc.left = -nextD;
      sc.right = nextD;
      sc.top = nextD;
      sc.bottom = -nextD;
      sc.updateProjectionMatrix();
    }
    this.sunLight.target.position.set(0, 12, focusZ);
    this.sunLight.position.set(sunDir.x * 140, sunDir.y * 140 + 12, focusZ + sunDir.z * 140);

    // Update shadows every 2nd frame on medium tier to halve shadow draw-call cost
    if (this.qualityTier === 'medium') {
      this.shadowFrameToggle = (this.shadowFrameToggle + 1) & 1;
      if (this.shadowFrameToggle === 0) this.renderer.shadowMap.needsUpdate = true;
    }

    // Update real-time planar harbor water reflection (auto-skipped on low tier!)
    if (this.qualityTier !== 'low') {
      this.world.waterSystem.renderReflection(this.renderer, this.scene, this.camera);
    }

    this.composer.render();

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.06) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  };

  private resetPerfWindow(): void {
    this.perfWindowStartMs = performance.now();
    this.perfActiveMs = 0;
    this.perfFrameTimes = [];
    this.perfOver50 = 0;
    this.perfOver100 = 0;
    this.perfOver250 = 0;
    this.perfOver500 = 0;
    this.perfOver1000 = 0;
    this.perfMaxFrameMs = 0;
  }

  private recordPerfFrame(rawDtMs: number): void {
    // Ignore huge background resume gaps so tab switching doesn't pollute stutter metrics
    if (rawDtMs <= 0 || rawDtMs > 5000) return;
    if (this.perfWindowStartMs === 0) this.perfWindowStartMs = performance.now();
    this.perfActiveMs += rawDtMs;
    this.perfFrameTimes.push(rawDtMs);
    if (rawDtMs > this.perfMaxFrameMs) this.perfMaxFrameMs = rawDtMs;
    if (rawDtMs > 50) this.perfOver50 += 1;
    if (rawDtMs > 100) this.perfOver100 += 1;
    if (rawDtMs > 250) this.perfOver250 += 1;
    if (rawDtMs > 500) this.perfOver500 += 1;
    if (rawDtMs > 1000) this.perfOver1000 += 1;

    // Adaptive FPS scaler: if device averages < 31 FPS over ~2.5s of active play, step down cleanly
    this.lowFpsAccumMs += rawDtMs;
    this.lowFpsFrames += 1;
    if (this.lowFpsAccumMs >= 2600 && this.lowFpsFrames >= 12) {
      const avgMs = this.lowFpsAccumMs / this.lowFpsFrames;
      if (avgMs > 32 && this.qualityTier === 'high') {
        this.applyQualityTier('medium');
      } else if (avgMs > 38 && this.qualityTier === 'medium') {
        this.applyQualityTier('low');
      }
      this.lowFpsAccumMs = 0;
      this.lowFpsFrames = 0;
    }

    if (this.perfActiveMs >= 30_000 && this.perfFrameTimes.length >= 10) {
      const sorted = this.perfFrameTimes.slice().sort((a, b) => a - b);
      const pick = (p: number) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))];
      const p50 = pick(0.5);
      const p95 = pick(0.95);
      const p99 = pick(0.99);
      const fpsAvg = Math.round((this.perfFrameTimes.length / (this.perfActiveMs / 1000)) * 10) / 10;
      const fpsP10 = p95 > 0 ? Math.round((1000 / p95) * 10) / 10 : fpsAvg;
      portalSDK.trackEvent('performance_sample', {
        target_fps: 60,
        window_ms: Math.round(performance.now() - this.perfWindowStartMs),
        active_ms: Math.round(this.perfActiveMs),
        frame_count: this.perfFrameTimes.length,
        fps_avg: fpsAvg,
        fps_p10: fpsP10,
        frame_time_p50_ms: Math.round(p50 * 10) / 10,
        frame_time_p95_ms: Math.round(p95 * 10) / 10,
        frame_time_p99_ms: Math.round(p99 * 10) / 10,
        frame_time_max_ms: Math.round(this.perfMaxFrameMs * 10) / 10,
        frames_over_50ms: this.perfOver50,
        frames_over_100ms: this.perfOver100,
        frames_over_250ms: this.perfOver250,
        frames_over_500ms: this.perfOver500,
        frames_over_1000ms: this.perfOver1000,
        quality_tier: this.qualityTier,
        game_version: GAME_VERSION,
      });
      this.resetPerfWindow();
    }
  }

  private stepTitleFlyover(dt: number): void {
    const t = this.clockTime * 0.14;
    // Open RIGHT over the iconic Golden Jade Harbor, Suspension Bridge & Skyline (instant wow on frame 1!)
    const waypoints = [
      new THREE.Vector3(-14, 24, -174),
      new THREE.Vector3(16, 20, -238),
      new THREE.Vector3(0, 32, -296),
      new THREE.Vector3(-24, 24, -228),
      new THREE.Vector3(18, 22, -96),
      new THREE.Vector3(14, 20, 26),
    ];
    const seg = t % waypoints.length;
    const i0 = Math.floor(seg);
    const i1 = (i0 + 1) % waypoints.length;
    const alpha = seg - i0;
    const smooth = alpha * alpha * (3 - 2 * alpha);

    const targetPos = new THREE.Vector3().lerpVectors(waypoints[i0], waypoints[i1], smooth);
    const lookTarget = targetPos.clone().add(new THREE.Vector3(-targetPos.x * 0.35, -5.5, -42));

    this.camPos.lerp(targetPos, Math.min(1, dt * 1.6));
    this.camLook.lerp(lookTarget, Math.min(1, dt * 1.6));
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);

    // Float the paper plane gracefully ahead of the camera over the Jade Harbor!
    this.plane.group.position.set(
      Math.sin(this.clockTime * 0.9) * 3.5,
      20 + Math.sin(this.clockTime * 1.5) * 0.9,
      -192
    );
    this.plane.group.rotation.set(0.05, Math.sin(this.clockTime * 0.5) * 0.18, -Math.cos(this.clockTime * 0.9) * 0.24);
    this.plane.updateVisuals(dt, this.clockTime, 18, 0.1, false, false);
    this.audio.updateFlight(12, 0, false, false);
  }

  private stepPlaying(dt: number): void {
    this.elapsedSeconds += dt;
    this.sessionSeconds += dt;
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }

    // Endless Sky Drift countdown clock
    if (this.mode === 'endless') {
      this.endlessTimeLeft = Math.max(0, this.endlessTimeLeft - dt);
      if (this.endlessTimeLeft <= 0) {
        const res = this.progression.recordEndlessRun(this.score, this.endlessRingsCleared);
        this.isNewBest = res.isNewBest;
        this.runBonusStars = Math.max(3, Math.floor(this.endlessRingsCleared / 2));
        this.progression.addStars(this.runBonusStars);
        this.phase = 'completed';
        portalSDK.happytime();
        portalSDK.gameplayStop();
        portalSDK.trackEvent('progression_completed', {
          stage_id: 'endless',
          stage_index: 0,
          medal: this.endlessWave >= 3 ? 'gold' : this.endlessWave >= 2 ? 'silver' : 'bronze',
          duration_s: Math.round(this.elapsedSeconds),
          score: this.score,
          rings_cleared: this.endlessRingsCleared,
          wave: this.endlessWave,
        });
        this.emitHud();
        return;
      }
    }

    const input = this.readInput();
    const events = this.physics.step(
      dt,
      input,
      this.world.colliders,
      this.world.thermals,
      this.world.windTunnels
    );

    if (events.boostStarted) {
      this.audio.playBoostWhoosh();
    }

    // Airspeed bounty check (100 km/h ≈ 27.8 m/s)
    if (this.physics.speed * 3.6 >= 100) {
      this.advanceBounty('speed', 1, true);
    }

    if (events.nearMiss) {
      this.nearMissCount += 1;
      this.nearMissFlash = performance.now();
      this.score += 75;
      this.audio.playNearMiss();
      this.spawnSparkBurst(this.physics.position, '#8ef5e4', 18);
      this.triggerMission('daredevil_skim', 1, 'add');
      this.advanceBounty('nearmiss', 1);
    }

    // Track entering a thermal updraft for the Thermal Rider mission & bounties
    if (events.inThermal && !this.wasInThermal) {
      this.triggerMission('thermal_rider', 1, 'add');
      this.advanceBounty('thermal', 1);
    }
    this.wasInThermal = events.inThermal;

    // Detect daring flight UNDERNEATH the Golden Suspension Bridge deck (Z ≈ -215, Y < 11, |X| < 23)!
    if (
      Math.abs(this.physics.position.z - -215) < 5.5 &&
      Math.abs(this.physics.position.x) < 23 &&
      this.physics.position.y > 1.2 &&
      this.physics.position.y < 10.6
    ) {
      this.triggerMission('bridge_underpass', 1, 'max');
      this.advanceBounty('bridge', 1, true);
    }

    if (events.crashed) {
      // 3 Paper-Shield Hearts: first two bumps bounce safely back into the sky instead of killing the run!
      if (this.hearts > 1) {
        this.hearts -= 1;
        this.shieldFlash = performance.now();
        this.physics.triggerShieldBounce(events.hitSurface);
        this.audio.playNearMiss();
        this.spawnSparkBurst(this.physics.position, '#6ee7d8', 24);
        this.showMissionToast(`Paper Shield Bounce! (${this.hearts} ♥ left)`);
        this.emitHud();
      } else {
        this.hearts = 0;
        if (this.mode === 'endless') {
          const res = this.progression.recordEndlessRun(this.score, this.endlessRingsCleared);
          this.isNewBest = res.isNewBest;
        }
        this.phase = 'crashed';
        this.crashReason = events.crashReason;
        this.audio.playPaperCrumple();
        this.spawnSparkBurst(this.physics.position, '#fff1d6', 24);
        portalSDK.gameplayStop();
        portalSDK.trackEvent('progression_failed', {
          stage_id: this.mode === 'journey' ? this.activeStage.id : this.mode,
          stage_index: this.mode === 'journey' ? this.activeStage.number : 0,
          zone: this.currentZone,
          rings_collected:
            this.mode === 'endless'
              ? this.endlessRingsCleared
              : this.world.rings.filter((r) => r.collected).length,
        });
        this.emitHud();
        return;
      }
    }

    // Update plane transform & dynamic wingtip trails (gentle shimmer during shield grace!)
    this.physics.applyToObject(this.plane.group);
    const blinkHide = this.physics.isInGrace() && this.hearts < this.maxHearts && Math.floor(this.clockTime * 16) % 2 === 0;
    this.plane.group.visible = this.cameraMode !== 'nose' && !blinkHide;
    this.plane.updateVisuals(
      dt,
      this.clockTime,
      this.physics.speed,
      this.physics.roll,
      this.physics.isBoosting,
      events.inThermal || events.inWindTunnel
    );

    // Detect zone transitions seamlessly
    const newZone = this.detectZone(this.physics.position.z);
    if (newZone !== this.currentZone) {
      this.currentZone = newZone;
      const zDef = ZONES[newZone];
      this.showZoneBanner(`${zDef.name} — ${zDef.subtitle}`);
      this.audio.setZone(newZone);
      portalSDK.trackEvent('zone_entered', { zone: newZone });
    }

    // Discoverable 6-Wonder Landmark Exploration Hunt (huge open-world session driver!)
    if (this.currentZone === 'city') {
      for (const lm of this.landmarkSpots) {
        if (this.discoveredLandmarks.has(lm.id)) continue;
        const dx = this.physics.position.x - lm.x;
        const dz = this.physics.position.z - lm.z;
        if (dx * dx + dz * dz < lm.radius * lm.radius) {
          this.discoveredLandmarks.add(lm.id);
          this.score += 250;
          this.progression.addStars(3);
          this.physics.boostEnergy = Math.min(100, this.physics.boostEnergy + 45);
          if (this.hearts < this.maxHearts) this.hearts += 1;
          this.audio.playRingChime(7, true);
          this.spawnSparkBurst(this.physics.position, '#ffd166', 30);
          this.showMissionToast(
            `Found ${lm.name}! (+3 ★ · ${this.discoveredLandmarks.size}/${this.landmarkSpots.length} Wonders)`
          );
          this.advanceBounty('wonder', 1);
          portalSDK.trackEvent('landmark_discovered', {
            landmark_id: lm.id,
            count: this.discoveredLandmarks.size,
          });
        }
      }
    }

    // Check Golden Flight Ring collection (generous +1.2m forgiving pickup!)
    const ringsSnapshot = [...this.world.rings];
    for (const ring of ringsSnapshot) {
      if (ring.collected) continue;
      if (this.physics.position.distanceTo(ring.position) < ring.radius + 1.2) {
        ring.collected = true;
        ring.mesh.visible = false;
        this.combo += 1;
        this.comboTimer = 9.5;
        const mult = Math.min(5, 1 + Math.floor((this.combo - 1) / 2));
        this.score += (ring.isGate ? 250 : 120) * mult;
        this.physics.boostEnergy = Math.min(100, this.physics.boostEnergy + 35);
        this.lastCheckpointPos = [ring.checkpointPos.x, ring.checkpointPos.y, ring.checkpointPos.z];
        this.lastCheckpointYaw = ring.checkpointYaw;
        this.audio.playRingChime(this.combo, !!ring.isGate);
        this.spawnSparkBurst(ring.position, ring.isGate ? '#ff9f43' : '#ffd166', 32);
        this.triggerMission('ring_streak', this.combo, 'max');
        this.advanceBounty('rings', 1);
        this.advanceBounty('combo', this.combo, true);
        this.advanceBounty('score', this.score - this.bountyScoreAnchor, true);

        // Reward smooth flying: every 3 rings restores +1 Shield Heart!
        this.ringsSinceHeartHeal += 1;
        if (this.ringsSinceHeartHeal >= 3) {
          this.ringsSinceHeartHeal = 0;
          if (this.hearts < this.maxHearts) {
            this.hearts += 1;
            this.showMissionToast('Shield Restored! (+1 ♥)');
          }
        }

        if (ring.isGate) {
          this.progression.addStars(2);
          portalSDK.happytime();
        }

        // Endless Sky Drift infinite ring spawning, Sky Clock refill & Wave progression!
        if (this.mode === 'endless') {
          this.endlessRingsCleared += 1;
          this.endlessTimeLeft = Math.min(65, this.endlessTimeLeft + (ring.isGate ? 10 : 7));
          this.world.removeRing(ring);
          this.spawnNextEndlessRing();

          if (this.endlessRingsCleared % 8 === 0) {
            this.endlessWave += 1;
            this.hearts = this.maxHearts;
            this.progression.addStars(5);
            const moods: LightingMood[] = ['golden', 'twilight', 'morning'];
            const nextMood = moods[(this.endlessWave - 1) % moods.length];
            this.setMood(nextMood);
            this.showZoneBanner(`Wave ${this.endlessWave} · Full Hearts & +5 ★!`);
            portalSDK.happytime();
          } else if (this.endlessRingsCleared % 4 === 0) {
            this.progression.addStars(3);
            this.showMissionToast(`Ring Streak (${this.endlessRingsCleared}) · +3 ★!`);
          }
          continue;
        }

        // Check stage completion -> award Medal, unlock next stage & permanent Star Bank bonus!
        if (this.mode === 'journey' && this.world.rings.every((r) => r.collected)) {
          const result = this.progression.recordStageCompletion(
            this.activeStage,
            this.elapsedSeconds,
            this.score
          );
          this.runMedal = result.medal;
          this.runBonusStars = result.bonusStars;
          this.isNewBest = result.isNewBest;
          if (result.goldMissionReward) {
            this.showMissionToast(
              `Mission Complete: ${result.goldMissionReward.title} (+${result.goldMissionReward.rewardStars} ★)`
            );
          }
          this.phase = 'completed';
          portalSDK.happytime();
          portalSDK.gameplayStop();
          portalSDK.trackEvent('progression_completed', {
            stage_id: this.activeStage.id,
            stage_index: this.activeStage.number,
            medal: result.medal,
            duration_s: Math.round(this.elapsedSeconds),
            score: this.score,
          });
          this.emitHud();
        }
      }
    }

    // Check Origami Star collection -> adds +1 directly to persistent Hangar Star Bank!
    for (const star of this.world.stars) {
      if (star.collected) continue;
      if (this.physics.position.distanceTo(star.position) < 3.4) {
        star.collected = true;
        star.mesh.visible = false;
        this.score += 150;
        this.progression.addStars(1);
        this.physics.boostEnergy = Math.min(100, this.physics.boostEnergy + 28);
        this.audio.playStarSparkle();
        this.spawnSparkBurst(star.position, '#ffe066', 24);
        this.triggerMission('star_collector', 1, 'add');
        this.advanceBounty('stars', 1);
      }
    }

    // Update procedural flight audio
    this.audio.updateFlight(
      this.physics.speed,
      Math.abs(this.physics.roll),
      events.inThermal || events.inWindTunnel,
      true
    );

    // Update silky spring-damped camera
    this.updateCamera(dt, events.inWindTunnel);
  }

  private detectZone(z: number): ZoneId {
    if (z > -48) return 'bedroom';
    if (z > -156) return 'office';
    return 'city';
  }

  private showZoneBanner(text: string): void {
    this.zoneBannerText = text;
    this.zoneBannerTimer = 3.6;
  }

  private showMissionToast(text: string): void {
    this.missionToast = text;
    this.missionToastTimer = 4.0;
  }

  private triggerMission(
    id: Parameters<ProgressionStore['progressMission']>[0],
    amount: number,
    mode: 'add' | 'max'
  ): void {
    const res = this.progression.progressMission(id, amount, mode);
    if (res?.completedNow) {
      this.showMissionToast(`Mission Complete: ${res.title} (+${res.rewardStars} ★)`);
      this.audio.playRingChime(6, true);
      portalSDK.happytime();
    }
  }

  private snapCameraBehindPlane(): void {
    const fwd = this.physics.getForward();
    this.camPos.copy(this.physics.position).addScaledVector(fwd, -9.5).add(new THREE.Vector3(0, 3.2, 0));
    this.camLook.copy(this.physics.position).addScaledVector(fwd, 14);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
    this.camera.rotation.z += this.physics.roll * (this.cameraMode === 'cinematic' ? 0.20 : 0.12);
  }

  private updateCamera(dt: number, inWindTunnel: boolean): void {
    const fwd = this.physics.getForward();
    const pos = this.physics.position;

    // Dynamic FOV breath based on airspeed & wind tunnels!
    const speedFactor = THREE.MathUtils.clamp((this.physics.speed - 16) / 22, 0, 1);
    const targetFov =
      (this.cameraMode === 'cinematic' ? 68 : this.cameraMode === 'nose' ? 74 : 61) +
      speedFactor * 11 +
      (this.physics.isBoosting || inWindTunnel ? 5 : 0);
    this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, Math.min(1, dt * 4.5));
    this.camera.updateProjectionMatrix();

    if (this.cameraMode === 'nose') {
      const nosePos = pos.clone().addScaledVector(fwd, 0.85).add(new THREE.Vector3(0, 0.35, 0));
      const lookPos = pos.clone().addScaledVector(fwd, 28);
      this.camera.position.copy(nosePos);
      this.camera.lookAt(lookPos);
      this.camera.rotation.z += this.physics.roll * 0.45;
      return;
    }

    const backDist = this.cameraMode === 'cinematic' ? 14.5 : 8.8;
    const upOffset = this.cameraMode === 'cinematic' ? 5.2 : 2.95;

    const desiredPos = pos
      .clone()
      .addScaledVector(fwd, -backDist)
      .add(new THREE.Vector3(0, upOffset, 0));

    // Keep camera smoothly above floor
    desiredPos.y = Math.max(desiredPos.y, 1.8);

    const desiredLook = pos.clone().addScaledVector(fwd, 15).add(new THREE.Vector3(0, 0.4, 0));

    const smoothPos = this.cameraMode === 'cinematic' ? 3.2 : 7.5;
    const smoothLook = this.cameraMode === 'cinematic' ? 5.2 : 10.5;
    this.camPos.lerp(desiredPos, Math.min(1, dt * smoothPos));
    this.camLook.lerp(desiredLook, Math.min(1, dt * smoothLook));

    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
    this.camera.rotation.z += this.physics.roll * (this.cameraMode === 'cinematic' ? 0.20 : 0.12);
  }

  // -------------------- Particle Spark Bursts --------------------

  private spawnSparkBurst(origin: THREE.Vector3, hex: string, count: number): void {
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const velocities = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
      positions[i * 3] = origin.x;
      positions[i * 3 + 1] = origin.y;
      positions[i * 3 + 2] = origin.z;

      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const spd = 4 + Math.random() * 11;
      velocities[i * 3] = Math.sin(phi) * Math.cos(theta) * spd;
      velocities[i * 3 + 1] = Math.cos(phi) * spd + 2;
      velocities[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * spd;
    }

    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    if (!this.sparkTex) {
      const c = document.createElement('canvas');
      c.width = 64; c.height = 64;
      const g = c.getContext('2d')!;
      const grad = g.createRadialGradient(32, 32, 2, 32, 32, 30);
      grad.addColorStop(0, 'rgba(255,255,255,1)');
      grad.addColorStop(0.35, 'rgba(255,245,210,0.85)');
      grad.addColorStop(1, 'rgba(255,220,140,0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, 64, 64);
      this.sparkTex = new THREE.CanvasTexture(c);
    }

    const mat = new THREE.PointsMaterial({
      color: hex,
      map: this.sparkTex,
      size: 1.05,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const points = new THREE.Points(geo, mat);
    this.scene.add(points);
    this.sparkBursts.push({ points, velocities, age: 0, maxAge: 0.75 });
  }

  private updateSparkBursts(dt: number): void {
    for (let i = this.sparkBursts.length - 1; i >= 0; i--) {
      const b = this.sparkBursts[i];
      b.age += dt;
      if (b.age >= b.maxAge) {
        this.scene.remove(b.points);
        b.points.geometry.dispose();
        (b.points.material as THREE.Material).dispose();
        this.sparkBursts.splice(i, 1);
        continue;
      }
      const posAttr = b.points.geometry.attributes.position as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      for (let k = 0; k < arr.length; k += 3) {
        arr[k] += b.velocities[k] * dt;
        arr[k + 1] += b.velocities[k + 1] * dt;
        arr[k + 2] += b.velocities[k + 2] * dt;
        b.velocities[k + 1] -= 9.5 * dt;
      }
      posAttr.needsUpdate = true;
      (b.points.material as THREE.PointsMaterial).opacity = 1 - b.age / b.maxAge;
    }
  }

  // -------------------- HUD Snapshot --------------------

  private emitHud(): void {
    const zDef = ZONES[this.currentZone];
    let nextRingAngle: number | null = null;
    let nextRingDist: number | null = null;
    let nextRingPitch: number | null = null;

    if (this.world) {
      const nextRing = this.world.rings.find((r) => !r.collected);
      if (nextRing) {
        const toRing = new THREE.Vector3().subVectors(nextRing.position, this.physics.position);
        nextRingDist = Math.round(toRing.length());
        const targetYaw = Math.atan2(-toRing.x, -toRing.z);
        let rel = targetYaw - this.physics.yaw;
        while (rel > Math.PI) rel -= Math.PI * 2;
        while (rel < -Math.PI) rel += Math.PI * 2;
        nextRingAngle = rel;
        const horiz = Math.hypot(toRing.x, toRing.z);
        nextRingPitch = Math.atan2(toRing.y, Math.max(horiz, 0.1));
      }
    }

    const inThermal = this.world
      ? this.world.thermals.some((t) => {
          const dx = this.physics.position.x - t.position.x;
          const dz = this.physics.position.z - t.position.z;
          return (
            dx * dx + dz * dz < t.radius * t.radius &&
            this.physics.position.y >= t.position.y - 1 &&
            this.physics.position.y <= t.position.y + t.height
          );
        })
      : false;

    const inWindTunnel = this.world
      ? this.world.windTunnels.some((wt) => {
          const rel = new THREE.Vector3().subVectors(this.physics.position, wt.origin);
          const proj = rel.dot(wt.direction);
          if (proj < -1.5 || proj > wt.length) return false;
          const closest = wt.origin.clone().addScaledVector(wt.direction, proj);
          return this.physics.position.distanceTo(closest) < wt.radius;
        })
      : false;

    this.onHudUpdate({
      phase: this.phase,
      mode: this.mode,
      zone: this.currentZone,
      zoneName: zDef.name,
      zoneSubtitle: zDef.subtitle,
      zoneBannerText: this.zoneBannerText,
      speed: Math.round(this.physics.speed * 3.6), // friendly km/h-style airspeed readout
      altitude: Math.max(0, Math.round(this.physics.position.y)),
      boostEnergy: Math.round(this.physics.boostEnergy),
      inThermal,
      inWindTunnel,
      nearMissFlash: this.nearMissFlash,
      nearMissCount: this.nearMissCount,
      score: this.score,
      combo: this.combo,
      ringsCollected:
        this.mode === 'endless'
          ? this.endlessRingsCleared
          : this.world
            ? this.world.rings.filter((r) => r.collected).length
            : 0,
      totalRings: this.world ? this.world.rings.length : 16,
      starsCollected: this.world ? this.world.stars.filter((s) => s.collected).length : 0,
      totalStars: this.world ? this.world.stars.length : 22,
      cameraMode: this.cameraMode,
      mood: this.mood,
      muted: this.audio.isMuted(),
      mouseSteer: this.mouseSteer,
      nextRingAngle,
      nextRingDist,
      nextRingPitch,
      elapsedSeconds: this.elapsedSeconds,
      crashReason: this.crashReason,
      activeStageId: this.activeStage.id,
      activeStageNumber: this.activeStage.number,
      activeStageName: this.activeStage.name,
      hasNextStage: this.activeStage.number < STAGES.length,
      runMedal: this.runMedal,
      runBonusStars: this.runBonusStars,
      runStarsDoubled: this.runStarsDoubled,
      reviveUsedThisRun: this.reviveUsedThisRun,
      isNewBest: this.isNewBest,
      missionToast: this.missionToast,
      discoveredLandmarks: Array.from(this.discoveredLandmarks),
      sessionSeconds: Math.floor(this.sessionSeconds),
      hearts: this.hearts,
      maxHearts: this.maxHearts,
      shieldFlash: this.shieldFlash,
      endlessTimeLeft: Math.ceil(this.endlessTimeLeft),
      endlessWave: this.endlessWave,
      endlessRingsCleared: this.endlessRingsCleared,
      activeBounty: this.getActiveBounty(),
      playerX: this.physics.position.x,
      playerZ: this.physics.position.z,
      playerYaw: this.physics.yaw,
      progression: this.progression.getSnapshot(),
    });
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('mousemove', this.handleMouseMove);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    this.unsubPortalMute?.();
    this.unsubPortalPause?.();
    portalSDK.gameplayStop();
    this.audio.dispose();
    this.world?.waterSystem.dispose();
    this.textures.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
