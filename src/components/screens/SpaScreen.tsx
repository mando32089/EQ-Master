import React, { useRef } from 'react';
import { SpaState, TestSignalType } from '../../types/dsp';
import { clampFinite, formatDb } from '../../audio/dspMath';
import { LedDot, RotaryKnob, ScrewCorners } from '../HardwareControls';

interface SpaScreenProps {
  spa: SpaState;
  locked: boolean;
  activeTestSignal: TestSignalType | null;
  onUpdateSpa: (patch: Partial<SpaState>) => void;
  onToggleTestSignal: (sig: TestSignalType) => void;
}

export function SpaScreen({
  spa,
  locked,
  activeTestSignal,
  onUpdateSpa,
  onToggleTestSignal,
}: SpaScreenProps) {
  const padRef = useRef<HTMLDivElement | null>(null);
  const dragging = useRef(false);

  const updateImageFromPointer = (clientX: number, clientY: number) => {
    if (!padRef.current || locked) return;
    const rect = padRef.current.getBoundingClientRect();
    const nx = clampFinite(((clientX - rect.left) / rect.width) * 2 - 1, -1, 1, 0);
    const ny = clampFinite(1 - (clientY - rect.top) / rect.height, 0, 1, 0.7);
    onUpdateSpa({
      imageX: Math.round(nx * 100) / 100,
      imageY: Math.round(ny * 100) / 100,
      balance: Math.round(nx * 100) / 100,
      surroundPct: Math.round(clampFinite(ny * 100, 0, 100, 50)),
    });
  };

  const balLabel =
    Math.abs(spa.balance) < 0.04
      ? 'C'
      : spa.balance < 0
        ? `L ${Math.round(Math.abs(spa.balance) * 100)}%`
        : `R ${Math.round(spa.balance * 100)}%`;

  return (
    <div className="h-full p-2 short:p-1.5 grid grid-cols-2 lg:grid-cols-5 short:grid-cols-5 gap-2 short:gap-1.5 overflow-y-auto hw-scroll">
      {/* 3D SURROUND */}
      <div className="hw-panel relative rounded-xl p-4 short:p-2 flex flex-col items-center justify-between">
        <ScrewCorners />
        <div className="font-display font-bold text-xs short:text-[10px] tracking-wider text-cyan-300">
          3D SURROUND
        </div>
        <RotaryKnob
          value={spa.surroundPct}
          min={0}
          max={100}
          step={1}
          defaultValue={50}
          size={122}
          shortSize={68}
          color="purple"
          label="3D Surround Depth"
          disabled={locked}
          onChange={(surroundPct) => onUpdateSpa({ surroundPct })}
        />
        <div className="text-center">
          <div className="font-mono-tech text-sm short:text-xs font-bold text-slate-100">{Math.round(spa.surroundPct)}%</div>
          <div className="text-[11px] short:text-[9px] text-slate-400 mt-1 short:mt-0">เหมาะกับหูฟัง</div>
        </div>
        <button
          type="button"
          disabled={locked}
          aria-pressed={spa.surroundOn}
          onClick={() => onUpdateSpa({ surroundOn: !spa.surroundOn })}
          className={`hw-btn w-full h-10 short:h-7 rounded-lg flex items-center justify-center gap-2 text-xs short:text-[10px] font-bold cursor-pointer ${
            spa.surroundOn ? 'hw-btn-active-purple text-purple-200' : 'text-slate-200'
          }`}
        >
          <LedDot on={spa.surroundOn} color="purple" />
          <span>เปิด</span>
        </button>
      </div>

      {/* BALANCE */}
      <div className="hw-panel relative rounded-xl p-4 short:p-2 flex flex-col items-center justify-between">
        <ScrewCorners />
        <div className="font-display font-bold text-xs short:text-[10px] tracking-wider text-cyan-300">
          BALANCE
        </div>
        <RotaryKnob
          value={spa.balance}
          min={-1}
          max={1}
          step={0.02}
          defaultValue={0}
          bipolar
          size={122}
          shortSize={68}
          color="amber"
          label="Stereo Balance"
          disabled={locked}
          onChange={(balance) => onUpdateSpa({ balance, imageX: balance })}
        />
        <div className="text-center">
          <div className="font-mono-tech text-sm short:text-xs font-bold text-slate-100">{balLabel}</div>
          <div className="text-[11px] short:text-[9px] text-slate-400 mt-1 short:mt-0">แตะสองครั้ง = กลาง</div>
        </div>
        <button
          type="button"
          disabled={locked}
          onClick={() => onUpdateSpa({ balance: 0, imageX: 0 })}
          className="hw-btn w-full h-10 short:h-7 rounded-lg text-xs short:text-[10px] font-bold text-slate-100 cursor-pointer"
        >
          กลาง
        </button>
      </div>

      {/* STEREO IMAGE Interactive Soundstage */}
      <div className="hw-panel relative rounded-xl p-3 short:p-2 flex flex-col items-center justify-between col-span-2 lg:col-span-1 short:col-span-1 min-h-0">
        <div className="font-display font-bold text-xs short:text-[10px] tracking-wider text-slate-200">
          STEREO IMAGE
        </div>
        <div
          ref={padRef}
          onPointerDown={(e) => {
            dragging.current = true;
            try { e.currentTarget.setPointerCapture?.(e.pointerId); } catch {}
            updateImageFromPointer(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => dragging.current && updateImageFromPointer(e.clientX, e.clientY)}
          onPointerUp={() => {
            dragging.current = false;
          }}
          className="relative w-full flex-1 min-h-[200px] short:min-h-0 my-2 short:my-1 rounded-lg bg-[#0a0f15] border border-[#222d3a] overflow-hidden cursor-crosshair select-none touch-none"
        >
          {/* Sound wave arcs */}
          <svg viewBox="0 0 200 220" className="w-full h-full pointer-events-none">
            {[28, 46, 64].map((r, i) => (
              <path
                key={`l${i}`}
                d={`M ${62 - r * 0.65} ${168 - r * 0.65} A ${r} ${r} 0 0 1 ${62 + r * 0.5} ${168 - r * 0.72}`}
                fill="none"
                stroke="#2dd4bf"
                strokeWidth="1.5"
                opacity={0.45 - i * 0.1}
              />
            ))}
            {[28, 46, 64].map((r, i) => (
              <path
                key={`r${i}`}
                d={`M ${138 - r * 0.5} ${168 - r * 0.72} A ${r} ${r} 0 0 1 ${138 + r * 0.65} ${168 - r * 0.65}`}
                fill="none"
                stroke="#f59e0b"
                strokeWidth="1.5"
                opacity={0.45 - i * 0.1}
              />
            ))}
            {/* Left Speaker */}
            <rect x="44" y="160" width="28" height="44" rx="4" fill="#101822" stroke="#2dd4bf" strokeWidth="2" />
            <circle cx="58" cy="172" r="3" fill="#2dd4bf" />
            <circle cx="58" cy="189" r="7" fill="#2dd4bf" />
            {/* Right Speaker */}
            <rect x="128" y="160" width="28" height="44" rx="4" fill="#101822" stroke="#f59e0b" strokeWidth="2" />
            <circle cx="142" cy="172" r="3" fill="#f59e0b" />
            <circle cx="142" cy="189" r="7" fill="#f59e0b" />
          </svg>

          {/* Draggable Listener / Image Dot */}
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none"
            style={{
              left: `${(spa.imageX + 1) * 50}%`,
              top: `${(1 - spa.imageY) * 65 + 12}%`,
            }}
          >
            <div className="w-8 h-8 rounded-full bg-amber-400/20 flex items-center justify-center">
              <div className="w-4 h-4 rounded-full bg-amber-400 shadow-[0_0_14px_rgba(244,180,74,0.8)] border border-amber-100" />
            </div>
          </div>
        </div>
      </div>

      {/* L VOL */}
      <div className="hw-panel relative rounded-xl p-4 short:p-2 flex flex-col items-center justify-between">
        <ScrewCorners />
        <div className="font-display font-bold text-xs short:text-[10px] tracking-wider text-cyan-300">
          L VOL
        </div>
        <RotaryKnob
          value={spa.lVolDb}
          min={-24}
          max={12}
          step={0.5}
          defaultValue={0}
          size={122}
          shortSize={68}
          color="cyan"
          label="Spatial Left Volume"
          disabled={locked}
          onChange={(lVolDb) => onUpdateSpa({ lVolDb })}
        />
        <div className="text-center">
          <div className="font-mono-tech text-sm short:text-xs font-bold text-slate-100">{spa.lVolDb <= -24 ? 'MUTE' : `${formatDb(spa.lVolDb)} dB`}</div>
          <div className="text-[11px] short:text-[9px] text-slate-400 mt-1 short:mt-0">ช่องซ้าย</div>
        </div>
        <button
          type="button"
          onClick={() => onToggleTestSignal('LEFT')}
          aria-pressed={activeTestSignal === 'LEFT'}
          className={`hw-btn w-full h-10 short:h-7 rounded-lg flex items-center justify-center gap-2 text-xs short:text-[10px] font-display font-bold cursor-pointer ${
            activeTestSignal === 'LEFT' ? 'hw-btn-active-cyan text-cyan-200' : 'text-slate-100'
          }`}
        >
          <LedDot on={activeTestSignal === 'LEFT'} color="cyan" />
          <span>TEST L</span>
        </button>
      </div>

      {/* R VOL */}
      <div className="hw-panel relative rounded-xl p-4 short:p-2 flex flex-col items-center justify-between">
        <ScrewCorners />
        <div className="font-display font-bold text-xs short:text-[10px] tracking-wider text-cyan-300">
          R VOL
        </div>
        <RotaryKnob
          value={spa.rVolDb}
          min={-24}
          max={12}
          step={0.5}
          defaultValue={0}
          size={122}
          shortSize={68}
          color="amber"
          label="Spatial Right Volume"
          disabled={locked}
          onChange={(rVolDb) => onUpdateSpa({ rVolDb })}
        />
        <div className="text-center">
          <div className="font-mono-tech text-sm short:text-xs font-bold text-slate-100">{spa.rVolDb <= -24 ? 'MUTE' : `${formatDb(spa.rVolDb)} dB`}</div>
          <div className="text-[11px] short:text-[9px] text-slate-400 mt-1 short:mt-0">ช่องขวา</div>
        </div>
        <button
          type="button"
          onClick={() => onToggleTestSignal('RIGHT')}
          aria-pressed={activeTestSignal === 'RIGHT'}
          className={`hw-btn w-full h-10 short:h-7 rounded-lg flex items-center justify-center gap-2 text-xs short:text-[10px] font-display font-bold cursor-pointer ${
            activeTestSignal === 'RIGHT' ? 'hw-btn-active-amber text-amber-200' : 'text-slate-100'
          }`}
        >
          <LedDot on={activeTestSignal === 'RIGHT'} color="amber" />
          <span>TEST R</span>
        </button>
      </div>
    </div>
  );
}
