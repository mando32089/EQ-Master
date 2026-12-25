import React, { useMemo, useState } from 'react';
import { Check, Copy, Trash2 } from 'lucide-react';
import { PresetRecord } from '../../types/dsp';
import { decodePresetPayload, encodePresetPayload } from '../../audio/dspMath';
import { buildCodeMatrix } from '../../utils/qrCode';
import { LedDot, ScrewCorners } from '../HardwareControls';

interface LinkScreenProps {
  activePresetName: string;
  activeBands30: number[];
  userPresets: PresetRecord[];
  onSavePresetOpen: () => void;
  onSelectPreset: (id: string) => void;
  onDeletePreset: (id: string) => void;
  onImportPreset: (preset: PresetRecord) => void;
}

export function LinkScreen({
  activePresetName,
  activeBands30,
  userPresets,
  onSavePresetOpen,
  onSelectPreset,
  onDeletePreset,
  onImportPreset,
}: LinkScreenProps) {
  const [shareEnabled, setShareEnabled] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const shareCode = useMemo(
    () =>
      encodePresetPayload({
        name: activePresetName,
        subtitle: 'แชร์จาก EQ Master PRO',
        bands30: activeBands30,
      }),
    [activePresetName, activeBands30],
  );

  const shareUrl = useMemo(() => {
    const origin = typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : '';
    return `${origin}#preset=${shareCode}`;
  }, [shareCode]);

  const matrix = useMemo(() => buildCodeMatrix(shareCode, 21), [shareCode]);

  const copyShare = async (text: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        throw new Error('Clipboard API unavailable');
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      } catch {
        // Ignore if environment forbids all copy methods
      }
    }
  };

  const handleImportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = decodePresetPayload(importText);
    if (!res.ok) {
      setImportError(res.error);
      return;
    }
    setImportError(null);
    onImportPreset(res.preset);
    setImportText('');
    setShowImport(false);
  };

  return (
    <div className="h-full p-2 short:p-1.5 grid grid-cols-1 lg:grid-cols-2 short:grid-cols-2 gap-3 short:gap-2 overflow-y-auto hw-scroll items-start short:items-stretch">
      {/* Left: Preset Remember & Share */}
      <div className="hw-panel relative rounded-xl p-5 short:p-3 flex flex-col gap-3 short:gap-1.5">
        <ScrewCorners />
        <div className="font-bold text-sm short:text-xs text-amber-400">พรีเซ็ต · จดจำ · แชร์</div>
        <p className="text-xs short:text-[10.5px] text-slate-300 leading-relaxed short:leading-snug">
          จดจำเสียงที่ปรับไว้ ส่งให้เพื่อนเป็น QR โค้ดหรือลิงก์ หรือนำเข้าพรีเซ็ตที่ได้รับมา โค้ดเดียวกันใช้ได้ทันทีเมื่อเปิดลิงก์ในเบราว์เซอร์
        </p>

        <div className="text-sm short:text-xs font-bold text-slate-100">ตอนนี้: {activePresetName}</div>

        <div className="grid grid-cols-3 gap-2 short:gap-1.5">
          <button
            type="button"
            onClick={onSavePresetOpen}
            className="hw-btn rounded-lg h-11 short:h-8 text-xs short:text-[10.5px] font-bold text-slate-100 cursor-pointer"
          >
            + บันทึก
          </button>
          <button
            type="button"
            onClick={() => {
              setShowQr((v) => !v);
              setShowImport(false);
            }}
            className={`hw-btn rounded-lg h-11 short:h-8 text-xs short:text-[10.5px] font-bold cursor-pointer ${
              showQr ? 'hw-btn-active-cyan text-cyan-200' : 'text-slate-100'
            }`}
          >
            QR ⇧
          </button>
          <button
            type="button"
            onClick={() => {
              setShowImport((v) => !v);
              setShowQr(false);
              setImportError(null);
            }}
            className={`hw-btn rounded-lg h-11 short:h-8 text-xs short:text-[10.5px] font-bold cursor-pointer ${
              showImport ? 'hw-btn-active-amber text-amber-200' : 'text-slate-100'
            }`}
          >
            นำเข้า ⇓
          </button>
        </div>

        {/* QR Code Drawer */}
        {showQr && (
          <div className="hw-panel-deep rounded-xl p-3 flex flex-col sm:flex-row items-center gap-3">
            <div className="bg-white p-2 rounded-lg shrink-0">
              <svg width="112" height="112" viewBox={`0 0 ${matrix.length} ${matrix.length}`}>
                {matrix.map((row, r) =>
                  row.map((on, c) =>
                    on ? <rect key={`${r}_${c}`} x={c} y={r} width="1" height="1" fill="#0f172a" /> : null,
                  ),
                )}
              </svg>
            </div>
            <div className="flex-1 min-w-0 flex flex-col gap-2 w-full">
              <div className="text-[11px] font-semibold text-cyan-300">โค้ดแชร์พรีเซ็ต ({activePresetName})</div>
              <textarea
                readOnly
                value={shareCode}
                rows={3}
                className="w-full rounded bg-[#090d12] border border-[#24303e] p-2 font-mono-tech text-[10px] text-slate-300 resize-none"
              />
              <button
                type="button"
                onClick={() => copyShare(shareCode)}
                className="hw-btn rounded-lg h-9 px-3 flex items-center justify-center gap-1.5 text-xs font-bold text-cyan-200 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'คัดลอกแล้ว' : 'คัดลอกโค้ด'}</span>
              </button>
            </div>
          </div>
        )}

        {/* Import Drawer */}
        {showImport && (
          <form onSubmit={handleImportSubmit} className="hw-panel-deep rounded-xl p-3 flex flex-col gap-2">
            <label htmlFor="preset-import-input" className="text-xs font-semibold text-amber-300">
              วางโค้ดพรีเซ็ต (Base64 หรือ JSON)
            </label>
            <textarea
              id="preset-import-input"
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              rows={3}
              placeholder='วางโค้ดหรือ {"name":"My Preset","bands30":[...]}'
              className="w-full rounded bg-[#090d12] border border-[#24303e] p-2 font-mono-tech text-xs text-slate-100 outline-none focus:border-amber-400"
            />
            {importError && (
              <div className="text-xs text-rose-300 bg-rose-950/60 border border-rose-500/40 rounded px-2.5 py-1.5">
                {importError}
              </div>
            )}
            <button type="submit" className="hw-btn hw-btn-active-amber rounded-lg h-9 text-xs font-bold text-amber-200 cursor-pointer">
              ยืนยันนำเข้าพรีเซ็ต
            </button>
          </form>
        )}

        {/* Saved User Presets */}
        <div className="pt-2 border-t border-[#232d3a]">
          <div className="text-xs font-bold text-slate-200 mb-2">
            พรีเซ็ตของฉัน ({userPresets.length})
          </div>
          {userPresets.length === 0 ? (
            <div className="text-xs text-slate-400">
              ยังไม่มี กด บันทึก เพื่อเก็บเสียงที่ปรับอยู่
            </div>
          ) : (
            <div className="flex flex-col gap-1.5">
              {userPresets.map((p) => (
                <div key={p.id} className="hw-panel-deep rounded-lg px-3 py-2 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectPreset(p.id)}
                    className="text-left flex-1 min-w-0 cursor-pointer"
                  >
                    <div className="text-xs font-bold text-cyan-200 truncate">{p.name}</div>
                    <div className="text-[10px] text-slate-400 truncate">{p.subtitle}</div>
                  </button>
                  <button
                    type="button"
                    aria-label={`ลบ ${p.name}`}
                    onClick={() => onDeletePreset(p.id)}
                    className="p-1 text-rose-400 hover:bg-rose-500/20 rounded cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Right: Share Control via Link */}
      <div className="hw-panel relative rounded-xl p-5 short:p-3 flex flex-col gap-3 short:gap-1.5">
        <ScrewCorners />
        <div className="font-bold text-sm short:text-xs text-cyan-300">แชร์ควบคุม · Wi-Fi / LAN</div>
        <ol className="text-xs short:text-[10.5px] text-slate-300 space-y-1.5 short:space-y-0.5 leading-relaxed short:leading-snug list-decimal list-inside">
          <li>เปิดลิงก์ที่สร้างด้านล่างบนมือถือ แท็บเล็ต หรือคอมพิวเตอร์อีกเครื่อง</li>
          <li>เบราว์เซอร์จะโหลดค่าตั้งค่า EQ และพรีเซ็ตชุดนี้ให้อัตโนมัติทันที</li>
          <li>ไม่ต้องติดตั้งแอพเพิ่ม ใช้งานได้ทุกอุปกรณ์ผ่านลิงก์เดียวกัน</li>
        </ol>

        <button
          type="button"
          aria-pressed={shareEnabled}
          onClick={() => setShareEnabled((v) => !v)}
          className={`hw-btn rounded-lg h-12 short:h-9 px-4 flex items-center gap-3 text-sm short:text-xs font-bold cursor-pointer ${
            shareEnabled ? 'hw-btn-active-cyan text-cyan-200' : 'text-slate-100'
          }`}
        >
          <LedDot on={shareEnabled} color={shareEnabled ? 'cyan' : 'red'} />
          <span className="flex-1 text-center">
            {shareEnabled ? 'แชร์ลิงก์พรีเซ็ต เปิดอยู่' : 'แชร์ควบคุม ปิดอยู่'}
          </span>
        </button>

        {shareEnabled && (
          <div className="hw-panel-deep rounded-lg p-3 flex flex-col gap-2">
            <div className="text-[11px] font-semibold text-cyan-300">ลิงก์โหลดค่า EQ ชุดนี้โดยตรง:</div>
            <input
              readOnly
              value={shareUrl}
              className="w-full rounded bg-[#090d12] border border-[#24303e] px-2.5 py-2 font-mono-tech text-[10px] text-slate-200"
            />
            <button
              type="button"
              onClick={() => copyShare(shareUrl)}
              className="hw-btn hw-btn-active-cyan rounded-lg h-9 text-xs font-bold text-cyan-200 cursor-pointer flex items-center justify-center gap-1.5"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'คัดลอกลิงก์แล้ว' : 'คัดลอกลิงก์แชร์'}</span>
            </button>
          </div>
        )}

        <p className="text-[11px] text-amber-400/90 leading-relaxed">
          ปิดอยู่: ไม่มีใครเข้าถึงลิงก์ได้ · เมื่อเปิดแชร์จะสร้างลิงก์เข้ารหัสค่าเสียงในเครื่องนี้ ควรส่งให้เฉพาะคนที่ไว้ใจ
        </p>
      </div>
    </div>
  );
}
