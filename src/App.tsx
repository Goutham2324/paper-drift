import React, { useEffect, useRef, useState } from 'react';
import { GameEngine } from './game/GameEngine';
import { GameMode, HudSnapshot, LightingMood, ZONES, ZoneId } from './game/types';
import { HUD } from './components/HUD';
import { StartOverlay } from './components/StartOverlay';
import { PauseOverlay } from './components/PauseOverlay';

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
};

export const App: React.FC = () => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!mountRef.current) return;
    const engine = new GameEngine(
      mountRef.current,
      (snapshot) => setHud(snapshot),
      () => setReady(true)
    );
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleStart = (mode: GameMode, zone: ZoneId) => {
    engineRef.current?.startGame(mode, zone);
  };

  const handleMood = (mood: LightingMood) => {
    engineRef.current?.setMood(mood);
  };

  return (
    <div className="app-root">
      <div ref={mountRef} className="canvas-mount" />

      {hud.phase === 'title' && (
        <StartOverlay
          ready={ready}
          mood={hud.mood}
          onChangeMood={handleMood}
          onStart={handleStart}
        />
      )}

      {hud.phase === 'playing' && (
        <HUD
          hud={hud}
          onPause={() => engineRef.current?.pause()}
          onRespawn={() => engineRef.current?.respawnAtCheckpoint()}
          onCycleCamera={() => engineRef.current?.cycleCameraMode()}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onToggleMouse={() => engineRef.current?.toggleMouseSteer()}
          onChangeMood={handleMood}
          onTeleportZone={(z) => engineRef.current?.teleportToZone(z)}
        />
      )}

      {(hud.phase === 'paused' || hud.phase === 'crashed' || hud.phase === 'completed') && (
        <PauseOverlay
          hud={hud}
          onResume={() => engineRef.current?.resume()}
          onRespawn={() => engineRef.current?.respawnAtCheckpoint()}
          onRestart={() => engineRef.current?.startGame(hud.mode, 'bedroom')}
          onTitle={() => engineRef.current?.returnToTitle()}
        />
      )}
    </div>
  );
};

export default App;
