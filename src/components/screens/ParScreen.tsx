import React, { useMemo, useRef, useState } from 'react';
import { FilterType, ParametricPoint } from '../../types/dsp';
import {
  clampFinite,
  combinedParametricDb,
  formatDb,
  freqToNorm,
  normToFreq,
} from '../../audio/dspMath';
import { LedDot, RotaryKnob } from '../HardwareControls';

interface ParScreenProps {
  paramOn: boolean;
  paramSendPct: number;
  points: ParametricPoint[];
  locked: boolean;
  onToggleParam: () => void;
  onUpdatePoints: (points: ParametricPoint[]) => void;
  onResetPoints: () => void;
}

const FILTER_TYPES: FilterType[] = [
  'PEAK',
  'LO SHELF',
  'HI SHELF',
  'LPF',
  'HPF',
  'NOTCH',
  'BANDPASS',
];

export function ParScreen({
  paramOn,
  paramSendPct,
  points,
  locked,
  onToggleParam,
  onUpdatePoints,
  onResetPoints,
}: ParScreenProps) {
  const [selectedId, setSelectedId] = useState<number>(points[0]?.id ?? 1);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const draggingId = useRef<number | null>(null);

  const selected = points.find((p) => p.id === selectedId) ?? points[0];

  const updateSelected = (patch: Partial<ParametricPoint>) => {
    if (!selected || locked) return;
    onUpdatePoints(
      points.map((p) => (p.id === selected.id ? { ...p, ...patch } : p)),
    );
  };

  const addPoint = () => {
    if (locked || points.length >= 8) return;
    const nextId = Math.max(0, ...points.map((p) => p.id)) + 1;
    const newPt: ParametricPoint = {
      id: nextId,
      freq: 650,
      gain: 0,
      q: 1.2,
      type: 'PEAK',
      enabled: true,
    };
    onUpdatePoints([...points, newPt]);
    setSelectedId(nextId);
  };

  const removePoint = () => {
    if (locked || points.length <= 1 || !selected) return;
    const next = points.filter((p) => p.id !== selected.id);
    onUpdatePoints(next);
    setSelectedId(next[0].id);
  };

  const W = 720;
  const H = 310;
  const PAD = { left: 36, right: 16, top: 24, bottom: 26 };
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;

  const curvePath = useMemo(() => {
    const samples = 140;
    const pts: string[] = [];
    for (let i = 0; i <= samples; i++) {
      const norm = i / samples;
      const hz = normToFreq(norm);
      const db = combinedParametricDb(hz, points);
      const x = PAD.left + norm * plotW;
      const y = PAD.top + ((20 - clampFinite(db, -20, 20, 0)) / 40) * plotH;
      pts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
    }
    return pts.join(' ');
  }, [points, plotW, plotH]);

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (draggingId.current === null || !svgRef.current || locked) return;
    const rect = svgRef.current.getBoundingClientRect();
    const rx = ((e.clientX - rect.left) / rect.width) * W;
    const ry = ((e.clientY - rect.top) / rect.height) * H;
    const normX = clampFinite((rx - PAD.left) / plotW, 0, 1, 0.5);
    const freq = Math.round(normToFreq(normX));
    const gain = Math.round(clampFinite(20 - ((ry - PAD.top) / plotH) * 40, -20, 20, 0) * 2) / 2;

    onUpdatePoints(
      points.map((p) => (p.id === draggingId.current ? { ...p, freq, gain } : p)),
    );
  };

  const gridFreqs = [
    { hz: 20, label: '20' },
    { hz: 100, label: '100' },
    { hz: 1000, label: '1.0k' },
    { hz: 10000, label: '10k' },
    { hz: 20000, label: '20k' },
  ];

  const gridDbs = [20, 10, 0, -10, -20];

  return (
    <div className="flex flex-col h-full min-h-full gap-2 p-2 short:gap-1 short:p-1.5">
      {/* Top Toolbar */}
      <div className="flex items-center gap-1.5 overflow-x-auto hw-scroll pb-0.5 shrink-0">
        <button
          type="button"
          onClick={onToggleParam}
          aria-pressed={paramOn}
          className={`hw-btn rounded-lg px-4 h-10 short:h-8 flex items-center gap-2 font-display font-bold text-xs sm:text-sm cursor-pointer whitespace-nowrap shrink-0 ${
            paramOn ? 'hw-btn-active-cyan text-cyan-200' : 'text-slate-300'
          }`}
        >
          <LedDot on={paramOn} color="cyan" />
          <span>PARAM {points.length} · SEND {paramSendPct}%</span>
        </button>

        {/* Point selector */}
        <label className="hw-btn rounded-lg px-3 h-10 short:h-8 flex items-center gap-1.5 text-xs font-display font-bold text-slate-100 cursor-pointer shrink-0">
          <span className="text-slate-400">▸</span>
          <select
            aria-label="เลือกจุด Parametric"
            value={selected?.id ?? 1}
            onChange={(e) => setSelectedId(Number(e.target.value))}
            className="bg-transparent outline-none cursor-pointer pr-2"
          >
            {points.map((pt, idx) => (
              <option key={pt.id} value={pt.id} className="bg-[#121720] text-slate-100">
                Point {idx + 1}
              </option>
            ))}
          </select>
        </label>

        {/* Filter Type selector */}
        <label className="hw-btn rounded-lg px-3 h-10 short:h-8 flex items-center gap-1.5 text-xs font-display font-bold text-slate-100 cursor-pointer shrink-0">
          <span className="text-slate-400">▸</span>
          <select
            aria-label="ชนิดฟิลเตอร์"
            disabled={locked}
            value={selected?.type ?? 'PEAK'}
            onChange={(e) => updateSelected({ type: e.target.value as FilterType })}
            className="bg-transparent outline-none cursor-pointer pr-2"
          >
            {FILTER_TYPES.map((ft) => (
              <option key={ft} value={ft} className="bg-[#121720] text-slate-100">
                {ft}
              </option>
            ))}
          </select>
        </label>

        <button
          type="button"
          onClick={addPoint}
          disabled={locked || points.length >= 8}
          className="hw-btn rounded-lg px-4 h-10 short:h-8 text-xs font-display font-bold text-slate-100 cursor-pointer disabled:opacity-45 whitespace-nowrap shrink-0 flex-1"
        >
          + Point
        </button>

        <button
          type="button"
          onClick={removePoint}
          disabled={locked || points.length <= 1}
          className="hw-btn rounded-lg px-4 h-10 short:h-8 text-xs font-display font-bold text-slate-100 cursor-pointer disabled:opacity-45 whitespace-nowrap shrink-0 flex-1"
        >
          - Point
        </button>

        <button
          type="button"
          onClick={onResetPoints}
          disabled={locked}
          className="hw-btn rounded-lg px-4 h-10 short:h-8 text-xs font-display font-bold text-slate-100 cursor-pointer disabled:opacity-45 whitespace-nowrap shrink-0 flex-1"
        >
          Reset
        </button>
      </div>

      {/* Main Content: Curve Graph + 3 Knob Cards */}
      <div className="flex-1 min-h-0 flex flex-col md:flex-row gap-2 short:gap-1.5">
        {/* Curve Graph */}
        <div className="hw-panel-deep rounded-xl flex-1 min-w-0 min-h-[190px] short:min-h-0 p-2 short:p-1.5 relative flex flex-col">
          <div className="text-[11px] short:text-[10px] font-display font-bold text-amber-400 tracking-wide px-2 mb-1 short:mb-0">
            EQ TARGET · {selected?.type ?? 'PEAK'} · dB
          </div>
          <svg
            ref={svgRef}
            viewBox={`0 0 ${W} ${H}`}
            preserveAspectRatio="xMidYMid meet"
            className="w-full h-full flex-1 min-h-0 select-none touch-none"
            onPointerMove={handleSvgPointerMove}
            onPointerUp={() => {
              draggingId.current = null;
            }}
            onPointerLeave={() => {
              draggingId.current = null;
            }}
          >
            {/* Horizontal grid */}
            {gridDbs.map((db) => {
              const y = PAD.top + ((20 - db) / 40) * plotH;
              return (
                <g key={db}>
                  <line
                    x1={PAD.left}
                    y1={y}
                    x2={W - PAD.right}
                    y2={y}
                    stroke={db === 0 ? '#475569' : '#1e2733'}
                    strokeWidth={db === 0 ? 1.2 : 1}
                  />
                  <text
                    x={PAD.left - 8}
                    y={y + 4}
                    textAnchor="end"
                    fill="#94a3b8"
                    fontSize="11"
                    fontFamily="var(--font-mono)"
                  >
                    {db > 0 ? `+${db}` : db}
                  </text>
                </g>
              );
            })}

            {/* Vertical grid */}
            {gridFreqs.map((f) => {
              const x = PAD.left + freqToNorm(f.hz) * plotW;
              return (
                <g key={f.hz}>
                  <line
                    x1={x}
                    y1={PAD.top}
                    x2={x}
                    y2={H - PAD.bottom}
                    stroke="#1e2733"
                    strokeWidth="1"
                  />
                  <text
                    x={x}
                    y={H - 7}
                    textAnchor="middle"
                    fill="#94a3b8"
                    fontSize="11"
                    fontFamily="var(--font-mono)"
                  >
                    {f.label}
                  </text>
                </g>
              );
            })}

            {/* Computed EQ Curve */}
            <path
              d={curvePath}
              fill="none"
              stroke={paramOn ? '#f4b44a' : '#64748b'}
              strokeWidth="3"
              style={{ filter: paramOn ? 'drop-shadow(0 0 6px rgba(244,180,74,0.45))' : 'none' }}
            />

            {/* Draggable nodes */}
            {points.map((pt, idx) => {
              const x = PAD.left + freqToNorm(pt.freq) * plotW;
              const y = PAD.top + ((20 - clampFinite(pt.gain, -20, 20, 0)) / 40) * plotH;
              const active = pt.id === selected?.id;
              return (
                <g
                  key={pt.id}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    setSelectedId(pt.id);
                    draggingId.current = pt.id;
                    try { e.currentTarget.setPointerCapture?.(e.pointerId); } catch {}
                  }}
                  className="cursor-grab active:cursor-grabbing"
                >
                  {active && (
                    <circle cx={x} cy={y} r={19} fill="rgba(244,180,74,0.22)" />
                  )}
                  <circle
                    cx={x}
                    cy={y}
                    r={active ? 13 : 10}
                    fill={active ? '#f4b44a' : '#cbd5e1'}
                    stroke="#0b0f14"
                    strokeWidth="2"
                  />
                  <text
                    x={x}
                    y={y + 4}
                    textAnchor="middle"
                    fill="#0b0f14"
                    fontSize="11"
                    fontWeight="700"
                    fontFamily="var(--font-mono)"
                  >
                    {idx + 1}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Right 3 Knob Cards */}
        <div className="flex flex-col sm:flex-row md:flex-col gap-2 short:gap-1.5 md:w-[270px] lg:w-[320px] shrink-0 min-h-0">
          {/* FREQUENCY */}
          <div className="hw-panel rounded-xl px-3 py-2 short:px-2.5 short:py-1 flex-1 flex flex-col justify-between short:justify-center min-w-0">
            <div className="text-[11px] short:text-[9px] font-display font-bold text-slate-200 tracking-wide leading-tight">
              FREQUENCY
            </div>
            <div className="flex items-center gap-2 my-1 short:my-0.5">
              <RotaryKnob
                value={selected?.freq ?? 80}
                min={20}
                max={20000}
                step={1}
                defaultValue={1000}
                size={64}
                shortSize={44}
                color="cyan"
                logScale
                label="Parametric Frequency"
                disabled={locked}
                onChange={(freq) => updateSelected({ freq: Math.round(freq) })}
              />
              <span className="text-xs short:text-[10px] font-display font-bold text-cyan-300">Hz</span>
              <div className="hw-panel-deep flex-1 rounded-md py-1.5 short:py-1 px-2 text-center font-mono-tech text-sm short:text-xs font-bold text-cyan-300">
                {selected?.freq ?? 80}
              </div>
              <div className="flex gap-1">
                <button
                  type="button"
                  disabled={locked}
                  onClick={() => updateSelected({ freq: Math.max(20, Math.round((selected?.freq ?? 80) * 0.9)) })}
                  className="hw-btn w-8 h-9 short:w-7 short:h-7 rounded text-base short:text-sm font-bold text-slate-100 cursor-pointer"
                >
                  -
                </button>
                <button
                  type="button"
                  disabled={locked}
                  onClick={() => updateSelected({ freq: Math.min(20000, Math.round((selected?.freq ?? 80) * 1.1)) })}
                  className="hw-btn w-8 h-9 short:w-7 short:h-7 rounded text-base short:text-sm font-bold text-slate-100 cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>
            <div className="text-[11px] short:hidden font-mono-tech text-slate-300 font-semibold">
              {selected?.freq ?? 80} Hz
            </div>
          </div>

          {/* GAIN */}
          <div className="hw-panel rounded-xl px-3 py-2 short:px-2.5 short:py-1 flex-1 flex flex-col justify-between short:justify-center min-w-0">
            <div className="text-[11px] short:text-[9px] font-display font-bold text-slate-200 tracking-wide leading-tight">
              GAIN
            </div>
            <div className="flex items-center gap-2 my-1 short:my-0.5">
              <RotaryKnob
                value={selected?.gain ?? 0}
                min={-20}
                max={20}
                step={0.5}
                defaultValue={0}
                size={64}
                shortSize={44}
                color="amber"
                bipolar
                label="Parametric Gain"
                disabled={locked}
                onChange={(gain) => updateSelected({ gain })}
              />
              <span className="text-xs short:text-[10px] font-display font-bold text-amber-300">dB</span>
              <div className="hw-panel-deep flex-1 rounded-md py-1.5 short:py-1 px-2 text-center font-mono-tech text-sm short:text-xs font-bold text-amber-300">
                {(selected?.gain ?? 0).toFixed(1)}
              </div>
              <div className="flex gap-1">
                <button
                  type="button"
                  disabled={locked}
                  onClick={() => updateSelected({ gain: clampFinite((selected?.gain ?? 0) - 0.5, -20, 20, 0) })}
                  className="hw-btn w-8 h-9 short:w-7 short:h-7 rounded text-base short:text-sm font-bold text-slate-100 cursor-pointer"
                >
                  -
                </button>
                <button
                  type="button"
                  disabled={locked}
                  onClick={() => updateSelected({ gain: clampFinite((selected?.gain ?? 0) + 0.5, -20, 20, 0) })}
                  className="hw-btn w-8 h-9 short:w-7 short:h-7 rounded text-base short:text-sm font-bold text-slate-100 cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>
            <div className="text-[11px] short:hidden font-mono-tech text-slate-300 font-semibold">
              {formatDb(selected?.gain ?? 0)} dB
            </div>
          </div>

          {/* Q / WIDTH */}
          <div className="hw-panel rounded-xl px-3 py-2 short:px-2.5 short:py-1 flex-1 flex flex-col justify-between short:justify-center min-w-0">
            <div className="text-[11px] short:text-[9px] font-display font-bold text-slate-200 tracking-wide leading-tight">
              Q / WIDTH
            </div>
            <div className="flex items-center gap-2 my-1 short:my-0.5">
              <RotaryKnob
                value={selected?.q ?? 1}
                min={0.2}
                max={10}
                step={0.1}
                defaultValue={1}
                size={64}
                shortSize={44}
                color="blue"
                logScale
                label="Parametric Q Width"
                disabled={locked}
                onChange={(q) => updateSelected({ q: Math.round(q * 100) / 100 })}
              />
              <span className="text-xs short:text-[10px] font-display font-bold text-blue-300">Q</span>
              <div className="hw-panel-deep flex-1 rounded-md py-1.5 short:py-1 px-2 text-center font-mono-tech text-sm short:text-xs font-bold text-blue-300">
                {(selected?.q ?? 1).toFixed(2)}
              </div>
              <div className="flex gap-1">
                <button
                  type="button"
                  disabled={locked}
                  onClick={() => updateSelected({ q: Math.max(0.2, Math.round(((selected?.q ?? 1) - 0.1) * 100) / 100) })}
                  className="hw-btn w-8 h-9 short:w-7 short:h-7 rounded text-base short:text-sm font-bold text-slate-100 cursor-pointer"
                >
                  -
                </button>
                <button
                  type="button"
                  disabled={locked}
                  onClick={() => updateSelected({ q: Math.min(10, Math.round(((selected?.q ?? 1) + 0.1) * 100) / 100) })}
                  className="hw-btn w-8 h-9 short:w-7 short:h-7 rounded text-base short:text-sm font-bold text-slate-100 cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>
            <div className="text-[11px] short:hidden font-mono-tech text-slate-300 font-semibold">
              Q {(selected?.q ?? 1).toFixed(2)}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
