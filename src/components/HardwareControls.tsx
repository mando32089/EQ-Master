import React, { useCallback, useEffect, useRef, useState } from 'react';
import { clampFinite } from '../audio/dspMath';

export function useShortViewport(maxHeight = 520): boolean {
  const [isShort, setIsShort] = useState(() =>
    typeof window !== 'undefined' ? window.innerHeight <= maxHeight : false,
  );
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia(`(max-height: ${maxHeight}px)`);
    const update = () => setIsShort(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, [maxHeight]);
  return isShort;
}

export type AccentColor = 'cyan' | 'amber' | 'green' | 'red' | 'purple' | 'blue' | 'pink';

export const ACCENT_HEX: Record<AccentColor, string> = {
  cyan: '#53d8d1',
  amber: '#f4b44a',
  green: '#4ade80',
  red: '#f87171',
  purple: '#a78bfa',
  blue: '#60a5fa',
  pink: '#f472b6',
};

export function LedDot({
  on,
  color = 'cyan',
  size = 'sm',
}: {
  on: boolean;
  color?: AccentColor;
  size?: 'xs' | 'sm';
}) {
  const cls = size === 'xs' ? 'w-[5px] h-[5px]' : 'w-[7px] h-[7px]';
  return (
    <span
      aria-hidden="true"
      className={`hw-led ${cls} ${on ? `hw-led-${color}` : 'hw-led-off'}`}
    />
  );
}

export function ScrewCorners() {
  return (
    <>
      <span className="hw-screw absolute top-1.5 left-1.5 pointer-events-none" aria-hidden="true" />
      <span className="hw-screw absolute top-1.5 right-1.5 pointer-events-none" aria-hidden="true" />
      <span className="hw-screw absolute bottom-1.5 left-1.5 pointer-events-none" aria-hidden="true" />
      <span className="hw-screw absolute bottom-1.5 right-1.5 pointer-events-none" aria-hidden="true" />
    </>
  );
}

interface RotaryKnobProps {
  value: number;
  min: number;
  max: number;
  step?: number;
  defaultValue?: number;
  size?: number;
  shortSize?: number;
  color?: AccentColor;
  label: string;
  onChange: (val: number) => void;
  disabled?: boolean;
  bipolar?: boolean;
  logScale?: boolean;
}

export const RotaryKnob = React.memo(function RotaryKnob({
  value,
  min,
  max,
  step = 1,
  defaultValue,
  size = 86,
  shortSize,
  color = 'cyan',
  label,
  onChange,
  disabled = false,
  bipolar = false,
  logScale = false,
}: RotaryKnobProps) {
  const isShort = useShortViewport();
  const effectiveSize = isShort && shortSize !== undefined ? shortSize : size;
  const dragRef = useRef<{
    startY: number;
    startNorm: number;
    lastVal: number;
    pendingVal: number | null;
    rafId: number | null;
  } | null>(null);
  const capRef = useRef<HTMLDivElement | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const toNorm = useCallback(
    (v: number) => {
      const clamped = clampFinite(v, min, max, min);
      if (logScale && min > 0 && max > min) {
        return Math.log(clamped / min) / Math.log(max / min);
      }
      return (clamped - min) / Math.max(1e-9, max - min);
    },
    [min, max, logScale],
  );

  const fromNorm = useCallback(
    (n: number, snapToStep: boolean) => {
      const cn = clampFinite(n, 0, 1, 0);
      if (cn <= 0.002) return min;
      if (cn >= 0.998) return max;
      let raw: number;
      if (logScale && min > 0 && max > min) {
        raw = min * Math.pow(max / min, cn);
      } else {
        raw = min + cn * (max - min);
      }
      if (snapToStep && step > 0) {
        const snapped = Math.round(raw / step) * step;
        return clampFinite(Math.round(snapped * 1000) / 1000, min, max, min);
      }
      return clampFinite(Math.round(raw * 100) / 100, min, max, min);
    },
    [min, max, step, logScale],
  );

  useEffect(() => {
    return () => {
      if (dragRef.current?.rafId != null) {
        cancelAnimationFrame(dragRef.current.rafId);
      }
    };
  }, []);

  const norm = toNorm(value);
  const startDeg = -135;
  const endDeg = 135;
  const angleDeg = startDeg + norm * (endDeg - startDeg);

  const strokeColor = ACCENT_HEX[color];
  const r = effectiveSize * 0.43;
  const cx = effectiveSize / 2;
  const cy = effectiveSize / 2;

  const arcPath = (a0Deg: number, a1Deg: number) => {
    const a0 = ((a0Deg - 90) * Math.PI) / 180;
    const a1 = ((a1Deg - 90) * Math.PI) / 180;
    const x0 = cx + r * Math.cos(a0);
    const y0 = cy + r * Math.sin(a0);
    const x1 = cx + r * Math.cos(a1);
    const y1 = cy + r * Math.sin(a1);
    const large = Math.abs(a1Deg - a0Deg) > 180 ? 1 : 0;
    const sweep = a1Deg >= a0Deg ? 1 : 0;
    return `M ${x0.toFixed(2)} ${y0.toFixed(2)} A ${r.toFixed(2)} ${r.toFixed(2)} 0 ${large} ${sweep} ${x1.toFixed(2)} ${y1.toFixed(2)}`;
  };

  const emitSmooth = (nextVal: number) => {
    const st = dragRef.current;
    if (!st) return;
    if (Math.abs(nextVal - st.lastVal) < 1e-4) return;
    st.pendingVal = nextVal;
    if (st.rafId === null) {
      st.rafId = requestAnimationFrame(() => {
        const cur = dragRef.current;
        if (!cur) return;
        cur.rafId = null;
        if (cur.pendingVal !== null && Math.abs(cur.pendingVal - cur.lastVal) >= 1e-4) {
          const val = cur.pendingVal;
          cur.lastVal = val;
          cur.pendingVal = null;
          onChangeRef.current(val);
        }
      });
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    e.preventDefault();
    try { e.currentTarget.setPointerCapture?.(e.pointerId); } catch {}
    dragRef.current = { startY: e.clientY, startNorm: norm, lastVal: value, pendingVal: null, rafId: null };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragRef.current;
    if (!st || disabled) return;
    const dy = st.startY - e.clientY;
    const nextNorm = clampFinite(st.startNorm + dy / 150, 0, 1, norm);
    // Instant GPU-composited cap rotation glued to finger
    if (capRef.current) {
      const deg = startDeg + nextNorm * (endDeg - startDeg);
      capRef.current.style.transform = `rotate(${deg.toFixed(2)}deg) translateZ(0)`;
    }
    emitSmooth(fromNorm(nextNorm, false));
  };

  const handlePointerUp = () => {
    const st = dragRef.current;
    if (!st) return;
    if (st.rafId !== null) {
      cancelAnimationFrame(st.rafId);
      st.rafId = null;
    }
    if (st.pendingVal !== null && Math.abs(st.pendingVal - st.lastVal) >= 1e-4) {
      onChangeRef.current(st.pendingVal);
    }
    dragRef.current = null;
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    const delta = e.shiftKey ? 0.08 : 0.025;
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
      e.preventDefault();
      onChange(fromNorm(norm + delta, true));
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
      e.preventDefault();
      onChange(fromNorm(norm - delta, true));
    } else if (e.key === 'Home' && defaultValue !== undefined) {
      e.preventDefault();
      onChange(defaultValue);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (disabled) return;
    const delta = e.deltaY < 0 ? 0.03 : -0.03;
    onChange(fromNorm(norm + delta, false));
  };

  const handleDoubleClick = () => {
    if (!disabled && defaultValue !== undefined) {
      onChange(defaultValue);
    }
  };

  const activeStart = bipolar ? 0 : startDeg;
  const activeEnd = angleDeg;
  const showActiveArc = Math.abs(activeEnd - activeStart) > 1.5;

  return (
    <div
      role="slider"
      tabIndex={disabled ? -1 : 0}
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={Math.round(value * 100) / 100}
      aria-disabled={disabled}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onKeyDown={handleKeyDown}
      onWheel={handleWheel}
      onDoubleClick={handleDoubleClick}
      className={`relative inline-flex items-center justify-center select-none touch-none rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/70 ${
        disabled ? 'opacity-45 cursor-not-allowed' : 'cursor-ns-resize'
      }`}
      style={{ width: effectiveSize, height: effectiveSize }}
    >
      <svg width={effectiveSize} height={effectiveSize} viewBox={`0 0 ${effectiveSize} ${effectiveSize}`} className="pointer-events-none">
        {/* Track arc */}
        <path
          d={arcPath(startDeg, endDeg)}
          fill="none"
          stroke="#0a0e14"
          strokeWidth={Math.max(3, effectiveSize * 0.055)}
          strokeLinecap="round"
        />
        {/* Active glowing arc */}
        {showActiveArc && (
          <path
            d={arcPath(activeStart, activeEnd)}
            fill="none"
            stroke={strokeColor}
            strokeWidth={Math.max(2.5, effectiveSize * 0.048)}
            strokeLinecap="round"
            style={{ filter: `drop-shadow(0 0 4px ${strokeColor}88)` }}
          />
        )}
      </svg>

      {/* Brushed metallic knob cap */}
      <div
        ref={capRef}
        className="absolute rounded-full pointer-events-none will-change-transform"
        style={{
          width: effectiveSize * 0.72,
          height: effectiveSize * 0.72,
          background:
            'radial-gradient(circle at 32% 28%, #9aa4b2 0%, #5b6573 42%, #2c333d 76%, #181d24 100%)',
          border: '1px solid #0b0e13',
          boxShadow:
            '0 4px 10px rgba(0,0,0,0.72), inset 0 2px 3px rgba(255,255,255,0.28), inset 0 -2px 4px rgba(0,0,0,0.55)',
          transform: `rotate(${angleDeg}deg) translateZ(0)`,
        }}
      >
        <div
          className="absolute left-1/2 -translate-x-1/2 rounded-full"
          style={{
            top: '9%',
            width: Math.max(2.5, size * 0.036),
            height: '32%',
            backgroundColor: strokeColor,
            boxShadow: `0 0 5px ${strokeColor}`,
          }}
        />
      </div>
    </div>
  );
});

interface VerticalFaderProps {
  value: number;
  min: number;
  max: number;
  step?: number;
  defaultValue?: number;
  label: string;
  color?: AccentColor;
  capStyle?: 'metal' | 'red' | 'cyan' | 'amber';
  meterLevel?: number; // 0..1 optional animated LED bar
  heightClass?: string;
  disabled?: boolean;
  onChange: (val: number) => void;
  showCenterTick?: boolean;
}

export const VerticalFader = React.memo(function VerticalFader({
  value,
  min,
  max,
  step = 0.5,
  defaultValue,
  label,
  color = 'cyan',
  capStyle = 'metal',
  meterLevel = 0,
  heightClass = 'h-48',
  disabled = false,
  onChange,
  showCenterTick = true,
}: VerticalFaderProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const capRef = useRef<HTMLDivElement | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const dragRef = useRef<{
    active: boolean;
    rectTop: number;
    usable: number;
    lastVal: number;
    pendingVal: number | null;
    rafId: number | null;
  }>({ active: false, rectTop: 0, usable: 1, lastVal: value, pendingVal: null, rafId: null });

  const norm = clampFinite((value - min) / Math.max(1e-9, max - min), 0, 1, 0.5);

  useEffect(() => {
    return () => {
      if (dragRef.current.rafId !== null) {
        cancelAnimationFrame(dragRef.current.rafId);
        dragRef.current.rafId = null;
      }
    };
  }, []);

  const updateFromClientY = useCallback(
    (clientY: number) => {
      const st = dragRef.current;
      if (!st.active || disabled) return;
      const frac = 1 - clampFinite((clientY - st.rectTop) / st.usable, 0, 1, 0.5);
      // Instant zero-lag visual cap move glued directly to finger
      if (capRef.current) {
        capRef.current.style.top = `calc(${((1 - frac) * 100).toFixed(2)}% * 0.88 + 6%)`;
      }
      let nextVal: number;
      if (frac <= 0.004) {
        nextVal = min;
      } else if (frac >= 0.996) {
        nextVal = max;
      } else {
        const raw = min + frac * (max - min);
        nextVal = clampFinite(Math.round(raw * 100) / 100, min, max, min);
      }
      if (Math.abs(nextVal - st.lastVal) < 1e-4) return;
      st.pendingVal = nextVal;
      if (st.rafId === null) {
        st.rafId = requestAnimationFrame(() => {
          const cur = dragRef.current;
          cur.rafId = null;
          if (cur.pendingVal !== null && Math.abs(cur.pendingVal - cur.lastVal) >= 1e-4) {
            const v = cur.pendingVal;
            cur.lastVal = v;
            cur.pendingVal = null;
            onChangeRef.current(v);
          }
        });
      }
    },
    [min, max, disabled],
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    e.preventDefault();
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pad = 12;
    dragRef.current.active = true;
    dragRef.current.rectTop = rect.top + pad;
    dragRef.current.usable = Math.max(1, rect.height - pad * 2);
    dragRef.current.lastVal = value;
    dragRef.current.pendingVal = null;
    try { e.currentTarget.setPointerCapture?.(e.pointerId); } catch {}
    updateFromClientY(e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active || disabled) return;
    updateFromClientY(e.clientY);
  };

  const handlePointerUp = () => {
    const st = dragRef.current;
    if (!st.active) return;
    if (st.rafId !== null) {
      cancelAnimationFrame(st.rafId);
      st.rafId = null;
    }
    if (st.pendingVal !== null && Math.abs(st.pendingVal - st.lastVal) >= 1e-4) {
      st.lastVal = st.pendingVal;
      const v = st.pendingVal;
      st.pendingVal = null;
      onChangeRef.current(v);
    }
    st.active = false;
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    const d = e.shiftKey ? step * 5 : step;
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
      e.preventDefault();
      onChange(clampFinite(value + d, min, max, value));
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
      e.preventDefault();
      onChange(clampFinite(value - d, min, max, value));
    } else if (e.key === 'Home') {
      e.preventDefault();
      onChange(min);
    } else if (e.key === 'End') {
      e.preventDefault();
      onChange(max);
    }
  };

  const activeHex = ACCENT_HEX[color];
  const segments = 18;
  const activeSegs = Math.round(clampFinite(meterLevel, 0, 1, 0) * segments);

  const capGradient =
    capStyle === 'red'
      ? 'linear-gradient(180deg, #dc2626 0%, #991b1b 45%, #fee2e2 50%, #991b1b 55%, #7f1d1d 100%)'
      : capStyle === 'cyan'
        ? 'linear-gradient(180deg, #99f6e4 0%, #2dd4bf 44%, #f0fdfa 50%, #0d9488 56%, #115e59 100%)'
        : capStyle === 'amber'
          ? 'linear-gradient(180deg, #fde68a 0%, #d97706 44%, #fffbeb 50%, #b45309 56%, #78350f 100%)'
          : 'linear-gradient(180deg, #94a3b8 0%, #475569 44%, #e2e8f0 50%, #334155 56%, #64748b 100%)';

  return (
    <div className="flex items-stretch justify-center gap-2 w-full h-full">
      {/* Side segmented LED bar */}
      <div className="flex flex-col-reverse gap-[2px] h-full py-2 justify-between" aria-hidden="true">
        {Array.from({ length: segments }).map((_, idx) => {
          const lit = idx < activeSegs;
          const segColor =
            idx > 14 ? '#ef4444' : activeHex;
          return (
            <span
              key={idx}
              className="block w-[7px] flex-1 min-h-[3px] max-h-[8px] rounded-[1px]"
              style={{
                backgroundColor: lit ? segColor : '#1c2430',
                opacity: lit ? 0.95 : 0.72,
                boxShadow: lit ? `0 0 4px ${segColor}aa` : 'none',
              }}
            />
          );
        })}
      </div>

      {/* Interactive fader track */}
      <div
        ref={trackRef}
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-label={label}
        aria-orientation="vertical"
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={Math.round(value * 100) / 100}
        aria-disabled={disabled}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onKeyDown={handleKeyDown}
        onDoubleClick={() => !disabled && defaultValue !== undefined && onChange(defaultValue)}
        className={`relative ${heightClass} w-8 h-full flex items-center justify-center select-none touch-none cursor-ns-resize focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400 rounded`}
      >
        {/* Recessed slot */}
        <div className="absolute top-2 bottom-2 w-[6px] rounded-full bg-[#06090e] border border-[#242e3c] shadow-inner" />

        {/* Tick marks */}
        <div className="absolute top-4 bottom-4 -right-1 flex flex-col justify-between pointer-events-none">
          {[0, 1, 2, 3, 4, 5, 6].map((t) => (
            <span
              key={t}
              className={`block h-[1px] ${t === 3 && showCenterTick ? 'w-3.5 bg-amber-400/75' : 'w-2 bg-slate-600/65'}`}
            />
          ))}
        </div>

        {/* Center line */}
        {showCenterTick && (
          <div className="absolute left-0.5 right-0.5 top-1/2 -translate-y-1/2 h-[1px] bg-amber-400/45 pointer-events-none" />
        )}

        {/* Metallic fader cap */}
        <div
          ref={capRef}
          className="absolute left-1/2 -translate-x-1/2 -translate-y-1/2 w-[28px] h-[22px] rounded-[3px] border border-[#0c1118] pointer-events-none will-change-[top]"
          style={{
            top: `calc(${(1 - norm) * 100}% * 0.88 + 6%)`,
            background: capGradient,
            boxShadow: '0 3px 6px rgba(0,0,0,0.85), inset 0 1px 0 rgba(255,255,255,0.45)',
          }}
        />
      </div>
    </div>
  );
});

/** Authentic warm-beige backlit analog VU meter with smooth needle ballistics. */
export function AnalogVuMeter({
  dbValue,
  label,
  compact = false,
}: {
  dbValue: number; // -60..+3
  label: string;
  compact?: boolean;
}) {
  // Map -35..+3 dB onto -48..+48 degrees
  const clamped = clampFinite(dbValue, -45, 3, -45);
  const ratio = clampFinite((clamped + 35) / 38, 0, 1, 0);
  const needleDeg = -46 + ratio * 92;

  const isActive = dbValue > -40;
  const ticks = [
    { db: -30, txt: '-30', red: false },
    { db: -24, txt: '', red: false },
    { db: -18, txt: '-18', red: false },
    { db: -15, txt: '', red: false },
    { db: -12, txt: '-12', red: false },
    { db: -9, txt: '', red: false },
    { db: -6, txt: '-6', red: true },
    { db: -3, txt: '', red: true },
    { db: 0, txt: '0', red: true },
  ];

  return (
    <div
      className={`vu-face relative rounded-lg overflow-hidden select-none w-full ${
        compact ? 'h-24 short:h-16' : 'h-full min-h-[140px] short:min-h-[95px]'
      }`}
    >
      <span
        className="absolute top-3 right-3 w-3 h-3 rounded-full border border-stone-800 z-10"
        style={{
          backgroundColor: dbValue > -1 ? '#ef4444' : '#3a2d28',
          boxShadow: dbValue > -1 ? '0 0 8px #ef4444' : 'none',
        }}
        aria-hidden="true"
      />

      <svg viewBox="0 0 260 156" preserveAspectRatio="xMidYMid meet" className="w-full h-full">
        {/* Scale ticks */}
        {ticks.map((t) => {
          const r = (t.db + 35) / 38;
          const deg = -46 + r * 92;
          const rad = ((deg - 90) * Math.PI) / 180;
          const rIn = 86;
          const rOut = 102;
          const rTxt = 117;
          const cx = 130;
          const cy = 160;
          const x1 = cx + rIn * Math.cos(rad);
          const y1 = cy + rIn * Math.sin(rad);
          const x2 = cx + rOut * Math.cos(rad);
          const y2 = cy + rOut * Math.sin(rad);
          const xt = cx + rTxt * Math.cos(rad);
          const yt = cy + rTxt * Math.sin(rad);
          return (
            <g key={t.db}>
              <line
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={t.red ? '#b91c1c' : '#231c12'}
                strokeWidth={t.txt ? 2.4 : 1.5}
              />
              {t.txt && (
                <text
                  x={xt}
                  y={yt}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fill={t.red ? '#b91c1c' : '#231c12'}
                  fontSize={compact ? '12' : '11'}
                  fontWeight="700"
                  fontFamily="var(--font-mono)"
                >
                  {t.txt}
                </text>
              )}
            </g>
          );
        })}

        {/* Value readout */}
        <text
          x="130"
          y="94"
          textAnchor="middle"
          fill="#2d2316"
          fontSize={compact ? '18' : '13'}
          fontWeight="700"
          fontFamily="var(--font-mono)"
        >
          {isActive ? `${dbValue.toFixed(1)} dB` : '—'}
        </text>

        <text
          x="130"
          y="116"
          textAnchor="middle"
          fill="#4b3c28"
          fontSize={compact ? '11' : '9'}
          fontWeight="700"
          letterSpacing="1"
          fontFamily="var(--font-display)"
        >
          {label}
        </text>

        {/* Animated Needle */}
        <g
          style={{
            transform: `rotate(${needleDeg}deg)`,
            transformOrigin: '130px 160px',
            transition: 'transform 65ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          <line x1="130" y1="160" x2="130" y2="56" stroke="#1b150e" strokeWidth="2.2" />
        </g>
        <circle cx="130" cy="160" r="9" fill="#1e1b18" />
      </svg>
    </div>
  );
}

/** Horizontal segmented LED bar meter matching CON & VU screens. */
export function SegmentedBarMeter({
  label,
  dbValue,
  segments = 32,
}: {
  label: string;
  dbValue: number;
  segments?: number;
}) {
  const norm = clampFinite((dbValue + 60) / 60, 0, 1, 0);
  const lit = Math.round(norm * segments);

  return (
    <div className="flex items-center gap-2 w-full">
      <span className="text-[11px] font-display font-semibold text-slate-300 w-10 shrink-0 tracking-wide">
        {label}
      </span>
      <div className="flex-1 grid gap-[2px]" style={{ gridTemplateColumns: `repeat(${segments}, minmax(0, 1fr))` }}>
        {Array.from({ length: segments }).map((_, i) => {
          const isOn = i < lit;
          const pct = i / segments;
          const onColor = pct > 0.88 ? '#ef4444' : pct > 0.7 ? '#f59e0b' : '#22c55e';
          return (
            <div
              key={i}
              className="h-4 rounded-[1px]"
              style={{
                backgroundColor: isOn ? onColor : '#17211b',
                border: '1px solid #0c120f',
                boxShadow: isOn ? `0 0 5px ${onColor}88` : 'none',
              }}
            />
          );
        })}
      </div>
    </div>
  );
}
