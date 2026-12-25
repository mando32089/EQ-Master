import React from 'react';
import { CarCabin, CarState } from '../../types/dsp';
import { msToCm } from '../../audio/dspMath';
import { LedDot, RotaryKnob, ScrewCorners } from '../HardwareControls';

interface CarScreenProps {
  car: CarState;
  locked: boolean;
  onUpdateCar: (patch: Partial<CarState>) => void;
}

const CABIN_PRESETS: Array<{
  id: CarCabin;
  label: string;
  delays: Pick<CarState, 'delayFL' | 'delayFR' | 'delayRL' | 'delayRR' | 'delaySub'>;
}> = [
  { id: 'SEDAN', label: 'รถเก๋ง (Sedan)', delays: { delayFL: 1.8, delayFR: 0.6, delayRL: 2.4, delayRR: 2.1, delaySub: 0 } },
  { id: 'SUV', label: 'รถ SUV', delays: { delayFL: 2.1, delayFR: 0.7, delayRL: 3.1, delayRR: 2.8, delaySub: 0.4 } },
  { id: 'PICKUP', label: 'กระบะ (Pickup)', delays: { delayFL: 1.6, delayFR: 0.5, delayRL: 1.4, delayRR: 1.1, delaySub: 0 } },
  { id: 'HATCHBACK', label: '5 ประตู', delays: { delayFL: 1.7, delayFR: 0.6, delayRL: 2.2, delayRR: 1.9, delaySub: 0.2 } },
  { id: 'OPEN_CAB', label: 'เครื่องเสียงรถแห่', delays: { delayFL: 0, delayFR: 0, delayRL: 0, delayRR: 0, delaySub: 0 } },
];

export function CarScreen({ car, locked, onUpdateCar }: CarScreenProps) {
  const speakers: Array<{ key: 'delayFL' | 'delayFR' | 'delayRL' | 'delayRR' | 'delaySub'; title: string; sub: string; color: 'cyan' | 'amber' | 'purple' }> = [
    { key: 'delayFL', title: 'หน้าซ้าย (FL)', sub: 'Front Left', color: 'cyan' },
    { key: 'delayFR', title: 'หน้าขวา (FR)', sub: 'Front Right', color: 'amber' },
    { key: 'delayRL', title: 'หลังซ้าย (RL)', sub: 'Rear Left', color: 'cyan' },
    { key: 'delayRR', title: 'หลังขวา (RR)', sub: 'Rear Right', color: 'amber' },
    { key: 'delaySub', title: 'ซับวูฟเฟอร์ (SUB)', sub: 'Subwoofer', color: 'purple' },
  ];

  return (
    <div className="flex flex-col h-full gap-2 short:gap-1 p-2 short:p-1.5 min-h-0 overflow-y-auto hw-scroll">
      {/* Cabin Selector */}
      <div className="flex items-center gap-1.5 overflow-x-auto hw-scroll shrink-0">
        {CABIN_PRESETS.map((c) => (
          <button
            key={c.id}
            type="button"
            disabled={locked}
            aria-pressed={car.cabin === c.id}
            onClick={() => onUpdateCar({ cabin: c.id, ...c.delays })}
            className={`hw-btn flex-1 rounded-lg px-4 h-10 short:h-7 short:px-2 short:text-[10px] flex items-center justify-center gap-2 short:gap-1.5 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 ${
              car.cabin === c.id ? 'hw-btn-active-amber text-amber-200' : 'text-slate-200'
            }`}
          >
            <LedDot on={car.cabin === c.id} color="amber" />
            <span>{c.label}</span>
          </button>
        ))}
      </div>

      {/* Main Car Time Alignment Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-5 short:grid-cols-5 gap-2 short:gap-1.5 flex-1 min-h-0">
        {speakers.map((s) => (
          <div key={s.key} className="hw-panel relative rounded-xl p-4 short:p-2 flex flex-col items-center justify-between gap-2 short:gap-1">
            <ScrewCorners />
            <div className="text-center leading-tight">
              <div className="font-display font-bold text-xs short:text-[10px] text-cyan-300">{s.title}</div>
              <div className="text-[10px] short:text-[8.5px] text-slate-400">{s.sub}</div>
            </div>
            <RotaryKnob
              value={car[s.key]}
              min={0}
              max={15}
              step={0.1}
              defaultValue={0}
              size={104}
              shortSize={64}
              color={s.color}
              label={`${s.title} Delay`}
              disabled={locked}
              onChange={(v) => onUpdateCar({ [s.key]: v })}
            />
            <div className="text-center leading-tight">
              <div className="font-mono-tech text-sm short:text-xs font-bold text-slate-100">
                {car[s.key].toFixed(1)} ms
              </div>
              <div className="font-mono-tech text-[11px] short:text-[9px] text-slate-400">
                ≈ {msToCm(car[s.key])} cm
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Bottom Subwoofer Tuning Strip */}
      <div className="hw-panel rounded-xl p-3 short:px-3 short:py-1.5 grid grid-cols-1 sm:grid-cols-3 short:grid-cols-3 gap-3 short:gap-2 items-center shrink-0">
        <div className="flex items-center justify-between gap-3 short:gap-2">
          <div className="leading-tight">
            <div className="text-xs short:text-[10.5px] font-bold text-slate-100">กลับเฟสซับ (SUB PHASE)</div>
            <div className="text-[11px] short:text-[9px] text-slate-400">เลือก 0° หรือ 180° ให้เบสลงตัว</div>
          </div>
          <button
            type="button"
            disabled={locked}
            onClick={() => onUpdateCar({ subPhaseInverted: !car.subPhaseInverted })}
            className={`hw-btn rounded-lg px-5 h-10 short:h-7 short:px-3 font-mono-tech text-xs short:text-[10.5px] font-bold cursor-pointer ${
              car.subPhaseInverted ? 'hw-btn-active-amber text-amber-200' : 'text-slate-100'
            }`}
          >
            {car.subPhaseInverted ? '180°' : '0°'}
          </button>
        </div>

        <div className="flex items-center gap-3 short:gap-2">
          <div className="text-xs short:text-[10px] font-bold text-slate-200 whitespace-nowrap">
            SUB LEVEL {car.subLevelDb >= 0 ? `+${car.subLevelDb.toFixed(1)}` : car.subLevelDb.toFixed(1)} dB
          </div>
          <input
            type="range"
            min={-12}
            max={12}
            step={0.5}
            disabled={locked}
            value={car.subLevelDb}
            aria-label="ระดับซับวูฟเฟอร์"
            onChange={(e) => onUpdateCar({ subLevelDb: Number(e.target.value) })}
            className="hw-slider hw-slider-amber flex-1 disabled:opacity-45"
            style={{ ['--pct' as string]: `${((car.subLevelDb + 12) / 24) * 100}%` }}
          />
        </div>

        <div className="flex items-center gap-3 short:gap-2">
          <div className="text-xs short:text-[10px] font-bold text-slate-200 whitespace-nowrap">
            SUB LPF {car.subLpfHz} Hz
          </div>
          <input
            type="range"
            min={40}
            max={160}
            step={5}
            disabled={locked}
            value={car.subLpfHz}
            aria-label="ความถี่ตัดซับ"
            onChange={(e) => onUpdateCar({ subLpfHz: Number(e.target.value) })}
            className="hw-slider hw-slider-purple flex-1 disabled:opacity-45"
            style={{ ['--pct' as string]: `${((car.subLpfHz - 40) / 120) * 100}%` }}
          />
        </div>
      </div>
    </div>
  );
}
