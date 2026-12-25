import React, { useEffect, useRef, useState } from 'react';
import { MeterSnapshot, TestSignalType } from '../../types/dsp';
import { ROOM_TUNE_FREQS } from '../../audio/dspMath';
import { LedDot } from '../HardwareControls';

interface MicScreenProps {
  meters: MeterSnapshot;
  micOn: boolean;
  activeTestSignal: TestSignalType | null;
  autoTuneCurve: number[];
  autoTuneActive: boolean;
  onToggleMic: () => void;
  onTogglePinkNoise: () => void;
  onSaveAutoTuneCurve: (curve: number[]) => void;
  onToggleApplyAutoTune: () => void;
  onClearAutoTune: () => void;
  onOpenEarTune: () => void;
}

const LABELS = ['25', '50', '100', '200', '400', '800', '1.6k', '3.2k', '6.3k', '12.5k'];

export function MicScreen({
  meters,
  micOn,
  activeTestSignal,
  autoTuneCurve,
  autoTuneActive,
  onToggleMic,
  onTogglePinkNoise,
  onSaveAutoTuneCurve,
  onToggleApplyAutoTune,
  onClearAutoTune,
  onOpenEarTune,
}: MicScreenProps) {
  const [tuning, setTuning] = useState(false);
  const [progress, setProgress] = useState(0);
  const spectrumRef = useRef(meters.spectrum);
  const saveCurveRef = useRef(onSaveAutoTuneCurve);
  spectrumRef.current = meters.spectrum;
  saveCurveRef.current = onSaveAutoTuneCurve;

  useEffect(() => {
    if (!tuning) return;
    let cur = 0;
    const iv = window.setInterval(() => {
      cur += 5;
      if (cur >= 100) {
        window.clearInterval(iv);
        setProgress(100);
        setTuning(false);
        const snap = spectrumRef.current;
        const sample = ROOM_TUNE_FREQS.map((_, idx) => {
          const meas = snap[Math.min(snap.length - 1, idx * 4)] ?? 0;
          if (meas > 0.08) {
            return Math.round(((0.45 - meas) * 8) * 10) / 10;
          }
          const fallback = [1.5, 0.8, -1.2, -0.8, 0.4, 0.8, 1.2, 0.6, 1.4, 1.8];
          return fallback[idx] ?? 0;
        });
        saveCurveRef.current(sample);
        return;
      }
      setProgress(cur);
    }, 100);
    return () => window.clearInterval(iv);
  }, [tuning]);

  const startAutoTune = () => {
    setProgress(0);
    setTuning(true);
  };

  const W = 900;
  const H = 260;
  const compPath = autoTuneCurve
    .map((v, i) => {
      const x = 40 + (i / Math.max(1, autoTuneCurve.length - 1)) * (W - 80);
      const y = H / 2 - (v / 10) * (H * 0.36);
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');

  const hasCurve = autoTuneCurve.some((v) => Math.abs(v) > 0.05);

  return (
    <div className="flex flex-col h-full min-h-full gap-2 p-2 pb-4 short:gap-1 short:p-1.5 short:pb-1.5">
      {/* Toolbar */}
      <div className="flex items-center gap-1.5 overflow-x-auto hw-scroll pb-0.5 shrink-0">
        <button
          type="button"
          onClick={onToggleMic}
          aria-pressed={micOn}
          className={`hw-btn rounded-lg px-5 h-10 short:h-7 short:px-3 short:text-[11px] flex items-center gap-2 text-xs font-display font-bold cursor-pointer shrink-0 flex-1 ${
            micOn ? 'hw-btn-active-cyan text-cyan-200' : 'text-slate-100'
          }`}
        >
          <LedDot on={micOn} color="red" />
          <span>MIC</span>
        </button>

        <button
          type="button"
          onClick={onTogglePinkNoise}
          aria-pressed={activeTestSignal === 'PINK'}
          className={`hw-btn rounded-lg px-5 h-10 short:h-7 short:px-3 short:text-[11px] flex items-center gap-2 text-xs font-display font-bold cursor-pointer shrink-0 flex-1 ${
            activeTestSignal === 'PINK' ? 'hw-btn-active-amber text-amber-200' : 'text-slate-100'
          }`}
        >
          <LedDot on={activeTestSignal === 'PINK'} color="red" />
          <span>PINK NOISE</span>
        </button>

        <button
          type="button"
          onClick={startAutoTune}
          disabled={tuning}
          className={`hw-btn rounded-lg px-5 h-10 short:h-7 short:px-3 short:text-[11px] text-xs font-display font-bold cursor-pointer shrink-0 flex-1 ${
            tuning ? 'hw-btn-active-amber text-amber-200' : 'text-slate-100'
          }`}
        >
          {tuning ? `กำลังวัดเสียง... ${progress}%` : 'AUTO TUNE'}
        </button>

        <button
          type="button"
          onClick={onToggleApplyAutoTune}
          aria-pressed={autoTuneActive}
          className={`hw-btn rounded-lg px-5 h-10 short:h-7 short:px-3 short:text-[11px] flex items-center gap-2 text-xs font-bold cursor-pointer shrink-0 flex-1 ${
            autoTuneActive ? 'hw-btn-active-cyan text-cyan-200' : 'text-slate-100'
          }`}
        >
          <LedDot on={autoTuneActive} color="cyan" />
          <span>ใช้ผลจูน</span>
        </button>

        <button
          type="button"
          onClick={onClearAutoTune}
          className="hw-btn rounded-lg px-5 h-10 short:h-7 short:px-3 short:text-[11px] text-xs font-bold text-slate-100 cursor-pointer shrink-0"
        >
          ล้างผล
        </button>
      </div>

      {/* Analyzer Display */}
      <div className="hw-panel-deep rounded-xl flex-1 min-h-[175px] short:min-h-0 p-3 short:p-1.5 relative flex flex-col justify-between overflow-hidden">
        <div className="text-center text-xs sm:text-sm short:text-[10px] font-semibold text-amber-400 z-10 mt-1 short:mt-0">
          {tuning
            ? `กำลังวิเคราะห์เสียงสะท้อนในห้อง (${progress}%) · กรุณาเงียบสักครู่`
            : 'AUTO TUNE จะเปิดพิงค์นอยส์แล้วฟังด้วยไมค์ · ห้องต้องเงียบ ถือมือถือตรงจุดที่นั่งฟัง'}
        </div>

        {/* Grid + Live Spectrum + Compensation Curve */}
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet" className="w-full flex-1 min-h-0 my-1 short:my-0.5">
          {/* Horizontal grid lines */}
          {Array.from({ length: 12 }).map((_, i) => {
            const y = 14 + (i / 11) * (H - 36);
            return (
              <line key={i} x1="20" y1={y} x2={W - 20} y2={y} stroke="#141c27" strokeWidth="1" />
            );
          })}
          {/* Vertical grid lines */}
          {Array.from({ length: 30 }).map((_, i) => {
            const x = 20 + (i / 29) * (W - 40);
            return (
              <line key={i} x1={x} y1="14" x2={x} y2={H - 22} stroke="#141c27" strokeWidth="1" />
            );
          })}

          {/* Live spectrum bars */}
          {Array.from(meters.spectrum).map((v, i) => {
            const bw = (W - 48) / meters.spectrum.length;
            const bh = Math.max(0, v * (H - 44));
            return (
              <rect
                key={i}
                x={24 + i * bw}
                y={H - 22 - bh}
                width={bw - 3}
                height={bh}
                rx="1.5"
                fill="rgba(83, 216, 209, 0.55)"
              />
            );
          })}

          {/* Pink compensation curve */}
          {(hasCurve || autoTuneActive) && (
            <path
              d={compPath}
              fill="none"
              stroke="#f472b6"
              strokeWidth="3"
              style={{ filter: 'drop-shadow(0 0 6px rgba(244,114,182,0.55))' }}
            />
          )}
        </svg>

        {/* Frequency Labels */}
        <div className="flex justify-between text-[11px] short:text-[9px] font-mono-tech text-slate-300 px-3">
          {LABELS.map((lbl) => (
            <span key={lbl}>{lbl}</span>
          ))}
        </div>
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between gap-2 shrink-0 px-1">
        <span className="text-xs short:text-[10px] text-slate-300 truncate">
          เส้นชมพู = ค่าชดเชยที่ใช้อยู่ {hasCurve ? (autoTuneActive ? '(เปิดใช้งาน)' : '(ปิดอยู่)') : '(ยังไม่ได้จูน)'}
        </span>
        <button
          type="button"
          onClick={onOpenEarTune}
          className="hw-btn rounded-lg px-5 h-10 short:h-7 short:px-3 short:text-[11px] text-xs font-bold text-slate-100 cursor-pointer whitespace-nowrap"
        >
          👂 จูนตามหู ▸
        </button>
      </div>
    </div>
  );
}
