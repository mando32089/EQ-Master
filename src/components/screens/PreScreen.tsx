import React from 'react';
import { Trash2 } from 'lucide-react';
import { DspProfile, PresetRecord } from '../../types/dsp';
import { LedDot } from '../HardwareControls';

interface PreScreenProps {
  presets: PresetRecord[];
  activePresetId: string;
  slotA: DspProfile | null;
  slotB: DspProfile | null;
  quickSlots: Array<DspProfile | null>;
  isAuditioningDry: boolean;
  onSelectPreset: (id: string) => void;
  onDeleteUserPreset: (id: string) => void;
  onOpenSaveModal: () => void;
  onOpenShareModal: () => void;
  onStoreSlotA: () => void;
  onRecallSlotA: () => void;
  onStoreSlotB: () => void;
  onRecallSlotB: () => void;
  onStoreQuickSlot: (idx: number) => void;
  onRecallQuickSlot: (idx: number) => void;
  onAuditionDryChange: (dry: boolean) => void;
}

function MiniCurve({ bands, active }: { bands: number[]; active: boolean }) {
  const w = 180;
  const h = 44;
  const d = bands
    .map((v, i) => {
      const x = (i / Math.max(1, bands.length - 1)) * w;
      const y = h / 2 - (v / 12) * (h * 0.42);
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-11 short:h-7 mt-auto">
      <line x1="0" y1={h / 2} x2={w} y2={h / 2} stroke="#1f2a38" strokeWidth="1" />
      <path d={d} fill="none" stroke={active ? '#53d8d1' : '#f4b44a'} strokeWidth="2.2" />
    </svg>
  );
}

export function PreScreen({
  presets,
  activePresetId,
  slotA,
  slotB,
  quickSlots,
  isAuditioningDry,
  onSelectPreset,
  onDeleteUserPreset,
  onOpenSaveModal,
  onOpenShareModal,
  onStoreSlotA,
  onRecallSlotA,
  onStoreSlotB,
  onRecallSlotB,
  onStoreQuickSlot,
  onRecallQuickSlot,
  onAuditionDryChange,
}: PreScreenProps) {
  return (
    <div className="flex flex-col h-full gap-2 short:gap-1 p-2 short:p-1.5 min-h-0">
      {/* Row 1: Save / A-B Compare / Audition Dry / Backup Share */}
      <div className="flex items-center gap-1.5 overflow-x-auto hw-scroll pb-0.5 shrink-0">
        <button
          type="button"
          onClick={onOpenSaveModal}
          className="hw-btn rounded-lg px-4 h-10 short:h-7 short:px-2.5 short:text-[10.5px] text-xs font-bold text-slate-100 cursor-pointer whitespace-nowrap shrink-0 flex-1"
        >
          + บันทึกพรีเซ็ต
        </button>
        <button
          type="button"
          onClick={onStoreSlotA}
          className="hw-btn rounded-lg px-3.5 h-10 short:h-7 short:px-2.5 short:text-[10.5px] text-xs font-bold text-slate-100 cursor-pointer whitespace-nowrap shrink-0"
        >
          เก็บลง A
        </button>
        <button
          type="button"
          onClick={onRecallSlotA}
          disabled={!slotA}
          className={`hw-btn rounded-lg px-4 h-10 short:h-7 short:px-2.5 short:text-[10.5px] flex items-center gap-2 text-xs font-display font-bold cursor-pointer disabled:opacity-45 shrink-0 ${
            slotA ? 'text-cyan-200' : 'text-slate-400'
          }`}
        >
          <LedDot on={!!slotA} color="cyan" />
          <span>A</span>
        </button>
        <button
          type="button"
          onClick={onStoreSlotB}
          className="hw-btn rounded-lg px-3.5 h-10 short:h-7 short:px-2.5 short:text-[10.5px] text-xs font-bold text-slate-100 cursor-pointer whitespace-nowrap shrink-0"
        >
          เก็บลง B
        </button>
        <button
          type="button"
          onClick={onRecallSlotB}
          disabled={!slotB}
          className={`hw-btn rounded-lg px-4 h-10 short:h-7 short:px-2.5 short:text-[10.5px] flex items-center gap-2 text-xs font-display font-bold cursor-pointer disabled:opacity-45 shrink-0 ${
            slotB ? 'text-amber-200' : 'text-slate-400'
          }`}
        >
          <LedDot on={!!slotB} color="amber" />
          <span>B</span>
        </button>
        <button
          type="button"
          onPointerDown={() => onAuditionDryChange(true)}
          onPointerUp={() => onAuditionDryChange(false)}
          onPointerLeave={() => onAuditionDryChange(false)}
          onPointerCancel={() => onAuditionDryChange(false)}
          className={`hw-btn rounded-lg px-4 h-10 short:h-7 short:px-2.5 short:text-[10.5px] flex items-center gap-2 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 flex-1 ${
            isAuditioningDry ? 'hw-btn-active-red text-rose-200' : 'text-slate-100'
          }`}
        >
          <LedDot on={isAuditioningDry} color="red" />
          <span>กดค้าง = ฟังเสียงเดิม</span>
        </button>
        <button
          type="button"
          onClick={onOpenShareModal}
          className="hw-btn rounded-lg px-4 h-10 short:h-7 short:px-2.5 short:text-[10.5px] text-xs font-bold text-slate-100 cursor-pointer whitespace-nowrap shrink-0"
        >
          สำรอง/แชร์ ⇧
        </button>
      </div>

      {/* Row 2: Quick Slots S1..S4 */}
      <div className="flex items-center gap-1.5 shrink-0 overflow-x-auto hw-scroll pb-0.5">
        <span className="hw-panel-deep rounded-lg px-4 h-9 short:h-6.5 short:px-2.5 short:text-[10px] flex items-center justify-center text-xs font-bold text-slate-200 shrink-0 min-w-[100px] short:min-w-[80px]">
          บันทึกลง ▸
        </span>
        {[0, 1, 2, 3].map((idx) => {
          const saved = quickSlots[idx];
          return (
            <div key={idx} className="flex-1 flex gap-1 min-w-0">
              <button
                type="button"
                onClick={() => (saved ? onRecallQuickSlot(idx) : onStoreQuickSlot(idx))}
                onContextMenu={(e) => {
                  e.preventDefault();
                  onStoreQuickSlot(idx);
                }}
                title={saved ? `โหลด ${saved.name} (คลิกขวาเพื่อบันทึกทับ)` : 'คลิกเพื่อบันทึกค่าปัจจุบัน'}
                className={`hw-btn flex-1 rounded-lg h-9 short:h-6.5 px-2 flex items-center justify-center gap-1.5 text-xs short:text-[10px] font-display font-bold cursor-pointer truncate ${
                  saved ? 'hw-btn-active-cyan text-cyan-200' : 'text-slate-200'
                }`}
              >
                <LedDot on={!!saved} color="cyan" />
                <span className="truncate">
                  {saved ? `S${idx + 1} · ${saved.name}` : `S${idx + 1}`}
                </span>
              </button>
            </div>
          );
        })}
      </div>

      {/* Preset Grid */}
      <div className="flex-1 min-h-0 overflow-y-auto hw-scroll pr-0.5">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 short:grid-cols-5 gap-2 short:gap-1.5">
          {presets.map((p) => {
            const active = p.id === activePresetId;
            return (
              <div
                key={p.id}
                className={`relative hw-panel rounded-xl p-2.5 short:p-1.5 flex flex-col justify-between min-h-[108px] short:min-h-[72px] transition-colors ${
                  active ? 'border-cyan-400 shadow-[0_0_12px_rgba(83,216,209,0.28)]' : 'hover:border-slate-500'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectPreset(p.id)}
                  className="text-left flex flex-col flex-1 cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <LedDot on={active} color="cyan" />
                      <span className="font-display font-bold text-xs short:text-[10px] text-slate-100 truncate">
                        {p.name}
                      </span>
                    </div>
                  </div>
                  <div className="text-[11px] short:text-[9px] text-slate-400 pl-3.5 truncate">
                    {p.subtitle}
                  </div>
                  <MiniCurve bands={p.bands30} active={active} />
                </button>
                {p.isUser && (
                  <button
                    type="button"
                    aria-label={`ลบพรีเซ็ต ${p.name}`}
                    onClick={() => onDeleteUserPreset(p.id)}
                    className="absolute top-2 right-2 p-1 rounded text-rose-400 hover:bg-rose-500/20 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
