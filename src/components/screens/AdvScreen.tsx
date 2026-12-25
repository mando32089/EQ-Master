import React from 'react';
import { AdvState, AudioMode, EqLightMode, LatencyMode, OrientationMode } from '../../types/dsp';
import { LedDot } from '../HardwareControls';
import { PWAInstallButton } from '../PWAControls';
import { usePWAInstall } from '../../hooks/usePWAInstall';

interface AdvScreenProps {
  adv: AdvState;
  onUpdateAdv: (patch: Partial<AdvState>) => void;
  onRequestResetAll: () => void;
}

function SettingRow<T extends string>({
  title,
  desc,
  options,
  value,
  onChange,
}: {
  title: string;
  desc: string;
  options: Array<{ id: T; label: string }>;
  value: T;
  onChange: (val: T) => void;
}) {
  return (
    <div className="hw-panel rounded-xl px-4 py-3.5 short:px-3 short:py-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3 short:gap-2 flex-1 min-h-0">
      <div className="min-w-0 leading-tight">
        <div className="text-sm short:text-[11px] font-bold text-cyan-300 truncate">{title}</div>
        <div className="text-xs short:text-[9px] text-slate-300 mt-0.5 short:mt-0 truncate">{desc}</div>
      </div>
      <div className="flex items-center gap-1.5 short:gap-1 shrink-0">
        {options.map((opt) => {
          const active = opt.id === value;
          return (
            <button
              key={opt.id}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(opt.id)}
              className={`hw-btn rounded-lg px-4 h-10 min-w-[92px] short:px-2.5 short:h-7 short:min-w-[66px] short:text-[10px] flex items-center justify-center gap-2 short:gap-1 text-xs font-display font-bold cursor-pointer whitespace-nowrap ${
                active ? 'hw-btn-active-cyan text-cyan-200' : 'text-slate-200'
              }`}
            >
              <LedDot on={active} color={active ? 'cyan' : 'red'} />
              <span>{opt.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function AdvScreen({ adv, onUpdateAdv, onRequestResetAll }: AdvScreenProps) {
  const { platform, isInstalled } = usePWAInstall();
  return (
    <div className="h-full p-2 short:p-1.5 flex flex-col gap-2 short:gap-1 overflow-y-auto hw-scroll">
      <SettingRow<AudioMode>
        title="โหมดเครื่องเสียง"
        desc="AUTO คุมทุกเสียง ถ้าเครื่องไม่ยอมจะคุมรายแอป · PER APP คุมเฉพาะแอปเพลงที่แจ้งเซสชันมา"
        value={adv.audioMode}
        onChange={(audioMode) => onUpdateAdv({ audioMode })}
        options={[
          { id: 'AUTO', label: 'AUTO' },
          { id: 'ALL AUDIO', label: 'ALL AUDIO' },
          { id: 'PER APP', label: 'PER APP' },
        ]}
      />

      <SettingRow<LatencyMode>
        title="ความละเอียด / ความหน่วง"
        desc="HI-RES ปรับเบสละเอียดกว่า · FAST เหมาะกับดูวิดีโอ/เล่นเกม"
        value={adv.latencyMode}
        onChange={(latencyMode) => onUpdateAdv({ latencyMode })}
        options={[
          { id: 'FAST', label: 'FAST 10ms' },
          { id: 'MID', label: 'MID 20ms' },
          { id: 'HI-RES', label: 'HI-RES 40ms' },
        ]}
      />

      <SettingRow<'ON' | 'OFF'>
        title="จำเสียงแยกตามช่องออก"
        desc="ลำโพงเครื่อง สายเสียบ USB และบลูทูธแต่ละตัว จำค่าของตัวเอง สลับให้อัตโนมัติ"
        value={adv.rememberPerOutput ? 'ON' : 'OFF'}
        onChange={(v) => onUpdateAdv({ rememberPerOutput: v === 'ON' })}
        options={[
          { id: 'ON', label: 'ON' },
          { id: 'OFF', label: 'OFF' },
        ]}
      />

      <SettingRow<'ON' | 'OFF'>
        title="กันเสียงแตก"
        desc="ลดระดับขาเข้าเท่ากับที่ EQ บูสต์ขึ้น ป้องกันสัญญาณ Clip อัตโนมัติ"
        value={adv.antiClipOn ? 'ON' : 'OFF'}
        onChange={(v) => onUpdateAdv({ antiClipOn: v === 'ON' })}
        options={[
          { id: 'ON', label: 'ON' },
          { id: 'OFF', label: 'OFF' },
        ]}
      />

      <SettingRow<EqLightMode>
        title="ไฟ EQ ตามจังหวะเพลง"
        desc="ไฟในหัวคอลโซล, แท่ง EQ และปุ่มโมดูลที่เปิดอยู่จะกะพริบตามจังหวะเบส/สเปกตรัม"
        value={adv.eqLightsOn ? adv.eqLightsMode : 'OFF'}
        onChange={(m) => onUpdateAdv({ eqLightsOn: m !== 'OFF', eqLightsMode: m })}
        options={[
          { id: 'BEAT', label: 'BEAT' },
          { id: 'SPECTRUM', label: 'SPEC' },
          { id: 'SUB', label: 'SUB' },
          { id: 'OFF', label: 'OFF' },
        ]}
      />

      <SettingRow<OrientationMode>
        title="การหมุนจอ"
        desc="แนวนอนใช้งานง่ายที่สุดสำหรับแถบเฟดเดอร์และกราฟ EQ"
        value={adv.orientation}
        onChange={(orientation) => onUpdateAdv({ orientation })}
        options={[
          { id: 'LANDSCAPE', label: 'แนวนอน' },
          { id: 'PORTRAIT', label: 'แนวตั้ง' },
          { id: 'AUTO', label: 'AUTO' },
        ]}
      />

      {/* Cross-OS App Installation */}
      <div className="hw-panel rounded-xl px-4 py-3.5 short:px-3 short:py-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3 short:gap-2 flex-1 min-h-0">
        <div className="min-w-0 leading-tight">
          <div className="text-sm short:text-[11px] font-bold text-cyan-300 truncate">
            ติดตั้งเป็นแอปข้ามระบบปฏิบัติการ ({platform})
          </div>
          <div className="text-xs short:text-[9px] text-slate-300 mt-0.5 short:mt-0 truncate">
            รองรับ Windows · macOS · Linux · Android · iOS/iPadOS · ChromeOS พร้อมใช้งานออฟไลน์เต็มรูปแบบ
          </div>
        </div>
        {isInstalled ? (
          <div className="hw-btn hw-btn-active-green rounded-lg px-4 h-10 short:h-7 flex items-center justify-center text-xs short:text-[10px] font-bold text-emerald-200 whitespace-nowrap shrink-0">
            ✓ ติดตั้งแล้ว
          </div>
        ) : (
          <div className="shrink-0">
            <PWAInstallButton compact />
          </div>
        )}
      </div>

      {/* Reset Factory Defaults */}
      <div className="hw-panel rounded-xl px-4 py-3.5 short:px-3 short:py-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3 short:gap-2 flex-1 min-h-0">
        <div className="min-w-0 leading-tight">
          <div className="text-sm short:text-[11px] font-bold text-rose-400">คืนค่าเริ่มต้นจากโรงงาน</div>
          <div className="text-xs short:text-[9px] text-slate-300 mt-0.5 short:mt-0 truncate">ล้างค่าปรับทั้งหมดและพรีเซ็ตที่บันทึกไว้ในเครื่องนี้</div>
        </div>
        <button
          type="button"
          onClick={onRequestResetAll}
          className="hw-btn hw-btn-active-red rounded-lg px-5 h-10 short:h-7 short:px-3 short:text-[10px] text-xs font-bold text-rose-200 cursor-pointer whitespace-nowrap shrink-0"
        >
          รีเซ็ตค่าทั้งหมด
        </button>
      </div>
    </div>
  );
}
