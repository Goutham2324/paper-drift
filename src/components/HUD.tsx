import React from 'react';
import {
  Camera,
  Compass,
  Gamepad2,
  Heart,
  MousePointer2,
  Pause,
  RotateCcw,
  Shield,
  Sun,
  Sunset,
  Moon,
  Target,
  Timer,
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
  const showShieldBounce = hud.shieldFlash > 0 && performance.now() - hud.shieldFlash < 1150;
  const endlessLowTime = hud.mode === 'endless' && hud.endlessTimeLeft <= 10;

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
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <span className="hud-zone-kicker">
              {hud.mode === 'endless'
                ? `Endless Drift · Wave ${hud.endlessWave}`
                : hud.mode === 'journey'
                  ? `Stage ${hud.activeStageNumber} · ${hud.zoneSubtitle}`
                  : hud.zoneSubtitle}
            </span>
            <span className="hud-hearts" title="Paper Shield Hearts (Restore +1 every 3 rings)">
              {Array.from({ length: hud.maxHearts }).map((_, idx) => (
                <Heart
                  key={idx}
                  size={12}
                  fill={idx < hud.hearts ? '#f07154' : 'transparent'}
                  color={idx < hud.hearts ? '#f07154' : 'rgba(255,244,224,0.32)'}
                />
              ))}
            </span>
          </div>
          <span className="serif hud-zone-title">{hud.zoneName}</span>
          <div className="hud-stats-row mono">
            {hud.mode === 'endless' && (
              <span className={endlessLowTime ? 'hud-clock-low' : ''} style={{ color: endlessLowTime ? '#ff6b57' : 'var(--teal)' }}>
                <Timer size={11} style={{ display: 'inline', marginRight: 2, verticalAlign: '-1px' }} />
                <strong>{hud.endlessTimeLeft}s</strong>
              </span>
            )}
            <span>
              RINGS{' '}
              <strong>
                {hud.mode === 'endless' ? hud.ringsCollected : `${hud.ringsCollected}/${hud.totalRings}`}
              </strong>
            </span>
            <span style={{ color: 'var(--gold)' }}>
              <Star size={11} fill="currentColor" style={{ display: 'inline', marginRight: 2 }} />
              <strong>{hud.progression.starBank}</strong>
            </span>
            <span>
              WONDERS <strong>{hud.discoveredLandmarks.length}/6</strong>
            </span>
            <span>
              PTS <strong>{hud.score}</strong>
            </span>
            <span style={{ color: 'var(--muted)' }}>
              {Math.floor(hud.sessionSeconds / 60)}:{String(hud.sessionSeconds % 60).padStart(2, '0')}
            </span>
          </div>
        </div>

        {/* Center Stack: Next Ring Compass + Rolling Micro-Bounty */}
        <div className="hud-center-stack">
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

          {hud.activeBounty && (
            <div className="glass-pill hud-bounty-pill mono">
              <Target size={11} style={{ color: 'var(--teal)', flexShrink: 0 }} />
              <span className="hud-bounty-text">{hud.activeBounty.title}</span>
              {hud.activeBounty.target > 1 && (
                <span style={{ color: 'var(--muted)' }}>
                  {hud.activeBounty.progress}/{hud.activeBounty.target}
                </span>
              )}
              <span style={{ color: 'var(--gold)', fontWeight: 700 }}>
                +{hud.activeBounty.rewardStars}★
              </span>
            </div>
          )}
        </div>

        {/* Quick Controls */}
        <div className="glass-pill hud-controls-bar">
          <button className="icon-btn" onClick={() => onChangeMood(nextMood)} title="Cycle Lighting Mood">
            <MoodIcon size={14} />
            <span className="hud-btn-label">{moodLabel}</span>
          </button>
          <button className="icon-btn" onClick={onCycleCamera} title="Cycle Camera (C)">
            <Camera size={14} />
            <span className="hud-btn-label">{camLabel}</span>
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
          <button className="icon-btn" onClick={onPause} title="Pause (P)">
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

      {/* Shield Bounce or Near Miss Shimmer Toast */}
      {showShieldBounce ? (
        <div key={hud.shieldFlash} className="near-miss-toast">
          <Shield size={12} style={{ display: 'inline', marginRight: 6 }} />
          Shield Bounce · {hud.hearts} ♥ Left
        </div>
      ) : showNearMiss ? (
        <div key={hud.nearMissFlash} className="near-miss-toast">
          <Sparkles size={12} style={{ display: 'inline', marginRight: 6 }} />
          Close Call +75
        </div>
      ) : null}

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

        {/* Fast-Travel World Switcher + Explorable India Landmark Radar */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8 }}>
          {hud.zone === 'city' && (() => {
            // Maps world X ∈ [-360..360], Z ∈ [-790..-140] onto a compact 136x118 SVG map
            const mapX = (wx: number) => Math.max(6, Math.min(130, 68 + (wx / 360) * 58));
            const mapY = (wz: number) => Math.max(8, Math.min(110, 108 - (( -140 - wz ) / 650) * 98));
            const landmarks: Array<{ label: string; x: number; z: number; col: string }> = [
              { label: 'TAJ', x: 0, z: -690, col: '#fff7e6' },
              { label: 'DEL', x: -235, z: -690, col: '#f2b880' },
              { label: 'LOTUS', x: 235, z: -690, col: '#b8f2ff' },
              { label: 'HYD', x: -260, z: -475, col: '#ffd98e' },
              { label: 'BOM', x: 265, z: -465, col: '#ffad7a' },
              { label: 'BLR', x: -104, z: -236, col: '#a8e6a3' },
            ];
            const px = mapX(hud.playerX);
            const py = mapY(hud.playerZ);
            const deg = (-hud.playerYaw * 180) / Math.PI;
            return (
              <div
                className="glass-pill hud-wonders-radar"
                style={{
                  padding: '6px 8px',
                  borderRadius: 14,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 2,
                  pointerEvents: 'none',
                }}
              >
                <span className="telemetry-label" style={{ textAlign: 'center', fontSize: 9, letterSpacing: '0.12em' }}>
                  Explore Wonders {hud.discoveredLandmarks.length}/6
                </span>
                <svg width={136} height={114} viewBox="0 0 136 114">
                  <rect x={2} y={2} width={132} height={110} rx={10} fill="rgba(14, 48, 76, 0.55)" stroke="rgba(255, 224, 150, 0.25)" />
                  {/* Bridge marker */}
                  <line x1={mapX(-44)} y1={mapY(-215)} x2={mapX(44)} y2={mapY(-215)} stroke="#d95b43" strokeWidth={2} />
                  {landmarks.map((lm) => {
                    const found = hud.discoveredLandmarks.includes(lm.label);
                    return (
                      <g key={lm.label} transform={`translate(${mapX(lm.x)}, ${mapY(lm.z)})`}>
                        <circle
                          r={found ? 4 : 3}
                          fill={found ? '#ffd166' : lm.col}
                          stroke={found ? '#fff8dc' : 'none'}
                          strokeWidth={found ? 1.2 : 0}
                        />
                        <text
                          y={-6}
                          textAnchor="middle"
                          fill={found ? '#ffd166' : lm.col}
                          fontSize={7.5}
                          fontWeight={700}
                          fontFamily="monospace"
                        >
                          {found ? `✓${lm.label}` : lm.label}
                        </text>
                      </g>
                    );
                  })}
                  {/* Player paper-plane arrow */}
                  <g transform={`translate(${px}, ${py}) rotate(${deg})`}>
                    <polygon points="0,-6 4.5,5 0,2.5 -4.5,5" fill="#ffd166" stroke="#1f1612" strokeWidth={0.8} />
                  </g>
                </svg>
              </div>
            );
          })()}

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
    </div>
  );
};
