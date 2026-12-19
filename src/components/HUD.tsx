import React from 'react';
import {
  Camera,
  Compass,
  Gamepad2,
  MousePointer2,
  Pause,
  RotateCcw,
  Sun,
  Sunset,
  Moon,
  Volume2,
  VolumeX,
  Wind,
  Sparkles,
  Star,
} from 'lucide-react';
import { HudSnapshot, LightingMood, ZoneId } from '../game/types';

interface HUDProps {
  hud: HudSnapshot;
  touchEnabled: boolean;
  onPause: () => void;
  onRespawn: () => void;
  onCycleCamera: () => void;
  onToggleMute: () => void;
  onToggleMouse: () => void;
  onToggleTouch: () => void;
  onChangeMood: (mood: LightingMood) => void;
  onTeleportZone: (zone: ZoneId) => void;
}

export const HUD: React.FC<HUDProps> = ({
  hud,
  touchEnabled,
  onPause,
  onRespawn,
  onCycleCamera,
  onToggleMute,
  onToggleMouse,
  onToggleTouch,
  onChangeMood,
  onTeleportZone,
}) => {
  const showNearMiss = hud.nearMissFlash > 0 && performance.now() - hud.nearMissFlash < 1150;

  const nextMood: LightingMood =
    hud.mood === 'morning' ? 'golden' : hud.mood === 'golden' ? 'twilight' : 'morning';

  const MoodIcon = hud.mood === 'morning' ? Sun : hud.mood === 'golden' ? Sunset : Moon;
  const moodLabel = hud.mood === 'morning' ? 'Morning' : hud.mood === 'golden' ? 'Golden' : 'Twilight';

  const camLabel =
    hud.cameraMode === 'chase' ? 'Chase' : hud.cameraMode === 'cinematic' ? 'Scenic' : 'Nose';

  return (
    <div className="hud-layer">
      {/* Top Bar */}
      <div className="hud-top">
        <div className="glass-pill hud-zone-card">
          <span className="hud-zone-kicker">
            {hud.mode === 'journey'
              ? `Stage ${hud.activeStageNumber} · ${hud.zoneSubtitle}`
              : hud.zoneSubtitle}
          </span>
          <span className="serif hud-zone-title">{hud.zoneName}</span>
          <div className="hud-stats-row mono">
            <span>
              RINGS <strong>{hud.ringsCollected}/{hud.totalRings}</strong>
            </span>
            <span>
              STARS <strong>{hud.starsCollected}/{hud.totalStars}</strong>
            </span>
            <span style={{ color: 'var(--gold)' }}>
              <Star size={11} fill="currentColor" style={{ display: 'inline', marginRight: 2 }} />
              <strong>{hud.progression.starBank}</strong>
            </span>
            <span>
              PTS <strong>{hud.score}</strong>
            </span>
          </div>
        </div>

        {/* Next Ring Compass */}
        {hud.nextRingAngle !== null && hud.nextRingDist !== null && (
          <div className="glass-pill hud-compass">
            <div className="compass-arrow-wrap">
              <Compass
                size={18}
                className="compass-arrow"
                style={{
                  transform: `rotate(${(-hud.nextRingAngle * 180) / Math.PI}deg)`,
                }}
              />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <span className="telemetry-label">Next Ring</span>
              <span className="mono" style={{ fontSize: 14, fontWeight: 600 }}>
                {hud.nextRingDist}m{' '}
                {hud.nextRingPitch !== null && Math.abs(hud.nextRingPitch) > 0.14 && (
                  <span style={{ color: 'var(--gold)', marginLeft: 4 }}>
                    {hud.nextRingPitch > 0 ? '▲' : '▼'}
                  </span>
                )}
              </span>
            </div>
            {hud.combo > 1 && (
              <span
                className="mono"
                style={{
                  padding: '2px 8px',
                  borderRadius: 999,
                  background: 'rgba(255, 209, 102, 0.2)',
                  color: 'var(--gold)',
                  fontSize: 12,
                  fontWeight: 700,
                }}
              >
                {hud.combo}x
              </span>
            )}
          </div>
        )}

        {/* Quick Controls */}
        <div className="glass-pill hud-controls-bar">
          <button className="icon-btn" onClick={() => onChangeMood(nextMood)} title="Cycle Lighting Mood">
            <MoodIcon size={14} />
            {moodLabel}
          </button>
          <button className="icon-btn" onClick={onCycleCamera} title="Cycle Camera (C)">
            <Camera size={14} />
            {camLabel}
          </button>
          <button
            className={`icon-btn ${touchEnabled ? 'active' : ''}`}
            onClick={onToggleTouch}
            title="Toggle On-Screen Touch Flight Stick"
          >
            <Gamepad2 size={14} />
          </button>
          <button
            className={`icon-btn ${hud.mouseSteer ? 'active' : ''}`}
            onClick={onToggleMouse}
            title="Toggle Mouse Steering (M)"
          >
            <MousePointer2 size={14} />
          </button>
          <button className="icon-btn" onClick={onToggleMute} title="Toggle Audio">
            {hud.muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
          </button>
          <button className="icon-btn" onClick={onRespawn} title="Checkpoint Respawn (R)">
            <RotateCcw size={14} />
          </button>
          <button className="icon-btn" onClick={onPause} title="Pause (Esc)">
            <Pause size={14} />
          </button>
        </div>
      </div>

      {/* Zone Transition Banner */}
      {hud.zoneBannerText && (
        <div key={hud.zoneBannerText} className="zone-banner">
          <span className="serif" style={{ fontSize: 28, color: 'var(--cream)' }}>
            {hud.zoneBannerText}
          </span>
        </div>
      )}

      {/* Mission Completion Toast */}
      {hud.missionToast && (
        <div key={hud.missionToast} className="mission-toast">
          <Star size={14} fill="currentColor" style={{ color: 'var(--gold)' }} />
          <span>{hud.missionToast}</span>
        </div>
      )}

      {/* Near Miss Shimmer Toast */}
      {showNearMiss && (
        <div key={hud.nearMissFlash} className="near-miss-toast">
          <Sparkles size={12} style={{ display: 'inline', marginRight: 6 }} />
          Close Call +75
        </div>
      )}

      {/* Bottom Flight Telemetry */}
      <div className="hud-bottom">
        <div className="glass-pill telemetry-box">
          <div className="telemetry-item">
            <span className="telemetry-label">Airspeed</span>
            <span className="mono telemetry-val">
              {hud.speed}
              <span>km/h</span>
            </span>
          </div>
          <div className="telemetry-item">
            <span className="telemetry-label">Altitude</span>
            <span className="mono telemetry-val">
              {hud.altitude}
              <span>m</span>
            </span>
          </div>
        </div>

        <div className="boost-cluster">
          {(hud.inThermal || hud.inWindTunnel) && (
            <div className="airstream-badge">
              <Wind size={12} style={{ display: 'inline', marginRight: 6 }} />
              {hud.inWindTunnel ? 'Fan Wind Tunnel' : 'Thermal Updraft'}
            </div>
          )}
          <div className="glass-pill boost-bar-wrap">
            <span className="telemetry-label">Draft</span>
            <div className="boost-track">
              <div className="boost-fill" style={{ width: `${hud.boostEnergy}%` }} />
            </div>
            <span className="mono" style={{ fontSize: 11, color: 'var(--muted)', width: 32 }}>
              {hud.boostEnergy}%
            </span>
          </div>
        </div>

        {/* Fast-Travel World Switcher */}
        <div className="glass-pill zone-warp-bar">
          {(
            [
              ['bedroom', '1 Loft'],
              ['office', '2 Study'],
              ['city', '3 Skyline'],
            ] as [ZoneId, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              className={`icon-btn ${hud.zone === id ? 'active' : ''}`}
              onClick={() => onTeleportZone(id)}
              title={`Fly to ${label}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
