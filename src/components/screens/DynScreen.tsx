import React from 'react';
import { BandCompState, DynPreset, DynState } from '../../types/dsp';
import { ACCENT_HEX, AccentColor, LedDot, RotaryKnob } from '../HardwareControls';

interface DynScreenProps {
  dyn: DynState;
  locked: boolean;
  onUpdateDyn: (patch: Partial<DynState>) => void;
  onApplyPreset: (preset: DynPreset) => void;
}

const PRESETS: DynPreset[] = ['OFF', 'GENTLE', 'PUNCHY', 'NIGHT', 'LOUD'];

function TransferCurve({
  thresh,
  ratio,
  color,
  isGate = false,
  isLimiter = false,
}: {
  thresh: number;
  ratio: number;
  color: string;
  isGate?: boolean;
  isLimiter?: boolean;
}) {
  const W = 200;
  const H = 96;
  const tNorm = Math.max(0.05, Math.min(0.95, (thresh + 60) / 60));
  const tx = tNorm * W;
  const ty = H - tNorm * H;

  let path = '';
  if (isGate) {
    const preY = Math.min(H, H - (tNorm * 0.4) * H);
    path = `M 0 ${H} L ${tx * 0.65} ${H} L ${tx} ${ty} L ${W} 0`;
    return (
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-24 short:h-10 rounded bg-[#0a0f15] border border-[#222c38]">
        <line x1="0" y1={H} x2={W} y2="0" stroke="#334155" strokeWidth="1" strokeDasharray="3 3" />
        <line x1={tx} y1="0" x2={tx} y2={H} stroke="#475569" strokeWidth="1" />
        <path d={path} fill="none" stroke={color} strokeWidth="2.4" />
        <path d={`M ${tx * 0.65} ${preY} L ${tx} ${ty}`} fill="none" stroke={color} strokeWidth="1" opacity="0.4" />
      </svg>
    );
  }
  const slope = isLimiter ? 0.04 : 1 / Math.max(1, ratio);
  const endY = ty - (W - tx) * slope * (H / W);
  path = `M 0 ${H} L ${tx} ${ty} L ${W} ${Math.max(0, endY)}`;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-20 short:h-10 rounded bg-[#0a0f15] border border-[#222c38]">
      <line x1="0" y1={H} x2={W} y2="0" stroke="#334155" strokeWidth="1" strokeDasharray="3 3" />
      <line x1={tx} y1="0" x2={tx} y2={H} stroke="#475569" strokeWidth="1" />
      <path d={path} fill="none" stroke={color} strokeWidth="2.4" />
    </svg>
  );
}

function BandModule({
  title,
  color,
  band,
  extraLabel,
  extraVal,
  extraMin,
  extraMax,
  extraStep,
  extraUnit,
  onExtraChange,
  onBandChange,
  locked,
  disabled,
}: {
  title: string;
  color: AccentColor;
  band: BandCompState;
  extraLabel: string;
  extraVal: number;
  extraMin: number;
  extraMax: number;
  extraStep: number;
  extraUnit: string;
  onExtraChange: (v: number) => void;
  onBandChange: (patch: Partial<BandCompState>) => void;
  locked: boolean;
  disabled: boolean;
}) {
  const hex = ACCENT_HEX[color];
  return (
    <div className={`hw-panel rounded-xl p-3 short:p-1.5 flex flex-col gap-2 short:gap-1 min-w-[235px] short:min-w-[160px] flex-1 ${disabled ? 'opacity-55' : ''}`}>
      <div className="font-display font-bold text-xs short:text-[9.5px] tracking-wider" style={{ color: hex }}>
        {title}
      </div>
      <TransferCurve thresh={band.thresh} ratio={band.ratio} color={hex} />
      <div className="grid grid-cols-3 gap-y-3 short:gap-y-0.5 gap-x-2 short:gap-x-0.5 mt-1 short:mt-0.5">
        <div className="flex flex-col items-center gap-0.5 short:gap-0">
          <span className="text-[10px] short:text-[8.5px] font-display text-slate-300">THRESH</span>
          <RotaryKnob value={band.thresh} min={-60} max={0} step={1} size={56} shortSize={36} color={color} label={`${title} Threshold`} disabled={locked} onChange={(thresh) => onBandChange({ thresh })} />
          <span className="font-mono-tech text-[11px] short:text-[9px] font-semibold text-slate-100">{band.thresh} dB</span>
        </div>
        <div className="flex flex-col items-center gap-0.5 short:gap-0">
          <span className="text-[10px] short:text-[8.5px] font-display text-slate-300">RATIO</span>
          <RotaryKnob value={band.ratio} min={1} max={12} step={0.1} size={56} shortSize={36} color={color} label={`${title} Ratio`} disabled={locked} onChange={(ratio) => onBandChange({ ratio })} />
          <span className="font-mono-tech text-[11px] short:text-[9px] font-semibold text-slate-100">{band.ratio.toFixed(1)}:1</span>
        </div>
        <div className="flex flex-col items-center gap-0.5 short:gap-0">
          <span className="text-[10px] short:text-[8.5px] font-display text-slate-300">GAIN</span>
          <RotaryKnob value={band.gain} min={-12} max={12} step={0.5} size={56} shortSize={36} color={color} label={`${title} Gain`} disabled={locked} onChange={(gain) => onBandChange({ gain })} />
          <span className="font-mono-tech text-[11px] short:text-[9px] font-semibold text-slate-100">{band.gain >= 0 ? `+${band.gain.toFixed(1)}` : band.gain.toFixed(1)}</span>
        </div>
        <div className="flex flex-col items-center gap-0.5 short:gap-0">
          <span className="text-[10px] short:text-[8.5px] font-display text-slate-300">ATTACK</span>
          <RotaryKnob value={band.attack} min={1} max={150} step={1} size={56} shortSize={36} color={color} label={`${title} Attack`} disabled={locked} onChange={(attack) => onBandChange({ attack })} />
          <span className="font-mono-tech text-[11px] short:text-[9px] font-semibold text-slate-100">{Math.round(band.attack)} ms</span>
        </div>
        <div className="flex flex-col items-center gap-0.5 short:gap-0">
          <span className="text-[10px] short:text-[8.5px] font-display text-slate-300">RELEASE</span>
          <RotaryKnob value={band.release} min={20} max={800} step={5} size={56} shortSize={36} color={color} label={`${title} Release`} disabled={locked} onChange={(release) => onBandChange({ release })} />
          <span className="font-mono-tech text-[11px] short:text-[9px] font-semibold text-slate-100">{Math.round(band.release)} ms</span>
        </div>
        <div className="flex flex-col items-center gap-0.5 short:gap-0">
          <span className="text-[10px] short:text-[8.5px] font-display text-slate-300 whitespace-nowrap">{extraLabel}</span>
          <RotaryKnob value={extraVal} min={extraMin} max={extraMax} step={extraStep} size={56} shortSize={36} color="cyan" label={extraLabel} disabled={locked} onChange={onExtraChange} />
          <span className="font-mono-tech text-[11px] short:text-[9px] font-semibold text-slate-100">
            {extraUnit === 'dB' ? (extraVal >= 0 ? `+${extraVal.toFixed(1)}` : extraVal.toFixed(1)) : `${Math.round(extraVal)} ${extraUnit}`}
          </span>
        </div>
      </div>
    </div>
  );
}

export function DynScreen({ dyn, locked, onUpdateDyn, onApplyPreset }: DynScreenProps) {
  return (
    <div className="flex flex-col h-full min-h-full gap-2 p-2 short:gap-1 short:p-1.5">
      {/* Sub-bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto hw-scroll pb-0.5 shrink-0">
        <button
          type="button"
          onClick={() => onUpdateDyn({ gateOn: !dyn.gateOn })}
          aria-pressed={dyn.gateOn}
          className={`hw-btn rounded-lg px-4 h-9 short:h-7 flex items-center gap-2 text-xs font-display font-bold cursor-pointer whitespace-nowrap shrink-0 ${
            dyn.gateOn ? 'hw-btn-active-cyan text-cyan-200' : 'text-slate-200'
          }`}
        >
          <LedDot on={dyn.gateOn} color="cyan" />
          <span>GATE</span>
        </button>

        <button
          type="button"
          onClick={() => onUpdateDyn({ compOn: !dyn.compOn })}
          aria-pressed={dyn.compOn}
          className={`hw-btn rounded-lg px-4 h-9 short:h-7 flex items-center gap-2 text-xs font-display font-bold cursor-pointer whitespace-nowrap shrink-0 ${
            dyn.compOn ? 'hw-btn-active-green text-emerald-200' : 'text-slate-200'
          }`}
        >
          <LedDot on={dyn.compOn} color="green" />
          <span>COMPRESSOR</span>
        </button>

        <button
          type="button"
          onClick={() => onUpdateDyn({ limiterOn: !dyn.limiterOn })}
          aria-pressed={dyn.limiterOn}
          className={`hw-btn rounded-lg px-4 h-9 short:h-7 flex items-center gap-2 text-xs font-display font-bold cursor-pointer whitespace-nowrap shrink-0 ${
            dyn.limiterOn ? 'hw-btn-active-red text-rose-200' : 'text-slate-200'
          }`}
        >
          <LedDot on={dyn.limiterOn} color="red" />
          <span>LIMITER</span>
        </button>

        <div className="w-px h-6 bg-[#2c3847] mx-1 shrink-0" aria-hidden="true" />

        {PRESETS.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => onApplyPreset(p)}
            aria-pressed={dyn.preset === p}
            className={`hw-btn rounded-lg px-4 h-9 short:h-7 text-xs font-display font-bold cursor-pointer whitespace-nowrap shrink-0 flex-1 ${
              dyn.preset === p ? 'hw-btn-active-amber text-amber-200' : 'text-slate-200'
            }`}
          >
            {p}
          </button>
        ))}
      </div>

      {/* Dynamics Modules Row */}
      <div className="flex-1 flex items-stretch gap-2 short:gap-1.5 overflow-x-auto hw-scroll pb-2 short:pb-0.5">
        {/* Noise Gate */}
        <div className={`hw-panel rounded-xl p-3 short:p-1.5 flex flex-col justify-between min-w-[210px] short:min-w-[136px] shrink-0 ${!dyn.gateOn ? 'opacity-65' : ''}`}>
          <div>
            <div className="font-display font-bold text-xs short:text-[10px] text-cyan-300 tracking-wide mb-2 short:mb-1">
              เกต · ตัดเสียงซ่า
            </div>
            <TransferCurve thresh={dyn.gateThresh} ratio={dyn.gateRatio} color="#94a3b8" isGate />
          </div>
          <div className="flex items-center justify-around gap-2 mt-2 short:mt-1">
            <div className="flex flex-col items-center gap-1 short:gap-0">
              <span className="text-[10px] short:text-[9px] font-display text-slate-300">THRESH</span>
              <RotaryKnob value={dyn.gateThresh} min={-80} max={-10} step={1} size={68} shortSize={44} color="cyan" label="Gate Threshold" disabled={locked} onChange={(gateThresh) => onUpdateDyn({ gateThresh })} />
              <span className="font-mono-tech text-xs short:text-[10px] font-semibold text-slate-100">{dyn.gateThresh} dB</span>
            </div>
            <div className="flex flex-col items-center gap-1 short:gap-0">
              <span className="text-[10px] short:text-[9px] font-display text-slate-300">RATIO</span>
              <RotaryKnob value={dyn.gateRatio} min={1} max={10} step={0.1} size={68} shortSize={44} color="cyan" label="Gate Ratio" disabled={locked} onChange={(gateRatio) => onUpdateDyn({ gateRatio })} />
              <span className="font-mono-tech text-xs short:text-[10px] font-semibold text-slate-100">{dyn.gateRatio.toFixed(1)}:1</span>
            </div>
          </div>
        </div>

        {/* Low Band */}
        <BandModule
          title="LOW BAND"
          color="amber"
          band={dyn.low}
          extraLabel="LOW / MID"
          extraVal={dyn.lowMidFreq}
          extraMin={80}
          extraMax={800}
          extraStep={10}
          extraUnit="Hz"
          onExtraChange={(lowMidFreq) => onUpdateDyn({ lowMidFreq })}
          onBandChange={(p) => onUpdateDyn({ low: { ...dyn.low, ...p } })}
          locked={locked}
          disabled={!dyn.compOn}
        />

        {/* Mid Band */}
        <BandModule
          title="MID BAND"
          color="green"
          band={dyn.mid}
          extraLabel="MID / HIGH"
          extraVal={dyn.midHighFreq}
          extraMin={1200}
          extraMax={8000}
          extraStep={50}
          extraUnit="Hz"
          onExtraChange={(midHighFreq) => onUpdateDyn({ midHighFreq })}
          onBandChange={(p) => onUpdateDyn({ mid: { ...dyn.mid, ...p } })}
          locked={locked}
          disabled={!dyn.compOn}
        />

        {/* High Band */}
        <BandModule
          title="HIGH BAND"
          color="blue"
          band={dyn.high}
          extraLabel="GAIN ALL"
          extraVal={dyn.gainAllDb}
          extraMin={-12}
          extraMax={12}
          extraStep={0.5}
          extraUnit="dB"
          onExtraChange={(gainAllDb) => onUpdateDyn({ gainAllDb })}
          onBandChange={(p) => onUpdateDyn({ high: { ...dyn.high, ...p } })}
          locked={locked}
          disabled={!dyn.compOn}
        />

        {/* Brickwall Limiter */}
        <div className={`hw-panel rounded-xl p-3 short:p-1.5 flex flex-col justify-between min-w-[165px] short:min-w-[132px] shrink-0 ${!dyn.limiterOn ? 'opacity-60' : ''}`}>
          <div>
            <div className="font-display font-bold text-xs short:text-[10px] text-rose-400 tracking-wide mb-2 short:mb-1">
              LIMITER
            </div>
            <TransferCurve thresh={dyn.limiterCeilingDb} ratio={20} color="#f87171" isLimiter />
          </div>
          <div className="flex flex-col short:flex-row items-center justify-around gap-3 short:gap-1 mt-2 short:mt-1">
            <div className="flex flex-col items-center gap-1 short:gap-0">
              <span className="text-[10px] short:text-[8.5px] font-display text-slate-300">CEILING</span>
              <RotaryKnob value={dyn.limiterCeilingDb} min={-12} max={0} step={0.1} size={66} shortSize={42} color="red" label="Limiter Ceiling" disabled={locked} onChange={(limiterCeilingDb) => onUpdateDyn({ limiterCeilingDb })} />
              <span className="font-mono-tech text-xs short:text-[10px] font-semibold text-rose-200">{dyn.limiterCeilingDb.toFixed(1)} dB</span>
            </div>
            <div className="flex flex-col items-center gap-1 short:gap-0">
              <span className="text-[10px] short:text-[8.5px] font-display text-slate-300">RELEASE</span>
              <RotaryKnob value={dyn.limiterReleaseMs} min={10} max={300} step={5} size={66} shortSize={42} color="red" label="Limiter Release" disabled={locked} onChange={(limiterReleaseMs) => onUpdateDyn({ limiterReleaseMs })} />
              <span className="font-mono-tech text-xs short:text-[10px] font-semibold text-slate-100">{Math.round(dyn.limiterReleaseMs)} ms</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
