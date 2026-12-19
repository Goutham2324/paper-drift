import React, { useState } from 'react';
import { Play, Sparkles, Sun, Sunset, Moon } from 'lucide-react';
import { GameMode, LightingMood, ZoneId } from '../game/types';

interface StartOverlayProps {
  ready: boolean;
  mood: LightingMood;
  onChangeMood: (mood: LightingMood) => void;
  onStart: (mode: GameMode, zone: ZoneId) => void;
}

export const StartOverlay: React.FC<StartOverlayProps> = ({
  ready,
  mood,
  onChangeMood,
  onStart,
}) => {
  const [mode, setMode] = useState<GameMode>('journey');
  const [startZone, setStartZone] = useState<ZoneId>('bedroom');

  return (
    <div className="overlay-backdrop">
      <div className="glass-card start-card">
        <div>
          <span className="title-kicker">
            <Sparkles size={13} />
            Three.js · Headless Blender GLB · Procedural World
          </span>
          <h1 className="serif title-heading">Paper Drift</h1>
          <p className="title-subtitle">
            Fold a crisp paper glider and soar seamlessly across three handcrafted miniature worlds —
            from a sunlit morning bedroom through an architect&apos;s studio and out over a golden
            tabletop skyline.
          </p>
        </div>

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

        <button className="cta-btn" disabled={!ready} onClick={() => onStart(mode, startZone)}>
          <Play size={17} fill="currentColor" />
          {ready ? 'Launch Paper Plane' : 'Loading Sculpted 3D World...'}
        </button>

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
