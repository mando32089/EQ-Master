import React, { useRef } from 'react';
import { EqBandCount, EqLightMode, EqState, MeterSnapshot } from '../../types/dsp';
import { EQ_FREQUENCIES, formatDb, formatFreq } from '../../audio/dspMath';
import { LedDot, ScrewCorners, VerticalFader } from '../HardwareControls';

interface EqScreenProps {
  eq: EqState;
  locked: boolean;
  sweepActive: boolean;
  meters: MeterSnapshot;
  eqLightsOn: boolean;
  eqLightsMode: EqLightMode;
  hasLiveAudio: boolean;
  onUpdateEq: (patch: Partial<EqState>) => void;
  onSetBand: (channel: 'L' | 'R', index: number, value: number) => void;
  onToggleSweep: () => void;
  onOpenMicTune: () => void;
  onOpenEarTune: () => void;
}

const BAND_COUNTS: EqBandCount[] = [5, 10, 15, 30, 35, 45, 60];

export function EqScreen({
  eq,
  locked,
  sweepActive,
  meters,
  eqLightsOn,
  eqLightsMode,
  hasLiveAudio,
  onUpdateEq,
  onSetBand,
  onToggleSweep,
  onOpenMicTune,
  onOpenEarTune,
}: EqScreenProps) {
  const freqs = EQ_FREQUENCIES[eq.activeBandCount];
  const bandsL = eq.bandsL[eq.activeBandCount] ?? new Array(eq.activeBandCount).fill(0);
  const bandsR = eq.bandsR[eq.activeBandCount] ?? new Array(eq.activeBandCount).fill(0);
  const draggingBandRef = useRef<{
    key: string;
    rectTop: number;
    usable: number;
    capEl: HTMLDivElement | null;
    fillEl: HTMLDivElement | null;
    lastVal: number;
    pendingVal: number | null;
    rafId: number | null;
  } | null>(null);
  const lightsActive = eqLightsOn && eqLightsMode !== 'OFF' && eq.enabled && hasLiveAudio;
  const subBeat = meters.beatPulse ?? 0;
  const chMeterNorm = Math.max(0, Math.min(1, (meters.rmsDb + 60) / 60));

  return (
    <div className="flex flex-col h-full min-h-full gap-2 p-2 pb-2 short:gap-1 short:p-1.5 short:pb-1.5">
      {/* Sub-bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto hw-scroll pb-0.5 shrink-0">
        {BAND_COUNTS.map((cnt) => {
          const active = eq.activeBandCount === cnt;
          return (
            <button
              key={cnt}
              type="button"
              onClick={() => onUpdateEq({ activeBandCount: cnt })}
              aria-pressed={active}
              className={`hw-btn flex-1 rounded-lg px-2.5 h-9 short:h-7 short:px-2 short:text-[10px] text-xs font-display font-bold cursor-pointer whitespace-nowrap shrink-0 ${
                active ? 'hw-btn-active-red text-rose-200' : 'text-slate-200'
              }`}
            >
              EQ {cnt}
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => onUpdateEq({ fineAdjust: eq.fineAdjust === 0 ? 1 : 0 })}
          className={`hw-btn flex-1 rounded-lg px-2.5 h-9 short:h-7 short:px-2 short:text-[10px] text-xs font-display font-bold cursor-pointer whitespace-nowrap shrink-0 ${
            eq.fineAdjust !== 0 ? 'hw-btn-active-amber text-amber-200' : 'text-slate-200'
          }`}
        >
          FINE TUNE
        </button>

        <button
          type="button"
          onClick={onOpenMicTune}
          className="hw-btn flex-1 rounded-lg px-2.5 h-9 short:h-7 short:px-2 short:text-[10px] text-xs font-display font-bold text-slate-200 cursor-pointer whitespace-nowrap shrink-0"
        >
          AUTO
        </button>

        <button
          type="button"
          onClick={onOpenEarTune}
          className="hw-btn flex-1 rounded-lg px-2.5 h-9 short:h-7 short:px-2 short:text-[10px] text-xs font-display font-bold text-slate-200 cursor-pointer whitespace-nowrap shrink-0"
        >
          EAR
        </button>

        <button
          type="button"
          onClick={() => onUpdateEq({ enabled: !eq.enabled })}
          aria-pressed={eq.enabled}
          className={`hw-btn flex-1 rounded-lg px-2.5 h-9 short:h-7 short:px-2 short:text-[10px] flex items-center justify-center gap-1.5 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 ${
            eq.enabled ? 'hw-btn-active-cyan text-cyan-200' : 'text-slate-300'
          }`}
        >
          <LedDot on={eq.enabled} color="cyan" />
          <span>เปิด</span>
        </button>

        <button
          type="button"
          onClick={onToggleSweep}
          aria-pressed={sweepActive}
          className={`hw-btn flex-1 rounded-lg px-2.5 h-9 short:h-7 short:px-2 short:text-[10px] flex items-center justify-center gap-1.5 text-xs font-display font-bold cursor-pointer whitespace-nowrap shrink-0 ${
            sweepActive ? 'hw-btn-active-amber text-amber-200' : 'text-slate-200'
          }`}
        >
          <LedDot on={sweepActive} color="amber" />
          <span>SWEEP</span>
        </button>

        <button
          type="button"
          onClick={() => onUpdateEq({ linkLR: !eq.linkLR })}
          aria-pressed={eq.linkLR}
          className={`hw-btn flex-1 rounded-lg px-2.5 h-9 short:h-7 short:px-2 short:text-[10px] flex items-center justify-center gap-1.5 text-xs font-display font-bold cursor-pointer whitespace-nowrap shrink-0 ${
            eq.linkLR ? 'hw-btn-active-green text-emerald-200' : 'text-slate-300'
          }`}
        >
          <LedDot on={eq.linkLR} color="green" />
          <span>LINK L/R</span>
        </button>
      </div>

      {/* Main Dual L / R Graphic EQ Layout */}
      <div className="flex-1 min-h-0 flex items-stretch gap-2 short:gap-1.5">
        {/* Left Volume Strip */}
        <div className="hw-panel relative rounded-lg w-[78px] short:w-[64px] shrink-0 px-2 pt-4 pb-2 short:px-1.5 short:pt-2 short:pb-1 flex flex-col items-center justify-between">
          <ScrewCorners />
          <div className="text-center leading-tight">
            <div className="font-display font-bold text-sm short:text-xs text-slate-100">L VOL</div>
            <div className="text-[9px] short:text-[8px] font-display text-slate-400">LEFT</div>
          </div>
          <button
            type="button"
            disabled={locked}
            onClick={() => onUpdateEq({ lVolDb: 0 })}
            className="flex items-center gap-1 text-[9px] font-display text-slate-300 cursor-pointer"
          >
            <span>SET</span>
            <LedDot on color="cyan" size="xs" />
          </button>
          <div className="flex-1 flex items-center w-full py-1.5 min-h-[110px] short:py-0.5 short:min-h-[60px]">
            <VerticalFader
              value={eq.lVolDb}
              min={-24}
              max={12}
              step={0.5}
              defaultValue={0}
              label="Left Channel Volume"
              color="cyan"
              meterLevel={lightsActive ? chMeterNorm : 0}
              heightClass="h-full min-h-[96px] short:min-h-[54px]"
              disabled={locked}
              onChange={(v) => onUpdateEq({ lVolDb: v })}
            />
          </div>
          <div className="hw-panel-deep w-full rounded px-1 py-1 short:py-0.5 text-center font-mono-tech text-[11px] short:text-[9px] font-semibold text-cyan-200">
            {eq.lVolDb <= -24 ? 'MUTE' : `${formatDb(eq.lVolDb)} dB`}
          </div>
        </div>

        {/* Center Stacked L & R Band Banks */}
        <div className="flex-1 min-w-0 flex flex-col gap-1.5 short:gap-1 min-h-0">
          {(['L', 'R'] as const).map((ch) => {
            const values = ch === 'L' ? bandsL : bandsR;
            const isCyan = ch === 'L';
            const accentText = isCyan ? 'text-cyan-300' : 'text-amber-300';
            const ledCol = isCyan ? 'cyan' : 'amber';
            const barHex = isCyan ? '#53d8d1' : '#f4b44a';

            return (
              <div
                key={ch}
                className="hw-panel rounded-lg flex-1 min-h-0 px-2 py-1.5 short:py-1 flex items-stretch gap-2 short:gap-1"
              >
                {/* Channel label */}
                <div className="w-10 shrink-0 flex flex-col items-center justify-center gap-1 border-r border-[#25303d] pr-1">
                  <LedDot on={eq.enabled} color={ledCol} />
                  <span className={`font-display font-bold text-xl leading-none ${accentText}`}>{ch}</span>
                  <span className="text-[9px] font-mono-tech text-slate-400 leading-tight text-center">
                    {eq.activeBandCount}
                    <br />
                    BAND
                  </span>
                </div>

                {/* Scrollable band sliders */}
                <div className="flex-1 min-w-0 flex items-stretch gap-1 overflow-x-auto hw-scroll pb-0.5">
                  {freqs.map((hz, i) => {
                    const val = values[i] ?? 0;
                    const norm = Math.max(0, Math.min(1, (val + 15) / 30));
                    const bandKey = `${ch}_${hz}_${i}`;
                    const specIdx = Math.min(
                      meters.spectrum.length - 1,
                      Math.floor((i / Math.max(1, freqs.length - 1)) * (meters.spectrum.length - 1)),
                    );
                    const binEnergy = lightsActive
                      ? eqLightsMode === 'SUB'
                        ? Math.max(0, (meters.subEnergy ?? 0) * (1 - (i / Math.max(1, freqs.length)) * 0.65))
                        : Math.max(meters.spectrum[specIdx] ?? 0, eqLightsMode === 'BEAT' ? subBeat * 0.4 : 0)
                      : 0;
                    const glowPx = Math.round(binEnergy * 12);
                    const barHeightPct = Math.round(Math.min(100, binEnergy * 105));
                    return (
                      <div
                        key={bandKey}
                        className="flex flex-col items-center justify-between flex-1 min-w-[28px] max-w-[44px] h-full py-0.5"
                      >
                        <span className={`font-mono-tech text-[10px] short:text-[8px] font-semibold leading-none ${accentText}`}>
                          {val > 0 ? `+${Number.isInteger(val) ? val : val.toFixed(1)}` : Number.isInteger(val) ? val : val.toFixed(1)}
                        </span>

                        {/* Vertical slider slot (full-height interactive drag, reliable on mobile touch) */}
                        <div
                          role="slider"
                          tabIndex={locked || !eq.enabled ? -1 : 0}
                          aria-label={`${ch} band ${formatFreq(hz)} Hz`}
                          aria-orientation="vertical"
                          aria-valuemin={-15}
                          aria-valuemax={15}
                          aria-valuenow={val}
                          aria-disabled={locked || !eq.enabled}
                          onPointerDown={(e) => {
                            if (locked || !eq.enabled) return;
                            e.preventDefault();
                            const el = e.currentTarget;
                            try { el.setPointerCapture?.(e.pointerId); } catch {}
                            const rect = el.getBoundingClientRect();
                            const capEl = el.querySelector<HTMLDivElement>('[data-eq-cap]');
                            const fillEl = el.querySelector<HTMLDivElement>('[data-eq-fill]');
                            const usable = Math.max(1, rect.height - 12);
                            draggingBandRef.current = {
                              key: bandKey,
                              rectTop: rect.top + 6,
                              usable,
                              capEl,
                              fillEl,
                              lastVal: val,
                              pendingVal: null,
                              rafId: null,
                            };
                            const frac = 1 - Math.max(0, Math.min(1, (e.clientY - (rect.top + 6)) / usable));
                            const next = frac <= 0.006 ? -15 : frac >= 0.994 ? 15 : Math.round((frac * 30 - 15) * 10) / 10;
                            if (capEl) capEl.style.top = `calc(${((1 - frac) * 86 + 7).toFixed(2)}%)`;
                            if (fillEl) {
                              fillEl.style.top = next >= 0 ? `${((1 - frac) * 100).toFixed(2)}%` : '50%';
                              fillEl.style.bottom = next >= 0 ? '50%' : `${(frac * 100).toFixed(2)}%`;
                            }
                            draggingBandRef.current.lastVal = next;
                            onSetBand(ch, i, Math.max(-15, Math.min(15, next)));
                          }}
                          onPointerMove={(e) => {
                            const st = draggingBandRef.current;
                            if (locked || !eq.enabled || !st || st.key !== bandKey) return;
                            const frac = 1 - Math.max(0, Math.min(1, (e.clientY - st.rectTop) / st.usable));
                            // Instant visual glide glued to finger
                            if (st.capEl) st.capEl.style.top = `calc(${((1 - frac) * 86 + 7).toFixed(2)}%)`;
                            const next = frac <= 0.006 ? -15 : frac >= 0.994 ? 15 : Math.round((frac * 30 - 15) * 10) / 10;
                            if (st.fillEl) {
                              st.fillEl.style.top = next >= 0 ? `${((1 - frac) * 100).toFixed(2)}%` : '50%';
                              st.fillEl.style.bottom = next >= 0 ? '50%' : `${(frac * 100).toFixed(2)}%`;
                            }
                            const clamped = Math.max(-15, Math.min(15, next));
                            if (Math.abs(clamped - st.lastVal) < 0.05) return;
                            st.pendingVal = clamped;
                            if (st.rafId === null) {
                              st.rafId = requestAnimationFrame(() => {
                                const cur = draggingBandRef.current;
                                if (!cur || cur.key !== bandKey) return;
                                cur.rafId = null;
                                if (cur.pendingVal !== null && Math.abs(cur.pendingVal - cur.lastVal) >= 0.05) {
                                  const v = cur.pendingVal;
                                  cur.lastVal = v;
                                  cur.pendingVal = null;
                                  onSetBand(ch, i, v);
                                }
                              });
                            }
                          }}
                          onPointerUp={() => {
                            const st = draggingBandRef.current;
                            if (!st) return;
                            if (st.rafId !== null) cancelAnimationFrame(st.rafId);
                            if (st.pendingVal !== null && Math.abs(st.pendingVal - st.lastVal) >= 0.05) {
                              onSetBand(ch, i, st.pendingVal);
                            }
                            draggingBandRef.current = null;
                          }}
                          onPointerCancel={() => {
                            const st = draggingBandRef.current;
                            if (st?.rafId != null) cancelAnimationFrame(st.rafId);
                            draggingBandRef.current = null;
                          }}
                          onDoubleClick={() => !locked && eq.enabled && onSetBand(ch, i, 0)}
                          onKeyDown={(e) => {
                            if (locked || !eq.enabled) return;
                            if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
                              e.preventDefault();
                              onSetBand(ch, i, Math.min(15, Math.round((val + 0.5) * 2) / 2));
                            } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
                              e.preventDefault();
                              onSetBand(ch, i, Math.max(-15, Math.round((val - 0.5) * 2) / 2));
                            } else if (e.key === 'Home') {
                              e.preventDefault();
                              onSetBand(ch, i, 0);
                            }
                          }}
                          className={`relative flex-1 w-full flex items-center justify-center my-1 short:my-0.5 min-h-[70px] short:min-h-[38px] select-none touch-none rounded focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400 ${
                            locked || !eq.enabled ? 'cursor-not-allowed opacity-55' : 'cursor-ns-resize'
                          }`}
                        >
                          {/* Beat/Spectrum ambient column light behind slider */}
                          {binEnergy > 0.06 && (
                            <div
                              className="absolute bottom-1 left-1/2 -translate-x-1/2 w-[14px] rounded-sm pointer-events-none transition-[height,opacity] duration-75"
                              style={{
                                height: `${barHeightPct}%`,
                                background: `linear-gradient(180deg, ${barHex}99 0%, ${barHex}18 100%)`,
                                opacity: Math.min(0.85, 0.2 + binEnergy * 0.65),
                                boxShadow: glowPx > 2 ? `0 0 ${glowPx}px ${barHex}66` : 'none',
                              }}
                            />
                          )}
                          <div className="absolute top-1 bottom-1 w-[3px] rounded-full bg-[#070a0f] border border-[#242e3c] pointer-events-none" />
                          <div className="absolute left-1 right-1 top-1/2 h-[1px] bg-slate-600/40 pointer-events-none" />
                          {/* Colored fill bar from center */}
                          <div
                            data-eq-fill=""
                            className="absolute w-[3px] rounded-full pointer-events-none"
                            style={{
                              backgroundColor: barHex,
                              opacity: 0.85,
                              top: val >= 0 ? `${(1 - norm) * 100}%` : '50%',
                              bottom: val >= 0 ? '50%' : `${norm * 100}%`,
                              boxShadow: binEnergy > 0.2 ? `0 0 ${Math.round(binEnergy * 8)}px ${barHex}` : 'none',
                            }}
                          />
                          {/* Visual metallic cap with live beat glow */}
                          <div
                            data-eq-cap=""
                            className="pointer-events-none absolute w-[22px] h-[11px] rounded-[2px] border border-[#0b1016] will-change-[top]"
                            style={{
                              top: `calc(${(1 - norm) * 86 + 7}%)`,
                              transform: 'translateY(-50%)',
                              background: isCyan
                                ? 'linear-gradient(180deg, #67e8f9 0%, #14b8a6 55%, #0f766e 100%)'
                                : 'linear-gradient(180deg, #fde68a 0%, #f59e0b 55%, #b45309 100%)',
                              boxShadow:
                                binEnergy > 0.22
                                  ? `0 0 ${glowPx + 2}px ${barHex}, 0 2px 4px rgba(0,0,0,0.8)`
                                  : '0 2px 4px rgba(0,0,0,0.8)',
                            }}
                          />
                        </div>

                        <span className="font-mono-tech text-[9px] short:text-[8px] text-slate-300 leading-none">
                          {formatFreq(hz)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* Right Volume Strip */}
        <div className="hw-panel relative rounded-lg w-[78px] short:w-[64px] shrink-0 px-2 pt-4 pb-2 short:px-1.5 short:pt-2 short:pb-1 flex flex-col items-center justify-between">
          <ScrewCorners />
          <div className="text-center leading-tight">
            <div className="font-display font-bold text-sm short:text-xs text-slate-100">R VOL</div>
            <div className="text-[9px] short:text-[8px] font-display text-slate-400">RIGHT</div>
          </div>
          <button
            type="button"
            disabled={locked}
            onClick={() => onUpdateEq({ rVolDb: 0 })}
            className="flex items-center gap-1 text-[9px] font-display text-slate-300 cursor-pointer"
          >
            <span>SET</span>
            <LedDot on color="amber" size="xs" />
          </button>
          <div className="flex-1 flex items-center w-full py-1.5 min-h-[110px] short:py-0.5 short:min-h-[60px]">
            <VerticalFader
              value={eq.rVolDb}
              min={-24}
              max={12}
              step={0.5}
              defaultValue={0}
              label="Right Channel Volume"
              color="amber"
              meterLevel={lightsActive ? chMeterNorm : 0}
              heightClass="h-full min-h-[96px] short:min-h-[54px]"
              disabled={locked}
              onChange={(v) => onUpdateEq({ rVolDb: v })}
            />
          </div>
          <div className="hw-panel-deep w-full rounded px-1 py-1 short:py-0.5 text-center font-mono-tech text-[11px] short:text-[9px] font-semibold text-amber-200">
            {eq.rVolDb <= -24 ? 'MUTE' : `${formatDb(eq.rVolDb)} dB`}
          </div>
        </div>
      </div>
    </div>
  );
}
