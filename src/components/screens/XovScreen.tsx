import React, { useMemo } from 'react';
import { SlopeDb, XovState } from '../../types/dsp';
import { crossoverMagnitudeDb, freqToNorm, normToFreq } from '../../audio/dspMath';
import { LedDot, RotaryKnob } from '../HardwareControls';

interface XovScreenProps {
  xov: XovState;
  locked: boolean;
  onUpdateXov: (patch: Partial<XovState>) => void;
}

const SLOPES: SlopeDb[] = [12, 24, 36];

export function XovScreen({ xov, locked, onUpdateXov }: XovScreenProps) {
  const cycleSlope = (cur: SlopeDb): SlopeDb => {
    const idx = SLOPES.indexOf(cur);
    return SLOPES[(idx + 1) % SLOPES.length];
  };

  const W = 900;
  const H = 220;
  const PAD = { left: 38, right: 16, top: 22, bottom: 24 };
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;

  const curvePath = useMemo(() => {
    const samples = 150;
    const pts: string[] = [];
    for (let i = 0; i <= samples; i++) {
      const norm = i / samples;
      const hz = normToFreq(norm);
      const db = crossoverMagnitudeDb(hz, xov);
      const x = PAD.left + norm * plotW;
      const y = PAD.top + ((36 - db) / 72) * plotH;
      pts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
    }
    return pts.join(' ');
  }, [xov, plotW, plotH]);

  const gridDbs = [36, 18, 0, -18, -36];
  const gridFreqs = [
    { hz: 20, label: '20' },
    { hz: 100, label: '100' },
    { hz: 1000, label: '1.0k' },
    { hz: 10000, label: '10k' },
    { hz: 20000, label: '20k' },
  ];

  return (
    <div className="flex flex-col h-full min-h-full gap-2 p-2 short:gap-1.5 short:p-1.5">
      {/* Crossover Graph */}
      <div className="hw-panel-deep rounded-xl flex-1 min-h-[150px] short:min-h-0 p-2 short:p-1.5 relative flex flex-col">
        <div className="text-[11px] short:text-[10px] font-display font-bold text-amber-400 tracking-wide px-2 mb-1 short:mb-0">
          CROSSOVER · dB
        </div>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet" className="w-full h-full flex-1 min-h-0">
          {gridDbs.map((db) => {
            const y = PAD.top + ((36 - db) / 72) * plotH;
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
                <text x={PAD.left - 8} y={y + 4} textAnchor="end" fill="#94a3b8" fontSize="11" fontFamily="var(--font-mono)">
                  {db > 0 ? `+${db}` : db}
                </text>
              </g>
            );
          })}
          {gridFreqs.map((f) => {
            const x = PAD.left + freqToNorm(f.hz) * plotW;
            return (
              <g key={f.hz}>
                <line x1={x} y1={PAD.top} x2={x} y2={H - PAD.bottom} stroke="#1e2733" strokeWidth="1" />
                <text x={x} y={H - 6} textAnchor="middle" fill="#94a3b8" fontSize="11" fontFamily="var(--font-mono)">
                  {f.label}
                </text>
              </g>
            );
          })}
          <path
            d={curvePath}
            fill="none"
            stroke="#53d8d1"
            strokeWidth="3"
            style={{ filter: 'drop-shadow(0 0 6px rgba(83,216,209,0.5))' }}
          />
        </svg>
      </div>

      {/* Bottom 4 Control Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2 shrink-0">
        {/* SUBSONIC */}
        <div className="hw-panel rounded-xl p-3 short:p-2 flex flex-col justify-between gap-2 short:gap-1">
          <div className="text-[11px] font-display font-bold text-slate-200 tracking-wide">
            SUBSONIC 24 dB/oct
          </div>
          <div className="flex items-center justify-between gap-3">
            <div className="flex flex-col items-center gap-1">
              <RotaryKnob
                value={xov.subsonicHz}
                min={18}
                max={60}
                step={1}
                defaultValue={25}
                size={68}
                shortSize={46}
                color="blue"
                label="Subsonic Frequency"
                disabled={locked}
                onChange={(subsonicHz) => onUpdateXov({ subsonicHz })}
              />
              <span className="font-mono-tech text-xs font-bold text-slate-100">
                {xov.subsonicOn ? `${Math.round(xov.subsonicHz)} Hz` : 'OFF'}
              </span>
            </div>
            <button
              type="button"
              disabled={locked}
              aria-pressed={xov.subsonicOn}
              onClick={() => onUpdateXov({ subsonicOn: !xov.subsonicOn })}
              className={`hw-btn rounded-lg flex-1 h-20 short:h-12 flex items-center justify-center gap-2 text-xs font-bold cursor-pointer ${
                xov.subsonicOn ? 'hw-btn-active-cyan text-cyan-200' : 'text-slate-200'
              }`}
            >
              <LedDot on={xov.subsonicOn} color="blue" />
              <span>เปิด</span>
            </button>
          </div>
        </div>

        {/* HIGH PASS */}
        <div className="hw-panel rounded-xl p-3 short:p-2 flex flex-col justify-between gap-2 short:gap-1">
          <div className="text-[11px] font-display font-bold text-slate-200 tracking-wide">
            HIGH PASS
          </div>
          <div className="flex items-center justify-between gap-3">
            <div className="flex flex-col items-center gap-1">
              <RotaryKnob
                value={xov.highPassHz}
                min={20}
                max={2000}
                step={5}
                defaultValue={80}
                logScale
                size={68}
                shortSize={46}
                color="amber"
                label="High Pass Frequency"
                disabled={locked}
                onChange={(highPassHz) => onUpdateXov({ highPassHz: Math.round(highPassHz) })}
              />
              <span className="font-mono-tech text-xs font-bold text-slate-100">
                {Math.round(xov.highPassHz)} Hz
              </span>
            </div>
            <div className="flex flex-col gap-1.5 flex-1">
              <button
                type="button"
                disabled={locked}
                aria-pressed={xov.highPassOn}
                onClick={() => onUpdateXov({ highPassOn: !xov.highPassOn })}
                className={`hw-btn rounded-lg h-10 short:h-7 flex items-center justify-center gap-2 text-xs font-bold cursor-pointer ${
                  xov.highPassOn ? 'hw-btn-active-amber text-amber-200' : 'text-slate-200'
                }`}
              >
                <LedDot on={xov.highPassOn} color="amber" />
                <span>เปิด</span>
              </button>
              <button
                type="button"
                disabled={locked}
                onClick={() => onUpdateXov({ highPassSlope: cycleSlope(xov.highPassSlope) })}
                className="hw-btn rounded-lg h-10 short:h-7 font-mono-tech text-xs font-bold text-slate-100 cursor-pointer"
              >
                {xov.highPassSlope} dB
              </button>
            </div>
          </div>
        </div>

        {/* LOW PASS */}
        <div className="hw-panel rounded-xl p-3 short:p-2 flex flex-col justify-between gap-2 short:gap-1">
          <div className="text-[11px] font-display font-bold text-slate-200 tracking-wide">
            LOW PASS
          </div>
          <div className="flex items-center justify-between gap-3">
            <div className="flex flex-col items-center gap-1">
              <RotaryKnob
                value={xov.lowPassHz}
                min={500}
                max={20000}
                step={50}
                defaultValue={16000}
                logScale
                size={68}
                shortSize={46}
                color="purple"
                label="Low Pass Frequency"
                disabled={locked}
                onChange={(lowPassHz) => onUpdateXov({ lowPassHz: Math.round(lowPassHz) })}
              />
              <span className="font-mono-tech text-xs font-bold text-slate-100">
                {Math.round(xov.lowPassHz)} Hz
              </span>
            </div>
            <div className="flex flex-col gap-1.5 flex-1">
              <button
                type="button"
                disabled={locked}
                aria-pressed={xov.lowPassOn}
                onClick={() => onUpdateXov({ lowPassOn: !xov.lowPassOn })}
                className={`hw-btn rounded-lg h-10 short:h-7 flex items-center justify-center gap-2 text-xs font-bold cursor-pointer ${
                  xov.lowPassOn ? 'hw-btn-active-purple text-purple-200' : 'text-slate-200'
                }`}
              >
                <LedDot on={xov.lowPassOn} color="purple" />
                <span>เปิด</span>
              </button>
              <button
                type="button"
                disabled={locked}
                onClick={() => onUpdateXov({ lowPassSlope: cycleSlope(xov.lowPassSlope) })}
                className="hw-btn rounded-lg h-10 short:h-7 font-mono-tech text-xs font-bold text-slate-100 cursor-pointer"
              >
                {xov.lowPassSlope} dB
              </button>
            </div>
          </div>
        </div>

        {/* XOVER SEND */}
        <div className="hw-panel rounded-xl p-3 short:p-2 flex flex-col justify-between gap-2 short:gap-1">
          <div className="text-[11px] font-display font-bold text-slate-200 tracking-wide">
            XOVER SEND
          </div>
          <div className="flex items-center justify-between gap-3">
            <div className="flex flex-col items-center gap-1">
              <RotaryKnob
                value={xov.sendPct}
                min={0}
                max={100}
                step={1}
                defaultValue={100}
                size={68}
                shortSize={46}
                color="cyan"
                label="Crossover Send Percent"
                disabled={locked}
                onChange={(sendPct) => onUpdateXov({ sendPct })}
              />
              <span className="font-mono-tech text-xs font-bold text-slate-100">
                {Math.round(xov.sendPct)}%
              </span>
            </div>
            <button
              type="button"
              disabled={locked}
              aria-pressed={xov.sendOn}
              onClick={() => onUpdateXov({ sendOn: !xov.sendOn })}
              className={`hw-btn rounded-lg flex-1 h-20 short:h-12 flex items-center justify-center gap-2 text-xs font-bold cursor-pointer ${
                xov.sendOn ? 'hw-btn-active-cyan text-cyan-200' : 'text-slate-200'
              }`}
            >
              <LedDot on={xov.sendOn} color="cyan" />
              <span>เปิด</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
