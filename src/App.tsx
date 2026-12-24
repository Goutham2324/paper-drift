import React, { useEffect, useRef, useState } from 'react';
import { GameEngine } from './game/GameEngine';
import { GameMode, HudSnapshot, LightingMood, ZONES, ZoneId } from './game/types';
import { STAGES } from './game/Stages';
import { HUD } from './components/HUD';
import { StartOverlay } from './components/StartOverlay';
import { PauseOverlay } from './components/PauseOverlay';
import { HangarModal } from './components/HangarModal';
import { TouchControls } from './components/TouchControls';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  mode: 'journey',
  zone: 'bedroom',
  zoneName: ZONES.bedroom.name,
  zoneSubtitle: ZONES.bedroom.subtitle,
  zoneBannerText: null,
  speed: 68,
  altitude: 18,
  boostEnergy: 100,
  inThermal: false,
  inWindTunnel: false,
  nearMissFlash: 0,
  nearMissCount: 0,
  score: 0,
  combo: 0,
  ringsCollected: 0,
  totalRings: 16,
  starsCollected: 0,
  totalStars: 22,
  cameraMode: 'chase',
  mood: 'golden',
  muted: false,
  mouseSteer: false,
  nextRingAngle: null,
  nextRingDist: null,
  nextRingPitch: null,
  elapsedSeconds: 0,
  crashReason: '',
  activeStageId: 'stage_1_loft',
  activeStageNumber: 1,
  activeStageName: 'Morning Loft Warmup',
  hasNextStage: true,
  runMedal: 'none',
  runBonusStars: 0,
  runStarsDoubled: false,
  reviveUsedThisRun: false,
  isNewBest: false,
  missionToast: null,
  discoveredLandmarks: [],
  sessionSeconds: 0,
  hearts: 3,
  maxHearts: 3,
  shieldFlash: 0,
  endlessTimeLeft: 45,
  endlessWave: 1,
  endlessRingsCleared: 0,
  activeBounty: null,
  playerX: 0,
  playerZ: 38,
  playerYaw: 0,
  progression: {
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
    missionProgress: {
      thermal_rider: 0,
      daredevil_skim: 0,
      star_collector: 0,
      bridge_underpass: 0,
      ring_streak: 0,
      gold_aviator: 0,
    },
    completedMissions: [],
  },
};

function detectTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return 'ontouchstart' in window || navigator.maxTouchPoints > 0;
}

export const App: React.FC = () => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [ready, setReady] = useState(false);
  const [loadProgress, setLoadProgress] = useState(0);
  const [hangarOpen, setHangarOpen] = useState(false);
  const [touchEnabled, setTouchEnabled] = useState<boolean>(() => detectTouchDevice());

  useEffect(() => {
    if (!mountRef.current) return;
    const engine = new GameEngine(
      mountRef.current,
      (snapshot) => setHud(snapshot),
      () => {
        setReady(true);
        const params = new URLSearchParams(window.location.search);
        const stageParam = Number(params.get('stage'));
        if (stageParam >= 1 && stageParam <= STAGES.length) {
          const target = STAGES[stageParam - 1];
          engine.startGame('journey', target.startZone, target.id);
        }
      },
      (pct) => setLoadProgress(pct)
    );
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleStart = (mode: GameMode, zone: ZoneId, stageId?: string) => {
    setHangarOpen(false);
    engineRef.current?.startGame(mode, zone, stageId);
  };

  const handleMood = (mood: LightingMood) => {
    engineRef.current?.setMood(mood);
  };

  return (
    <div className="app-root">
      <div ref={mountRef} className="canvas-mount" />

      {hud.phase === 'title' && !hangarOpen && (
        <StartOverlay
          ready={ready}
          loadProgress={loadProgress}
          touchEnabled={touchEnabled}
          mood={hud.mood}
          progression={hud.progression}
          onChangeMood={handleMood}
          onStart={handleStart}
          onOpenHangar={() => {
            engineRef.current?.trackHangarOpened('title');
            setHangarOpen(true);
          }}
        />
      )}

      {hud.phase === 'playing' && (
        <>
          <HUD
            hud={hud}
            touchEnabled={touchEnabled}
            onPause={() => engineRef.current?.pause()}
            onRespawn={() => engineRef.current?.respawnAtCheckpoint()}
            onCycleCamera={() => engineRef.current?.cycleCameraMode()}
            onToggleMute={() => engineRef.current?.toggleMute()}
            onToggleMouse={() => engineRef.current?.toggleMouseSteer()}
            onToggleTouch={() => setTouchEnabled((v) => !v)}
            onChangeMood={handleMood}
            onTeleportZone={(z) => engineRef.current?.teleportToZone(z)}
          />
          {touchEnabled && (
            <TouchControls
              onChange={(pitch, turn, boost) =>
                engineRef.current?.setTouchInput(pitch, turn, boost)
              }
            />
          )}
        </>
      )}

      {(hud.phase === 'paused' || hud.phase === 'crashed' || hud.phase === 'completed') &&
        !hangarOpen && (
          <PauseOverlay
            hud={hud}
            onResume={() => engineRef.current?.resume()}
            onRespawn={() => engineRef.current?.respawnAtCheckpoint()}
            onRestart={() => void engineRef.current?.restartCurrentRun()}
            onNextStage={() => void engineRef.current?.playNextStage()}
            onStartEndless={() => handleStart('endless', 'city')}
            onDoubleStars={async () => (await engineRef.current?.doubleRunBonusStars()) ?? false}
            onReviveWithAd={async () => (await engineRef.current?.reviveWithAd()) ?? false}
            onTitle={() => void engineRef.current?.returnToTitle()}
            onOpenHangar={() => {
              engineRef.current?.trackHangarOpened(hud.phase);
              setHangarOpen(true);
            }}
          />
        )}

      {hangarOpen && (
        <HangarModal
          progression={hud.progression}
          onClose={() => setHangarOpen(false)}
          onSelectOrBuyPlane={(id) => engineRef.current?.selectOrBuyPlane(id)}
          onSelectOrBuyTrail={(id) => engineRef.current?.selectOrBuyTrail(id)}
          onBuyUpgrade={(key) => engineRef.current?.buyUpgrade(key)}
          onClaimRewardedBonus={async () =>
            (await engineRef.current?.claimRewardedStarBonus()) ?? false
          }
        />
      )}
    </div>
  );
};

export default App;
