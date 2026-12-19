import React, { useState } from 'react';
import {
  Award,
  Lock,
  Play,
  Sparkles,
  Star,
  Sun,
  Sunset,
  Moon,
  Wrench,
  Target,
} from 'lucide-react';
import {
  GameMode,
  LightingMood,
  MISSION_CATALOG,
  PLANE_CATALOG,
  ProgressionState,
  ZoneId,
} from '../game/types';
import { STAGES } from '../game/Stages';

interface StartOverlayProps {
  ready: boolean;
  mood: LightingMood;
  progression: ProgressionState;
  onChangeMood: (mood: LightingMood) => void;
  onStart: (mode: GameMode, zone: ZoneId, stageId?: string) => void;
  onOpenHangar: () => void;
}

export const StartOverlay: React.FC<StartOverlayProps> = ({
  ready,
  mood,
  progression,
  onChangeMood,
  onStart,
  onOpenHangar,
}) => {
  const [mode, setMode] = useState<GameMode>('journey');
  const [selectedStageId, setSelectedStageId] = useState<string>(() => {
    const latestUnlocked = STAGES[Math.min(progression.unlockedStages, STAGES.length) - 1];
    return latestUnlocked?.id ?? STAGES[0].id;
  });
  const [freeZone, setFreeZone] = useState<ZoneId>('bedroom');

  const activePlane =
    PLANE_CATALOG.find((p) => p.id === progression.selectedPlane) ?? PLANE_CATALOG[0];
  const selectedStage = STAGES.find((s) => s.id === selectedStageId) ?? STAGES[0];
  const missionsDone = progression.completedMissions.length;

  const formatTime = (sec: number | null) => {
    if (sec === null) return '';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60)
      .toString()
      .padStart(2, '0');
    return `${m}:${s}`;
  };

  return (
    <div className="overlay-backdrop">
      <div className="glass-card start-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
          <div>
            <span className="title-kicker">
              <Sparkles size={13} />
              3D Origami Flight World
            </span>
            <h1 className="serif title-heading">Paper Drift</h1>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
            <div className="star-bank-pill mono">
              <Star size={14} fill="currentColor" />
              <span>{progression.starBank}</span>
            </div>
            <div className="mission-mini-pill mono">
              <Target size={11} />
              Missions {missionsDone}/{MISSION_CATALOG.length}
            </div>
          </div>
        </div>

        {/* Mode Switch */}
        <div className="option-group">
          <div className="segmented-row two-col">
            <button
              className={`seg-btn ${mode === 'journey' ? 'selected' : ''}`}
              onClick={() => setMode('journey')}
            >
              <span>5-Stage Career</span>
              <span className="seg-sub">Earn medals, stars &amp; unlock stages</span>
            </button>
            <button
              className={`seg-btn ${mode === 'freeflight' ? 'selected' : ''}`}
              onClick={() => setMode('freeflight')}
            >
              <span>Endless Free Flight</span>
              <span className="seg-sub">Explore all 3 worlds freely</span>
            </button>
          </div>
        </div>

        {/* Progressive 5-Stage Selector OR Free Flight Zone Picker */}
        {mode === 'journey' ? (
          <div className="option-group">
            <span className="option-label">Select Stage ({progression.unlockedStages}/{STAGES.length} Unlocked)</span>
            <div className="stages-list">
              {STAGES.map((stage) => {
                const unlocked = stage.number <= progression.unlockedStages;
                const rec = progression.stageRecords[stage.id];
                const isSelected = selectedStageId === stage.id;
                return (
                  <button
                    key={stage.id}
                    className={`stage-row-btn ${isSelected ? 'selected' : ''} ${!unlocked ? 'locked' : ''}`}
                    disabled={!unlocked}
                    onClick={() => {
                      setSelectedStageId(stage.id);
                      onChangeMood(stage.mood);
                    }}
                  >
                    <span className="stage-num mono">{stage.number}</span>
                    <div className="stage-info">
                      <span className="stage-title">{stage.name}</span>
                      <span className="seg-sub">{stage.subtitle}</span>
                    </div>
                    <div className="stage-right mono">
                      {!unlocked ? (
                        <Lock size={14} style={{ color: 'var(--muted)' }} />
                      ) : rec && rec.bestMedal !== 'none' ? (
                        <span className={`medal-chip ${rec.bestMedal}`}>
                          <Award size={11} />
                          {formatTime(rec.bestTimeSeconds)}
                        </span>
                      ) : (
                        <span style={{ fontSize: 11, color: 'var(--gold)' }}>
                          +{stage.goldBonusStars} ★
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <>
            <div className="option-group">
              <span className="option-label">Launch From</span>
              <div className="segmented-row">
                {(
                  [
                    ['bedroom', 'Morning Loft', 'Bedroom'],
                    ['office', "Architect's Study", 'Office'],
                    ['city', 'Skyline Diorama', 'Mini City'],
                  ] as [ZoneId, string, string][]
                ).map(([id, title, sub]) => (
                  <button
                    key={id}
                    className={`seg-btn ${freeZone === id ? 'selected' : ''}`}
                    onClick={() => setFreeZone(id)}
                  >
                    <span>{title}</span>
                    <span className="seg-sub">{sub}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="option-group">
              <span className="option-label">Atmosphere</span>
              <div className="segmented-row">
                <button
                  className={`seg-btn ${mood === 'morning' ? 'selected' : ''}`}
                  onClick={() => onChangeMood('morning')}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <Sun size={14} /> Morning
                  </span>
                </button>
                <button
                  className={`seg-btn ${mood === 'golden' ? 'selected' : ''}`}
                  onClick={() => onChangeMood('golden')}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <Sunset size={14} /> Golden
                  </span>
                </button>
                <button
                  className={`seg-btn ${mood === 'twilight' ? 'selected' : ''}`}
                  onClick={() => onChangeMood('twilight')}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <Moon size={14} /> Twilight
                  </span>
                </button>
              </div>
            </div>
          </>
        )}

        <div className="start-actions-row">
          <button
            className="cta-btn"
            style={{ flex: 1 }}
            disabled={!ready}
            onClick={() =>
              onStart(
                mode,
                mode === 'journey' ? selectedStage.startZone : freeZone,
                mode === 'journey' ? selectedStage.id : undefined
              )
            }
          >
            <Play size={17} fill="currentColor" />
            {ready
              ? mode === 'journey'
                ? `Play Stage ${selectedStage.number} · ${activePlane.name}`
                : `Free Fly · ${activePlane.name}`
              : 'Loading 3D World...'}
          </button>
          <button className="secondary-btn" disabled={!ready} onClick={onOpenHangar}>
            <Wrench size={15} />
            Hangar
          </button>
        </div>

        <div className="controls-legend">
          <div className="legend-item">
            <span className="kbd">W / S</span> or <span className="kbd">↑ / ↓</span> Climb &amp; Dive
          </div>
          <div className="legend-item">
            <span className="kbd">A / D</span> or <span className="kbd">← / →</span> Bank &amp; Turn
          </div>
          <div className="legend-item">
            <span className="kbd">Space</span> Wing-Tuck Draft Boost
          </div>
          <div className="legend-item">
            <span className="kbd">C</span> Cam · <span className="kbd">M</span> Mouse · <span className="kbd">1-3</span> Zones
          </div>
        </div>
      </div>
    </div>
  );
};
