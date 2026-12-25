import React, { useEffect, useRef } from 'react';
import { MeterSnapshot } from '../../types/dsp';

interface RtaScreenProps {
  meters: MeterSnapshot;
  isPlaying: boolean;
  onOpenFullscreen: () => void;
}

const RTA_LABELS = ['20', '40', '80', '160', '315', '630', '1.3k', '2.5k', '5.0k', '10k', '20k'];

export function RtaScreen({ meters, isPlaying, onOpenFullscreen }: RtaScreenProps) {
  const peakHoldRef = useRef<number[]>(new Array(48).fill(0));

  useEffect(() => {
    const peaks = peakHoldRef.current;
    for (let i = 0; i < meters.spectrum.length; i++) {
      const v = meters.spectrum[i] ?? 0;
      if (v >= peaks[i]) peaks[i] = v;
      else peaks[i] = Math.max(0, peaks[i] - 0.015);
    }
  }, [meters]);

  const W = 960;
  const H = 320;
  const hasSound = meters.dominantHz > 0 && meters.rmsDb > -65;

  return (
    <div className="flex flex-col h-full min-h-full gap-2 p-2 pb-4 short:gap-1 short:p-1.5 short:pb-1.5">
      <div className="hw-panel-deep rounded-xl flex-1 min-h-[170px] short:min-h-0 p-3 short:p-1.5 flex flex-col justify-between overflow-hidden">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet" className="w-full flex-1 min-h-0" data-testid="rta-chart">
          {/* Fine dark blue-slate analyzer grid */}
          {Array.from({ length: 18 }).map((_, i) => {
            const y = 12 + (i / 17) * (H - 28);
            return <line key={`h${i}`} x1="16" y1={y} x2={W - 16} y2={y} stroke="#131b26" strokeWidth="1" />;
          })}
          {Array.from({ length: 48 }).map((_, i) => {
            const x = 16 + (i / 47) * (W - 32);
            return <line key={`v${i}`} x1={x} y1="12" x2={x} y2={H - 16} stroke="#131b26" strokeWidth="1" />;
          })}

          {/* Real-time Bars + Peak Hold Caps */}
          {Array.from(meters.spectrum).map((v, i) => {
            const bw = (W - 32) / meters.spectrum.length;
            const x = 16 + i * bw + 1.5;
            const h = Math.max(0, v * (H - 36));
            const peakH = Math.max(0, (peakHoldRef.current[i] ?? 0) * (H - 36));
            const hue = 175 - (i / meters.spectrum.length) * 145;
            return (
              <g key={i}>
                {h > 1 && (
                  <rect
                    x={x}
                    y={H - 16 - h}
                    width={Math.max(2, bw - 4)}
                    height={h}
                    rx="1.5"
                    fill={`hsl(${hue}, 82%, 58%)`}
                    opacity="0.9"
                  />
                )}
                {peakH > 2 && (
                  <rect
                    x={x}
                    y={H - 16 - peakH - 2}
                    width={Math.max(2, bw - 4)}
                    height="2.5"
                    fill="#f8fafc"
                    opacity="0.85"
                  />
                )}
              </g>
            );
          })}
        </svg>

        <div className="flex justify-between text-[11px] short:text-[9px] font-mono-tech text-slate-300 px-3 pt-1 short:pt-0.5">
          {RTA_LABELS.map((l) => (
            <span key={l}>{l}</span>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 shrink-0 px-1">
        <span className={`text-xs short:text-[10px] font-mono-tech font-semibold ${hasSound ? 'text-cyan-300' : 'text-amber-400'}`}>
          {hasSound
            ? `${meters.dominantHz} Hz · ${meters.rmsDb.toFixed(1)} dB RMS · ${isPlaying ? 'กำลังเล่นเสียง' : 'สัญญาณเข้า'}`
            : 'ยังไม่มีเสียง'}
        </span>
        <button
          type="button"
          onClick={onOpenFullscreen}
          className="hw-btn rounded-lg px-5 h-10 short:h-7 short:px-3 short:text-[11px] text-xs font-bold text-slate-100 cursor-pointer whitespace-nowrap"
        >
          🌈 เต็มจอ
        </button>
      </div>
    </div>
  );
}
