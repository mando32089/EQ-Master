import React, { useState } from 'react';
import { Download, MonitorSmartphone, Share, WifiOff, X } from 'lucide-react';
import { OsPlatform, useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

const INSTALL_GUIDE: Record<OsPlatform, string[]> = {
  'iOS / iPadOS': [
    'เปิดหน้านี้ด้วย Safari บน iPhone หรือ iPad',
    'แตะปุ่ม แชร์ (Share) ที่แถบด้านล่างหรือด้านบน',
    'เลื่อนลงแล้วเลือก "เพิ่มไปยังหน้าจอโฮม" (Add to Home Screen)',
    'กด "เพิ่ม" (Add) เพื่อติดตั้งเป็นแอปใช้งานแบบเต็มจอและออฟไลน์ได้',
  ],
  Android: [
    'เปิดด้วย Chrome, Edge หรือ Samsung Internet',
    'แตะปุ่มเมนู (⋮) มุมขวาบนของเบราว์เซอร์',
    'เลือก "ติดตั้งแอป" หรือ "เพิ่มลงในหน้าจอหลัก"',
  ],
  Windows: [
    'เปิดด้วย Chrome หรือ Microsoft Edge',
    'คลิกไอคอนติดตั้ง (คอมพิวเตอร์/ลูกศรลง) ที่แถบที่อยู่ด้านขวาบน',
    'กด "ติดตั้ง" เพื่อใช้งานเป็นหน้าต่างแอปแยกบน Windows',
  ],
  macOS: [
    'Safari: เลือกเมนู File → Add to Dock เพื่อวางเป็นแอปบน Dock',
    'Chrome / Edge: คลิกไอคอนติดตั้งที่แถบที่อยู่ด้านขวาบน',
  ],
  Linux: [
    'เปิดด้วย Chrome, Chromium, Brave หรือ Edge',
    'คลิกไอคอนติดตั้งที่แถบที่อยู่ หรือเมนู ⋮ → บันทึกและแชร์ → ติดตั้งแอป',
  ],
  ChromeOS: [
    'คลิกไอคอนติดตั้งที่แถบที่อยู่ด้านขวาบน',
    'กด "ติดตั้ง" เพื่อเพิ่มไว้ใน Launcher ของ Chromebook',
  ],
  Web: [
    'เปิดด้วยเบราว์เซอร์สมัยใหม่ (Chrome, Edge, Safari, Firefox)',
    'ใช้เมนูของเบราว์เซอร์เลือก "ติดตั้งแอป" หรือ "เพิ่มไปยังหน้าจอหลัก"',
  ],
};

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = true }) => {
  const { isInstallable, isInstalled, platform, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  // Already running as an installed standalone app on any OS
  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        title={`ติดตั้งแอปบน ${platform}`}
        aria-label={compact ? 'ติดตั้งแอป' : `ติดตั้งแอปบน ${platform}`}
        className={`hw-btn rounded-lg flex items-center justify-center gap-1.5 shrink-0 cursor-pointer whitespace-nowrap text-cyan-200 border-cyan-500/45 hover:border-cyan-400/80 ${
          compact ? 'px-2 sm:px-2.5 py-1.5 text-[11px] font-display font-bold' : 'px-4 h-10 text-xs font-bold'
        }`}
      >
        <Download className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
        <span className={compact ? 'hidden md:inline' : ''}>
          {compact ? 'ติดตั้ง' : `ติดตั้งแอป (${platform})`}
        </span>
      </button>

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="วิธีติดตั้ง EQ Master PRO"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="hw-panel rounded-xl w-full max-w-md p-5 flex flex-col gap-3 border-cyan-500/40"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <MonitorSmartphone className="w-5 h-5 text-cyan-300 shrink-0" />
                <div>
                  <h3 className="text-sm font-bold text-cyan-200">
                    ติดตั้ง EQ Master PRO บน {platform}
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    รองรับ Windows · macOS · Linux · Android · iOS/iPadOS · ChromeOS
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="ปิด"
                className="hw-btn rounded-md p-1 text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <ol className="space-y-2 text-xs text-slate-200 list-decimal list-inside bg-[#0a0e13] border border-[#222a35] rounded-lg p-3.5">
              {INSTALL_GUIDE[platform].map((step, i) => (
                <li key={i} className="leading-relaxed">
                  {step}
                </li>
              ))}
            </ol>

            {platform === 'iOS / iPadOS' && (
              <div className="flex items-center gap-2 text-[11px] text-amber-300 bg-amber-950/30 border border-amber-500/30 rounded-lg px-3 py-2">
                <Share className="w-4 h-4 shrink-0" />
                <span>หากเปิดจากลิงก์ในแอปแชท (LINE/Facebook) ให้กด "เปิดใน Safari" ก่อนติดตั้ง</span>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="hw-btn hw-btn-active-cyan rounded-lg h-10 text-xs font-bold text-cyan-100 cursor-pointer"
            >
              เข้าใจแล้ว
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-[max(1rem,env(safe-area-inset-left))] z-40 flex items-center gap-2 rounded-lg bg-[#2a1f0a]/95 border border-amber-400/70 px-3 py-1.5 text-xs font-bold text-amber-200 shadow-lg pointer-events-none"
    >
      <WifiOff className="w-3.5 h-3.5 text-amber-400 shrink-0" />
      <span>โหมดออฟไลน์ · ใช้งานเครื่องเสียงได้ปกติ</span>
    </div>
  );
};
