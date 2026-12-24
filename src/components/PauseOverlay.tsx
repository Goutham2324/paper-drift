import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Award,
  Gift,
  Home,
  Infinity as InfinityIcon,
  Play,
  RotateCcw,
  Star,
  Trophy,
  Wrench,
} from 'lucide-react';
import { HudSnapshot, PLANE_CATALOG } from '../game/types';
import { portalSDK } from '../game/PortalSDK';

interface PauseOverlayProps {
  hud: HudSnapshot;
  onResume: () => void;
  onRespawn: () => void;
  onRestart: () => void;
  onNextStage: () => void;
  onStartEndless: () => void;
  onDoubleStars: () => Promise<boolean>;
  onReviveWithAd: () => Promise<boolean>;
  onTitle: () => void;
  onOpenHangar: () => void;
}

export const PauseOverlay: React.FC<PauseOverlayProps> = ({
  hud,
  onResume,
  onRespawn,
  onRestart,
  onNextStage,
  onStartEndless,
  onDoubleStars,
  onReviveWithAd,
  onTitle,
  onOpenHangar,
}) => {
  const [doubling, setDoubling] = useState(false);
  const [reviving, setReviving] = useState(false);
  const [autoNextSec, setAutoNextSec] = useState<number | null>(null);

  const isCrashed = hud.phase === 'crashed';
  const isCompleted = hud.phase === 'completed';
  const isEndless = hud.mode === 'endless';

  // Smooth 6s auto-advance countdown on Stage Complete to chain players effortlessly into the next flight!
  useEffect(() => {
    if (!isCompleted || isEndless || !hud.hasNextStage || doubling) {
      setAutoNextSec(null);
      return;
    }
    setAutoNextSec(6);
    const id = window.setInterval(() => {
      setAutoNextSec((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          window.clearInterval(id);
          onNextStage();
          return null;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [isCompleted, hud.hasNextStage, hud.activeStageId, doubling]);
  const provider = portalSDK.getProvider();
  const rewardedAllowed = portalSDK.isRewardedSupported();
  const nextLockedPlane = PLANE_CATALOG.find(
    (p) => !hud.progression.unlockedPlanes.includes(p.id)
  );
  const starsNeeded = nextLockedPlane
    ? Math.max(0, nextLockedPlane.cost - hud.progression.starBank)
    : 0;

  const mins = Math.floor(hud.elapsedSeconds / 60);
  const secs = Math.floor(hud.elapsedSeconds % 60)
    .toString()
    .padStart(2, '0');

  const handleDouble = async () => {
    if (doubling || hud.runStarsDoubled) return;
    setDoubling(true);
    await onDoubleStars();
    setDoubling(false);
  };

  const handleRevive = async () => {
    if (reviving || hud.reviveUsedThisRun) return;
    setReviving(true);
    await onReviveWithAd();
    setReviving(false);
  };

  return (
    <div className="overlay-backdrop">
      <div className="glass-card modal-card">
        {isCompleted && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
            <div style={{ color: 'var(--gold)' }}>
              <Trophy size={38} />
            </div>
            {hud.runMedal !== 'none' && (
              <div className={`medal-chip large ${hud.runMedal} mono`}>
                <Award size={15} />
                {hud.runMedal.toUpperCase()} MEDAL
                {hud.isNewBest && ' · NEW BEST!'}
              </div>
            )}
            {hud.runBonusStars > 0 && (
              <div
                className="mono"
                style={{
                  fontSize: 13,
                  color: 'var(--gold)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                }}
              >
                <Star size={14} fill="currentColor" /> +
                {hud.runStarsDoubled ? hud.runBonusStars * 2 : hud.runBonusStars} Hangar Stars
                {hud.runStarsDoubled ? ' (DOUBLED!)' : ' Earned!'}
              </div>
            )}
          </div>
        )}

        <div>
          <span className="title-kicker" style={{ justifyContent: 'center' }}>
            {isCrashed
              ? isEndless
                ? `Endless Drift · Wave ${hud.endlessWave}`
                : 'Paper Folded'
              : isCompleted
                ? isEndless
                  ? `Sky Clock Complete · Wave ${hud.endlessWave}`
                  : `Stage ${hud.activeStageNumber} Cleared`
                : isEndless
                  ? `Endless Drift · Wave ${hud.endlessWave}`
                  : 'Flight Paused'}
          </span>
          <h2 className="serif" style={{ fontSize: 40, fontWeight: 400, marginTop: 4 }}>
            {isCrashed
              ? 'Soft Landing'
              : isCompleted
                ? isEndless
                  ? hud.isNewBest
                    ? 'New High Score!'
                    : 'Great Flight!'
                  : hud.activeStageName
                : hud.zoneName}
          </h2>
          {isCrashed && (
            <p className="title-subtitle" style={{ marginTop: 6 }}>
              {hud.crashReason}. Unfold with 3 fresh Shield Hearts!
            </p>
          )}
        </div>

        <div className="modal-stats mono">
          <div className="telemetry-item">
            <span className="telemetry-label">Score</span>
            <span style={{ fontSize: 18, fontWeight: 700, color: 'var(--gold)' }}>{hud.score}</span>
          </div>
          <div className="telemetry-item">
            <span className="telemetry-label">Rings</span>
            <span style={{ fontSize: 18, fontWeight: 600 }}>
              {isEndless ? hud.ringsCollected : `${hud.ringsCollected}/${hud.totalRings}`}
            </span>
          </div>
          <div className="telemetry-item">
            <span className="telemetry-label">Time</span>
            <span style={{ fontSize: 18, fontWeight: 600 }}>
              {mins}:{secs}
            </span>
          </div>
        </div>

        {nextLockedPlane && (
          <div
            style={{
              width: '100%',
              padding: '9px 12px',
              borderRadius: 12,
              background: 'rgba(255, 213, 128, 0.08)',
              border: '1px solid rgba(255, 213, 128, 0.22)',
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
              <span style={{ color: '#f3ede2' }}>
                Next Plane: <strong style={{ color: nextLockedPlane.accent }}>{nextLockedPlane.name}</strong>
              </span>
              <span className="mono" style={{ color: 'var(--gold)' }}>
                {starsNeeded === 0 ? 'READY TO UNLOCK!' : `${starsNeeded} ★ to go`}
              </span>
            </div>
            <div style={{ height: 5, borderRadius: 99, background: 'rgba(255,255,255,0.1)', overflow: 'hidden' }}>
              <div
                style={{
                  height: '100%',
                  width: `${Math.min(100, Math.round((hud.progression.starBank / nextLockedPlane.cost) * 100))}%`,
                  background: 'linear-gradient(90deg, #ffbe6b, #f2784b)',
                  borderRadius: 99,
                  transition: 'width 0.3s ease',
                }}
              />
            </div>
          </div>
        )}

        <div className="modal-actions">
          {(isCrashed || (isCompleted && isEndless)) && !hud.reviveUsedThisRun && rewardedAllowed && (
            <button className="reward-cta-btn" disabled={reviving} onClick={handleRevive}>
              <Gift size={16} />
              {reviving
                ? 'Loading Reward...'
                : isEndless
                  ? provider === 'standalone'
                    ? 'Continue +25s & 3 ♥ (+5 ★)'
                    : 'Continue +25s & 3 ♥ · Watch Ad (+5 ★)'
                  : provider === 'standalone'
                    ? 'Revive + Full Boost & +5 ★'
                    : 'Revive + Full Boost · Watch Ad (+5 ★)'}
            </button>
          )}

          {isCompleted && !isEndless && hud.runBonusStars > 0 && !hud.runStarsDoubled && rewardedAllowed && (
            <button className="reward-cta-btn" disabled={doubling} onClick={handleDouble}>
              <Gift size={16} />
              {doubling
                ? 'Loading Reward...'
                : provider === 'standalone'
                  ? `Double Run Bonus (+${hud.runBonusStars} ★)`
                  : `2x Stars · Watch Ad (+${hud.runBonusStars} ★)`}
            </button>
          )}

          {isCrashed ? (
            <button className="cta-btn" onClick={isEndless ? onRestart : onRespawn}>
              <RotateCcw size={16} />
              {isEndless ? 'Fly Again' : 'Unfold at Checkpoint (R)'}
            </button>
          ) : isCompleted && !isEndless && hud.hasNextStage ? (
            <button className="cta-btn" onClick={onNextStage}>
              {autoNextSec !== null ? `Next Stage (${autoNextSec}s)` : 'Next Stage'}
              <ArrowRight size={17} />
            </button>
          ) : isCompleted ? (
            <button className="cta-btn" onClick={onRestart}>
              <Play size={16} />
              Fly Again
            </button>
          ) : (
            <button className="cta-btn" onClick={onResume}>
              <Play size={16} />
              Resume Flight
            </button>
          )}

          {isCompleted && !isEndless && !hud.hasNextStage && (
            <button className="secondary-btn hangar-ready-btn" onClick={onStartEndless}>
              <InfinityIcon size={15} />
              Try Endless Sky Drift
            </button>
          )}

          <button
            className={`secondary-btn ${nextLockedPlane && starsNeeded === 0 ? 'hangar-ready-btn' : ''}`}
            onClick={onOpenHangar}
          >
            <Wrench size={15} />
            {nextLockedPlane && starsNeeded === 0
              ? `Unlock ${nextLockedPlane.name}! (${hud.progression.starBank} ★)`
              : `Hangar & Upgrades (${hud.progression.starBank} ★)`}
          </button>

          {(!isCompleted || (!isEndless && hud.hasNextStage)) && !(isCrashed && isEndless) && (
            <button className="secondary-btn" onClick={onRestart}>
              <RotateCcw size={15} />
              {isEndless ? 'Restart Endless Run' : 'Replay Stage'}
            </button>
          )}

          <button className="secondary-btn" onClick={onTitle}>
            <Home size={15} />
            Modes &amp; Menu
          </button>
        </div>
      </div>
    </div>
  );
};
