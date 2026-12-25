import React from 'react';
import { PartyState } from '../../types/dsp';
import { LedDot, RotaryKnob, ScrewCorners } from '../HardwareControls';

interface PartyScreenProps {
  party: PartyState;
  locked: boolean;
  onUpdateParty: (patch: Partial<PartyState>) => void;
  onClearParty: () => void;
  onOpenFullscreen: () => void;
}

export function PartyScreen({
  party,
  locked,
  onUpdateParty,
  onClearParty,
  onOpenFullscreen,
}: PartyScreenProps) {
  const filterLabel =
    Math.abs(party.djFilter) < 0.04
      ? 'ปิด'
      : party.djFilter < 0
        ? `ทุ้มอู้ ${Math.round(Math.abs(party.djFilter) * 100)}%`
        : `เสียงบาง ${Math.round(party.djFilter * 100)}%`;

  const rows: Array<{
    killLabel: string;
    killKey: 'killBass' | 'killMid' | 'killHigh';
    soloKey: 'soloBass' | 'soloMid' | 'soloHigh';
  }> = [
    { killLabel: 'ตัดเบส', killKey: 'killBass', soloKey: 'soloBass' },
    { killLabel: 'ตัดกลาง (เสียงร้อง)', killKey: 'killMid', soloKey: 'soloMid' },
    { killLabel: 'ตัดแหลม', killKey: 'killHigh', soloKey: 'soloHigh' },
  ];

  return (
    <div className="flex flex-col h-full gap-2 short:gap-1 p-2 short:p-1.5 min-h-0 overflow-y-auto hw-scroll">
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 short:grid-cols-12 gap-2 short:gap-1.5 min-h-0">
        {/* Left Kill / Solo pairs */}
        <div className="lg:col-span-4 short:col-span-4 flex flex-col gap-2 short:gap-1.5 min-h-0">
          {rows.map((r) => (
            <div key={r.killKey} className="flex-1 grid grid-cols-3 gap-2 short:gap-1.5 min-h-[76px] short:min-h-0">
              <button
                type="button"
                disabled={locked}
                aria-pressed={party[r.killKey]}
                onClick={() => onUpdateParty({ [r.killKey]: !party[r.killKey] })}
                className={`hw-btn col-span-2 rounded-xl px-4 short:px-2 flex items-center gap-3 short:gap-1.5 text-sm sm:text-base short:text-xs font-bold cursor-pointer ${
                  party[r.killKey] ? 'hw-btn-active-red text-rose-200' : 'text-slate-100'
                }`}
              >
                <LedDot on={party[r.killKey]} color="red" />
                <span className="flex-1 text-center leading-tight">{r.killLabel}</span>
              </button>
              <button
                type="button"
                disabled={locked}
                aria-pressed={party[r.soloKey]}
                onClick={() => onUpdateParty({ [r.soloKey]: !party[r.soloKey] })}
                className={`hw-btn rounded-xl px-2 short:px-1 flex items-center justify-center gap-1.5 short:gap-1 text-xs short:text-[10px] font-bold cursor-pointer ${
                  party[r.soloKey] ? 'hw-btn-active-cyan text-cyan-200' : 'text-slate-100'
                }`}
              >
                <LedDot on={party[r.soloKey]} color="cyan" />
                <span>ฟังเฉพาะ</span>
              </button>
            </div>
          ))}
        </div>

        {/* Center DJ Filter Knob */}
        <div className="lg:col-span-4 short:col-span-4 hw-panel relative rounded-xl p-4 short:p-2 flex flex-col items-center justify-between gap-2 short:gap-1 min-h-0">
          <ScrewCorners />
          <div className="font-display font-bold text-xs short:text-[10px] tracking-wider text-slate-200">
            DJ FILTER
          </div>
          <RotaryKnob
            value={party.djFilter}
            min={-1}
            max={1}
            step={0.02}
            defaultValue={0}
            bipolar
            size={158}
            shortSize={88}
            color="amber"
            label="Party DJ Filter"
            disabled={locked}
            onChange={(djFilter) => onUpdateParty({ djFilter })}
          />
          <div className="text-center leading-tight">
            <div className="text-sm short:text-xs font-bold text-slate-100">{filterLabel}</div>
            <div className="text-[11px] short:text-[9px] text-slate-400 mt-0.5 short:mt-0">
              ◄ ทุ้มอู้ · เสียงบาง ►
            </div>
          </div>
          <button
            type="button"
            disabled={locked}
            onClick={() => onUpdateParty({ djFilter: 0 })}
            className="hw-btn w-full h-11 short:h-7 rounded-lg text-xs short:text-[10px] font-bold text-slate-100 cursor-pointer"
          >
            กลับกลาง
          </button>
        </div>

        {/* Right 8D & Strobe Flash */}
        <div className="lg:col-span-4 short:col-span-4 flex flex-col gap-2 short:gap-1.5 min-h-0">
          <div className="hw-panel rounded-xl p-3 short:p-2 flex-1 flex flex-col justify-between gap-3 short:gap-1 min-h-0">
            <button
              type="button"
              disabled={locked}
              aria-pressed={party.mode8dOn}
              onClick={() => onUpdateParty({ mode8dOn: !party.mode8dOn })}
              className={`hw-btn rounded-xl flex-1 min-h-[60px] short:min-h-[34px] px-4 short:px-2 flex items-center gap-3 short:gap-1.5 text-sm short:text-xs font-bold cursor-pointer ${
                party.mode8dOn ? 'hw-btn-active-purple text-purple-200' : 'text-slate-100'
              }`}
            >
              <LedDot on={party.mode8dOn} color="purple" />
              <span className="flex-1 text-center">🎧 8D วนซ้าย ⇄ ขวา</span>
            </button>
            <div className="flex flex-col gap-1 short:gap-0">
              <div className="text-right font-mono-tech text-[11px] short:text-[9.5px] text-slate-300">
                รอบละ {party.mode8dSeconds} วิ
              </div>
              <input
                type="range"
                min={2}
                max={16}
                step={1}
                disabled={locked}
                value={party.mode8dSeconds}
                aria-label="ความเร็ว 8D"
                onChange={(e) => onUpdateParty({ mode8dSeconds: Number(e.target.value) })}
                className="hw-slider hw-slider-purple w-full disabled:opacity-45"
                style={{ ['--pct' as string]: `${((party.mode8dSeconds - 2) / 14) * 100}%` }}
              />
            </div>
          </div>

          <div className="hw-panel rounded-xl p-3 short:p-2 flex-1 flex flex-col justify-between gap-3 short:gap-1 min-h-0">
            <button
              type="button"
              disabled={locked}
              aria-pressed={party.flashOn}
              onClick={() => onUpdateParty({ flashOn: !party.flashOn })}
              className={`hw-btn rounded-xl flex-1 min-h-[60px] short:min-h-[34px] px-4 short:px-2 flex items-center gap-3 short:gap-1.5 text-sm short:text-xs font-bold cursor-pointer ${
                party.flashOn ? 'hw-btn-active-amber text-amber-200' : 'text-slate-100'
              }`}
            >
              <LedDot on={party.flashOn} color="amber" />
              <span className="flex-1 text-center">🔦 ไฟแฟลชตามเบส</span>
            </button>
            <div className="flex flex-col gap-1 short:gap-0">
              <div className="font-mono-tech text-[11px] short:text-[9.5px] text-slate-300">
                ความไว {party.flashSensitivity}%
              </div>
              <input
                type="range"
                min={10}
                max={100}
                step={1}
                disabled={locked}
                value={party.flashSensitivity}
                aria-label="ความไวไฟแฟลช"
                onChange={(e) => onUpdateParty({ flashSensitivity: Number(e.target.value) })}
                className="hw-slider hw-slider-amber w-full disabled:opacity-45"
                style={{ ['--pct' as string]: `${((party.flashSensitivity - 10) / 90) * 100}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Action Bar */}
      <div className="flex items-center gap-2 short:gap-1.5 shrink-0">
        <div className="hw-panel-deep rounded-lg h-11 short:h-8 flex-1 px-4 short:px-2 flex items-center justify-center text-xs short:text-[10px] text-slate-300 truncate">
          เปิดเพลงจากแอพไหนหรือเพลย์ลิสต์ในเครื่องก็ใช้ลูกเล่นปาร์ตี้ได้ทันที
        </div>
        <button
          type="button"
          onClick={onOpenFullscreen}
          className="hw-btn rounded-lg h-11 short:h-8 px-5 short:px-3 text-xs short:text-[10.5px] font-bold text-slate-100 cursor-pointer whitespace-nowrap"
        >
          🌈 เต็มจอ
        </button>
        <button
          type="button"
          onClick={onClearParty}
          className="hw-btn rounded-lg h-11 short:h-8 px-5 short:px-3 text-xs short:text-[10.5px] font-bold text-rose-200 cursor-pointer whitespace-nowrap"
        >
          ล้างลูกเล่น
        </button>
      </div>
    </div>
  );
}
