import React, { useState } from 'react';
import {
  Check,
  Gift,
  Lock,
  Sparkles,
  Star,
  Wind,
  X,
  Zap,
  Gauge,
} from 'lucide-react';
import {
  MISSION_CATALOG,
  PLANE_CATALOG,
  PlaneId,
  ProgressionState,
  TRAIL_CATALOG,
  TrailId,
  UpgradeKey,
} from '../game/types';
import { UPGRADE_COSTS, UPGRADE_INFO } from '../game/ProgressionStore';
import { portalSDK } from '../game/PortalSDK';

interface HangarModalProps {
  progression: ProgressionState;
  onClose: () => void;
  onSelectOrBuyPlane: (id: PlaneId) => void;
  onSelectOrBuyTrail: (id: TrailId) => void;
  onBuyUpgrade: (key: UpgradeKey) => void;
  onClaimRewardedBonus: () => Promise<boolean>;
}

const StatBars: React.FC<{ label: string; value: number; accent: string }> = ({
  label,
  value,
  accent,
}) => (
  <div className="stat-bar-row">
    <span className="stat-bar-label">{label}</span>
    <div className="stat-pips">
      {[1, 2, 3, 4, 5].map((n) => (
        <span
          key={n}
          className="stat-pip"
          style={{
            background: n <= value ? accent : 'rgba(255,255,255,0.12)',
          }}
        />
      ))}
    </div>
  </div>
);

export const HangarModal: React.FC<HangarModalProps> = ({
  progression,
  onClose,
  onSelectOrBuyPlane,
  onSelectOrBuyTrail,
  onBuyUpgrade,
  onClaimRewardedBonus,
}) => {
  const [claiming, setClaiming] = useState(false);
  const [rewardMessage, setRewardMessage] = useState<string | null>(null);
  const [cooldownUntil, setCooldownUntil] = useState(0);

  const provider = portalSDK.getProvider();
  const isOnCooldown = Date.now() < cooldownUntil;

  const handleRewardClick = async () => {
    if (claiming || isOnCooldown) return;
    setClaiming(true);
    setRewardMessage(null);
    const ok = await onClaimRewardedBonus();
    setClaiming(false);
    if (ok) {
      setRewardMessage('+15 Stars added to your Hangar!');
      setCooldownUntil(Date.now() + 25_000);
    } else {
      setRewardMessage('Bonus unavailable right now — collect stars in flight!');
    }
  };

  return (
    <div className="overlay-backdrop" style={{ zIndex: 30 }}>
      <div className="glass-card hangar-card">
        {/* Header */}
        <div className="hangar-header">
          <div>
            <span className="title-kicker">
              <Sparkles size={13} />
              Origami Hangar &amp; Upgrades
            </span>
            <h2 className="serif" style={{ fontSize: 38, fontWeight: 400, lineHeight: 1.02 }}>
              Craft Your Fleet
            </h2>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="star-bank-pill mono">
              <Star size={15} fill="currentColor" />
              <span>{progression.starBank}</span>
            </div>
            <button
              className="reward-btn"
              disabled={claiming || isOnCooldown}
              onClick={handleRewardClick}
              title={
                provider === 'standalone'
                  ? 'Claim free bonus stars'
                  : 'Watch a short rewarded ad for +15 stars'
              }
            >
              <Gift size={14} />
              {claiming
                ? 'Loading...'
                : isOnCooldown
                  ? 'Recharging...'
                  : provider === 'standalone'
                    ? '+15 ★ Bonus'
                    : 'Watch Ad · +15 ★'}
            </button>
            <button className="icon-btn" onClick={onClose} title="Close Hangar">
              <X size={18} />
            </button>
          </div>
        </div>

        {rewardMessage && <div className="reward-toast">{rewardMessage}</div>}

        {/* Scrollable Hangar Body */}
        <div className="hangar-scroll">
          {/* 1. Blender-Sculpted Origami Planes */}
          <div className="hangar-section">
            <span className="option-label">Origami Aircraft (Blender PBR Fleet)</span>
            <div className="planes-grid">
              {PLANE_CATALOG.map((plane) => {
                const unlocked = progression.unlockedPlanes.includes(plane.id);
                const selected = progression.selectedPlane === plane.id;
                const canAfford = progression.starBank >= plane.cost;

                return (
                  <div
                    key={plane.id}
                    className={`plane-card ${selected ? 'selected' : ''}`}
                    style={{
                      borderColor: selected ? plane.accent : undefined,
                    }}
                  >
                    <div className="plane-card-top">
                      <span
                        className="plane-swatch"
                        style={{ background: plane.accent }}
                      />
                      <div style={{ flex: 1 }}>
                        <div className="plane-name">{plane.name}</div>
                        <div className="plane-tagline">{plane.tagline}</div>
                      </div>
                    </div>

                    <div className="plane-stats">
                      <StatBars label="Speed" value={plane.speedRating} accent={plane.accent} />
                      <StatBars label="Lift" value={plane.liftRating} accent={plane.accent} />
                      <StatBars label="Agility" value={plane.agilityRating} accent={plane.accent} />
                    </div>

                    <button
                      className={`hangar-action-btn ${selected ? 'equipped' : unlocked ? 'equip' : canAfford ? 'buy' : 'locked'}`}
                      disabled={!unlocked && !canAfford}
                      onClick={() => onSelectOrBuyPlane(plane.id)}
                    >
                      {selected ? (
                        <>
                          <Check size={14} /> Equipped
                        </>
                      ) : unlocked ? (
                        'Equip Plane'
                      ) : (
                        <>
                          <Lock size={13} /> Unlock · {plane.cost} ★
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 2. Wingtip Trail Colors */}
          <div className="hangar-section">
            <span className="option-label">Wingtip Ribbon Trails</span>
            <div className="trails-row">
              {TRAIL_CATALOG.map((trail) => {
                const unlocked = progression.unlockedTrails.includes(trail.id);
                const selected = progression.selectedTrail === trail.id;
                const canAfford = progression.starBank >= trail.cost;

                return (
                  <button
                    key={trail.id}
                    className={`trail-chip ${selected ? 'selected' : ''}`}
                    disabled={!unlocked && !canAfford}
                    onClick={() => onSelectOrBuyTrail(trail.id)}
                  >
                    <span
                      className="trail-dot"
                      style={{
                        background: trail.isAurora
                          ? 'linear-gradient(135deg, #64f4d8, #ffd166, #ff785a, #a78bfa)'
                          : trail.color,
                      }}
                    />
                    <span className="trail-name">{trail.name}</span>
                    <span className="trail-price mono">
                      {selected ? 'Active' : unlocked ? 'Equip' : `${trail.cost} ★`}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Glider Tuning Upgrades */}
          <div className="hangar-section">
            <span className="option-label">Flight Upgrades (Applied To All Planes)</span>
            <div className="upgrades-grid">
              {(['lift', 'draft', 'speed'] as UpgradeKey[]).map((key) => {
                const lvl = progression.upgrades[key];
                const isMax = lvl >= UPGRADE_COSTS.length;
                const cost = isMax ? 0 : UPGRADE_COSTS[lvl];
                const canAfford = !isMax && progression.starBank >= cost;
                const Icon = key === 'lift' ? Wind : key === 'draft' ? Zap : Gauge;

                return (
                  <div key={key} className="upgrade-card">
                    <div className="upgrade-head">
                      <span className="upgrade-icon">
                        <Icon size={15} />
                      </span>
                      <div>
                        <div className="plane-name" style={{ fontSize: 14 }}>
                          {UPGRADE_INFO[key].label}
                        </div>
                        <div className="plane-tagline">{UPGRADE_INFO[key].desc}</div>
                      </div>
                    </div>

                    <div className="upgrade-pips">
                      {[0, 1, 2, 3].map((pip) => (
                        <span
                          key={pip}
                          className="upgrade-pip"
                          style={{
                            background:
                              pip <= lvl ? 'var(--gold)' : 'rgba(255,255,255,0.12)',
                          }}
                        />
                      ))}
                      <span className="mono" style={{ fontSize: 11, color: 'var(--muted)', marginLeft: 4 }}>
                        Lv {lvl + 1}/4
                      </span>
                    </div>

                    <button
                      className={`hangar-action-btn ${isMax ? 'equipped' : canAfford ? 'buy' : 'locked'}`}
                      disabled={isMax || !canAfford}
                      onClick={() => onBuyUpgrade(key)}
                    >
                      {isMax ? 'Maxed Out' : `Upgrade · ${cost} ★`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
          {/* 4. Mini-Missions & Star Challenges */}
          <div className="hangar-section">
            <span className="option-label">Flight Missions (Earn Extra Stars)</span>
            <div className="missions-grid">
              {MISSION_CATALOG.map((m) => {
                const done = progression.completedMissions.includes(m.id);
                const cur = Math.min(m.target, progression.missionProgress[m.id] ?? 0);
                const pct = Math.round((cur / m.target) * 100);
                return (
                  <div key={m.id} className={`mission-card ${done ? 'done' : ''}`}>
                    <div className="mission-top">
                      <span className="plane-name" style={{ fontSize: 13 }}>
                        {m.title}
                      </span>
                      <span className="mono" style={{ fontSize: 11, color: done ? 'var(--teal)' : 'var(--gold)', fontWeight: 700 }}>
                        {done ? 'DONE ✓' : `+${m.rewardStars} ★`}
                      </span>
                    </div>
                    <span className="plane-tagline">{m.desc}</span>
                    <div className="mission-bar-wrap">
                      <div className="mission-bar-track">
                        <div className="mission-bar-fill" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="mono" style={{ fontSize: 10, color: 'var(--muted)' }}>
                        {cur}/{m.target}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
