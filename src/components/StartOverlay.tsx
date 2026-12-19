import React, { useState } from 'react';
import { Award, Play, Sparkles, Star, Sun, Sunset, Moon, Wrench } from 'lucide-react';
import { GameMode, LightingMood, PLANE_CATALOG, ProgressionState, ZoneId } from '../game/types';

interface StartOverlayProps {
  ready: boolean;
  mood: LightingMood;
  progression: ProgressionState;
  onChangeMood: (mood: LightingMood) => void;
  onStart: (mode: GameMode, zone: ZoneId) => void;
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
  const [startZone, setStartZone] = useState<ZoneId>('bedroom');
  const activePlane =
    PLANE_CATALOG.find((p) => p.id === progression.selectedPlane) ?? PLANE_CATALOG[0];

  const formatBestTime = (sec: number | null) => {
    if (sec === null) return null;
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
              Three.js · Blender PBR · 3D Flight World
            </span>
            <h1 className="serif title-heading">Paper Drift</h1>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
            <div className="star-bank-pill mono">
              <Star size={14} fill="currentColor" />
              <span>{progression.starBank}</span>
            </div>
            {progression.bestMedal !== 'none' && (
              <div className={`medal-chip ${progression.bestMedal} mono`}>
                <Award size={12} />
                {progression.bestMedal.toUpperCase()}
                {formatBestTime(progression.bestTimeSeconds) &&
                  ` · ${formatBestTime(progression.bestTimeSeconds)}`}
              </div>
            )}
          </div>
        </div>
        <p className="title-subtitle" style={{ marginTop: -8 }}>
          Soar across three handcrafted miniature worlds — from a sunlit morning bedroom through an
          architect&apos;s studio and out over a golden tabletop skyline.
        </p>

        {/* Flight Mode */}
        <div className="option-group">
          <span className="option-label">Flight Mode</span>
          <div className="segmented-row two-col">
            <button
              className={`seg-btn ${mode === 'journey' ? 'selected' : ''}`}
              onClick={() => setMode('journey')}
            >
              <span>Scenic Ring Journey</span>
              <span className="seg-sub">16 golden rings &amp; 22 origami stars</span>
            </button>
            <button
              className={`seg-btn ${mode === 'freeflight' ? 'selected' : ''}`}
              onClick={() => setMode('freeflight')}
            >
              <span>Endless Free Flight</span>
              <span className="seg-sub">Explore thermals, fans &amp; skyline freely</span>
            </button>
          </div>
        </div>

        {/* Launch World */}
        <div className="option-group">
          <span className="option-label">Launch From</span>
          <div className="segmented-row">
            {(
              [
                ['bedroom', 'Morning Loft', 'Sunlit Bedroom'],
                ['office', "Architect's Study", 'Creative Office'],
                ['city', 'Skyline Diorama', 'Miniature City'],
              ] as [ZoneId, string, string][]
            ).map(([id, title, sub]) => (
              <button
                key={id}
                className={`seg-btn ${startZone === id ? 'selected' : ''}`}
                onClick={() => setStartZone(id)}
              >
                <span>{title}</span>
                <span className="seg-sub">{sub}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Atmosphere / Lighting Mood */}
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
              <span className="seg-sub">Crisp sunlit beams</span>
            </button>
            <button
              className={`seg-btn ${mood === 'golden' ? 'selected' : ''}`}
              onClick={() => onChangeMood('golden')}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Sunset size={14} /> Golden Hour
              </span>
              <span className="seg-sub">Warm amber dusk</span>
            </button>
            <button
              className={`seg-btn ${mood === 'twilight' ? 'selected' : ''}`}
              onClick={() => onChangeMood('twilight')}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Moon size={14} /> Twilight
              </span>
              <span className="seg-sub">Glowing city windows</span>
            </button>
          </div>
        </div>

        <div className="start-actions-row">
          <button className="cta-btn" style={{ flex: 1 }} disabled={!ready} onClick={() => onStart(mode, startZone)}>
            <Play size={17} fill="currentColor" />
            {ready ? `Fly · ${activePlane.name}` : 'Loading 3D World...'}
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
            <span className="kbd">Space</span> Wing-Tuck Speed Boost
          </div>
          <div className="legend-item">
            <span className="kbd">C</span> Camera · <span className="kbd">M</span> Mouse · <span className="kbd">1-3</span> Zones
          </div>
        </div>
      </div>
    </div>
  );
};
