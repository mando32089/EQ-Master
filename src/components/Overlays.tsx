import React, { useEffect, useState } from 'react';
import { Monitor, Radio, RefreshCw, Settings, ShieldCheck, Smartphone, Volume2, X } from 'lucide-react';
import { MeterSnapshot, OutputDeviceId } from '../types/dsp';
import { ROOM_TUNE_FREQS, formatFreq } from '../audio/dspMath';
import { LedDot } from './HardwareControls';

export function SavePresetModal({
  open,
  defaultName,
  onClose,
  onSave,
}: {
  open: boolean;
  defaultName: string;
  onClose: () => void;
  onSave: (name: string, subtitle: string) => void;
}) {
  const [name, setName] = useState(defaultName);
  const [subtitle, setSubtitle] = useState('พรีเซ็ตของฉัน');
  const [err, setErr] = useState('');

  useEffect(() => {
    if (open) {
      setName(defaultName);
      setSubtitle('พรีเซ็ตของฉัน');
      setErr('');
    }
  }, [open, defaultName]);

  if (!open) return null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErr('กรุณาตั้งชื่อพรีเซ็ต');
      return;
    }
    onSave(name.trim(), subtitle.trim() || 'พรีเซ็ตของฉัน');
    setErr('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="บันทึกพรีเซ็ต">
      <form onSubmit={submit} className="hw-panel rounded-xl w-full max-w-md p-5 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-base text-amber-400">บันทึกพรีเซ็ตใหม่</h2>
          <button type="button" onClick={onClose} aria-label="ปิด" className="text-slate-400 hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>
        <label className="flex flex-col gap-1 text-xs text-slate-300">
          ชื่อพรีเซ็ต
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={40}
            className="hw-panel-deep rounded-lg px-3 py-2 text-sm text-slate-100 outline-none focus:border-cyan-400"
            autoFocus
          />
        </label>
        <label className="flex flex-col gap-1 text-xs text-slate-300">
          คำอธิบายสั้นๆ
          <input
            type="text"
            value={subtitle}
            onChange={(e) => setSubtitle(e.target.value)}
            maxLength={60}
            className="hw-panel-deep rounded-lg px-3 py-2 text-sm text-slate-100 outline-none focus:border-cyan-400"
          />
        </label>
        {err && <div className="text-xs text-rose-400">{err}</div>}
        <div className="flex justify-end gap-2 mt-2">
          <button type="button" onClick={onClose} className="hw-btn rounded-lg px-4 h-10 text-xs font-bold text-slate-200 cursor-pointer">
            ยกเลิก
          </button>
          <button type="submit" className="hw-btn hw-btn-active-cyan rounded-lg px-5 h-10 text-xs font-bold text-cyan-200 cursor-pointer">
            บันทึก
          </button>
        </div>
      </form>
    </div>
  );
}

const OUTPUT_DEVICES: Array<{ id: OutputDeviceId; label: string; desc: string }> = [
  { id: 'PHONE_SPEAKER', label: 'ลำโพงเครื่อง (Phone Speaker)', desc: 'โปรไฟล์เสียงสำหรับลำโพงขนาดเล็ก' },
  { id: 'BLUETOOTH', label: 'ลำโพงบลูทูธ (Bluetooth)', desc: 'จำค่า EQ แยกเฉพาะลำโพงบลูทูธ' },
  { id: 'USB_DAC', label: 'USB DAC / Sound Card', desc: 'ส่งออกเสียงความละเอียดสูง' },
  { id: 'CAR_AUX', label: 'รถยนต์ / สาย AUX', desc: 'จูนเบสและเวทีเสียงสำหรับห้องโดยสาร' },
  { id: 'HEADPHONES', label: 'หูฟังมีสาย (Headphones)', desc: 'เหมาะสำหรับโหมด 3D Surround และ 8D' },
];

export function OutputDeviceModal({
  open,
  active,
  onSelect,
  onClose,
}: {
  open: boolean;
  active: OutputDeviceId;
  onSelect: (id: OutputDeviceId) => void;
  onClose: () => void;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="เลือกช่องออกเสียง">
      <div className="hw-panel rounded-xl w-full max-w-md p-5 flex flex-col gap-2.5">
        <div className="flex items-center justify-between mb-1">
          <h2 className="font-bold text-base text-cyan-300">เลือกช่องสัญญาณออก (Output)</h2>
          <button type="button" onClick={onClose} aria-label="ปิด" className="text-slate-400 hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>
        {OUTPUT_DEVICES.map((d) => {
          const isSel = d.id === active;
          return (
            <button
              key={d.id}
              type="button"
              onClick={() => {
                onSelect(d.id);
                onClose();
              }}
              className={`hw-btn rounded-lg p-3 flex items-center gap-3 text-left cursor-pointer ${
                isSel ? 'hw-btn-active-cyan' : ''
              }`}
            >
              <LedDot on={isSel} color="cyan" />
              <div>
                <div className="text-xs font-bold text-slate-100">{d.label}</div>
                <div className="text-[11px] text-slate-400">{d.desc}</div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function EarTuneModal({
  open,
  curve,
  onApply,
  onClose,
}: {
  open: boolean;
  curve: number[];
  onApply: (next: number[]) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<number[]>(() =>
    curve.length === 10 ? [...curve] : new Array(10).fill(0),
  );

  useEffect(() => {
    if (open) {
      setDraft(curve.length === 10 ? [...curve] : new Array(10).fill(0));
    }
  }, [open, curve]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="จูนตามหู">
      <div className="hw-panel rounded-xl w-full max-w-2xl p-5 flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-bold text-base text-amber-400">👂 จูนตามหู (Ear Calibration)</h2>
            <p className="text-xs text-slate-400">ปรับความรู้สึกแต่ละย่านความถี่ให้สมดุลกับหูและลำโพงของคุณ</p>
          </div>
          <button type="button" onClick={onClose} aria-label="ปิด" className="text-slate-400 hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
          {ROOM_TUNE_FREQS.map((hz, i) => (
            <div key={hz} className="hw-panel-deep rounded-lg p-2 flex flex-col items-center gap-2">
              <span className="font-mono-tech text-[10px] text-cyan-300">
                {draft[i] > 0 ? `+${draft[i]}` : draft[i]}
              </span>
              <input
                type="range"
                min={-6}
                max={6}
                step={0.5}
                value={draft[i]}
                aria-label={`Ear tune ${hz} Hz`}
                onChange={(e) => {
                  const next = [...draft];
                  next[i] = parseFloat(e.target.value);
                  setDraft(next);
                }}
                className="w-20 h-4 -rotate-90 my-8 cursor-pointer accent-amber-400"
              />
              <span className="font-mono-tech text-[10px] text-slate-300">{formatFreq(hz)}</span>
            </div>
          ))}
        </div>

        <div className="flex justify-between gap-2">
          <button
            type="button"
            onClick={() => setDraft(new Array(10).fill(0))}
            className="hw-btn rounded-lg px-4 h-10 text-xs font-bold text-slate-200 cursor-pointer"
          >
            รีเซ็ตทั้งหมด
          </button>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="hw-btn rounded-lg px-4 h-10 text-xs font-bold text-slate-200 cursor-pointer">
              ยกเลิก
            </button>
            <button
              type="button"
              onClick={() => {
                onApply(draft);
                onClose();
              }}
              className="hw-btn hw-btn-active-amber rounded-lg px-5 h-10 text-xs font-bold text-amber-200 cursor-pointer"
            >
              นำค่าจูนไปใช้
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ConfirmResetModal({
  open,
  onConfirm,
  onClose,
}: {
  open: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="ยืนยันการรีเซ็ต">
      <div className="hw-panel rounded-xl w-full max-w-sm p-5 flex flex-col gap-3">
        <h2 className="font-bold text-base text-rose-400">ยืนยันรีเซ็ตค่าทั้งหมด?</h2>
        <p className="text-xs text-slate-300 leading-relaxed">
          ค่า EQ, FX, พาราเมตริก และพรีเซ็ตที่คุณบันทึกไว้จะถูกล้างและกลับไปเป็นค่าเริ่มต้น
        </p>
        <div className="flex justify-end gap-2 mt-2">
          <button type="button" onClick={onClose} className="hw-btn rounded-lg px-4 h-10 text-xs font-bold text-slate-200 cursor-pointer">
            ยกเลิก
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirm();
              onClose();
            }}
            className="hw-btn hw-btn-active-red rounded-lg px-5 h-10 text-xs font-bold text-rose-200 cursor-pointer"
          >
            ยืนยันรีเซ็ต
          </button>
        </div>
      </div>
    </div>
  );
}

export function FullscreenVisualizer({
  open,
  meters,
  flashOn,
  flashSensitivity,
  onClose,
}: {
  open: boolean;
  meters: MeterSnapshot;
  flashOn: boolean;
  flashSensitivity: number;
  onClose: () => void;
}) {
  if (!open) return null;
  const subEnergy = Math.max(0, (meters.subRmsDb + 45) / 45);
  const flashAlpha =
    flashOn && subEnergy > 1 - flashSensitivity / 115
      ? Math.min(0.45, subEnergy * 0.5)
      : 0;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#04060a] flex flex-col p-4 select-none"
      style={{
        boxShadow: flashAlpha > 0 ? `inset 0 0 180px rgba(244, 180, 74, ${flashAlpha})` : 'none',
      }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="สเปกตรัมเต็มจอ"
    >
      <div className="flex items-center justify-between text-xs text-slate-300 mb-3">
        <span className="font-mono-tech font-bold text-cyan-300">
          {meters.dominantHz > 0 ? `${meters.dominantHz} Hz · ${meters.rmsDb.toFixed(1)} dB` : 'รอสัญญาณเสียง'}
        </span>
        <button
          type="button"
          onClick={onClose}
          className="hw-btn rounded-lg px-4 h-9 text-xs font-bold text-slate-100 cursor-pointer"
        >
          ปิดเต็มจอ (ESC)
        </button>
      </div>
      <div className="flex-1 flex items-end gap-1">
        {Array.from(meters.spectrum).map((v, i) => {
          const pct = Math.max(2, Math.min(100, v * 100));
          const hue = (i / meters.spectrum.length) * 300;
          return (
            <div
              key={i}
              className="flex-1 rounded-t-sm transition-[height] duration-75"
              style={{
                height: `${pct}%`,
                background: `linear-gradient(180deg, hsl(${hue}, 90%, 66%) 0%, hsl(${hue}, 85%, 38%) 100%)`,
                boxShadow: v > 0.2 ? `0 0 12px hsl(${hue}, 90%, 55%)` : 'none',
              }}
            />
          );
        })}
      </div>
      <div className="text-center text-xs text-slate-500 mt-2">แตะที่หน้าจอเพื่อกลับ</div>
    </div>
  );
}

export function ExternalAudioModal({
  open,
  extActive,
  extLabel,
  extError,
  extAccepted,
  extBusy,
  nativeAvailable,
  nativeActive,
  nativeMode,
  nativeSessions,
  nativeHasControl,
  nativeVisualizerActive,
  meters,
  onAcceptChange,
  onStartCapture,
  onStartNativeSystemEq,
  onReattachNativeSystemEq,
  onOpenAndroidSettings,
  onOpenAndroidBatterySettings,
  onOpenAndroidEqPanel,
  onStopCapture,
  onClose,
}: {
  open: boolean;
  extActive: boolean;
  extLabel: string;
  extError: string | null;
  extAccepted: boolean;
  extBusy: boolean;
  nativeAvailable: boolean;
  nativeActive: boolean;
  nativeMode: string;
  nativeSessions: number;
  nativeHasControl?: boolean;
  nativeVisualizerActive?: boolean;
  meters: MeterSnapshot;
  onAcceptChange: (accepted: boolean) => void;
  onStartCapture: (mode: 'display' | 'input') => void;
  onStartNativeSystemEq: () => void;
  onReattachNativeSystemEq?: () => void;
  onOpenAndroidSettings: () => void;
  onOpenAndroidBatterySettings?: () => void;
  onOpenAndroidEqPanel?: () => void;
  onStopCapture: () => void;
  onClose: () => void;
}) {
  if (!open) return null;
  const meterPct = Math.max(0, Math.min(100, ((meters.rmsDb + 60) / 60) * 100));

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="เชื่อมต่อเสียงจากแอปภายนอก"
    >
      <div
        className="hw-panel rounded-xl w-full max-w-lg p-5 flex flex-col gap-3.5 border-cyan-500/40 max-h-[90dvh] overflow-y-auto hw-scroll"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-cyan-500/10 border border-cyan-400/35 flex items-center justify-center shrink-0">
              <Radio className="w-4 h-4 text-cyan-300" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-cyan-200">
                ปรับเสียง YouTube Music · YouTube · Spotify
              </h2>
              <p className="text-[11px] text-slate-400">
                {nativeAvailable
                  ? 'โหมด Android APK: ปรับเสียงแอปเพลงที่เล่นเบื้องหลังได้ทั้งเครื่องแบบเรียลไทม์'
                  : 'ส่งเสียงจากแอปเพลงอื่นเข้ามาผ่านวงจร EQ · FX · DYN · XOV แบบเรียลไทม์'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="hw-btn rounded-lg w-8 h-8 flex items-center justify-center text-slate-300 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Live Status & Master ON/OFF Toggle */}
        <div className="hw-panel-deep rounded-lg p-3 flex items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{
                  backgroundColor: extActive ? '#34d399' : '#64748b',
                  boxShadow: extActive ? '0 0 8px #34d399' : 'none',
                }}
              />
              <span className="text-xs font-bold text-slate-100 truncate">
                {extActive ? `กำลังทำงาน: ${extLabel}` : 'สถานะ: ปิดอยู่ (EXT OFF)'}
              </span>
            </div>
            {!nativeActive && (
              <div className="mt-2 h-2 rounded-full bg-[#090d12] overflow-hidden border border-[#222d3a]">
                <div
                  className="h-full transition-[width] duration-75"
                  style={{
                    width: `${extActive ? meterPct : 0}%`,
                    background: 'linear-gradient(90deg, #2dd4bf 0%, #f59e0b 78%, #ef4444 100%)',
                  }}
                />
              </div>
            )}
            <div className="text-[10px] font-mono-tech text-slate-400 mt-1">
              {nativeActive
                ? `ANDROID ${nativeMode || 'SYSTEM EQ'} · เซสชัน: ${nativeSessions} · สิทธิ์คุมเสียง: ${
                    nativeHasControl === false ? 'ถูกแย่ง (กดดึงสิทธิ์กลับ)' : 'ปกติ OK'
                  }${nativeVisualizerActive ? ' · ไฟตามจังหวะ: ON' : ''}`
                : extActive
                  ? `LEVEL ${meters.rmsDb.toFixed(1)} dB · DSP เปิดอัตโนมัติ`
                  : 'ติ๊กยอมรับสิทธิ์ด้านล่าง แล้วกดเปิดโหมดที่ต้องการ'}
            </div>
          </div>
          {extActive && (
            <button
              type="button"
              onClick={onStopCapture}
              className="hw-btn hw-btn-active-red rounded-lg px-4 h-10 text-xs font-bold text-rose-200 cursor-pointer whitespace-nowrap shrink-0"
            >
              ปิด (EXT OFF)
            </button>
          )}
        </div>

        {/* Mandatory Consent / Permission Acceptance */}
        <label className="hw-panel rounded-lg p-3 flex items-start gap-2.5 cursor-pointer border-amber-500/30 hover:border-amber-400/50">
          <input
            type="checkbox"
            checked={extAccepted}
            onChange={(e) => onAcceptChange(e.target.checked)}
            className="mt-0.5 w-4 h-4 accent-cyan-400 cursor-pointer shrink-0"
          />
          <div className="text-xs text-slate-200 leading-relaxed">
            <span className="inline-flex items-center gap-1 font-bold text-amber-300">
              <ShieldCheck className="w-3.5 h-3.5" />
              ขั้นที่ 1: ยอมรับสิทธิ์ปรับเสียงจากแอปภายนอก
            </span>
            <p className="text-[11px] text-slate-300 mt-0.5">
              ฉันยินยอมให้ EQ Master PRO เริ่มบริการปรับเสียงของ Android สำหรับเสียงจากแอปอื่นบนเครื่องนี้ การอ่านระดับเสียงเพื่อแสดงมิเตอร์เป็นสิทธิ์แยกต่างหาก และไม่มีการส่งเสียงออกจากเครื่อง
            </p>
          </div>
        </label>

        {!extAccepted && !extActive && (
          <div role="status" className="text-[11px] text-amber-200 px-1">
            ปุ่มเปิด System EQ และปุ่มรับเสียงจะกดได้หลังติ๊กยอมรับในช่องด้านบน
          </div>
        )}

        {/* Native Android APK Mode Button */}
        {nativeAvailable && (
          <div className="flex flex-col gap-2">
            <button
              type="button"
              disabled={!extAccepted || extBusy}
              onClick={onStartNativeSystemEq}
              className={`hw-btn rounded-xl p-3.5 flex items-start gap-3 text-left transition ${
                !extAccepted || extBusy
                  ? 'opacity-45 cursor-not-allowed'
                  : 'hw-btn-active-cyan cursor-pointer hover:brightness-110'
              }`}
            >
              <Smartphone className="w-5 h-5 text-cyan-300 shrink-0 mt-0.5" />
              <div>
                <div className="text-xs sm:text-sm font-bold text-cyan-200">
                  {extBusy
                    ? 'กำลังเปิดระบบปรับเสียงทั้งเครื่อง...'
                    : nativeActive
                      ? 'ระบบปรับเสียงทั้งเครื่องกำลังทำงานอยู่ (แตะเพื่อซิงก์ใหม่)'
                      : 'เปิดปรับเสียงทั้งเครื่อง (Android System EQ)'}
                </div>
                <div className="text-[11px] text-slate-300 mt-0.5 leading-snug">
                  เปิดเพลงใน YouTube Music / YouTube Premium / Spotify เล่นพื้นหลัง แล้วสลับกลับมาเลื่อน EQ ได้ทันที (รองรับ DynamicsProcessing · BassBoost · Virtualizer · Limiter)
                </div>
              </div>
            </button>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
              {onReattachNativeSystemEq && (
                <button
                  type="button"
                  onClick={onReattachNativeSystemEq}
                  className="hw-btn rounded-lg px-2.5 py-2 flex items-center justify-center gap-1.5 text-[11px] font-bold text-emerald-300 hover:text-emerald-200 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  ดึงสิทธิ์เสียงกลับ
                </button>
              )}
              <button
                type="button"
                onClick={onOpenAndroidBatterySettings ?? onOpenAndroidSettings}
                className="hw-btn rounded-lg px-2.5 py-2 flex items-center justify-center gap-1.5 text-[11px] font-bold text-slate-300 hover:text-cyan-200 cursor-pointer"
              >
                <Settings className="w-3.5 h-3.5" />
                ปิดประหยัดแบตเตอรี่
              </button>
              {onOpenAndroidEqPanel && (
                <button
                  type="button"
                  onClick={onOpenAndroidEqPanel}
                  className="hw-btn rounded-lg px-2.5 py-2 flex items-center justify-center gap-1.5 text-[11px] font-bold text-amber-300 hover:text-amber-200 cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  แผงเสียงระบบ Android
                </button>
              )}
            </div>
          </div>
        )}

        {/* Browser / Desktop Capture & Line-In Source Buttons */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <button
            type="button"
            disabled={!extAccepted || extBusy}
            onClick={() => onStartCapture('display')}
            className={`hw-btn rounded-xl p-3 flex items-start gap-2.5 text-left transition ${
              !extAccepted || extBusy
                ? 'opacity-45 cursor-not-allowed'
                : 'hw-btn-active-cyan cursor-pointer hover:brightness-110'
            }`}
          >
            <Monitor className="w-5 h-5 text-cyan-300 shrink-0 mt-0.5" />
            <div>
              <div className="text-xs font-bold text-cyan-200">
                {extBusy ? 'กำลังขออนุญาต...' : 'จับเสียงแท็บ / หน้าจอระบบ'}
              </div>
              <div className="text-[11px] text-slate-300 mt-0.5 leading-snug">
                คอมพิวเตอร์ Chrome/Edge: YouTube · YouTube Music · Spotify Web
              </div>
            </div>
          </button>

          <button
            type="button"
            disabled={!extAccepted || extBusy}
            onClick={() => onStartCapture('input')}
            className={`hw-btn rounded-xl p-3 flex items-start gap-2.5 text-left transition ${
              !extAccepted || extBusy
                ? 'opacity-45 cursor-not-allowed'
                : 'hw-btn-active-amber cursor-pointer hover:brightness-110'
            }`}
          >
            <Volume2 className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
            <div>
              <div className="text-xs font-bold text-amber-200">
                {extBusy ? 'กำลังขออนุญาต...' : 'รับเสียงจาก Line-In / AUX / ไมค์'}
              </div>
              <div className="text-[11px] text-slate-300 mt-0.5 leading-snug">
                ใช้ได้ทั้งคอมพิวเตอร์ Android และ iOS ผ่านสิทธิ์รับเสียงของอุปกรณ์
              </div>
            </div>
          </button>
        </div>

        {/* Error Message */}
        {extError && (
          <div className="rounded-lg bg-rose-950/60 border border-rose-500/40 px-3 py-2 text-xs text-rose-200 leading-relaxed">
            {extError}
          </div>
        )}

        {/* Honest Platform Note */}
        <div className="text-[11px] text-slate-400 leading-relaxed border-t border-[#1e2733] pt-2.5 space-y-1.5">
          <div className="font-bold text-slate-300">ข้อจำกัดและลำดับใช้งานกับแอปเพลงภายนอก</div>
          <p>
            • <strong className="text-emerald-300">Android APK (System EQ):</strong> ทำขั้นตอนยินยอมและเปิดโหมดด้านบนก่อน แล้วจึงเปิดเพลงภายนอกและกลับมาปรับค่าได้ถ้าเครื่องให้สิทธิ์ควบคุม (ผลขึ้นกับรุ่นเครื่องและแอป และผู้ผลิตเครื่องอาจจำกัดการคุมเสียง จึงรับประกันผลทุกเครื่องไม่ได้)
          </p>
          <p>
            • <strong className="text-amber-300">เบราว์เซอร์ / PWA บนมือถือ &amp; iOS:</strong> ไม่สามารถดักหรือปรับเสียงพื้นหลังของแอปอื่นโดยตรงได้ รวมถึงเสียงเบื้องหลังขึ้นกับสิทธิ์ของแอป YouTube (ระบุว่าการเล่นพื้นหลังทำงานในแอปมือถือและต้องมีสิทธิ์สมาชิกที่รองรับ)
          </p>
          <p>
            • <strong className="text-slate-200">คอมพิวเตอร์ (Chrome/Edge):</strong> เปิด YouTube / Spotify Web ไว้อีกแท็บแล้วกด <strong className="text-cyan-300">จับเสียงแท็บ / หน้าจอระบบ</strong> ได้ทันที การอ่านระดับเสียงเพื่อแสดงมิเตอร์เป็นสิทธิ์แยกต่างหาก และไม่มีการส่งเสียงออกจากเครื่อง
          </p>
        </div>
      </div>
    </div>
  );
}


