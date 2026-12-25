import React from 'react';
import { EqLightMode, FxState, MeterSnapshot } from '../../types/dsp';
import { formatDb } from '../../audio/dspMath';
import { ACCENT_HEX, AccentColor, LedDot, RotaryKnob, ScrewCorners } from '../HardwareControls';
import { moduleGlowShadow } from '../BeatLightBar';

interface FxScreenProps {
  fx: FxState;
  locked: boolean;
  meters: MeterSnapshot;
  eqLightsOn: boolean;
  eqLightsMode: EqLightMode;
  hasLiveAudio: boolean;
  onUpdateFx: (patch: Partial<FxState>) => void;
}

interface FxCardDef {
  title: string;
  subtitle: string;
  color: AccentColor;
  band: 'sub' | 'mid' | 'high' | 'beat';
  value: number;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
  bipolar?: boolean;
  on: boolean;
  onKey: keyof FxState;
  valKey: keyof FxState;
  display: (v: number) => string;
}

export function FxScreen({
  fx,
  locked,
  meters,
  eqLightsOn,
  eqLightsMode,
  hasLiveAudio,
  onUpdateFx,
}: FxScreenProps) {
  const lightsActive = eqLightsOn && eqLightsMode !== 'OFF' && hasLiveAudio;
  const subE = meters.subEnergy ?? 0;
  const midE = meters.midEnergy ?? 0;
  const highE = meters.highEnergy ?? 0;
  const beatE = meters.beatPulse ?? subE;

  const cards: FxCardDef[] = [
    {
      title: 'SUB BASS',
      subtitle: 'เบสลึกต่ำกว่า 55 Hz',
      color: 'amber',
      band: 'sub',
      value: fx.subBassDb,
      min: -12,
      max: 12,
      step: 0.5,
      defaultValue: 0,
      on: fx.subBassOn,
      onKey: 'subBassOn',
      valKey: 'subBassDb',
      display: (v) => `${formatDb(v)} dB`,
    },
    {
      title: 'BASS PUNCH',
      subtitle: 'ย่านกระเดื่อง 90 Hz',
      color: 'amber',
      band: 'beat',
      value: fx.bassPunchDb,
      min: -12,
      max: 12,
      step: 0.5,
      defaultValue: 0,
      on: fx.bassPunchOn,
      onKey: 'bassPunchOn',
      valKey: 'bassPunchDb',
      display: (v) => `${formatDb(v)} dB`,
    },
    {
      title: 'BASS BOOST',
      subtitle: 'ตัวบูสต์เบสของระบบ',
      color: 'red',
      band: 'sub',
      value: fx.bassBoostPct,
      min: 0,
      max: 100,
      step: 1,
      defaultValue: 40,
      on: fx.bassBoostOn,
      onKey: 'bassBoostOn',
      valKey: 'bassBoostPct',
      display: (v) => `${Math.round(v)}%`,
    },
    {
      title: 'CONTOUR',
      subtitle: 'เปิดเบาแล้วยังแน่น',
      color: 'purple',
      band: 'mid',
      value: fx.contourPct,
      min: 0,
      max: 100,
      step: 1,
      defaultValue: 0,
      on: fx.contourOn,
      onKey: 'contourOn',
      valKey: 'contourPct',
      display: (v) => `${Math.round(v)}%`,
    },
    {
      title: 'LOUDNESS +',
      subtitle: 'ดังขึ้น ระวังเสียงแตก',
      color: 'pink',
      band: 'beat',
      value: fx.loudnessDb,
      min: 0,
      max: 9,
      step: 0.5,
      defaultValue: 3,
      on: fx.loudnessOn,
      onKey: 'loudnessOn',
      valKey: 'loudnessDb',
      display: (v) => `${formatDb(v)} dB`,
    },
    {
      title: 'TONE',
      subtitle: 'นุ่มอุ่น ◄ ► สว่างใส',
      color: 'amber',
      band: 'high',
      value: fx.toneVal,
      min: -10,
      max: 10,
      step: 0.5,
      defaultValue: 0,
      bipolar: true,
      on: fx.toneOn,
      onKey: 'toneOn',
      valKey: 'toneVal',
      display: (v) => (Math.abs(v) < 0.25 ? 'FLAT' : v < 0 ? `WARM ${v.toFixed(1)}` : `BRIGHT +${v.toFixed(1)}`),
    },
    {
      title: 'VOCAL',
      subtitle: 'เสียงร้องเด่นขึ้น',
      color: 'cyan',
      band: 'mid',
      value: fx.vocalPct,
      min: 0,
      max: 100,
      step: 1,
      defaultValue: 0,
      on: fx.vocalOn,
      onKey: 'vocalOn',
      valKey: 'vocalPct',
      display: (v) => `${Math.round(v)}%`,
    },
  ];

  const energyForBand = (band: FxCardDef['band']) =>
    band === 'sub' ? subE : band === 'mid' ? midE : band === 'high' ? highE : beatE;

  return (
    <div className="h-full min-h-full p-2 short:p-1.5 flex items-stretch gap-2 short:gap-1.5 overflow-x-auto hw-scroll">
      {cards.map((c) => {
        const hex = ACCENT_HEX[c.color];
        const energy = energyForBand(c.band);
        const glow = moduleGlowShadow(lightsActive, c.on, energy, hex);
        return (
          <div
            key={c.title}
            className="hw-panel relative rounded-xl flex-1 min-w-[140px] short:min-w-[106px] px-3 pt-3.5 pb-2.5 short:px-2 short:pt-2 short:pb-1.5 flex flex-col items-center justify-between transition-shadow duration-75"
            style={{
              boxShadow: glow,
              borderColor: lightsActive && c.on && energy > 0.2 ? hex : undefined,
            }}
          >
            <ScrewCorners />
            <div className="font-display font-bold text-xs short:text-[10px] tracking-wider text-cyan-300 text-center flex items-center gap-1">
              <span>{c.title}</span>
              {c.on && lightsActive && (
                <span
                  className="inline-block w-1.5 h-1.5 rounded-full"
                  style={{
                    backgroundColor: hex,
                    opacity: Math.min(1, 0.3 + energy * 0.75),
                    boxShadow: `0 0 ${Math.round(3 + energy * 8)}px ${hex}`,
                  }}
                />
              )}
            </div>

            <div className="flex-1 flex items-center justify-center my-1.5 short:my-0.5">
              <RotaryKnob
                value={c.value}
                min={c.min}
                max={c.max}
                step={c.step}
                defaultValue={c.defaultValue}
                bipolar={c.bipolar}
                size={96}
                shortSize={60}
                color={c.color}
                label={c.title}
                disabled={locked}
                onChange={(val) => onUpdateFx({ [c.valKey]: val })}
              />
            </div>

            <div className="text-center mb-2 short:mb-1">
              <div className="font-mono-tech text-sm short:text-xs font-bold text-slate-100">
                {c.display(c.value)}
              </div>
              <div className="text-[11px] short:text-[9px] text-slate-400 mt-1 short:mt-0 whitespace-nowrap">
                {c.subtitle}
              </div>
            </div>

            <button
              type="button"
              disabled={locked}
              aria-pressed={c.on}
              onClick={() => onUpdateFx({ [c.onKey]: !c.on })}
              className={`hw-btn w-full h-10 short:h-7 rounded-lg flex items-center justify-center gap-2 text-xs short:text-[10px] font-bold cursor-pointer disabled:opacity-45 ${
                c.on ? 'hw-btn-active-amber text-amber-200' : 'text-slate-200'
              }`}
            >
              <LedDot on={c.on} color="amber" />
              <span>เปิด</span>
            </button>
          </div>
        );
      })}
    </div>
  );
}
