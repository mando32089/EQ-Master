import React from 'react';
import { Pause, Play, Square } from 'lucide-react';
import { DspProfile, OutputDeviceId, TabId, TestSignalType } from '../../types/dsp';
import { formatDb } from '../../audio/dspMath';

interface SigScreenProps {
  profile: DspProfile;
  outputDevice: OutputDeviceId;
  activeTestSignal: TestSignalType | null;
  currentTrackTitle: string;
  isPlaying: boolean;
  onToggleTestSignal: (sig: TestSignalType) => void;
  onNavigateTab: (tab: TabId) => void;
  onOpenOutputModal: () => void;
  onOpenSong: () => void;
  onPlayPause: () => void;
  onStop: () => void;
}

const OUTPUT_TH: Record<OutputDeviceId, string> = {
  PHONE_SPEAKER: 'ลำโพงเครื่อง',
  BLUETOOTH: 'บลูทูธ (Bluetooth)',
  USB_DAC: 'USB DAC',
  CAR_AUX: 'รถยนต์ / AUX',
  HEADPHONES: 'หูฟังมีสาย',
};

const TEST_BUTTONS: Array<{ id: TestSignalType; label: string }> = [
  { id: 'LEFT', label: 'LEFT' },
  { id: 'RIGHT', label: 'RIGHT' },
  { id: 'PINK', label: 'PINK' },
  { id: 'WHITE', label: 'WHITE' },
  { id: 'SWEEP', label: 'SWEEP' },
  { id: '60HZ', label: '60 Hz' },
  { id: '1KHZ', label: '1 kHz' },
  { id: '10KHZ', label: '10 kHz' },
];

export function SigScreen({
  profile,
  outputDevice,
  activeTestSignal,
  currentTrackTitle,
  isPlaying,
  onToggleTestSignal,
  onNavigateTab,
  onOpenOutputModal,
  onOpenSong,
  onPlayPause,
  onStop,
}: SigScreenProps) {
  const row1: Array<{ title: string; value: string; tab: TabId }> = [
    { title: 'SOURCE', value: isPlaying ? 'PLAYER' : 'APPS', tab: 'SONG' },
    { title: 'PREAMP', value: `${formatDb(profile.mix.preampDb, 0)} dB`, tab: 'MIX' },
    { title: 'GRAPHIC', value: profile.eq.enabled ? `${profile.eq.activeBandCount} BAND` : 'BYPASS', tab: 'EQ' },
    { title: 'PARAM', value: profile.paramOn ? `${profile.paramPoints.length} PT` : 'OFF', tab: 'PAR' },
    {
      title: 'TONE / BASS',
      value: Math.abs(profile.fx.toneVal) < 0.25 ? 'FLAT' : profile.fx.toneVal > 0 ? 'BRIGHT' : 'WARM',
      tab: 'FX',
    },
    {
      title: 'XOVER',
      value: profile.xov.highPassOn || profile.xov.lowPassOn ? 'FILTER' : 'OPEN',
      tab: 'XOV',
    },
  ];

  // Displayed right-to-left snaking visually under row 1
  const row2: Array<{ title: string; value: string; tab: TabId }> = [
    { title: 'OUTPUT', value: outputDevice.replace('_', ' '), tab: 'ADV' },
    { title: 'FX', value: 'BASS·3D·LOUD', tab: 'FX' },
    { title: 'LIMITER', value: profile.dyn.limiterOn ? `${profile.dyn.limiterCeilingDb.toFixed(0)} dB` : 'OFF', tab: 'DYN' },
    { title: 'COMP', value: profile.dyn.compOn ? '3 BAND' : 'OFF', tab: 'DYN' },
    { title: 'GATE', value: profile.dyn.gateOn ? `${profile.dyn.gateThresh} dB` : 'OFF', tab: 'DYN' },
  ];

  return (
    <div className="flex flex-col h-full gap-2 short:gap-1 p-2 short:p-1.5 min-h-0 overflow-y-auto hw-scroll">
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 short:grid-cols-12 gap-3 short:gap-2 min-h-0">
        {/* Left Signal Chain Diagram */}
        <div className="lg:col-span-8 short:col-span-8 flex flex-col gap-2 short:gap-1 min-h-0">
          <div className="text-sm short:text-xs font-bold text-amber-400 px-1 shrink-0">
            เสียงออกที่: {OUTPUT_TH[outputDevice]}
          </div>

          <div className="hw-panel-deep rounded-xl p-4 sm:p-6 short:p-2 flex-1 flex flex-col justify-center gap-5 short:gap-3 relative min-h-0">
            {/* Row 1 */}
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5 short:gap-1.5 relative">
              {row1.map((b, i) => (
                <button
                  key={b.title}
                  type="button"
                  onClick={() => onNavigateTab(b.tab)}
                  className="hw-btn relative rounded-lg h-36 sm:h-44 short:h-20 px-2 short:px-1 flex flex-col items-center justify-center gap-1.5 short:gap-0.5 cursor-pointer hover:border-cyan-400"
                >
                  <span className="font-display font-bold text-xs short:text-[10px] text-slate-100 leading-tight text-center">{b.title}</span>
                  <span className="font-mono-tech text-[11px] short:text-[9px] text-slate-400">{b.value}</span>
                  {i < row1.length - 1 && (
                    <span className="hidden sm:block absolute -right-2.5 short:-right-1.5 top-1/2 w-2.5 short:w-1.5 h-[2px] bg-slate-500" aria-hidden="true" />
                  )}
                </button>
              ))}
            </div>

            {/* Connector from XOVER down to GATE */}
            <div className="hidden sm:flex justify-end pr-[8.2%] -my-5 short:-my-3" aria-hidden="true">
              <div className="w-[2px] h-5 short:h-3 bg-slate-500" />
            </div>

            {/* Row 2 (right-aligned snake) */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 short:gap-1.5 sm:pl-[16.6%] relative">
              {row2.map((b, i) => (
                <button
                  key={b.title}
                  type="button"
                  onClick={() => onNavigateTab(b.tab)}
                  className="hw-btn relative rounded-lg h-36 sm:h-44 short:h-20 px-2 short:px-1 flex flex-col items-center justify-center gap-1.5 short:gap-0.5 cursor-pointer hover:border-cyan-400"
                >
                  <span className="font-display font-bold text-xs short:text-[10px] text-slate-100 leading-tight text-center">{b.title}</span>
                  <span className="font-mono-tech text-[11px] short:text-[9px] text-slate-400 text-center">{b.value}</span>
                  {i < row2.length - 1 && (
                    <span className="hidden sm:block absolute -right-2.5 short:-right-1.5 top-1/2 w-2.5 short:w-1.5 h-[2px] bg-slate-500" aria-hidden="true" />
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Test Generator & Quick Player */}
        <div className="lg:col-span-4 short:col-span-4 flex flex-col gap-3 short:gap-1.5 justify-between min-h-0">
          {/* Test Signals */}
          <div className="hw-panel rounded-xl p-3 short:p-2 flex flex-col gap-2 short:gap-1">
            <div className="text-xs short:text-[10px] font-bold text-cyan-300">
              เสียงทดสอบ (เช็กสาย / ลำโพง)
            </div>
            <div className="grid grid-cols-4 gap-1.5 short:gap-1">
              {TEST_BUTTONS.map((btn) => {
                const active = activeTestSignal === btn.id;
                return (
                  <button
                    key={btn.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onToggleTestSignal(btn.id)}
                    className={`hw-btn rounded-lg h-11 short:h-7 text-xs short:text-[9.5px] font-display font-bold cursor-pointer ${
                      active ? 'hw-btn-active-cyan text-cyan-200' : 'text-slate-100'
                    }`}
                  >
                    {btn.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quick Player */}
          <div className="hw-panel rounded-xl p-3 short:p-2 flex flex-col gap-2 short:gap-1">
            <div className="text-xs short:text-[10px] font-bold text-cyan-300 truncate">
              เครื่องเล่น · {currentTrackTitle || 'ยังไม่ได้เลือกเพลง'}
            </div>
            <div className="grid grid-cols-3 gap-1.5 short:gap-1">
              <button type="button" onClick={onOpenSong} className="hw-btn rounded-lg h-11 short:h-7 text-xs short:text-[10px] font-bold text-slate-100 cursor-pointer">
                เลือกเพลง
              </button>
              <button
                type="button"
                aria-label={isPlaying ? 'หยุดชั่วคราว' : 'เล่นเพลง'}
                onClick={onPlayPause}
                className={`hw-btn rounded-lg h-11 short:h-7 flex items-center justify-center cursor-pointer ${
                  isPlaying ? 'hw-btn-active-cyan text-cyan-200' : 'text-slate-100'
                }`}
              >
                {isPlaying ? <Pause className="w-4 h-4 short:w-3.5 short:h-3.5 fill-current" /> : <Play className="w-4 h-4 short:w-3.5 short:h-3.5 fill-current" />}
              </button>
              <button
                type="button"
                aria-label="หยุดเพลง"
                onClick={onStop}
                className="hw-btn rounded-lg h-11 short:h-7 flex items-center justify-center text-slate-100 cursor-pointer"
              >
                <Square className="w-3.5 h-3.5 short:w-3 short:h-3 fill-current" />
              </button>
            </div>
          </div>

          {/* Output & Sound Settings */}
          <div className="grid grid-cols-2 gap-2 short:gap-1.5">
            <button type="button" onClick={onOpenOutputModal} className="hw-btn rounded-lg h-11 short:h-7 text-xs short:text-[10px] font-display font-bold text-slate-100 cursor-pointer">
              BLUETOOTH...
            </button>
            <button type="button" onClick={() => onNavigateTab('ADV')} className="hw-btn rounded-lg h-11 short:h-7 text-xs short:text-[10px] font-bold text-slate-100 cursor-pointer">
              ตั้งค่าเสียง...
            </button>
          </div>
        </div>
      </div>

      {/* Diagnostic Line */}
      <div className="font-mono-tech text-[11px] short:text-[9px] text-slate-300 px-1 shrink-0 truncate">
        SESSION 0 (ALL AUDIO) · CONTROL OK · DSP 128 BANDS L/R · {profile.dyn.compOn ? 'MBC ON' : 'MBC OFF'} · {profile.dyn.limiterOn ? 'LIMITER ON' : 'LIMITER OFF'} · FRAME 40 ms
      </div>
    </div>
  );
}
