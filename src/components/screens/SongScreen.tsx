import React, { useEffect, useRef, useState } from 'react';
import {
  ExternalLink,
  FolderOpen,
  ListMusic,
  Loader2,
  Music,
  Pause,
  Play,
  Plus,
  Radio,
  Repeat,
  Search,
  Shuffle,
  SkipBack,
  SkipForward,
  Trash2,
  X,
} from 'lucide-react';
import { MeterSnapshot, RepeatMode, TrackItem } from '../../types/dsp';
import { formatTime } from '../../audio/dspMath';
import {
  buildSafeYouTubeMusicUrl,
  extractYouTubeVideoId,
  fetchYouTubeSuggested,
  searchYouTube,
  type YouTubeSearchItem,
} from '../../audio/youtubeApi';
import type { ActiveYouTubeVideo } from '../FloatingYouTubePlayer';

interface SongScreenProps {
  tracks: TrackItem[];
  currentTrackId: string | null;
  isPlaying: boolean;
  currentTimeSec: number;
  durationSec: number;
  shuffleOn: boolean;
  repeatMode: RepeatMode;
  meters: MeterSnapshot;
  hasLiveAudio?: boolean;
  onAddFiles: (files: FileList | null) => void;
  onAddYoutubeLink: (url: string, title: string, durationSec?: number, artist?: string) => void;
  extActive: boolean;
  onOpenExternalAudio: () => void;
  onSelectTrack: (id: string) => void;
  onRemoveTrack: (id: string) => void;
  onClearPlaylist: () => void;
  onLoadDemoTracks: () => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onPrev: () => void;
  onPlayPause: () => void;
  onNext: () => void;
  onSeek: (sec: number) => void;
  activeYtVideo: ActiveYouTubeVideo | null;
  onSelectYtVideo: (video: ActiveYouTubeVideo) => void;
}

type VizMode = 'BARS' | 'MIRROR' | 'PEAK';
type YtDrawerTab = 'search' | 'link';

const QUICK_YT_TAGS = ['ลูกทุ่ง', 'หมอลำ', 'สามช่า', 'เบสหนัก ทดสอบลำโพง', 'Acoustic'];

export function SongScreen({
  tracks,
  currentTrackId,
  isPlaying,
  currentTimeSec,
  durationSec,
  shuffleOn,
  repeatMode,
  meters,
  hasLiveAudio = false,
  onAddFiles,
  onAddYoutubeLink,
  extActive,
  onOpenExternalAudio,
  onSelectTrack,
  onRemoveTrack,
  onClearPlaylist,
  onLoadDemoTracks,
  onToggleShuffle,
  onCycleRepeat,
  onPrev,
  onPlayPause,
  onNext,
  onSeek,
  activeYtVideo,
  onSelectYtVideo,
}: SongScreenProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const [vizMode, setVizMode] = useState<VizMode>('BARS');
  const [showPlaylist, setShowPlaylist] = useState(true);

  // YouTube drawer (Search via /api/youtube + Paste Link)
  const [ytOpen, setYtOpen] = useState(false);
  const [ytTab, setYtTab] = useState<YtDrawerTab>('search');
  const [ytQuery, setYtQuery] = useState('');
  const [ytResults, setYtResults] = useState<YouTubeSearchItem[]>([]);
  const [ytLoading, setYtLoading] = useState(false);
  const [ytError, setYtError] = useState<string | null>(null);

  // Link tab state
  const [ytUrl, setYtUrl] = useState('');
  const [ytTitle, setYtTitle] = useState('');

  const currentTrack = tracks.find((t) => t.id === currentTrackId) ?? null;
  const repeatLabel = repeatMode === 'ALL' ? 'วน: ทั้งหมด' : repeatMode === 'ONE' ? 'วน: เพลงเดียว' : 'วน: ปิด';
  const pct = durationSec > 0 ? Math.min(100, (currentTimeSec / durationSec) * 100) : 0;

  // Load suggested videos from youtube-search-api when drawer first opens
  useEffect(() => {
    if (!ytOpen || ytTab !== 'search' || ytResults.length > 0 || ytQuery.trim().length > 0) return;
    let alive = true;
    setYtLoading(true);
    void fetchYouTubeSuggested(9)
      .then((items) => {
        if (alive && items.length > 0) setYtResults(items);
      })
      .finally(() => {
        if (alive) setYtLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [ytOpen, ytTab, ytResults.length, ytQuery]);

  const runYouTubeSearch = async (queryText: string) => {
    const q = queryText.trim();
    if (!q) return;
    setYtQuery(q);
    setYtLoading(true);
    setYtError(null);
    try {
      const items = await searchYouTube(q, 12);
      setYtResults(items);
      if (items.length === 0) {
        setYtError('ไม่พบเพลงที่ตรงกับคำค้นหา ลองคำอื่นนะครับ');
      }
    } catch (err) {
      setYtResults([]);
      setYtError(
        err instanceof Error
          ? `${err.message} (ต้องเชื่อมต่ออินเทอร์เน็ต/เซิร์ฟเวอร์ API)`
          : 'ค้นหา YouTube ไม่สำเร็จ',
      );
    } finally {
      setYtLoading(false);
    }
  };

  const handlePlayYoutubeItem = (item: { id: string; title: string; url: string; durationSec?: number; channel?: string }) => {
    onSelectYtVideo({ id: item.id, title: item.title });
  };

  const cycleViz = () => {
    setVizMode((m) => (m === 'BARS' ? 'MIRROR' : m === 'MIRROR' ? 'PEAK' : 'BARS'));
  };

  const bars = 32;
  const liveViz = isPlaying || hasLiveAudio;
  const barValues = Array.from({ length: bars }, (_, i) => {
    const srcIdx = Math.min(meters.spectrum.length - 1, Math.floor((i / bars) * meters.spectrum.length));
    return liveViz ? Math.max(0.03, meters.spectrum[srcIdx] ?? 0) : 0;
  });

  return (
    <div className="flex flex-col h-full gap-2 p-2 min-h-0">
      {/* Hidden File Inputs */}
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*,.mp3,.m4a,.wav,.flac,.ogg,.aac,.webm,.opus"
        multiple
        className="hidden"
        onChange={(e) => {
          onAddFiles(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={folderInputRef}
        type="file"
        accept="audio/*,.mp3,.m4a,.wav,.flac,.ogg,.aac,.webm,.opus"
        multiple
        className="hidden"
        webkitdirectory=""
        onChange={(e) => {
          onAddFiles(e.target.files);
          e.target.value = '';
        }}
      />

      {/* Action Toolbar */}
      <div className="flex items-center gap-1.5 overflow-x-auto hw-scroll pb-0.5 shrink-0">
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="hw-btn rounded-lg px-3.5 h-9 flex items-center gap-1.5 text-xs font-bold text-slate-100 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5 text-cyan-300" />
          <span>เพิ่มเพลง MP3</span>
        </button>

        <button
          type="button"
          onClick={() => {
            const input = folderInputRef.current;
            const supportsDir = input && 'webkitdirectory' in input;
            if (supportsDir && !/iphone|ipad|ipod/i.test(navigator.userAgent)) {
              input.click();
            } else {
              fileInputRef.current?.click();
            }
          }}
          className="hw-btn rounded-lg px-3.5 h-9 flex items-center gap-1.5 text-xs font-bold text-slate-100 cursor-pointer whitespace-nowrap shrink-0"
        >
          <FolderOpen className="w-3.5 h-3.5 text-amber-300" />
          <span>เพิ่มโฟลเดอร์</span>
        </button>

        <button
          type="button"
          onClick={onLoadDemoTracks}
          className="hw-btn rounded-lg px-3.5 h-9 flex items-center gap-1.5 text-xs font-bold text-slate-100 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Music className="w-3.5 h-3.5 text-blue-300" />
          <span>เพลงในเครื่อง</span>
        </button>

        <button
          type="button"
          onClick={() => setYtOpen((v) => !v)}
          aria-pressed={ytOpen}
          className={`hw-btn rounded-lg px-3.5 h-9 flex items-center gap-1.5 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 ${
            ytOpen ? 'hw-btn-active-red text-rose-200' : 'text-rose-200 border-rose-500/40'
          }`}
        >
          <Play className="w-3 h-3 fill-rose-400 text-rose-400" />
          <span>YouTube</span>
        </button>

        <button
          type="button"
          onClick={onOpenExternalAudio}
          aria-pressed={extActive}
          className={`hw-btn rounded-lg px-3.5 h-9 flex items-center gap-1.5 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 ${
            extActive ? 'hw-btn-active-green text-emerald-200' : 'text-cyan-200 border-cyan-500/40'
          }`}
        >
          <Radio className="w-3.5 h-3.5" />
          <span>{extActive ? 'รับเสียงภายนอก: เปิดอยู่' : 'รับเสียง YouTube/Spotify'}</span>
        </button>

        <button
          type="button"
          onClick={onToggleShuffle}
          aria-pressed={shuffleOn}
          className={`hw-btn rounded-lg px-3.5 h-9 flex items-center gap-1.5 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 ${
            shuffleOn ? 'hw-btn-active-cyan text-cyan-200' : 'text-slate-100'
          }`}
        >
          <Shuffle className="w-3.5 h-3.5" />
          <span>สุ่มเพลง</span>
        </button>

        <button
          type="button"
          onClick={onCycleRepeat}
          className="hw-btn rounded-lg px-3.5 h-9 flex items-center gap-1.5 text-xs font-bold text-slate-100 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Repeat className="w-3.5 h-3.5 text-amber-300" />
          <span>{repeatLabel}</span>
        </button>

        <button
          type="button"
          onClick={() => setShowPlaylist((v) => !v)}
          aria-pressed={showPlaylist}
          className={`hw-btn rounded-lg px-3.5 h-9 flex items-center gap-1.5 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 ${
            showPlaylist ? 'hw-btn-active-amber text-amber-200' : 'text-slate-100'
          }`}
        >
          <ListMusic className="w-3.5 h-3.5" />
          <span>เพลย์ลิสต์</span>
        </button>

        <button
          type="button"
          onClick={onClearPlaylist}
          className="hw-btn rounded-lg px-3.5 h-9 text-xs font-bold text-rose-300 cursor-pointer whitespace-nowrap shrink-0"
        >
          ล้างรายการ
        </button>
      </div>

      {/* Inline YouTube Search API & Link Drawer */}
      {ytOpen && (
        <div className="hw-panel rounded-xl p-2.5 flex flex-col gap-2 shrink-0 max-h-[52vh] overflow-y-auto hw-scroll border-rose-500/35">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setYtTab('search')}
                className={`hw-btn rounded-md px-3 h-7 text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                  ytTab === 'search' ? 'hw-btn-active-red text-rose-100' : 'text-slate-300'
                }`}
              >
                <Search className="w-3.5 h-3.5" />
                <span>ค้นหา YouTube</span>
              </button>
              <button
                type="button"
                onClick={() => setYtTab('link')}
                className={`hw-btn rounded-md px-3 h-7 text-xs font-bold cursor-pointer ${
                  ytTab === 'link' ? 'hw-btn-active-cyan text-cyan-100' : 'text-slate-300'
                }`}
              >
                วางลิงก์
              </button>
            </div>
            <button
              type="button"
              onClick={() => setYtOpen(false)}
              aria-label="ปิดหน้าต่าง YouTube"
              className="hw-btn rounded-md w-7 h-7 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {ytTab === 'search' ? (
            <>
              <form
                className="flex items-center gap-1.5"
                onSubmit={(e) => {
                  e.preventDefault();
                  void runYouTubeSearch(ytQuery);
                }}
              >
                <input
                  type="text"
                  value={ytQuery}
                  onChange={(e) => setYtQuery(e.target.value)}
                  placeholder="พิมพ์ชื่อเพลง หรือศิลปิน เช่น ลูกทุ่ง, หมอลำ..."
                  className="hw-panel-deep rounded-lg px-3 py-1.5 text-xs text-slate-100 flex-1 min-w-[160px] outline-none focus:border-rose-400"
                />
                <button
                  type="submit"
                  disabled={ytLoading || !ytQuery.trim()}
                  className="hw-btn hw-btn-active-red rounded-lg px-3.5 h-8 text-xs font-bold text-rose-100 flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
                >
                  {ytLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                  <span>ค้นหา</span>
                </button>
              </form>

              {/* Quick genre tags */}
              <div className="flex items-center gap-1.5 overflow-x-auto hw-scroll pb-0.5">
                {QUICK_YT_TAGS.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => void runYouTubeSearch(tag)}
                    className="hw-btn rounded-md px-2.5 h-6 text-[10px] font-semibold text-slate-200 hover:text-rose-200 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {tag}
                  </button>
                ))}
              </div>

              {ytError && (
                <div className="text-[11px] text-amber-200 bg-amber-950/50 border border-amber-500/35 rounded-lg px-2.5 py-1.5">
                  {ytError}
                </div>
              )}

              {ytResults.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5 max-h-[240px] overflow-y-auto hw-scroll pr-0.5">
                  {ytResults.map((item) => (
                    <div
                      key={item.id}
                      className="hw-panel-deep rounded-lg p-1.5 flex items-center gap-2 min-w-0 hover:border-rose-400/50"
                    >
                      <img
                        src={item.thumbnail}
                        alt=""
                        loading="lazy"
                        className="w-16 h-11 rounded object-cover shrink-0 bg-[#0b1016]"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-semibold text-slate-100 truncate">{item.title}</div>
                        <div className="text-[9.5px] text-slate-400 truncate">
                          {item.channel} · {item.durationText}
                        </div>
                        <div className="flex items-center gap-1 mt-1">
                          <button
                            type="button"
                            onClick={() => handlePlayYoutubeItem(item)}
                            className="px-2 py-0.5 rounded bg-rose-600/80 hover:bg-rose-500 text-[10px] font-bold text-white cursor-pointer"
                          >
                            เล่น
                          </button>
                          <button
                            type="button"
                            onClick={() => onAddYoutubeLink(item.url, item.title, item.durationSec, item.channel)}
                            className="px-2 py-0.5 rounded bg-[#182430] border border-cyan-500/40 text-[10px] font-semibold text-cyan-200 hover:bg-[#1e3142] cursor-pointer"
                          >
                            + รายการ
                          </button>
                          <a
                            href={buildSafeYouTubeMusicUrl(item.id)}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`เปิด ${item.title} ใน YouTube Music`}
                            className="px-1.5 py-0.5 rounded bg-[#18202b] border border-[#304054] text-[10px] text-slate-300 hover:text-white inline-flex items-center gap-0.5"
                          >
                            <ExternalLink className="w-2.5 h-2.5" />
                            <span>แอป</span>
                          </a>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <form
              className="flex flex-wrap items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                const trimmed = ytUrl.trim();
                if (!trimmed) return;
                const vid = extractYouTubeVideoId(trimmed);
                const finalTitle = ytTitle.trim() || (vid ? `YouTube (${vid})` : trimmed);
                onAddYoutubeLink(trimmed, finalTitle);
                if (vid) onSelectYtVideo({ id: vid, title: finalTitle });
                setYtUrl('');
                setYtTitle('');
              }}
            >
              <input
                type="url"
                value={ytUrl}
                onChange={(e) => setYtUrl(e.target.value)}
                placeholder="วางลิงก์ YouTube เช่น https://youtu.be/..."
                required
                className="hw-panel-deep rounded px-2.5 py-1.5 text-xs text-slate-100 flex-1 min-w-[200px] outline-none focus:border-cyan-400"
              />
              <input
                type="text"
                value={ytTitle}
                onChange={(e) => setYtTitle(e.target.value)}
                placeholder="ชื่อเพลง (ไม่บังคับ)"
                className="hw-panel-deep rounded px-2.5 py-1.5 text-xs text-slate-100 w-48 outline-none focus:border-cyan-400"
              />
              <button type="submit" className="hw-btn hw-btn-active-cyan rounded px-4 py-1.5 text-xs font-bold text-cyan-200 cursor-pointer">
                เพิ่ม & เปิดเล่น
              </button>
            </form>
          )}
        </div>
      )}

      {/* Floating YouTube Mini-Player hint when active */}
      {activeYtVideo && (
        <div className="hw-panel rounded-xl px-3 py-2 flex items-center justify-between gap-2 shrink-0 border-rose-500/35 text-[11px] text-slate-300">
          <div className="flex items-center gap-1.5 min-w-0">
            <Play className="w-3.5 h-3.5 fill-rose-400 text-rose-400 shrink-0" />
            <span className="truncate">
              กำลังเปิดในหน้าต่างลอย: <strong className="text-rose-100">{activeYtVideo.title}</strong> (ลากย้าย / ย่อ / สลับหน้า EQ ได้ต่อเนื่อง)
            </span>
          </div>
        </div>
      )}

      {/* Split Main Body: Playlist + LED Spectrum */}
      <div className="flex-1 min-h-0 flex flex-col md:flex-row gap-2">
        {showPlaylist && (
          <div className="hw-panel-deep rounded-xl md:w-[46%] min-h-[140px] short:min-h-0 p-2 short:p-1.5 overflow-y-auto hw-scroll flex flex-col gap-1 short:gap-0.5">
            {tracks.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-slate-400 text-xs gap-2 p-6">
                <span>ยังไม่มีเพลงในเพลย์ลิสต์</span>
                <button
                  type="button"
                  onClick={onLoadDemoTracks}
                  className="hw-btn rounded-lg px-4 py-2 text-xs font-bold text-cyan-300 cursor-pointer"
                >
                  โหลดเพลงเดโมทดสอบเสียง
                </button>
              </div>
            ) : (
              tracks.map((t, idx) => {
                const active = t.id === currentTrackId;
                return (
                  <div
                    key={t.id}
                    className={`rounded-lg px-3 py-2 short:px-2.5 short:py-1 flex items-center justify-between gap-2 transition-colors ${
                      active
                        ? 'bg-[#172830] border border-cyan-500/50 text-cyan-200'
                        : 'bg-[#0f141b] border border-[#1f2937] text-slate-200 hover:border-slate-500'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectTrack(t.id)}
                      className="flex items-center gap-2 text-left flex-1 min-w-0 cursor-pointer"
                    >
                      <span className="font-mono-tech text-xs text-slate-400 w-5 shrink-0">
                        {idx + 1}.
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">{t.title}</div>
                        <div className="text-[10px] text-slate-400 truncate">
                          {t.kind === 'demo' ? 'เพลงเดโมในระบบ' : t.kind === 'youtube' ? 'YouTube' : 'ไฟล์เสียงในเครื่อง'} · {formatTime(t.durationSec)}
                        </div>
                      </div>
                    </button>
                    <button
                      type="button"
                      aria-label={`ลบเพลง ${t.title}`}
                      onClick={() => onRemoveTrack(t.id)}
                      className="p-1 text-slate-400 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* Tap-to-cycle LED Spectrum Visualizer */}
        <button
          type="button"
          onClick={cycleViz}
          className="hw-panel-deep rounded-xl flex-1 min-h-[160px] short:min-h-0 p-3 short:p-2 relative flex flex-col justify-between cursor-pointer text-left"
          aria-label="แตะเพื่อเปลี่ยนแบบสเปกตรัม"
        >
          <div className="text-center text-xs text-slate-300 font-medium">
            {liveViz
              ? `สเปกตรัมสด · โหมด ${vizMode} · แตะเพื่อเปลี่ยนแบบ`
              : 'เปิดเพลงแล้วจะเห็นสเปกตรัม · แตะเพื่อเปลี่ยนแบบ'}
          </div>
          <div className="flex-1 flex items-end gap-[3px] pt-4 pb-1" data-testid="song-spectrum">
            {barValues.map((val, i) => {
              const segs = 16;
              const lit = Math.round(val * segs);
              const mirrorPad = vizMode === 'MIRROR' ? Math.max(0, (segs - lit) / 2) : 0;
              return (
                <div key={i} className="flex-1 flex flex-col-reverse gap-[2px] h-full justify-start">
                  {Array.from({ length: segs }).map((_, s) => {
                    const isLit =
                      vizMode === 'MIRROR'
                        ? s >= mirrorPad && s < mirrorPad + lit
                        : vizMode === 'PEAK'
                          ? s === Math.max(0, lit - 1) || (s < lit && s % 2 === 0)
                          : s < lit;
                    const color =
                      s === 0 && !liveViz
                        ? '#cbd5e1'
                        : s > 12
                          ? '#f472b6'
                          : s > 8
                            ? '#f4b44a'
                            : '#53d8d1';
                    return (
                      <div
                        key={s}
                        className="w-full flex-1 rounded-[1px]"
                        style={{
                          backgroundColor: s === 0 && !liveViz ? '#d1d5db' : isLit ? color : '#141a23',
                          opacity: s === 0 && !liveViz ? 0.9 : isLit ? 0.95 : 0.75,
                        }}
                      />
                    );
                  })}
                </div>
              );
            })}
          </div>
        </button>
      </div>

      {/* Bottom Transport Bar */}
      <div className="shrink-0 flex flex-col gap-1.5 pt-1">
        <div className="text-xs font-semibold text-cyan-300 truncate px-1">
          {currentTrack ? currentTrack.title : 'ยังไม่ได้เล่นเพลง'}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="เพลงก่อนหน้า"
            onClick={onPrev}
            className="hw-btn rounded-lg w-12 h-10 flex items-center justify-center text-slate-100 cursor-pointer shrink-0"
          >
            <SkipBack className="w-4 h-4 fill-current" />
          </button>
          <button
            type="button"
            aria-label={isPlaying ? 'หยุดเพลง' : 'เล่นเพลง'}
            onClick={onPlayPause}
            className={`hw-btn rounded-lg w-14 h-10 flex items-center justify-center cursor-pointer shrink-0 ${
              isPlaying ? 'hw-btn-active-cyan text-cyan-200' : 'text-slate-100'
            }`}
          >
            {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current" />}
          </button>
          <button
            type="button"
            aria-label="เพลงถัดไป"
            onClick={onNext}
            className="hw-btn rounded-lg w-12 h-10 flex items-center justify-center text-slate-100 cursor-pointer shrink-0"
          >
            <SkipForward className="w-4 h-4 fill-current" />
          </button>

          <input
            type="range"
            min={0}
            max={Math.max(1, durationSec)}
            step={0.5}
            value={Math.min(currentTimeSec, Math.max(1, durationSec))}
            aria-label="เลื่อนเวลาเพลง"
            onChange={(e) => onSeek(parseFloat(e.target.value))}
            className="hw-slider hw-slider-cyan flex-1"
            style={{ ['--pct' as string]: `${pct}%` }}
          />

          <span className="font-mono-tech text-xs text-slate-300 w-16 text-right shrink-0">
            {durationSec > 0 ? `${formatTime(currentTimeSec)}` : '-:--'}
          </span>
        </div>
      </div>
    </div>
  );
}
