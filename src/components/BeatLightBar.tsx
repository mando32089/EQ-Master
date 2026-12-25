import React from 'react';
import { DspProfile, EqLightMode, MeterSnapshot } from '../types/dsp';

interface BeatLightBarProps {
  meters: MeterSnapshot;
  profile: DspProfile;
  dspOn: boolean;
  lightsOn: boolean;
  lightsMode: EqLightMode;
  hasLiveAudio: boolean;
}

/**
 * Full-width ultra-slim hardware LED rail under the console header.
 * Each LED segment reacts to live music frequency/beat AND changes brightness
 * according to which DSP modules (SUB/BASS, EQ/PAR/VOCAL, 3D/TONE, DYN/LIMITER) are active.
 */
export function BeatLightBar({
  meters,
  profile,
  dspOn,
  lightsOn,
  lightsMode,
  hasLiveAudio,
}: BeatLightBarProps) {
  const segCount = 32;
  const active = lightsOn && lightsMode !== 'OFF';
  const subE = meters.subEnergy ?? Math.max(0, Math.min(1, (meters.subRmsDb + 50) / 50));
  const midE = meters.midEnergy ?? Math.max(0, Math.min(1, (meters.rmsDb + 55) / 55));
  const highE = meters.highEnergy ?? midE * 0.7;
  const beat = meters.beatPulse ?? subE;

  const subModuleOn =
    dspOn && (profile.fx.subBassOn || profile.fx.bassPunchOn || profile.fx.bassBoostOn || profile.car.subLevelDb > 0.2);
  const midModuleOn =
    dspOn && (profile.eq.enabled || profile.paramOn || profile.fx.vocalOn || profile.fx.contourOn);
  const spatialModuleOn =
    dspOn && (profile.spa.surroundOn || profile.party.mode8dOn || profile.fx.toneOn || profile.fx.loudnessOn);
  const dynModuleOn = dspOn && (profile.dyn.compOn || profile.dyn.limiterOn);

  const activeTags = [
    subModuleOn ? { label: 'SUB', color: '#f59e0b', energy: subE } : null,
    midModuleOn ? { label: 'EQ', color: '#2dd4bf', energy: midE } : null,
    spatialModuleOn ? { label: '3D', color: '#a78bfa', energy: highE } : null,
    dynModuleOn ? { label: 'DYN', color: meters.clipWarning ? '#f87171' : '#4ade80', energy: beat } : null,
  ].filter(Boolean) as Array<{ label: string; color: string; energy: number }>;

  return (
    <div
      className="flex items-center gap-1.5 w-full h-[9px] short:h-[6px] px-0.5 select-none"
      data-testid="beat-light-bar"
      data-lights-mode={active ? lightsMode : 'OFF'}
      data-beat={beat.toFixed(2)}
      aria-hidden="true"
    >
      {/* Compact active module tags (hidden on very small height/width to keep single-screen fit crisp) */}
      <div className="hidden md:flex short:hidden items-center gap-1 shrink-0">
        {activeTags.map((t) => {
          const glow = active && hasLiveAudio ? Math.min(1, t.energy * 1.15) : 0;
          return (
            <span
              key={t.label}
              className="text-[7px] font-mono-tech font-bold leading-none px-1 py-[1px] rounded-[2px] border"
              style={{
                color: active ? t.color : '#475569',
                borderColor: active ? `${t.color}66` : '#1e293b',
                backgroundColor: glow > 0.15 ? `${t.color}${Math.round(glow * 50).toString(16).padStart(2, '0')}` : 'transparent',
                boxShadow: glow > 0.25 ? `0 0 ${Math.round(glow * 8)}px ${t.color}88` : 'none',
              }}
            >
              {t.label}
            </span>
          );
        })}
      </div>

      {/* 32-LED Live Beat & Spectrum Rail */}
      <div className="flex-1 grid gap-[2px] h-[5px] short:h-[3px]" style={{ gridTemplateColumns: `repeat(${segCount}, minmax(0, 1fr))` }}>
        {Array.from({ length: segCount }).map((_, i) => {
          let level = 0;
          let color = '#2dd4bf';
          let modOn = true;

          if (i < 8) {
            color = '#f59e0b';
            modOn = subModuleOn;
          } else if (i < 20) {
            color = '#2dd4bf';
            modOn = midModuleOn;
          } else if (i < 28) {
            color = '#a78bfa';
            modOn = spatialModuleOn;
          } else {
            color = meters.clipWarning && i >= 30 ? '#ef4444' : '#4ade80';
            modOn = dynModuleOn;
          }

          if (active && hasLiveAudio) {
            if (lightsMode === 'SUB') {
              const distFromCenter = Math.abs(i - (segCount - 1) / 2) / ((segCount - 1) / 2);
              level = Math.max(0, subE * 1.25 - distFromCenter * 0.65);
            } else if (lightsMode === 'BEAT') {
              const specIdx = Math.min(meters.spectrum.length - 1, Math.floor((i / segCount) * meters.spectrum.length));
              const bin = meters.spectrum[specIdx] ?? 0;
              level = Math.max(bin * 0.9, beat * (modOn ? 0.72 : 0.22));
            } else {
              // SPECTRUM mode
              const specIdx = Math.min(meters.spectrum.length - 1, Math.floor((i / segCount) * meters.spectrum.length));
              level = meters.spectrum[specIdx] ?? 0;
            }
          }

          const intensity = modOn ? level : level * 0.3;
          const lit = active && intensity > 0.08;
          const opacity = lit ? Math.min(1, 0.28 + intensity * 0.78) : 0.22;

          return (
            <span
              key={i}
              className="block w-full h-full rounded-[1px] transition-opacity duration-75"
              style={{
                backgroundColor: lit ? color : '#1b2430',
                opacity,
                boxShadow: lit && intensity > 0.35 ? `0 0 ${Math.round(3 + intensity * 7)}px ${color}` : 'none',
              }}
            />
          );
        })}
      </div>
    </div>
  );
}

/** Subtle reactive glow helper for FX cards and MIX fader strips. */
export function moduleGlowShadow(
  lightsOn: boolean,
  moduleActive: boolean,
  energy: number,
  hex: string,
): string | undefined {
  if (!lightsOn || !moduleActive || energy < 0.08) return undefined;
  const clamped = Math.min(1, energy);
  const spread = Math.round(4 + clamped * 12);
  const alphaHex = Math.round(28 + clamped * 68)
    .toString(16)
    .padStart(2, '0');
  return `inset 0 0 ${Math.round(spread * 0.8)}px ${hex}${alphaHex}, 0 0 ${spread}px ${hex}${alphaHex}`;
}
