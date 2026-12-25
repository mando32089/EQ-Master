import React, { useState } from 'react';
import { DspProfile, MeterSnapshot, MixSends } from '../../types/dsp';
import { formatDb } from '../../audio/dspMath';
import {
  AccentColor,
  AnalogVuMeter,
  RotaryKnob,
  SegmentedBarMeter,
  VerticalFader,
} from '../HardwareControls';

interface ConScreenProps {
  profile: DspProfile;
  dspOn: boolean;
  locked: boolean;
  meters: MeterSnapshot;
  onUpdateMix: (patch: Partial<MixSends>) => void;
  onToggleDsp: () => void;
}

interface ChannelItem {
  key: keyof MixSends;
  num: string;
  label: string;
  color: AccentColor;
  min: number;
  max: number;
  step: number;
  def: number;
  fmt: (v: number) => string;
  isMain?: boolean;
}

export function ConScreen({
  profile,
  dspOn,
  locked,
  meters,
  onUpdateMix,
  onToggleDsp,
}: ConScreenProps) {
  const [selectedKey, setSelectedKey] = useState<keyof MixSends>('graphic');
  const { mix } = profile;

  const channels: ChannelItem[] = [
    { key: 'preampDb', num: '', label: 'PREAMP', color: 'cyan', min: -18, max: 12, step: 0.5, def: 0, fmt: (v) => `${formatDb(v)} dB` },
    { key: 'graphic', num: '1', label: 'GRAPHIC', color: 'cyan', min: 0, max: 200, step: 1, def: 100, fmt: (v) => `${Math.round(v)}%` },
    { key: 'eq5', num: '2', label: 'EQ 5', color: 'green', min: 0, max: 200, step: 1, def: 100, fmt: (v) => `${Math.round(v)}%` },
    { key: 'eq15', num: '3', label: 'EQ 15', color: 'cyan', min: 0, max: 200, step: 1, def: 100, fmt: (v) => `${Math.round(v)}%` },
    { key: 'eq10', num: '4', label: 'EQ 10', color: 'blue', min: 0, max: 200, step: 1, def: 100, fmt: (v) => `${Math.round(v)}%` },
    { key: 'eq35', num: '5', label: 'EQ 35', color: 'purple', min: 0, max: 200, step: 1, def: 100, fmt: (v) => `${Math.round(v)}%` },
    { key: 'eq45', num: '6', label: 'EQ 45', color: 'amber', min: 0, max: 200, step: 1, def: 100, fmt: (v) => `${Math.round(v)}%` },
    { key: 'eq60', num: '7', label: 'EQ 60', color: 'blue', min: 0, max: 200, step: 1, def: 100, fmt: (v) => `${Math.round(v)}%` },
    { key: 'fine', num: '8', label: 'FINE', color: 'pink', min: 0, max: 200, step: 1, def: 100, fmt: (v) => `${Math.round(v)}%` },
    { key: 'auto', num: '9', label: 'AUTO', color: 'amber', min: 0, max: 200, step: 1, def: 100, fmt: (v) => `${Math.round(v)}%` },
    { key: 'ear', num: '10', label: 'EAR', color: 'cyan', min: 0, max: 200, step: 1, def: 100, fmt: (v) => `${Math.round(v)}%` },
    { key: 'param', num: '11', label: 'PARAM', color: 'amber', min: 0, max: 200, step: 1, def: 100, fmt: (v) => `${Math.round(v)}%` },
    { key: 'xov', num: '12', label: 'XOV', color: 'cyan', min: 0, max: 200, step: 1, def: 100, fmt: (v) => `${Math.round(v)}%` },
    { key: 'main', num: '', label: 'MAIN', color: 'red', min: 0, max: 300, step: 1, def: 100, fmt: (v) => `${Math.round(v)}%`, isMain: true },
  ];

  const selected = channels.find((c) => c.key === selectedKey) ?? channels[1];
  const bands = profile.eq.bandsL[30] ?? new Array(30).fill(0);
  const miniCurve = bands
    .map((v, i) => {
      const x = (i / Math.max(1, bands.length - 1)) * 280;
      const y = 36 - (v / 12) * 26;
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <div className="flex flex-col h-full min-h-full gap-2 p-2 short:gap-1 short:p-1.5">
      {/* Top Console Strip: EQ curve + Mix Bus LEDs + Dual Sub VU + Adjust Knob */}
      <div className="hw-panel rounded-xl p-2.5 short:p-1.5 grid grid-cols-1 md:grid-cols-12 gap-3 short:gap-2 shrink-0 items-center">
        {/* Selected CH Curve */}
        <div className="md:col-span-4 flex flex-col gap-1 short:gap-0.5">
          <div className="font-display font-bold text-xs short:text-[10px] text-cyan-300 tracking-wide">
            {selected.num ? `CH ${selected.num} ` : ''}
            {selected.label} · {selected.fmt(mix[selected.key])}
          </div>
          <div className="hw-panel-deep rounded-lg p-1.5 short:p-1 h-24 short:h-14 flex items-center">
            <svg viewBox="0 0 280 72" className="w-full h-full">
              {[12, 36, 60].map((y) => (
                <line key={y} x1="0" y1={y} x2="280" y2={y} stroke={y === 36 ? '#334155' : '#1e2733'} strokeWidth="1" />
              ))}
              {[40, 100, 160, 220].map((x) => (
                <line key={x} x1={x} y1="0" x2={x} y2="72" stroke="#1e2733" strokeWidth="1" />
              ))}
              <path d={miniCurve} fill="none" stroke="#53d8d1" strokeWidth="2.4" />
            </svg>
          </div>
        </div>

        {/* MIX BUS Bars */}
        <div className="md:col-span-3 flex flex-col gap-2">
          <div className="font-display font-bold text-[11px] text-slate-300 tracking-wide">
            MIX BUS
          </div>
          <SegmentedBarMeter label="RMS" dbValue={meters.rmsDb} segments={22} />
          <SegmentedBarMeter label="PEAK" dbValue={meters.peakDb} segments={22} />
          <div className="flex justify-between text-[10px] font-mono-tech text-slate-400 pl-12">
            <span>-60</span>
            <span>-45</span>
            <span>-30</span>
            <span>-15</span>
            <span>0</span>
          </div>
        </div>

        {/* SUB VU 25-80 Hz */}
        <div className="md:col-span-3 flex flex-col gap-1">
          <div className="font-display font-bold text-[11px] text-slate-300 tracking-wide">
            SUB VU 25–80 Hz
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <AnalogVuMeter dbValue={meters.subRmsDb} label="RMS" compact />
            <AnalogVuMeter dbValue={meters.subPeakDb} label="PEAK" compact />
          </div>
        </div>

        {/* ADJUST Knob */}
        <div className="md:col-span-2 flex flex-col items-center justify-center gap-1">
          <span className="font-display font-bold text-[11px] text-slate-200 tracking-wide">
            ADJUST
          </span>
          <RotaryKnob
            value={mix[selected.key]}
            min={selected.min}
            max={selected.max}
            step={selected.step}
            defaultValue={selected.def}
            size={68}
            shortSize={42}
            color={selected.color}
            label={`Adjust ${selected.label}`}
            disabled={locked}
            onChange={(val) => onUpdateMix({ [selected.key]: val })}
          />
          <span className="font-mono-tech text-xs font-bold text-slate-100">
            {selected.fmt(mix[selected.key])}
          </span>
        </div>
      </div>

      {/* Console Channel Strip Faders */}
      <div className="flex-1 min-h-[210px] short:min-h-0 flex items-stretch gap-1 overflow-x-auto hw-scroll pb-0.5">
        {channels.map((ch) => {
          const isSel = ch.key === selectedKey;
          const accent =
            ch.color === 'cyan'
              ? '#53d8d1'
              : ch.color === 'green'
                ? '#4ade80'
                : ch.color === 'blue'
                  ? '#60a5fa'
                  : ch.color === 'purple'
                    ? '#a78bfa'
                    : ch.color === 'amber'
                      ? '#f4b44a'
                      : ch.color === 'pink'
                        ? '#f472b6'
                        : '#f87171';
          const level = Math.max(0, (meters.rmsDb + 60) / 60);

          return (
            <div
              key={ch.key}
              className={`hw-panel rounded-lg p-1.5 flex flex-col items-center justify-between min-w-[74px] flex-1 shrink-0 transition-colors ${
                isSel ? 'border-cyan-400 shadow-[0_0_8px_rgba(83,216,209,0.3)]' : ''
              }`}
              style={{ borderTop: `3px solid ${accent}` }}
            >
              <div className="text-center leading-tight">
                <div className="font-display font-bold text-[10px] tracking-wide whitespace-nowrap" style={{ color: accent }}>
                  {ch.num ? `${ch.num} ` : ''}{ch.label}
                </div>
                <div className="font-mono-tech text-[11px] font-bold text-slate-100 mt-0.5">
                  {ch.fmt(mix[ch.key])}
                </div>
              </div>

              <div className="flex items-center gap-1 w-full my-1">
                <button
                  type="button"
                  onClick={() => setSelectedKey(ch.key)}
                  className={`flex-1 h-7 rounded text-[10px] font-display font-bold cursor-pointer ${
                    isSel ? 'hw-btn hw-btn-active-cyan text-cyan-200' : 'hw-btn text-slate-300'
                  }`}
                >
                  SEL
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (ch.isMain) onToggleDsp();
                    else onUpdateMix({ [ch.key]: mix[ch.key] === 0 ? ch.def : 0 });
                  }}
                  className={`flex-1 h-7 rounded text-[10px] font-display font-bold cursor-pointer ${
                    (ch.isMain ? dspOn : mix[ch.key] !== 0)
                      ? 'hw-btn hw-btn-active-amber text-amber-200'
                      : 'hw-btn text-slate-400'
                  }`}
                >
                  {ch.isMain ? 'DSP' : 'ON'}
                </button>
              </div>

              <div className="flex-1 flex items-center justify-center w-full min-h-[120px] short:min-h-[82px] py-1 short:py-0.5">
                <VerticalFader
                  value={mix[ch.key]}
                  min={ch.min}
                  max={ch.max}
                  step={ch.step}
                  defaultValue={ch.def}
                  label={`${ch.label} console fader`}
                  color={ch.color}
                  capStyle={ch.isMain ? 'red' : 'metal'}
                  meterLevel={meters.rmsDb > -60 ? level * 0.8 : 0}
                  heightClass="h-full min-h-[110px] short:min-h-[74px]"
                  disabled={locked}
                  onChange={(v) => onUpdateMix({ [ch.key]: v })}
                />
              </div>

              <div className="text-[10px] font-mono-tech text-slate-400">
                {ch.key === 'preampDb' ? 'dB' : '%'}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
