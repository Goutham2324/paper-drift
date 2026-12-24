import React, { useState } from 'react';
import {
  Award,
  Heart,
  Infinity as InfinityIcon,
  Lock,
  Play,
  Star,
  Sun,
  Sunset,
  Moon,
  Timer,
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
  loadProgress: number;
  touchEnabled: boolean;
  mood: LightingMood;
  progression: ProgressionState;
  onChangeMood: (mood: LightingMood) => void;
  onStart: (mode: GameMode, zone: ZoneId, stageId?: string) => void;
  onOpenHangar: () => void;
}

export const StartOverlay: React.FC<StartOverlayProps> = ({
  ready,
  loadProgress,
  touchEnabled,
  mood,
  progression,
  onChangeMood,
  onStart,
  onOpenHangar,
}) => {
  // Default players into Endless Sky Drift over the Golden Jade Harbor for instant 5+ min replay flow!
  const [mode, setMode] = useState<GameMode>('endless');
  const [selectedStageId, setSelectedStageId] = useState<string>('stage_3_skyline');
  const [freeZone, setFreeZone] = useState<ZoneId>('city');

  const activePlane =
    PLANE_CATALOG.find((p) => p.id === progression.selectedPlane) ?? PLANE_CATALOG[0];
  const canUnlockPlane = PLANE_CATALOG.some(
    (p) => !progression.unlockedPlanes.includes(p.id) && progression.starBank >= p.cost
  );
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
      <div className="glass-card start-card clean-start">
        {/* Clean Header — No Tech Stack Clutter */}
        <div className="clean-header">
          <div>
            <h1 className="serif title-heading">Paper Drift</h1>
            <p className="clean-tagline">Glide across bedrooms, studios &amp; miniature skies</p>
          </div>

          <div className="clean-badges">
            <div className="star-bank-pill mono" title="Hangar Star Bank">
              <Star size={13} fill="currentColor" />
              <span>{progression.starBank}</span>
            </div>
            <div className="mission-mini-pill mono" title="Completed Missions">
              <Target size={11} />
              <span>
                {missionsDone}/{MISSION_CATALOG.length}
              </span>
            </div>
          </div>
        </div>

        {/* Sleek Mode Pill Tabs */}
        <div className="mode-tabs three-col">
          <button
            className={`mode-tab ${mode === 'endless' ? 'active' : ''}`}
            onClick={() => setMode('endless')}
          >
            <InfinityIcon size={13} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 4 }} />
            Endless Drift
          </button>
          <button
            className={`mode-tab ${mode === 'journey' ? 'active' : ''}`}
            onClick={() => setMode('journey')}
          >
            Stages
          </button>
          <button
            className={`mode-tab ${mode === 'freeflight' ? 'active' : ''}`}
            onClick={() => setMode('freeflight')}
          >
            Free Flight
          </button>
        </div>

        {/* Endless Sky Drift, Stage Picker, OR Free Flight Controls */}
        {mode === 'endless' ? (
          <div className="endless-panel">
            <div className="endless-perks mono">
              <span className="endless-perk-chip">
                <Timer size={12} /> 45s Clock (+7s/ring)
              </span>
              <span className="endless-perk-chip">
                <Heart size={12} fill="currentColor" /> 3 Shield Hearts
              </span>
              <span className="endless-perk-chip gold">
                <Star size={12} fill="currentColor" /> +3 ★ / 4 Rings
              </span>
            </div>

            {progression.bestEndlessScore > 0 && (
              <div className="endless-best-row mono">
                <span>
                  Best Score: <strong>{progression.bestEndlessScore}</strong>
                </span>
                <span>
                  Best Rings: <strong>{progression.bestEndlessRings}</strong>
                </span>
              </div>
            )}

            <div className="option-group">
              <span className="option-label">Sky</span>
              <div className="pill-row">
                <button
                  className={`mini-pill-btn ${mood === 'morning' ? 'selected' : ''}`}
                  onClick={() => onChangeMood('morning')}
                >
                  <Sun size={13} /> Morning
                </button>
                <button
                  className={`mini-pill-btn ${mood === 'golden' ? 'selected' : ''}`}
                  onClick={() => onChangeMood('golden')}
                >
                  <Sunset size={13} /> Golden
                </button>
                <button
                  className={`mini-pill-btn ${mood === 'twilight' ? 'selected' : ''}`}
                  onClick={() => onChangeMood('twilight')}
                >
                  <Moon size={13} /> Twilight
                </button>
              </div>
            </div>
          </div>
        ) : mode === 'journey' ? (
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
                  </div>
                  <div className="stage-right mono">
                    {!unlocked ? (
                      <Lock size={13} style={{ color: 'var(--muted)' }} />
                    ) : rec && rec.bestMedal !== 'none' ? (
                      <span className={`medal-chip ${rec.bestMedal}`}>
                        <Award size={11} />
                        {formatTime(rec.bestTimeSeconds)}
                      </span>
                    ) : (
                      <span className="stage-star-hint">+{stage.goldBonusStars} ★</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="freeflight-panel">
            <div className="option-group">
              <span className="option-label">World</span>
              <div className="pill-row">
                {(
                  [
                    ['bedroom', 'Bedroom'],
                    ['office', 'Studio'],
                    ['city', 'Mini City'],
                  ] as [ZoneId, string][]
                ).map(([id, label]) => (
                  <button
                    key={id}
                    className={`mini-pill-btn ${freeZone === id ? 'selected' : ''}`}
                    onClick={() => setFreeZone(id)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="option-group">
              <span className="option-label">Sky</span>
              <div className="pill-row">
                <button
                  className={`mini-pill-btn ${mood === 'morning' ? 'selected' : ''}`}
                  onClick={() => onChangeMood('morning')}
                >
                  <Sun size={13} /> Morning
                </button>
                <button
                  className={`mini-pill-btn ${mood === 'golden' ? 'selected' : ''}`}
                  onClick={() => onChangeMood('golden')}
                >
                  <Sunset size={13} /> Golden
                </button>
                <button
                  className={`mini-pill-btn ${mood === 'twilight' ? 'selected' : ''}`}
                  onClick={() => onChangeMood('twilight')}
                >
                  <Moon size={13} /> Twilight
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Primary Play + Hangar Actions */}
        <div className="start-actions-row">
          <button
            className="cta-btn"
            style={{ flex: 1 }}
            disabled={!ready}
            onClick={() =>
              onStart(
                mode,
                mode === 'endless'
                  ? 'city'
                  : mode === 'journey'
                    ? selectedStage.startZone
                    : freeZone,
                mode === 'journey' ? selectedStage.id : undefined
              )
            }
          >
            <Play size={16} fill="currentColor" />
            {ready
              ? mode === 'endless'
                ? 'Start Endless Drift'
                : mode === 'journey'
                  ? `Play Stage ${selectedStage.number}`
                  : 'Take Flight'
              : `Loading ${loadProgress}%...`}
          </button>
          <button
            className={`secondary-btn ${canUnlockPlane ? 'hangar-ready-btn' : ''}`}
            disabled={!ready}
            onClick={onOpenHangar}
          >
            <Wrench size={15} />
            {canUnlockPlane ? 'Hangar ★' : 'Hangar'}
          </button>
        </div>

        {/* Single-Line Clean Hints (Touch-aware for Playgama 1.4.7!) */}
        <div className="clean-footer-hints">
          {touchEnabled ? (
            <>
              <span>Drag left stick to steer</span>
              <span>Tap Boost to surge</span>
            </>
          ) : (
            <>
              <span>
                <span className="kbd">WASD</span> / <span className="kbd">Arrows</span> Fly
              </span>
              <span>
                <span className="kbd">Space</span> Boost
              </span>
              <span>
                <span className="kbd">C</span> Cam
              </span>
            </>
          )}
          <span className="active-plane-tag" style={{ color: activePlane.accent }}>
            {activePlane.name}
          </span>
        </div>
      </div>
    </div>
  );
};
