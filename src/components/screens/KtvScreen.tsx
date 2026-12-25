import React from 'react';
import { Mic, Pause, Play, SkipBack, SkipForward } from 'lucide-react';
import { KtvMode, KtvState, MeterSnapshot } from '../../types/dsp';
import { LedDot, RotaryKnob, ScrewCorners } from '../HardwareControls';

interface KtvScreenProps {
  ktv: KtvState;
  meters: MeterSnapshot;
  micError: string | null;
  isPlaying: boolean;
  onUpdateKtv: (patch: Partial<KtvState>) => void;
  onSelectMode: (mode: KtvMode) => void;
  onToggleMic: () => void;
  onPrev: () => void;
  onPlayPause: () => void;
  onNext: () => void;
}

const KTV_MODES: Array<{ id: KtvMode; label: string }> = [
  { id: 'NATURAL', label: 'ธรรมชาติ' },
  { id: 'KARAOKE', label: 'คาราโอเกะ' },
  { id: 'HEAVY_ECHO', label: 'เอคโค่จัด' },
  { id: 'HALL', label: 'ห้องโถง' },
  { id: 'LIVE', label: 'เสียงสด' },
];

export function KtvScreen({
  ktv,
  meters,
  micError,
  isPlaying,
  onUpdateKtv,
  onSelectMode,
  onToggleMic,
  onPrev,
  onPlayPause,
  onNext,
}: KtvScreenProps) {
  const micNorm = Math.max(0, Math.min(1, (meters.micDb + 60) / 60));
  const segs = 28;
  const lit = Math.round(micNorm * segs);

  return (
    <div className="h-full p-2 short:p-1.5 grid grid-cols-1 lg:grid-cols-12 short:grid-cols-12 gap-2 short:gap-1.5 min-h-0 overflow-y-auto hw-scroll">
      {/* Left Mic Control Panel */}
      <div className="lg:col-span-4 short:col-span-4 flex flex-col gap-2 short:gap-1.5 justify-between">
        <button
          type="button"
          onClick={onToggleMic}
          aria-pressed={ktv.micOn}
          className={`hw-btn rounded-xl h-16 short:h-11 px-4 short:px-3 flex items-center justify-center gap-3 short:gap-2 text-base short:text-sm font-bold cursor-pointer ${
            ktv.micOn ? 'hw-btn-active-cyan text-cyan-200' : 'text-slate-100'
          }`}
        >
          <LedDot on={ktv.micOn} color="cyan" />
          <Mic className="w-5 h-5 short:w-4 short:h-4" />
          <span>{ktv.micOn ? 'กำลังเปิดไมค์' : 'เปิดไมค์'}</span>
        </button>

        {/* Horizontal Mic Level Bar */}
        <div className="hw-panel-deep rounded-lg p-2 short:p-1.5 flex items-center gap-[3px]">
          {Array.from({ length: segs }).map((_, i) => (
            <div
              key={i}
              className="flex-1 h-5 short:h-3.5 rounded-[2px]"
              style={{
                backgroundColor:
                  i < lit ? (i > 22 ? '#ef4444' : i > 16 ? '#f59e0b' : '#4ade80') : '#161c24',
                border: '1px solid #0b0f14',
              }}
            />
          ))}
        </div>

        {micError && (
          <div className="rounded-lg bg-rose-950/60 border border-rose-500/40 px-3 py-2 short:py-1 text-xs short:text-[10px] text-rose-200">
            {micError}
          </div>
        )}

        <p className="text-xs short:text-[10px] text-slate-300 leading-relaxed short:leading-snug px-1">
          เปิดเพลงจากแอพไหนหรือเพลย์ลิสต์ในเครื่อง แล้วเปิดไมค์ที่นี่ · ใช้สายเสียบดีที่สุด บลูทูธจะได้ยินเสียงตัวเองช้า
        </p>

        {/* Transport buttons */}
        <div className="grid grid-cols-3 gap-2 short:gap-1.5 mt-1 short:mt-0">
          <button type="button" aria-label="เพลงก่อนหน้า" onClick={onPrev} className="hw-btn rounded-lg h-11 short:h-8 flex items-center justify-center text-slate-100 cursor-pointer">
            <SkipBack className="w-4 h-4 fill-current" />
          </button>
          <button type="button" aria-label={isPlaying ? 'หยุดชั่วคราว' : 'เล่นเพลง'} onClick={onPlayPause} className={`hw-btn rounded-lg h-11 short:h-8 flex items-center justify-center cursor-pointer ${isPlaying ? 'hw-btn-active-cyan text-cyan-200' : 'text-slate-100'}`}>
            {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current" />}
          </button>
          <button type="button" aria-label="เพลงถัดไป" onClick={onNext} className="hw-btn rounded-lg h-11 short:h-8 flex items-center justify-center text-slate-100 cursor-pointer">
            <SkipForward className="w-4 h-4 fill-current" />
          </button>
        </div>
      </div>

      {/* Right Mode Bar & 5-Knob Reverb/Echo Deck */}
      <div className="lg:col-span-8 short:col-span-8 flex flex-col gap-2 short:gap-1.5 min-h-0">
        {/* Mode pills */}
        <div className="grid grid-cols-5 gap-1.5 short:gap-1 shrink-0">
          {KTV_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onSelectMode(m.id)}
              aria-pressed={ktv.mode === m.id}
              className={`hw-btn rounded-lg h-11 short:h-7 text-xs short:text-[10px] font-bold cursor-pointer whitespace-nowrap px-2 short:px-1 ${
                ktv.mode === m.id ? 'hw-btn-active-amber text-amber-200' : 'text-slate-200'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {/* Knobs Deck */}
        <div className="hw-panel relative rounded-xl p-4 short:p-2 flex-1 flex flex-col justify-between gap-4 short:gap-1.5 min-h-0">
          <ScrewCorners />
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 short:gap-1 items-center my-auto">
            <div className="flex flex-col items-center gap-2 short:gap-0.5">
              <span className="font-display font-bold text-xs short:text-[9.5px] text-slate-200">MIC</span>
              <RotaryKnob value={ktv.micLevelPct} min={0} max={200} step={1} size={102} shortSize={52} color="pink" label="KTV Mic Gain" onChange={(micLevelPct) => onUpdateKtv({ micLevelPct })} />
              <span className="font-mono-tech text-xs short:text-[10px] font-bold text-slate-100">{Math.round(ktv.micLevelPct)}%</span>
            </div>
            <div className="flex flex-col items-center gap-2 short:gap-0.5">
              <span className="font-display font-bold text-xs short:text-[9.5px] text-slate-200">ECHO</span>
              <RotaryKnob value={ktv.echoPct} min={0} max={100} step={1} size={102} shortSize={52} color="amber" label="KTV Echo Mix" onChange={(echoPct) => onUpdateKtv({ echoPct })} />
              <span className="font-mono-tech text-xs short:text-[10px] font-bold text-slate-100">{Math.round(ktv.echoPct)}%</span>
            </div>
            <div className="flex flex-col items-center gap-2 short:gap-0.5">
              <span className="font-display font-bold text-xs short:text-[9.5px] text-slate-200">TIME</span>
              <RotaryKnob value={ktv.timeMs} min={40} max={600} step={5} size={102} shortSize={52} color="cyan" label="KTV Echo Time" onChange={(timeMs) => onUpdateKtv({ timeMs })} />
              <span className="font-mono-tech text-xs short:text-[10px] font-bold text-slate-100">{Math.round(ktv.timeMs)} ms</span>
            </div>
            <div className="flex flex-col items-center gap-2 short:gap-0.5">
              <span className="font-display font-bold text-xs short:text-[9.5px] text-slate-200">REPEAT</span>
              <RotaryKnob value={ktv.repeatPct} min={0} max={90} step={1} size={102} shortSize={52} color="blue" label="KTV Echo Repeat" onChange={(repeatPct) => onUpdateKtv({ repeatPct })} />
              <span className="font-mono-tech text-xs short:text-[10px] font-bold text-slate-100">{Math.round(ktv.repeatPct)}%</span>
            </div>
            <div className="flex flex-col items-center gap-2 short:gap-0.5 col-span-2 sm:col-span-1">
              <span className="font-display font-bold text-xs short:text-[9.5px] text-slate-200">REVERB</span>
              <RotaryKnob value={ktv.reverbPct} min={0} max={100} step={1} size={102} shortSize={52} color="purple" label="KTV Reverb" onChange={(reverbPct) => onUpdateKtv({ reverbPct })} />
              <span className="font-mono-tech text-xs short:text-[10px] font-bold text-slate-100">{Math.round(ktv.reverbPct)}%</span>
            </div>
          </div>

          {/* Bottom Toggles */}
          <div className="flex flex-col gap-2 short:gap-1">
            <button
              type="button"
              aria-pressed={ktv.lowCutOn}
              onClick={() => onUpdateKtv({ lowCutOn: !ktv.lowCutOn })}
              className={`hw-btn rounded-lg h-11 short:h-7 px-4 short:px-2 flex items-center gap-3 short:gap-2 text-xs short:text-[10px] font-bold cursor-pointer ${
                ktv.lowCutOn ? 'hw-btn-active-green text-emerald-200' : 'text-slate-300'
              }`}
            >
              <LedDot on={ktv.lowCutOn} color="green" />
              <span className="flex-1 text-center">ตัดเสียงตุบ (LOW CUT)</span>
            </button>

            <div className="flex items-center gap-3 short:gap-2">
              <button
                type="button"
                aria-pressed={ktv.antiFeedbackOn}
                onClick={() => onUpdateKtv({ antiFeedbackOn: !ktv.antiFeedbackOn })}
                className={`hw-btn rounded-lg h-11 short:h-7 px-4 short:px-2 flex-1 flex items-center gap-3 short:gap-2 text-xs short:text-[10px] font-bold cursor-pointer ${
                  ktv.antiFeedbackOn ? 'hw-btn-active-cyan text-cyan-200' : 'text-slate-300'
                }`}
              >
                <LedDot on={ktv.antiFeedbackOn} color="cyan" />
                <span className="flex-1 text-center">กันไมค์หอนอัตโนมัติ</span>
              </button>
              <span className={`text-xs short:text-[9.5px] font-semibold whitespace-nowrap ${meters.feedbackDetected ? 'text-rose-400' : 'text-cyan-300'}`}>
                {meters.feedbackDetected ? 'ตรวจพบเสียงหอน! กำลังตัด' : 'คอยฟังเสียงหอน · ยังไม่พบ'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
