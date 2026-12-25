import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ExternalLink, GripHorizontal, Maximize2, Minimize2, X } from 'lucide-react';
import { buildSafeYouTubeEmbedUrl, buildSafeYouTubeWatchUrl } from '../audio/youtubeApi';
import { setAndroidPictureInPictureEnabled } from '../audio/nativeSystemEq';

const NATIVE_PIP_EVENT = 'eqmasterpipmodechanged';

export interface ActiveYouTubeVideo {
  id: string;
  title: string;
}

interface FloatingYouTubePlayerProps {
  video: ActiveYouTubeVideo | null;
  nativeAvailable?: boolean;
  onOpenExternalYouTube?: (videoId: string) => Promise<boolean>;
  onWebExternalOpen?: () => void;
  onClose: () => void;
}

interface PlayerPos {
  left: number;
  top: number;
}

function clampPosition(left: number, top: number, width: number, height: number): PlayerPos {
  if (typeof window === 'undefined') return { left, top };
  const margin = 8;
  const maxLeft = Math.max(margin, window.innerWidth - width - margin);
  const maxTop = Math.max(margin, window.innerHeight - height - margin);
  return {
    left: Math.min(Math.max(margin, left), maxLeft),
    top: Math.min(Math.max(margin, top), maxTop),
  };
}

export function FloatingYouTubePlayer({
  video,
  nativeAvailable = false,
  onOpenExternalYouTube,
  onWebExternalOpen,
  onClose,
}: FloatingYouTubePlayerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    origLeft: number;
    origTop: number;
  } | null>(null);

  const [minimized, setMinimized] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [nativePip, setNativePip] = useState(false);
  const [pos, setPos] = useState<PlayerPos>(() => {
    if (typeof window === 'undefined') return { left: 16, top: 120 };
    return {
      left: Math.max(8, window.innerWidth - Math.min(window.innerWidth * 0.8, 320) - 16),
      top: Math.max(8, window.innerHeight - 250),
    };
  });

  // Reset layout when a new video is loaded
  useEffect(() => {
    if (!video) return;
    setFullscreen(false);
    setMinimized(false);
    const width = Math.min(window.innerWidth * 0.8, 320);
    setPos(clampPosition(window.innerWidth - width - 16, window.innerHeight - 250, width, 230));
  }, [video?.id]);

  const isOpen = Boolean(video);

  // Enable native Android PiP while the floating player is mounted and react to mode changes
  useEffect(() => {
    if (!isOpen) return;
    const handlePipEvent = (event: Event) => {
      const detail = (event as CustomEvent<{ active?: unknown }>).detail;
      const active = detail && typeof detail === 'object' && typeof detail.active === 'boolean' ? detail.active : null;
      if (active !== null) {
        setNativePip(active);
        document.body.classList.toggle('eqmaster-native-pip', active);
      }
    };
    window.addEventListener(NATIVE_PIP_EVENT, handlePipEvent);
    void setAndroidPictureInPictureEnabled(true);
    return () => {
      window.removeEventListener(NATIVE_PIP_EVENT, handlePipEvent);
      document.body.classList.remove('eqmaster-native-pip');
      setNativePip(false);
      void setAndroidPictureInPictureEnabled(false);
    };
  }, [isOpen]);

  // Keep player inside viewport when window or visualViewport resizes
  useEffect(() => {
    if (!video || fullscreen || nativePip) return;
    const handleResize = () => {
      const el = containerRef.current;
      const w = el?.offsetWidth ?? (minimized ? 210 : 320);
      const h = el?.offsetHeight ?? (minimized ? 44 : 230);
      setPos((prev) => clampPosition(prev.left, prev.top, w, h));
    };
    window.addEventListener('resize', handleResize);
    window.visualViewport?.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      window.visualViewport?.removeEventListener('resize', handleResize);
    };
  }, [video, fullscreen, nativePip, minimized]);

  // Keep player clamped after toggling minimize
  useEffect(() => {
    if (!video || fullscreen || nativePip) return;
    const el = containerRef.current;
    if (!el) return;
    const frame = window.requestAnimationFrame(() => {
      setPos((prev) => clampPosition(prev.left, prev.top, el.offsetWidth, el.offsetHeight));
    });
    return () => window.cancelAnimationFrame(frame);
  }, [minimized, fullscreen, nativePip, video]);

  // Sync Escape key to exit fullscreen
  useEffect(() => {
    if (!fullscreen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFullscreen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [fullscreen]);

  if (!video || typeof document === 'undefined') return null;

  const embedUrl = buildSafeYouTubeEmbedUrl(video.id);
  const externalUrl = buildSafeYouTubeWatchUrl(video.id) || 'https://www.youtube.com';
  if (!embedUrl) return null;

  const effectiveFullscreen = fullscreen || nativePip;

  const handleOpenNativeYouTube = async () => {
    if (!onOpenExternalYouTube) return;
    await setAndroidPictureInPictureEnabled(false);
    try {
      if (await onOpenExternalYouTube(video.id)) {
        onClose();
        return;
      }
    } catch {
      // Fall through to re-enable PiP if launching the YouTube app failed
    }
    void setAndroidPictureInPictureEnabled(true);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (effectiveFullscreen || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault();
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origLeft: pos.left,
      origTop: pos.top,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId || effectiveFullscreen) return;
    const el = containerRef.current;
    const width = el?.offsetWidth ?? (minimized ? 210 : 320);
    const height = el?.offsetHeight ?? (minimized ? 44 : 230);
    const nextLeft = drag.origLeft + (e.clientX - drag.startX);
    const nextTop = drag.origTop + (e.clientY - drag.startY);
    setPos(clampPosition(nextLeft, nextTop, width, height));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.pointerId === e.pointerId) {
      dragRef.current = null;
    }
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  return createPortal(
    <div
      ref={containerRef}
      data-eqmaster-youtube-player="true"
      role="region"
      aria-label={`ตัวเล่น YouTube ลอย: ${video.title}`}
      className={`fixed z-[70] overflow-hidden border border-rose-500/45 bg-[#080d14]/[0.98] shadow-2xl shadow-black/60 backdrop-blur ${
        effectiveFullscreen
          ? 'h-[100dvh] w-[100vw] rounded-none border-0 shadow-none'
          : minimized
            ? 'w-[min(56vw,210px)] rounded-xl'
            : 'w-[min(80vw,320px)] rounded-xl'
      }`}
      style={
        effectiveFullscreen
          ? { left: 0, top: 0, width: '100vw', height: '100dvh', maxHeight: 'none' }
          : { left: pos.left, top: pos.top, maxHeight: 'calc(100dvh - 16px)' }
      }
    >
      {/* Drag Title Bar (hidden in native Android PiP mode) */}
      {!nativePip && (
        <div className="flex items-center gap-1 border-b border-[#253241] bg-[#101720] px-1.5 py-1.5">
          {!fullscreen ? (
            <div
              className="flex min-w-0 flex-1 cursor-move touch-none select-none items-center gap-1.5"
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              onLostPointerCapture={() => {
                dragRef.current = null;
              }}
              style={{ touchAction: 'none' }}
              aria-label="ลากตรงนี้เพื่อย้ายหน้าต่าง YouTube"
            >
              <GripHorizontal className="h-3.5 w-3.5 shrink-0 text-cyan-300" />
              <div className="min-w-0">
                <div className="truncate text-[10px] font-bold text-slate-100">{video.title}</div>
                {!minimized && (
                  <div className="truncate whitespace-nowrap text-[8px] text-slate-400">ลากย้าย · กด Home เพื่อ PiP</div>
                )}
              </div>
            </div>
          ) : (
            <div className="min-w-0 flex-1 truncate px-1 text-xs font-bold text-slate-100">
              {video.title}
            </div>
          )}

          {!fullscreen && (
            <button
              type="button"
              onClick={() => setMinimized((v) => !v)}
              aria-label={minimized ? 'ขยายตัวเล่น YouTube' : 'ย่อตัวเล่น YouTube'}
              title={minimized ? 'ขยายตัวเล่น' : 'ย่อตัวเล่น'}
              className="hw-btn flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-200 cursor-pointer"
            >
              {minimized ? <Maximize2 className="h-3 w-3" /> : <Minimize2 className="h-3 w-3" />}
            </button>
          )}

          {nativeAvailable && onOpenExternalYouTube ? (
            <button
              type="button"
              onClick={() => void handleOpenNativeYouTube()}
              aria-label="เปิดวิดีโอในแอป YouTube"
              title="เปิดในแอป YouTube"
              className="hw-btn flex h-7 shrink-0 items-center justify-center gap-1 rounded-md px-1.5 text-[9px] font-bold text-amber-200 cursor-pointer"
            >
              <ExternalLink className="h-3 w-3" />
              <span>YouTube</span>
            </button>
          ) : (
            <a
              href={externalUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => onWebExternalOpen?.()}
              aria-label="เปิดวิดีโอในแอป YouTube"
              title="เปิดในแอป YouTube"
              className="hw-btn flex h-7 shrink-0 items-center justify-center gap-1 rounded-md px-1.5 text-[9px] font-bold text-amber-200 cursor-pointer"
            >
              <ExternalLink className="h-3 w-3" />
              <span>YouTube</span>
            </a>
          )}

          <button
            type="button"
            onClick={() => {
              setFullscreen((v) => !v);
              setMinimized(false);
            }}
            aria-label={fullscreen ? 'ออกจากโหมดเต็มจอ' : 'ขยายเต็มจอ'}
            title={fullscreen ? 'ออกจากโหมดเต็มจอ' : 'ขยายเต็มจอ'}
            className="hw-btn flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-200 cursor-pointer"
          >
            {fullscreen ? <Minimize2 className="h-3 w-3" /> : <Maximize2 className="h-3 w-3" />}
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดตัวเล่น YouTube"
            title="ปิดตัวเล่น"
            className="hw-btn flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-rose-200 cursor-pointer"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      )}

      {/* Video Surface (kept mounted while minimized using height/opacity so playback continues) */}
      <div
        className={`relative w-full bg-black ${
          nativePip
            ? 'absolute inset-0 h-full w-full'
            : fullscreen
              ? 'h-[calc(100dvh-42px)]'
              : minimized
                ? 'h-0 overflow-hidden opacity-0 pointer-events-none'
                : 'aspect-video'
        }`}
      >
        <iframe
          src={embedUrl}
          title={video.title}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          className="h-full w-full border-0"
        />
      </div>

      {/* Bottom PiP / YouTube Premium note matching Manus */}
      {!effectiveFullscreen && !minimized && (
        <div className="px-2 py-1 text-[8px] leading-snug text-slate-400">
          กด Home เพื่อย่อเป็น PiP · YouTube อาจต้องมี Premium สำหรับเพลงหรือเล่นเบื้องหลัง
        </div>
      )}
    </div>,
    document.body,
  );
}
