import React from 'react';
import { Home, Play, RotateCcw, Trophy } from 'lucide-react';
import { HudSnapshot } from '../game/types';

interface PauseOverlayProps {
  hud: HudSnapshot;
  onResume: () => void;
  onRespawn: () => void;
  onRestart: () => void;
  onTitle: () => void;
}

export const PauseOverlay: React.FC<PauseOverlayProps> = ({
  hud,
  onResume,
  onRespawn,
  onRestart,
  onTitle,
}) => {
  const isCrashed = hud.phase === 'crashed';
  const isCompleted = hud.phase === 'completed';

  const mins = Math.floor(hud.elapsedSeconds / 60);
  const secs = Math.floor(hud.elapsedSeconds % 60)
    .toString()
    .padStart(2, '0');

  return (
    <div className="overlay-backdrop">
      <div className="glass-card modal-card">
        {isCompleted && (
          <div style={{ display: 'flex', justifyContent: 'center', color: 'var(--gold)' }}>
            <Trophy size={38} />
          </div>
        )}

        <div>
          <span className="title-kicker" style={{ justifyContent: 'center' }}>
            {isCrashed ? 'Paper Folded' : isCompleted ? 'Grand Tour Complete' : 'Flight Paused'}
          </span>
          <h2 className="serif" style={{ fontSize: 42, fontWeight: 400, marginTop: 4 }}>
            {isCrashed ? 'Soft Landing' : isCompleted ? 'Master of the Drift' : hud.zoneName}
          </h2>
          {isCrashed && (
            <p className="title-subtitle" style={{ marginTop: 6 }}>
              {hud.crashReason}. Unfold cleanly at your last checkpoint!
            </p>
          )}
          {isCompleted && (
            <p className="title-subtitle" style={{ marginTop: 6 }}>
              You glided through every ring from the Morning Loft all the way to the Skyline
              Observatory.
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
              {hud.ringsCollected}/{hud.totalRings}
            </span>
          </div>
          <div className="telemetry-item">
            <span className="telemetry-label">Time</span>
            <span style={{ fontSize: 18, fontWeight: 600 }}>
              {mins}:{secs}
            </span>
          </div>
        </div>

        <div className="modal-actions">
          {isCrashed ? (
            <button className="cta-btn" onClick={onRespawn}>
              <RotateCcw size={16} />
              Unfold at Checkpoint (R)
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

          {!isCompleted && (
            <button className="secondary-btn" onClick={onRestart}>
              <RotateCcw size={15} />
              Restart Full Journey
            </button>
          )}

          <button className="secondary-btn" onClick={onTitle}>
            <Home size={15} />
            Back to Title Screen
          </button>
        </div>
      </div>
    </div>
  );
};
