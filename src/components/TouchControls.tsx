import React, { useRef, useState } from 'react';
import { Flame } from 'lucide-react';

interface TouchControlsProps {
  onChange: (pitch: number, turn: number, boost: boolean) => void;
}

/**
 * Floating mobile/tablet dual-thumb flight controls:
 * - Left thumb: smooth proportional flight stick (pitch & bank/turn)
 * - Right thumb: tactile wing-tuck Draft Boost button
 */
export const TouchControls: React.FC<TouchControlsProps> = ({ onChange }) => {
  const padRef = useRef<HTMLDivElement | null>(null);
  const stickPointerId = useRef<number | null>(null);
  const boostRef = useRef(false);
  const axisRef = useRef({ pitch: 0, turn: 0 });

  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const [boosting, setBoosting] = useState(false);

  const MAX_R = 46;

  const emit = () => {
    onChange(axisRef.current.pitch, axisRef.current.turn, boostRef.current);
  };

  const updateStick = (clientX: number, clientY: number) => {
    const rect = padRef.current?.getBoundingClientRect();
    if (!rect) return;
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > MAX_R) {
      dx = (dx / dist) * MAX_R;
      dy = (dy / dist) * MAX_R;
    }
    setKnobOffset({ x: dx, y: dy });
    axisRef.current.turn = dx / MAX_R;
    axisRef.current.pitch = -dy / MAX_R; // drag up -> climb, drag down -> dive
    emit();
  };

  const handleStickDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    stickPointerId.current = e.pointerId;
    updateStick(e.clientX, e.clientY);
  };

  const handleStickMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (stickPointerId.current !== e.pointerId) return;
    updateStick(e.clientX, e.clientY);
  };

  const handleStickUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (stickPointerId.current !== e.pointerId) return;
    stickPointerId.current = null;
    setKnobOffset({ x: 0, y: 0 });
    axisRef.current.pitch = 0;
    axisRef.current.turn = 0;
    emit();
  };

  const handleBoostStart = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    boostRef.current = true;
    setBoosting(true);
    emit();
  };

  const handleBoostEnd = () => {
    boostRef.current = false;
    setBoosting(false);
    emit();
  };

  return (
    <div className="touch-layer">
      {/* Left analog flight stick */}
      <div
        ref={padRef}
        className="touch-stick-base"
        onPointerDown={handleStickDown}
        onPointerMove={handleStickMove}
        onPointerUp={handleStickUp}
        onPointerCancel={handleStickUp}
      >
        <div className="touch-stick-ring" />
        <div
          className="touch-stick-knob"
          style={{
            transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
          }}
        />
        <span className="touch-hint">STEER</span>
      </div>

      {/* Right wing-tuck draft boost button */}
      <button
        type="button"
        className={`touch-boost-btn ${boosting ? 'active' : ''}`}
        onPointerDown={handleBoostStart}
        onPointerUp={handleBoostEnd}
        onPointerCancel={handleBoostEnd}
      >
        <Flame size={24} />
        <span>DRAFT</span>
      </button>
    </div>
  );
};
