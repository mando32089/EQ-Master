import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AdvState,
  CarState,
  DspProfile,
  DynPreset,
  DynState,
  EqLightMode,
  EqState,
  FxState,
  KtvMode,
  KtvState,
  MeterSnapshot,
  MixSends,
  OutputDeviceId,
  ParametricPoint,
  PartyState,
  PresetRecord,
  RepeatMode,
  SavedAppState,
  SpaState,
  TabId,
  TestSignalType,
  TrackItem,
  VuSource,
  XovState,
} from './types/dsp';
import { decodePresetPayload, resampleCurve } from './audio/dspMath';
import {
  applyPresetToProfile,
  BUILTIN_PRESETS,
  buildAllBandCounts,
  createDefaultAppState,
  createDefaultProfile,
} from './audio/presets';
import { DEMO_TRACKS, dspEngine } from './audio/dspEngine';
import { extractYouTubeVideoId } from './audio/youtubeApi';
import {
  getNativeAudioLevels,
  getNativeSystemEqStatus,
  isNativeAndroidEqAvailable,
  openAndroidAppSettings,
  openAndroidBatterySettings,
  openAndroidSystemEqPanel,
  openAndroidYouTubeVideo,
  reattachNativeSystemEq,
  startNativeSystemEq,
  stopNativeSystemEq,
  syncNativeSystemEqSettings,
} from './audio/nativeSystemEq';
import { ConsoleHeader } from './components/ConsoleHeader';
import { MixScreen } from './components/screens/MixScreen';
import { EqScreen } from './components/screens/EqScreen';
import { ParScreen } from './components/screens/ParScreen';
import { FxScreen } from './components/screens/FxScreen';
import { DynScreen } from './components/screens/DynScreen';
import { SpaScreen } from './components/screens/SpaScreen';
import { XovScreen } from './components/screens/XovScreen';
import { ConScreen } from './components/screens/ConScreen';
import { PreScreen } from './components/screens/PreScreen';
import { SongScreen } from './components/screens/SongScreen';
import {
  FloatingYouTubePlayer,
  type ActiveYouTubeVideo,
} from './components/FloatingYouTubePlayer';
import { KtvScreen } from './components/screens/KtvScreen';
import { DjScreen } from './components/screens/DjScreen';
import { PartyScreen } from './components/screens/PartyScreen';
import { CarScreen } from './components/screens/CarScreen';
import { MicScreen } from './components/screens/MicScreen';
import { RtaScreen } from './components/screens/RtaScreen';
import { VuScreen } from './components/screens/VuScreen';
import { SigScreen } from './components/screens/SigScreen';
import { LinkScreen } from './components/screens/LinkScreen';
import { AdvScreen } from './components/screens/AdvScreen';
import { HelpScreen } from './components/screens/HelpScreen';
import {
  ConfirmResetModal,
  EarTuneModal,
  ExternalAudioModal,
  FullscreenVisualizer,
  OutputDeviceModal,
  SavePresetModal,
} from './components/Overlays';
import { OfflineIndicator } from './components/PWAControls';

const STORAGE_KEY = 'guydspeg_pro_state_v1';

const EMPTY_METERS: MeterSnapshot = {
  rmsDb: -96,
  peakDb: -96,
  subRmsDb: -96,
  subPeakDb: -96,
  micDb: -96,
  dominantHz: 0,
  fps: 60,
  spectrum: new Float32Array(48),
  clipWarning: false,
  feedbackDetected: false,
  subEnergy: 0,
  midEnergy: 0,
  highEnergy: 0,
  beatPulse: 0,
};

function loadInitialState(): SavedAppState {
  const def = createDefaultAppState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SavedAppState>;
      if (parsed && typeof parsed === 'object' && parsed.profile) {
        return {
          ...def,
          ...parsed,
          profile: {
            ...def.profile,
            ...parsed.profile,
            mix: { ...def.profile.mix, ...(parsed.profile.mix ?? {}) },
            eq: {
              ...def.profile.eq,
              ...(parsed.profile.eq ?? {}),
              bandsL: { ...def.profile.eq.bandsL, ...(parsed.profile.eq?.bandsL ?? {}) },
              bandsR: { ...def.profile.eq.bandsR, ...(parsed.profile.eq?.bandsR ?? {}) },
            },
            fx: { ...def.profile.fx, ...(parsed.profile.fx ?? {}) },
            dyn: {
              ...def.profile.dyn,
              ...(parsed.profile.dyn ?? {}),
              low: { ...def.profile.dyn.low, ...(parsed.profile.dyn?.low ?? {}) },
              mid: { ...def.profile.dyn.mid, ...(parsed.profile.dyn?.mid ?? {}) },
              high: { ...def.profile.dyn.high, ...(parsed.profile.dyn?.high ?? {}) },
            },
            spa: { ...def.profile.spa, ...(parsed.profile.spa ?? {}) },
            xov: { ...def.profile.xov, ...(parsed.profile.xov ?? {}) },
            party: { ...def.profile.party, ...(parsed.profile.party ?? {}) },
            car: { ...def.profile.car, ...(parsed.profile.car ?? {}) },
          },
          ktv: { ...def.ktv, ...(parsed.ktv ?? {}) },
          adv: {
            ...def.adv,
            ...(parsed.adv ?? {}),
            eqLightsOn:
              typeof parsed.adv?.eqLightsOn === 'boolean' ? parsed.adv.eqLightsOn : def.adv.eqLightsOn,
            eqLightsMode:
              parsed.adv?.eqLightsMode && ['BEAT', 'SPECTRUM', 'SUB', 'OFF'].includes(parsed.adv.eqLightsMode)
                ? parsed.adv.eqLightsMode
                : def.adv.eqLightsMode,
          },
          userPresets: Array.isArray(parsed.userPresets) ? parsed.userPresets : [],
          quickSlots:
            Array.isArray(parsed.quickSlots) && parsed.quickSlots.length === 4
              ? parsed.quickSlots
              : [null, null, null, null],
          outputProfiles: parsed.outputProfiles ?? {},
        };
      }
    }
  } catch {
    // Corrupt storage falls back cleanly to defaults
  }
  return def;
}

export default function App() {
  const [state, setState] = useState<SavedAppState>(loadInitialState);
  const [activeTab, setActiveTab] = useState<TabId>('MIX');
  const [locked, setLocked] = useState(false);
  const [isAuditioningDry, setIsAuditioningDry] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Audio player state
  const [tracks, setTracks] = useState<TrackItem[]>(DEMO_TRACKS);
  const [currentTrackId, setCurrentTrackId] = useState<string | null>(DEMO_TRACKS[0].id);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTimeSec, setCurrentTimeSec] = useState(0);
  const [durationSec, setDurationSec] = useState(DEMO_TRACKS[0].durationSec);
  const [shuffleOn, setShuffleOn] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('ALL');

  // Tools / Signals
  const [activeTestSignal, setActiveTestSignal] = useState<TestSignalType | null>(null);
  const [micError, setMicError] = useState<string | null>(null);
  const [vuCaptureOn, setVuCaptureOn] = useState(false);
  const [vuSource, setVuSource] = useState<VuSource>('AUTO');
  const [meters, setMeters] = useState<MeterSnapshot>(EMPTY_METERS);

  // Modals
  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [outputModalOpen, setOutputModalOpen] = useState(false);
  const [earModalOpen, setEarModalOpen] = useState(false);
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [fullscreenViz, setFullscreenViz] = useState(false);
  const [extModalOpen, setExtModalOpen] = useState(false);
  const [extAccepted, setExtAccepted] = useState(false);
  const [extActive, setExtActive] = useState(false);
  const [extLabel, setExtLabel] = useState('');
  const [extError, setExtError] = useState<string | null>(null);
  const [extBusy, setExtBusy] = useState(false);
  const [nativeAvailable] = useState<boolean>(() => isNativeAndroidEqAvailable());
  const [nativeActive, setNativeActive] = useState(false);
  const [nativeMode, setNativeMode] = useState('');
  const [nativeSessions, setNativeSessions] = useState(0);
  const [nativeHasControl, setNativeHasControl] = useState(true);
  const [nativeVisualizerActive, setNativeVisualizerActive] = useState(false);
  const [sleepEndTs, setSleepEndTs] = useState<number | null>(null);
  const [sleepMinutesLeft, setSleepMinutesLeft] = useState<number | null>(null);
  const [activeYtVideo, setActiveYtVideo] = useState<ActiveYouTubeVideo | null>(null);

  // Object URL registry to prevent memory leaks when tracks are deleted
  const objectUrlsRef = useRef<string[]>([]);
  const demoElapsedRef = useRef(0);
  const nativeActiveRef = useRef(false);
  const isPlayingRef = useRef(false);
  const nativeMetersRef = useRef<MeterSnapshot | null>(null);
  const latestDspRef = useRef({
    dspOn: state.dspOn,
    superDspOn: state.superDspOn,
    profile: state.profile,
    antiClipOn: state.adv.antiClipOn,
    latencyMode: state.adv.latencyMode,
    isAuditioningDry,
  });

  useEffect(() => {
    nativeActiveRef.current = nativeActive;
    isPlayingRef.current = isPlaying;
    latestDspRef.current = {
      dspOn: state.dspOn,
      superDspOn: state.superDspOn,
      profile: state.profile,
      antiClipOn: state.adv.antiClipOn,
      latencyMode: state.adv.latencyMode,
      isAuditioningDry,
    };
  }, [nativeActive, isPlaying, state.dspOn, state.superDspOn, state.profile, state.adv.antiClipOn, state.adv.latencyMode, isAuditioningDry]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2400);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Persist state to localStorage (debounced so live fader/EQ drags never stutter)
  const latestStateRef = useRef(state);
  latestStateRef.current = state;
  useEffect(() => {
    const t = window.setTimeout(() => {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(latestStateRef.current));
      } catch {
        // Ignore quota errors
      }
    }, 400);
    return () => window.clearTimeout(t);
  }, [state]);

  useEffect(() => {
    const flush = () => {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(latestStateRef.current));
      } catch {
        // Ignore quota errors
      }
    };
    const onVis = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      flush();
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  // Check URL hash for shared preset code on mount
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const hash = window.location.hash;
    if (hash.startsWith('#preset=')) {
      const code = hash.slice('#preset='.length);
      const res = decodePresetPayload(code);
      if (res.ok) {
        setState((prev) => ({
          ...prev,
          userPresets: [res.preset, ...prev.userPresets],
          activePresetId: res.preset.id,
          profile: applyPresetToProfile(prev.profile, res.preset),
        }));
        showToast(`นำเข้าพรีเซ็ต "${res.preset.name}" จากลิงก์แล้ว`);
        window.history.replaceState(null, '', window.location.pathname);
      }
    }
  }, [showToast]);

  // Sync settings to real-time Web Audio DSP Engine + Android Native System EQ (when inside APK)
  useEffect(() => {
    const effectiveDspOn = state.dspOn && !isAuditioningDry;
    dspEngine.applySettings(effectiveDspOn, state.superDspOn, state.profile, state.adv.antiClipOn);
    if (nativeAvailable) {
      syncNativeSystemEqSettings(
        effectiveDspOn,
        state.superDspOn,
        state.profile,
        state.adv.antiClipOn,
        state.adv.latencyMode,
      );
    }
  }, [
    state.dspOn,
    state.superDspOn,
    state.profile,
    state.adv.antiClipOn,
    state.adv.latencyMode,
    isAuditioningDry,
    nativeAvailable,
  ]);

  // Restore & re-attach Android SystemEq when returning from YouTube Music / Spotify
  useEffect(() => {
    if (!nativeAvailable) return;
    let alive = true;
    const applyStatus = (status: Awaited<ReturnType<typeof getNativeSystemEqStatus>>) => {
      if (!alive || !status) return;
      setNativeActive(status.running);
      setNativeMode(status.mode);
      setNativeSessions(status.activeSessions);
      setNativeHasControl(status.hasControl !== false);
      setNativeVisualizerActive(Boolean(status.visualizerActive));
      if (status.running) {
        setExtActive(true);
        setExtLabel('ระบบทั้งเครื่อง (Android System EQ)');
      } else {
        nativeMetersRef.current = null;
      }
    };
    const refresh = async () => {
      const status = await getNativeSystemEqStatus();
      applyStatus(status);
    };
    void refresh();
    const onVis = () => {
      if (document.visibilityState === 'visible') {
        void (async () => {
          if (nativeActiveRef.current) {
            const re = await reattachNativeSystemEq();
            applyStatus(re);
            const cur = latestDspRef.current;
            syncNativeSystemEqSettings(
              cur.dspOn && !cur.isAuditioningDry,
              cur.superDspOn,
              cur.profile,
              cur.antiClipOn,
              cur.latencyMode,
              true,
            );
          } else {
            await refresh();
          }
        })();
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      alive = false;
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [nativeAvailable]);

  // Poll Android Visualizer(0) audio levels so beat-reactive lights dance to YouTube Music / Spotify
  useEffect(() => {
    if (!nativeAvailable || !nativeActive) {
      nativeMetersRef.current = null;
      return;
    }
    let alive = true;
    const iv = window.setInterval(() => {
      if (isPlayingRef.current || dspEngine.getExternalCaptureStatus().active) return;
      void getNativeAudioLevels().then((levels) => {
        if (!alive || !levels) return;
        setNativeVisualizerActive(Boolean(levels.active));
        if (!levels.active) {
          nativeMetersRef.current = null;
          return;
        }
        const rmsDb = levels.rms > 0.002 ? Math.max(-60, Math.min(0, 20 * Math.log10(levels.rms))) : -96;
        const subRmsDb = levels.sub > 0.002 ? Math.max(-60, Math.min(0, 20 * Math.log10(levels.sub))) : -96;
        const src10 = Array.isArray(levels.spectrum10) && levels.spectrum10.length > 0 ? levels.spectrum10 : new Array(10).fill(0);
        const spec48 = Float32Array.from(resampleCurve(src10, 48).map((v) => Math.max(0, Math.min(1, v))));
        nativeMetersRef.current = {
          rmsDb,
          peakDb: Math.min(0, rmsDb + 3),
          subRmsDb,
          subPeakDb: Math.min(0, subRmsDb + 3),
          micDb: -96,
          dominantHz: Math.round(60 + levels.mid * 900 + levels.high * 3200),
          fps: 12,
          spectrum: spec48,
          clipWarning: levels.rms > 0.96,
          feedbackDetected: false,
          subEnergy: Math.max(0, Math.min(1, levels.sub)),
          midEnergy: Math.max(0, Math.min(1, levels.mid)),
          highEnergy: Math.max(0, Math.min(1, levels.high)),
          beatPulse: Math.max(0, Math.min(1, levels.beat)),
        };
      });
    }, 80);
    return () => {
      alive = false;
      window.clearInterval(iv);
    };
  }, [nativeAvailable, nativeActive]);

  // Real Screen Wake Lock API for state.adv.stayAwake
  useEffect(() => {
    const wlApi = (navigator as Navigator & {
      wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
    }).wakeLock;
    if (!state.adv.stayAwake || !wlApi?.request) return;
    let sentinel: { release: () => Promise<void> } | null = null;
    let active = true;
    const acquire = () => {
      if (!active || document.visibilityState !== 'visible') return;
      wlApi.request('screen').then((s) => {
        if (!active) {
          s.release().catch(() => {});
          return;
        }
        sentinel = s;
      }).catch(() => {
        // Unsupported or battery-saver blocked
      });
    };
    acquire();
    const onVis = () => {
      if (document.visibilityState === 'visible') acquire();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', onVis);
      sentinel?.release().catch(() => {});
    };
  }, [state.adv.stayAwake]);

  useEffect(() => {
    dspEngine.applyKtvSettings(state.ktv, state.adv.antiFeedbackGlobal, state.profile.mix.mic);
  }, [state.ktv, state.adv.antiFeedbackGlobal, state.profile.mix.mic]);

  // ESC closes modals / fullscreen visualizer
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setFullscreenViz(false);
        setSaveModalOpen(false);
        setOutputModalOpen(false);
        setEarModalOpen(false);
        setResetModalOpen(false);
        setExtModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Sleep timer countdown auto-pauses audio when expired
  useEffect(() => {
    if (sleepEndTs === null) {
      setSleepMinutesLeft(null);
      return;
    }
    const tick = () => {
      const remMs = sleepEndTs - Date.now();
      if (remMs <= 0) {
        setSleepEndTs(null);
        setSleepMinutesLeft(null);
        dspEngine.pausePlayer();
        dspEngine.stopDemoLoop();
        dspEngine.stopTestSignal();
        setIsPlaying(false);
        setActiveTestSignal(null);
        showToast('ครบเวลาที่ตั้งไว้ · หยุดเสียงอัตโนมัติแล้ว');
        return;
      }
      setSleepMinutesLeft(Math.max(1, Math.ceil(remMs / 60000)));
    };
    tick();
    const iv = window.setInterval(tick, 10000);
    return () => window.clearInterval(iv);
  }, [sleepEndTs, showToast]);

  // Cross-OS audio resume on user gesture & returning from background/calls (iOS/Android/Desktop)
  useEffect(() => {
    const resume = () => dspEngine.resumeIfNeeded();
    const onVis = () => {
      if (document.visibilityState === 'visible') resume();
    };
    window.addEventListener('pointerdown', resume, { passive: true });
    window.addEventListener('touchstart', resume, { passive: true });
    window.addEventListener('keydown', resume, { passive: true });
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('pointerdown', resume);
      window.removeEventListener('touchstart', resume);
      window.removeEventListener('keydown', resume);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  // Best-effort screen orientation preference (gracefully skipped on iOS Safari / desktop)
  useEffect(() => {
    const orient = (screen as Screen & {
      orientation?: { lock?: (mode: string) => Promise<void>; unlock?: () => void };
    }).orientation;
    if (!orient) return;
    if (state.adv.orientation === 'AUTO') {
      try {
        orient.unlock?.();
      } catch {
        // Ignore unsupported environments
      }
      return;
    }
    const target = state.adv.orientation === 'LANDSCAPE' ? 'landscape' : 'portrait';
    orient.lock?.(target)?.catch(() => {
      // Orientation lock requires fullscreen/installed mode on supported OSes
    });
  }, [state.adv.orientation]);

  // Cleanup object URLs & AudioContext on unmount
  useEffect(() => {
    return () => {
      objectUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
      dspEngine.dispose();
    };
  }, []);

  // Expose read-only audio node snapshot for automated DSP verification
  useEffect(() => {
    (window as unknown as { __eqMasterAudioSnapshot?: () => ReturnType<typeof dspEngine.getAudioDebugSnapshot> }).__eqMasterAudioSnapshot =
      () => dspEngine.getAudioDebugSnapshot();
    return () => {
      delete (window as unknown as { __eqMasterAudioSnapshot?: () => ReturnType<typeof dspEngine.getAudioDebugSnapshot> }).__eqMasterAudioSnapshot;
    };
  }, []);

  // Throttled 20fps metering loop (merges native Android Visualizer levels when active)
  useEffect(() => {
    const iv = window.setInterval(() => {
      if (nativeActiveRef.current && !isPlayingRef.current && !dspEngine.getExternalCaptureStatus().active && nativeMetersRef.current) {
        setMeters(nativeMetersRef.current);
        return;
      }
      const snap = dspEngine.sampleMeters();
      setMeters({
        ...snap,
        spectrum: new Float32Array(snap.spectrum),
      });
    }, 55);
    return () => window.clearInterval(iv);
  }, []);

  // Demo track elapsed progress timer + HTMLAudioElement sync
  useEffect(() => {
    if (!isPlaying) return;
    const track = tracks.find((t) => t.id === currentTrackId);
    if (!track) return;

    const iv = window.setInterval(() => {
      if (track.kind === 'file') {
        const el = dspEngine.getAudioElement();
        if (el) {
          setCurrentTimeSec(el.currentTime || 0);
          if (Number.isFinite(el.duration) && el.duration > 0) setDurationSec(el.duration);
          if (el.ended) {
            if (repeatMode === 'ONE') {
              el.currentTime = 0;
              el.play().catch(() => {});
            } else if (repeatMode === 'ALL' && tracks.length > 0) {
              const curIdx = tracks.findIndex((x) => x.id === currentTrackId);
              const nextIdx = shuffleOn
                ? Math.floor(Math.random() * tracks.length)
                : (curIdx + 1) % tracks.length;
              const nextT = tracks[nextIdx];
              setCurrentTrackId(nextT.id);
              setCurrentTimeSec(0);
              setDurationSec(nextT.durationSec);
              if (nextT.kind === 'file' && nextT.url) dspEngine.playFileTrack(nextT.url);
              else if (nextT.kind === 'demo' && nextT.demoType) dspEngine.startDemoLoop(nextT.demoType);
            } else {
              setIsPlaying(false);
            }
          }
        }
      } else {
        const nextSec = demoElapsedRef.current + 0.5;
        if (nextSec >= track.durationSec) {
          if (repeatMode === 'ONE') {
            demoElapsedRef.current = 0;
            setCurrentTimeSec(0);
          } else if (repeatMode === 'ALL' && tracks.length > 0) {
            const curIdx = tracks.findIndex((x) => x.id === currentTrackId);
            const nextIdx = shuffleOn
              ? Math.floor(Math.random() * tracks.length)
              : (curIdx + 1) % tracks.length;
            const nextT = tracks[nextIdx];
            demoElapsedRef.current = 0;
            setCurrentTimeSec(0);
            if (nextT && nextT.id !== track.id) {
              setCurrentTrackId(nextT.id);
              setDurationSec(nextT.durationSec);
              if (nextT.kind === 'file' && nextT.url) dspEngine.playFileTrack(nextT.url);
              else if (nextT.kind === 'demo' && nextT.demoType) dspEngine.startDemoLoop(nextT.demoType);
            }
          } else {
            dspEngine.stopDemoLoop();
            setIsPlaying(false);
            demoElapsedRef.current = track.durationSec;
            setCurrentTimeSec(track.durationSec);
          }
        } else {
          demoElapsedRef.current = nextSec;
          setCurrentTimeSec(nextSec);
        }
      }
    }, 500);
    return () => window.clearInterval(iv);
  }, [isPlaying, tracks, currentTrackId, repeatMode, shuffleOn]);

  const allPresets = useMemo(
    () => [...BUILTIN_PRESETS, ...state.userPresets],
    [state.userPresets],
  );

  // ===== Profile Mutation Helpers =====
  const updateProfile = useCallback((fn: (p: DspProfile) => DspProfile) => {
    setState((prev) => ({ ...prev, profile: fn(prev.profile) }));
  }, []);

  const handleUpdateMix = useCallback(
    (patch: Partial<MixSends>) => updateProfile((p) => ({ ...p, mix: { ...p.mix, ...patch } })),
    [updateProfile],
  );

  const handleUpdateEq = useCallback(
    (patch: Partial<EqState>) => updateProfile((p) => ({ ...p, eq: { ...p.eq, ...patch } })),
    [updateProfile],
  );

  const handleSetEqBand = useCallback(
    (ch: 'L' | 'R', index: number, value: number) => {
      updateProfile((p) => {
        const cnt = p.eq.activeBandCount;
        const nextL = [...(p.eq.bandsL[cnt] ?? new Array(cnt).fill(0))];
        const nextR = [...(p.eq.bandsR[cnt] ?? new Array(cnt).fill(0))];
        if (p.eq.linkLR) {
          nextL[index] = value;
          nextR[index] = value;
        } else if (ch === 'L') {
          nextL[index] = value;
        } else {
          nextR[index] = value;
        }
        return {
          ...p,
          eq: {
            ...p.eq,
            bandsL: { ...p.eq.bandsL, [cnt]: nextL },
            bandsR: { ...p.eq.bandsR, [cnt]: nextR },
          },
        };
      });
    },
    [updateProfile],
  );

  const handleUpdateFx = useCallback(
    (patch: Partial<FxState>) => updateProfile((p) => ({ ...p, fx: { ...p.fx, ...patch } })),
    [updateProfile],
  );

  const handleUpdateDyn = useCallback(
    (patch: Partial<DynState>) => updateProfile((p) => ({ ...p, dyn: { ...p.dyn, ...patch } })),
    [updateProfile],
  );

  const handleApplyDynPreset = useCallback(
    (preset: DynPreset) => {
      updateProfile((p) => {
        if (preset === 'OFF') {
          return { ...p, dyn: { ...p.dyn, preset, gateOn: false, compOn: false, limiterOn: false } };
        }
        const cfg: Record<Exclude<DynPreset, 'OFF'>, Partial<DynState>> = {
          GENTLE: { compOn: true, limiterOn: true, gainAllDb: 0, mid: { ...p.dyn.mid, thresh: -22, ratio: 1.8 } },
          PUNCHY: { compOn: true, limiterOn: true, gainAllDb: 1.5, low: { ...p.dyn.low, thresh: -18, ratio: 3.5 }, mid: { ...p.dyn.mid, thresh: -20, ratio: 2.8 } },
          NIGHT: { compOn: true, limiterOn: true, gainAllDb: -2, mid: { ...p.dyn.mid, thresh: -30, ratio: 4.0 }, limiterCeilingDb: -2.0 },
          LOUD: { compOn: true, limiterOn: true, gainAllDb: 3.5, mid: { ...p.dyn.mid, thresh: -16, ratio: 4.5 }, limiterCeilingDb: -0.5 },
        };
        return { ...p, dyn: { ...p.dyn, preset, ...cfg[preset] } };
      });
      showToast(`ใช้โปรไฟล์ไดนามิกส์ ${preset}`);
    },
    [updateProfile, showToast],
  );

  const handleUpdateSpa = useCallback(
    (patch: Partial<SpaState>) => updateProfile((p) => ({ ...p, spa: { ...p.spa, ...patch } })),
    [updateProfile],
  );

  const handleUpdateXov = useCallback(
    (patch: Partial<XovState>) => updateProfile((p) => ({ ...p, xov: { ...p.xov, ...patch } })),
    [updateProfile],
  );

  const handleUpdateParty = useCallback(
    (patch: Partial<PartyState>) => updateProfile((p) => ({ ...p, party: { ...p.party, ...patch } })),
    [updateProfile],
  );

  const handleUpdateCar = useCallback(
    (patch: Partial<CarState>) => updateProfile((p) => ({ ...p, car: { ...p.car, ...patch } })),
    [updateProfile],
  );

  const handleUpdateAdv = useCallback((patch: Partial<AdvState>) => {
    setState((prev) => ({ ...prev, adv: { ...prev.adv, ...patch } }));
  }, []);

  const handleSelectPreset = useCallback(
    (id: string) => {
      const found = allPresets.find((p) => p.id === id);
      if (!found) return;
      setState((prev) => ({
        ...prev,
        activePresetId: found.id,
        profile: applyPresetToProfile(prev.profile, found),
      }));
      showToast(`ใช้พรีเซ็ต ${found.name}`);
    },
    [allPresets, showToast],
  );

  const handleSaveNewPreset = useCallback(
    (name: string, subtitle: string) => {
      const newPreset: PresetRecord = {
        id: `user_${Date.now()}`,
        name,
        subtitle,
        isUser: true,
        bands30: [...(state.profile.eq.bandsL[30] ?? new Array(30).fill(0))],
      };
      setState((prev) => ({
        ...prev,
        userPresets: [newPreset, ...prev.userPresets],
        activePresetId: newPreset.id,
        profile: { ...prev.profile, name },
      }));
      showToast(`บันทึกพรีเซ็ต "${name}" แล้ว`);
    },
    [state.profile.eq.bandsL, showToast],
  );

  const handleSelectOutputDevice = useCallback(
    (nextDevice: OutputDeviceId) => {
      setState((prev) => {
        const nextProfiles = prev.adv.rememberPerOutput
          ? { ...prev.outputProfiles, [prev.outputDevice]: prev.profile }
          : prev.outputProfiles;
        const recalled = prev.adv.rememberPerOutput ? nextProfiles[nextDevice] : undefined;
        return {
          ...prev,
          outputDevice: nextDevice,
          outputProfiles: nextProfiles,
          profile: recalled ?? prev.profile,
        };
      });
      showToast(`สลับช่องออกเสียงเป็น ${nextDevice.replace('_', ' ')}`);
    },
    [showToast],
  );

  // ===== Transport Actions =====
  const playTrackById = useCallback(
    (id: string) => {
      const track = tracks.find((t) => t.id === id);
      if (!track) return;
      setCurrentTrackId(id);
      demoElapsedRef.current = 0;
      setCurrentTimeSec(0);
      setDurationSec(track.durationSec);
      if (track.kind === 'file' && track.url) {
        dspEngine.playFileTrack(track.url);
        setIsPlaying(true);
      } else if (track.kind === 'demo' && track.demoType) {
        dspEngine.startDemoLoop(track.demoType);
        setIsPlaying(true);
      } else if (track.kind === 'youtube') {
        const vid = track.url ? extractYouTubeVideoId(track.url) : null;
        if (vid) {
          setActiveYtVideo({ id: vid, title: track.title });
          showToast(`เปิด "${track.title}" ในหน้าต่าง YouTube ลอยแล้ว`);
        } else {
          showToast(`ลิงก์ YouTube ไม่ถูกต้อง: "${track.title}"`);
        }
        setIsPlaying(false);
      }
    },
    [tracks, showToast],
  );

  const handlePlayPause = useCallback(() => {
    if (isPlaying) {
      dspEngine.pausePlayer();
      setIsPlaying(false);
      return;
    }
    const targetId = currentTrackId ?? tracks[0]?.id;
    if (!targetId) {
      setTracks(DEMO_TRACKS);
      setCurrentTrackId(DEMO_TRACKS[0].id);
      setDurationSec(DEMO_TRACKS[0].durationSec);
      dspEngine.startDemoLoop(DEMO_TRACKS[0].demoType!);
      setIsPlaying(true);
      return;
    }
    const t = tracks.find((x) => x.id === targetId);
    if (t?.kind === 'file' && t.url) {
      dspEngine.playFileTrack(t.url);
      setIsPlaying(true);
    } else if (t?.kind === 'demo' && t.demoType) {
      dspEngine.startDemoLoop(t.demoType);
      setIsPlaying(true);
    } else if (t?.kind === 'youtube') {
      showToast('ลิงก์ YouTube เป็นบุ๊กมาร์ก (กรุณาเพิ่มไฟล์ MP3 หรือเลือกเพลงเดโมเพื่อเล่นผ่าน DSP)');
    }
  }, [isPlaying, currentTrackId, tracks, showToast]);

  const handleStop = useCallback(() => {
    dspEngine.pausePlayer();
    dspEngine.seekPlayer(0);
    setIsPlaying(false);
    demoElapsedRef.current = 0;
    setCurrentTimeSec(0);
  }, []);

  const handlePrevNext = useCallback(
    (dir: -1 | 1) => {
      if (tracks.length === 0) return;
      const idx = tracks.findIndex((t) => t.id === currentTrackId);
      const nextIdx = shuffleOn
        ? Math.floor(Math.random() * tracks.length)
        : (idx + dir + tracks.length) % tracks.length;
      playTrackById(tracks[nextIdx].id);
    },
    [tracks, currentTrackId, shuffleOn, playTrackById],
  );

  const handleAddFiles = useCallback(
    (files: FileList | null) => {
      if (!files || files.length === 0) return;
      const added: TrackItem[] = [];
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        if (!f.type.startsWith('audio/') && !/\.(mp3|wav|ogg|m4a|flac|aac)$/i.test(f.name)) {
          continue;
        }
        const url = URL.createObjectURL(f);
        objectUrlsRef.current.push(url);
        added.push({
          id: `file_${Date.now()}_${i}`,
          title: f.name,
          artist: 'Local Audio File',
          durationSec: 0,
          kind: 'file',
          url,
        });
      }
      if (added.length > 0) {
        setTracks((prev) => [...prev, ...added]);
        showToast(`เพิ่มเพลง ${added.length} ไฟล์แล้ว`);
      } else {
        showToast('ไม่พบไฟล์เสียงที่รองรับ');
      }
    },
    [showToast],
  );

  const handleToggleTestSignal = useCallback((sig: TestSignalType) => {
    const next = dspEngine.toggleTestSignal(sig);
    setActiveTestSignal(next);
  }, []);

  const handleToggleMic = useCallback(async () => {
    const wantOn = !state.ktv.micOn;
    setMicError(null);
    const res = await dspEngine.toggleMicrophone(wantOn, state.ktv);
    if (!res.ok) {
      setMicError(res.error ?? 'ไม่สามารถเปิดไมโครโฟนได้');
      setState((prev) => ({ ...prev, ktv: { ...prev.ktv, micOn: false } }));
      return;
    }
    setState((prev) => ({ ...prev, ktv: { ...prev.ktv, micOn: wantOn } }));
  }, [state.ktv]);

  const handleSelectKtvMode = useCallback((mode: KtvMode) => {
    const presets: Record<KtvMode, Partial<KtvState>> = {
      NATURAL: { echoPct: 8, timeMs: 120, repeatPct: 12, reverbPct: 10 },
      KARAOKE: { echoPct: 35, timeMs: 220, repeatPct: 35, reverbPct: 25 },
      HEAVY_ECHO: { echoPct: 72, timeMs: 360, repeatPct: 62, reverbPct: 45 },
      HALL: { echoPct: 40, timeMs: 300, repeatPct: 42, reverbPct: 82 },
      LIVE: { echoPct: 25, timeMs: 180, repeatPct: 22, reverbPct: 55 },
    };
    setState((prev) => ({ ...prev, ktv: { ...prev.ktv, mode, ...presets[mode] } }));
  }, []);

  const handleStopExternalCapture = useCallback(() => {
    dspEngine.stopExternalCapture();
    if (nativeAvailable) {
      void stopNativeSystemEq();
    }
    nativeMetersRef.current = null;
    setNativeActive(false);
    setNativeSessions(0);
    setNativeHasControl(true);
    setNativeVisualizerActive(false);
    setExtActive(false);
    setExtLabel('');
    setExtError(null);
    showToast('ปิดการปรับเสียงแอปภายนอกแล้ว');
  }, [nativeAvailable, showToast]);

  const handleStartNativeSystemEq = useCallback(async () => {
    if (!extAccepted) {
      setExtError('กรุณาติ๊กยอมรับและอนุญาตสิทธิ์ก่อนเปิดระบบปรับเสียงทั้งเครื่องครับ');
      return;
    }
    setExtBusy(true);
    setExtError(null);
    const res = await startNativeSystemEq();
    setExtBusy(false);
    if (!res.running) {
      setNativeActive(false);
      setExtError(res.error ?? 'ไม่สามารถเปิด Android System EQ ได้');
      return;
    }
    setNativeActive(true);
    setNativeMode(res.mode);
    setNativeSessions(res.activeSessions);
    setNativeHasControl(res.hasControl !== false);
    setNativeVisualizerActive(Boolean(res.visualizerActive));
    setExtActive(true);
    setExtLabel('ระบบทั้งเครื่อง (Android System EQ)');
    setState((prev) => ({ ...prev, dspOn: true }));
    syncNativeSystemEqSettings(true, state.superDspOn, state.profile, state.adv.antiClipOn, state.adv.latencyMode, true);
    showToast('เปิด Android System EQ แล้ว · สลับไปเปิด YouTube Music / Spotify ได้เลย');
  }, [extAccepted, showToast, state.adv.antiClipOn, state.adv.latencyMode, state.profile, state.superDspOn]);

  const handleReattachNativeSystemEq = useCallback(async () => {
    setExtBusy(true);
    setExtError(null);
    const res = await reattachNativeSystemEq();
    setExtBusy(false);
    if (!res) {
      showToast('ดึงสิทธิ์เสียงไม่สำเร็จ (ใช้งานได้เฉพาะบน Android APK)');
      return;
    }
    setNativeActive(res.running);
    setNativeMode(res.mode);
    setNativeSessions(res.activeSessions);
    setNativeHasControl(res.hasControl !== false);
    setNativeVisualizerActive(Boolean(res.visualizerActive));
    if (res.running) {
      syncNativeSystemEqSettings(
        state.dspOn && !isAuditioningDry,
        state.superDspOn,
        state.profile,
        state.adv.antiClipOn,
        state.adv.latencyMode,
        true,
      );
      showToast(res.hasControl === false ? 'ยังถูกแอปอื่นแย่งสิทธิ์คุมเสียง ลองปิด EQ เดิมของเครื่อง' : 'ดึงสิทธิ์คุมเสียงกลับมาและซิงก์ค่า EQ แล้ว');
    } else {
      showToast('ยังไม่ได้เปิดระบบปรับเสียงทั้งเครื่อง');
    }
  }, [isAuditioningDry, showToast, state.adv.antiClipOn, state.adv.latencyMode, state.dspOn, state.profile, state.superDspOn]);

  const handleOpenAndroidSettings = useCallback(() => {
    void openAndroidAppSettings();
  }, []);

  const handleOpenExternalYouTube = useCallback(
    async (videoId: string): Promise<boolean> => {
      if (!nativeAvailable) return false;
      const opened = await openAndroidYouTubeVideo(videoId);
      if (opened) {
        showToast(
          extActive
            ? 'เปิด YouTube แล้ว · เสียงเบื้องหลังขึ้นกับสิทธิ์/วิดีโอ; กลับมา EQ เพื่อปรับได้'
            : 'เปิด YouTube แล้ว · เปิด EXT/System EQ ก่อน; เสียงเบื้องหลังขึ้นกับสิทธิ์ YouTube',
        );
        return true;
      }
      showToast('เปิดแอป YouTube ไม่สำเร็จ ลองตรวจว่าติดตั้งแอปและเปิดใช้งานอยู่');
      return false;
    },
    [extActive, nativeAvailable, showToast],
  );

  const handleOpenAndroidBatterySettings = useCallback(() => {
    void openAndroidBatterySettings();
  }, []);

  const handleOpenAndroidEqPanel = useCallback(() => {
    void openAndroidSystemEqPanel();
  }, []);

  const handleCycleEqLights = useCallback(() => {
    const order: EqLightMode[] = ['BEAT', 'SPECTRUM', 'SUB', 'OFF'];
    setState((prev) => {
      const current: EqLightMode = prev.adv.eqLightsOn ? prev.adv.eqLightsMode : 'OFF';
      const next = order[(order.indexOf(current) + 1) % order.length];
      showToast(next === 'OFF' ? 'ปิดไฟ EQ ตามจังหวะแล้ว' : `เปลี่ยนโหมดไฟ EQ เป็น ${next}`);
      return {
        ...prev,
        adv: { ...prev.adv, eqLightsOn: next !== 'OFF', eqLightsMode: next },
      };
    });
  }, [showToast]);

  const handleStartExternalCapture = useCallback(
    async (mode: 'display' | 'input') => {
      if (!extAccepted) {
        setExtError('กรุณาติ๊กยอมรับและอนุญาตสิทธิ์รับเสียงภายนอกก่อนครับ');
        return;
      }
      setExtBusy(true);
      setExtError(null);
      const res = await dspEngine.startExternalCapture(mode, () => {
        setExtActive(false);
        setExtLabel('');
        showToast('หยุดการแชร์เสียงจากแอปภายนอกแล้ว');
      });
      setExtBusy(false);
      if (!res.ok) {
        setExtActive(false);
        setExtError(res.error ?? 'ไม่สามารถเริ่มรับเสียงภายนอกได้');
        return;
      }
      setExtActive(true);
      setExtLabel(res.label ?? 'เสียงภายนอก');
      setIsPlaying(false);
      // Automatically turn DSP ON so sliders immediately shape the external audio
      setState((prev) => ({ ...prev, dspOn: true }));
      showToast('เชื่อมต่อเสียงภายนอกสำเร็จ · DSP เปิดอัตโนมัติแล้ว');
    },
    [extAccepted, showToast],
  );

  const currentTrack = tracks.find((t) => t.id === currentTrackId) ?? null;

  const hasLiveAudio =
    isPlaying || extActive || Boolean(activeTestSignal) || state.ktv.micOn || (nativeActive && nativeVisualizerActive);

  // Bass flash safe subtle border glow on root when enabled in PARTY
  const subEnergy = Math.max(0, (meters.subRmsDb + 45) / 45);
  const flashGlow =
    state.profile.party.flashOn && subEnergy > 1 - state.profile.party.flashSensitivity / 115
      ? Math.min(0.4, subEnergy * 0.45)
      : 0;

  return (
    <div
      className="h-[100dvh] min-h-[100dvh] w-full bg-[#06080b] text-slate-100 flex flex-col overflow-hidden pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]"
      style={{
        boxShadow: flashGlow > 0 ? `inset 0 0 90px rgba(244, 180, 74, ${flashGlow})` : undefined,
      }}
      data-active-tab={activeTab}
      data-dsp={state.dspOn ? 'on' : 'off'}
    >
      <ConsoleHeader
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        dspOn={state.dspOn}
        onToggleDsp={() => {
          dspEngine.ensureContext();
          setState((p) => ({ ...p, dspOn: !p.dspOn }));
        }}
        superDspOn={state.superDspOn}
        onToggleSuperDsp={() => {
          dspEngine.ensureContext();
          setState((p) => ({ ...p, superDspOn: !p.superDspOn }));
        }}
        extActive={extActive}
        onToggleExt={() => {
          if (extActive) {
            handleStopExternalCapture();
          } else {
            setExtError(null);
            setExtModalOpen(true);
          }
        }}
        outputDevice={state.outputDevice}
        latencyMode={state.adv.latencyMode}
        peakDb={meters.peakDb}
        profile={state.profile}
        clipWarning={meters.clipWarning}
        lang={state.adv.language}
        locked={locked}
        meters={meters}
        eqLightsOn={state.adv.eqLightsOn}
        eqLightsMode={state.adv.eqLightsMode}
        onCycleEqLights={handleCycleEqLights}
        hasLiveAudio={hasLiveAudio}
        nativeActive={nativeActive}
        nativeHasControl={nativeHasControl}
      />

      {!state.dspOn && (
        <div
          role="alert"
          className="shrink-0 px-3 py-1.5 bg-amber-950/85 border-b border-amber-500/45 flex items-center justify-between gap-2 text-xs text-amber-100"
        >
          <span className="truncate">
            โหมด BYPASS (DSP OFF) — การปรับ EQ / เฟดเดอร์จะยังไม่เปลี่ยนเสียงจนกว่าจะเปิด DSP
          </span>
          <button
            type="button"
            onClick={() => {
              dspEngine.ensureContext();
              setState((p) => ({ ...p, dspOn: true }));
              showToast('เปิด DSP ON แล้ว — เสียงเปลี่ยนตามการปรับทันที');
            }}
            className="hw-btn hw-btn-active-cyan rounded-md px-3 h-7 text-[11px] font-bold text-cyan-100 cursor-pointer whitespace-nowrap shrink-0"
          >
            เปิด DSP ON
          </button>
        </div>
      )}

      <main className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden hw-scroll relative bg-[#080b10]">
        {activeTab === 'MIX' && (
          <MixScreen
            profile={state.profile}
            presets={allPresets}
            activePresetId={state.activePresetId}
            onSelectPreset={handleSelectPreset}
            onUpdateMix={handleUpdateMix}
            onUpdateFx={handleUpdateFx}
            onUpdateXov={handleUpdateXov}
            onUpdateSpa={handleUpdateSpa}
            onToggleEq={() => handleUpdateEq({ enabled: !state.profile.eq.enabled })}
            onToggleParam={() => updateProfile((p) => ({ ...p, paramOn: !p.paramOn }))}
            onToggleLimiter={() => handleUpdateDyn({ limiterOn: !state.profile.dyn.limiterOn })}
            onToggleHeadphone={() => {
              handleUpdateAdv({ headphoneMode: !state.adv.headphoneMode });
              handleUpdateSpa({ surroundOn: !state.adv.headphoneMode });
            }}
            headphoneMode={state.adv.headphoneMode}
            locked={locked}
            onToggleLock={() => setLocked((v) => !v)}
            antiFeedbackGlobal={state.adv.antiFeedbackGlobal}
            onToggleAntiFeedback={() => handleUpdateAdv({ antiFeedbackGlobal: !state.adv.antiFeedbackGlobal })}
            stayAwake={state.adv.stayAwake}
            onToggleStayAwake={() => handleUpdateAdv({ stayAwake: !state.adv.stayAwake })}
            lang={state.adv.language}
            onToggleLang={() => handleUpdateAdv({ language: state.adv.language === 'TH' ? 'EN' : 'TH' })}
            onOpenVu={() => setActiveTab('VU')}
            onOpenEarTune={() => setEarModalOpen(true)}
            sleepMinutesLeft={sleepMinutesLeft}
            onCycleSleepTimer={() => {
              const next =
                sleepMinutesLeft === null ? 15 : sleepMinutesLeft <= 15 ? 30 : sleepMinutesLeft <= 30 ? 60 : null;
              if (next === null) {
                setSleepEndTs(null);
                showToast('ปิดตัวตั้งเวลาปิดเสียงแล้ว');
              } else {
                setSleepEndTs(Date.now() + next * 60000);
                showToast(`ตั้งเวลาปิดเสียงอัตโนมัติ ${next} นาที`);
              }
            }}
            isPlaying={isPlaying}
            currentTrackTitle={currentTrack?.title ?? ''}
            onPrev={() => handlePrevNext(-1)}
            onPlayPause={handlePlayPause}
            onNext={() => handlePrevNext(1)}
            meters={meters}
            micOn={state.ktv.micOn}
            dspOn={state.dspOn}
            onToggleDsp={() => {
              dspEngine.ensureContext();
              setState((p) => ({ ...p, dspOn: !p.dspOn }));
            }}
            extActive={extActive}
            onToggleExt={() => {
              if (extActive) {
                handleStopExternalCapture();
              } else {
                setExtError(null);
                setExtModalOpen(true);
              }
            }}
            eqLightsOn={state.adv.eqLightsOn}
            eqLightsMode={state.adv.eqLightsMode}
            hasLiveAudio={hasLiveAudio}
          />
        )}

        {activeTab === 'EQ' && (
          <EqScreen
            eq={state.profile.eq}
            locked={locked}
            sweepActive={activeTestSignal === 'SWEEP'}
            meters={meters}
            eqLightsOn={state.adv.eqLightsOn}
            eqLightsMode={state.adv.eqLightsMode}
            hasLiveAudio={hasLiveAudio}
            onUpdateEq={handleUpdateEq}
            onSetBand={handleSetEqBand}
            onToggleSweep={() => handleToggleTestSignal('SWEEP')}
            onOpenMicTune={() => setActiveTab('MIC')}
            onOpenEarTune={() => setEarModalOpen(true)}
          />
        )}

        {activeTab === 'PAR' && (
          <ParScreen
            paramOn={state.profile.paramOn}
            paramSendPct={Math.round(state.profile.mix.param)}
            points={state.profile.paramPoints}
            locked={locked}
            onToggleParam={() => updateProfile((p) => ({ ...p, paramOn: !p.paramOn }))}
            onUpdatePoints={(paramPoints: ParametricPoint[]) => updateProfile((p) => ({ ...p, paramPoints }))}
            onResetPoints={() =>
              updateProfile((p) => ({ ...p, paramPoints: createDefaultProfile().paramPoints }))
            }
          />
        )}

        {activeTab === 'FX' && (
          <FxScreen
            fx={state.profile.fx}
            locked={locked}
            meters={meters}
            eqLightsOn={state.adv.eqLightsOn}
            eqLightsMode={state.adv.eqLightsMode}
            hasLiveAudio={hasLiveAudio}
            onUpdateFx={handleUpdateFx}
          />
        )}

        {activeTab === 'DYN' && (
          <DynScreen
            dyn={state.profile.dyn}
            locked={locked}
            onUpdateDyn={handleUpdateDyn}
            onApplyPreset={handleApplyDynPreset}
          />
        )}

        {activeTab === 'SPA' && (
          <SpaScreen
            spa={state.profile.spa}
            locked={locked}
            activeTestSignal={activeTestSignal}
            onUpdateSpa={handleUpdateSpa}
            onToggleTestSignal={handleToggleTestSignal}
          />
        )}

        {activeTab === 'XOV' && (
          <XovScreen xov={state.profile.xov} locked={locked} onUpdateXov={handleUpdateXov} />
        )}

        {activeTab === 'CON' && (
          <ConScreen
            profile={state.profile}
            dspOn={state.dspOn}
            locked={locked}
            meters={meters}
            onUpdateMix={handleUpdateMix}
            onToggleDsp={() => {
              dspEngine.ensureContext();
              setState((p) => ({ ...p, dspOn: !p.dspOn }));
            }}
          />
        )}

        {activeTab === 'PRE' && (
          <PreScreen
            presets={allPresets}
            activePresetId={state.activePresetId}
            slotA={state.slotA}
            slotB={state.slotB}
            quickSlots={state.quickSlots}
            isAuditioningDry={isAuditioningDry}
            onSelectPreset={handleSelectPreset}
            onDeleteUserPreset={(id) =>
              setState((prev) => ({
                ...prev,
                userPresets: prev.userPresets.filter((p) => p.id !== id),
              }))
            }
            onOpenSaveModal={() => setSaveModalOpen(true)}
            onOpenShareModal={() => setActiveTab('LINK')}
            onStoreSlotA={() => {
              setState((p) => ({ ...p, slotA: structuredClone(p.profile) }));
              showToast('เก็บค่าเสียงปัจจุบันลงช่อง A แล้ว');
            }}
            onRecallSlotA={() => {
              if (state.slotA) {
                setState((p) => ({ ...p, profile: structuredClone(state.slotA!) }));
                showToast('เรียกค่าเสียงจากช่อง A แล้ว');
              }
            }}
            onStoreSlotB={() => {
              setState((p) => ({ ...p, slotB: structuredClone(p.profile) }));
              showToast('เก็บค่าเสียงปัจจุบันลงช่อง B แล้ว');
            }}
            onRecallSlotB={() => {
              if (state.slotB) {
                setState((p) => ({ ...p, profile: structuredClone(state.slotB!) }));
                showToast('เรียกค่าเสียงจากช่อง B แล้ว');
              }
            }}
            onStoreQuickSlot={(idx) => {
              setState((p) => {
                const next = [...p.quickSlots];
                next[idx] = structuredClone(p.profile);
                return { ...p, quickSlots: next };
              });
              showToast(`บันทึกค่าปัจจุบันลง S${idx + 1} แล้ว`);
            }}
            onRecallQuickSlot={(idx) => {
              const slot = state.quickSlots[idx];
              if (slot) {
                setState((p) => ({ ...p, profile: structuredClone(slot) }));
                showToast(`โหลดค่าจาก S${idx + 1} แล้ว`);
              }
            }}
            onAuditionDryChange={setIsAuditioningDry}
          />
        )}

        {activeTab === 'SONG' && (
          <SongScreen
            tracks={tracks}
            currentTrackId={currentTrackId}
            isPlaying={isPlaying}
            currentTimeSec={currentTimeSec}
            durationSec={durationSec}
            shuffleOn={shuffleOn}
            repeatMode={repeatMode}
            meters={meters}
            hasLiveAudio={hasLiveAudio}
            onAddFiles={handleAddFiles}
            onAddYoutubeLink={(url, title, duration = 0, artist) => {
              const item: TrackItem = {
                id: `yt_${Date.now()}`,
                title,
                artist,
                url,
                kind: 'youtube',
                durationSec: duration,
              };
              setTracks((p) => [...p, item]);
              showToast(`เพิ่ม "${title}" ลงเพลย์ลิสต์แล้ว`);
            }}
            extActive={extActive}
            onOpenExternalAudio={() => {
              setExtError(null);
              setExtModalOpen(true);
            }}
            onSelectTrack={playTrackById}
            onRemoveTrack={(id) => {
              setTracks((prev) => {
                const target = prev.find((t) => t.id === id);
                if (target?.url && target.kind === 'file') {
                  URL.revokeObjectURL(target.url);
                  objectUrlsRef.current = objectUrlsRef.current.filter((u) => u !== target.url);
                }
                return prev.filter((t) => t.id !== id);
              });
              if (currentTrackId === id) {
                handleStop();
                setCurrentTrackId(null);
              }
            }}
            onClearPlaylist={() => {
              handleStop();
              objectUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
              objectUrlsRef.current = [];
              setTracks([]);
              setCurrentTrackId(null);
            }}
            onLoadDemoTracks={() => {
              setTracks(DEMO_TRACKS);
              setCurrentTrackId(DEMO_TRACKS[0].id);
              setDurationSec(DEMO_TRACKS[0].durationSec);
              showToast('โหลดเพลงเดโมทดสอบเสียงแล้ว');
            }}
            onToggleShuffle={() => setShuffleOn((v) => !v)}
            onCycleRepeat={() =>
              setRepeatMode((m) => (m === 'ALL' ? 'ONE' : m === 'ONE' ? 'OFF' : 'ALL'))
            }
            onPrev={() => handlePrevNext(-1)}
            onPlayPause={handlePlayPause}
            onNext={() => handlePrevNext(1)}
            onSeek={(sec) => {
              demoElapsedRef.current = sec;
              setCurrentTimeSec(sec);
              dspEngine.seekPlayer(sec);
            }}
            activeYtVideo={activeYtVideo}
            onSelectYtVideo={setActiveYtVideo}
          />
        )}

        {activeTab === 'KTV' && (
          <KtvScreen
            ktv={state.ktv}
            meters={meters}
            micError={micError}
            isPlaying={isPlaying}
            onUpdateKtv={(patch) => setState((p) => ({ ...p, ktv: { ...p.ktv, ...patch } }))}
            onSelectMode={handleSelectKtvMode}
            onToggleMic={handleToggleMic}
            onPrev={() => handlePrevNext(-1)}
            onPlayPause={handlePlayPause}
            onNext={() => handlePrevNext(1)}
          />
        )}

        {activeTab === 'DJ' && <DjScreen />}

        {activeTab === 'PARTY' && (
          <PartyScreen
            party={state.profile.party}
            locked={locked}
            onUpdateParty={handleUpdateParty}
            onClearParty={() => {
              handleUpdateParty({
                killBass: false,
                soloBass: false,
                killMid: false,
                soloMid: false,
                killHigh: false,
                soloHigh: false,
                djFilter: 0,
                mode8dOn: false,
                flashOn: false,
              });
              showToast('ล้างลูกเล่นปาร์ตี้ทั้งหมดแล้ว');
            }}
            onOpenFullscreen={() => setFullscreenViz(true)}
          />
        )}

        {activeTab === 'CAR' && (
          <CarScreen car={state.profile.car} locked={locked} onUpdateCar={handleUpdateCar} />
        )}

        {activeTab === 'MIC' && (
          <MicScreen
            meters={meters}
            micOn={state.ktv.micOn}
            activeTestSignal={activeTestSignal}
            autoTuneCurve={state.profile.autoTuneCurve}
            autoTuneActive={state.profile.autoTuneActive}
            onToggleMic={handleToggleMic}
            onTogglePinkNoise={() => handleToggleTestSignal('PINK')}
            onSaveAutoTuneCurve={(curve) => {
              updateProfile((p) => ({ ...p, autoTuneCurve: curve, autoTuneActive: true }));
              showToast('คำนวณค่าชดเชยเสียงห้อง Auto Tune สำเร็จ');
            }}
            onToggleApplyAutoTune={() =>
              updateProfile((p) => ({ ...p, autoTuneActive: !p.autoTuneActive }))
            }
            onClearAutoTune={() =>
              updateProfile((p) => ({
                ...p,
                autoTuneCurve: new Array(10).fill(0),
                autoTuneActive: false,
              }))
            }
            onOpenEarTune={() => setEarModalOpen(true)}
          />
        )}

        {activeTab === 'RTA' && (
          <RtaScreen
            meters={meters}
            isPlaying={hasLiveAudio}
            onOpenFullscreen={() => setFullscreenViz(true)}
          />
        )}

        {activeTab === 'VU' && (
          <VuScreen
            meters={meters}
            captureOn={vuCaptureOn}
            vuSource={vuSource}
            onToggleCapture={async () => {
              dspEngine.ensureContext();
              if (vuSource === 'MIC') {
                const wantOn = !state.ktv.micOn;
                const res = await dspEngine.toggleMicrophone(wantOn, state.ktv);
                if (!res.ok) {
                  setMicError(res.error ?? 'ไม่สามารถเปิดไมโครโฟนได้');
                  setState((prev) => ({ ...prev, ktv: { ...prev.ktv, micOn: false } }));
                  setVuCaptureOn(false);
                  showToast(res.error ?? 'ไม่สามารถเปิดไมโครโฟนได้');
                  return;
                }
                setState((prev) => ({ ...prev, ktv: { ...prev.ktv, micOn: wantOn } }));
                setVuCaptureOn(wantOn);
                return;
              }
              setVuCaptureOn((v) => !v);
            }}
            onCycleSource={() =>
              setVuSource((s) =>
                s === 'AUTO' ? 'PLAYER' : s === 'PLAYER' ? 'MIC' : s === 'MIC' ? 'DEMO' : 'AUTO',
              )
            }
          />
        )}

        {activeTab === 'SIG' && (
          <SigScreen
            profile={state.profile}
            outputDevice={state.outputDevice}
            activeTestSignal={activeTestSignal}
            currentTrackTitle={currentTrack?.title ?? ''}
            isPlaying={isPlaying}
            onToggleTestSignal={handleToggleTestSignal}
            onNavigateTab={setActiveTab}
            onOpenOutputModal={() => setOutputModalOpen(true)}
            onOpenSong={() => setActiveTab('SONG')}
            onPlayPause={handlePlayPause}
            onStop={handleStop}
          />
        )}

        {activeTab === 'LINK' && (
          <LinkScreen
            activePresetName={state.profile.name}
            activeBands30={state.profile.eq.bandsL[30] ?? new Array(30).fill(0)}
            userPresets={state.userPresets}
            onSavePresetOpen={() => setSaveModalOpen(true)}
            onSelectPreset={handleSelectPreset}
            onDeletePreset={(id) =>
              setState((prev) => ({
                ...prev,
                userPresets: prev.userPresets.filter((p) => p.id !== id),
              }))
            }
            onImportPreset={(preset) => {
              setState((prev) => ({
                ...prev,
                userPresets: [preset, ...prev.userPresets],
                activePresetId: preset.id,
                profile: applyPresetToProfile(prev.profile, preset),
              }));
              showToast(`นำเข้าพรีเซ็ต "${preset.name}" สำเร็จ`);
            }}
          />
        )}

        {activeTab === 'ADV' && (
          <AdvScreen
            adv={state.adv}
            onUpdateAdv={handleUpdateAdv}
            onRequestResetAll={() => setResetModalOpen(true)}
          />
        )}

        {activeTab === 'HELP' && <HelpScreen onNavigateTab={setActiveTab} />}

        {/* Toast Banner */}
        {toast && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 hw-btn hw-btn-active-cyan rounded-lg px-4 py-2 text-xs font-bold text-cyan-100 shadow-lg pointer-events-none"
          >
            {toast}
          </div>
        )}
      </main>

      {/* Modals */}
      <SavePresetModal
        open={saveModalOpen}
        defaultName={`${state.profile.name} Custom`}
        onClose={() => setSaveModalOpen(false)}
        onSave={handleSaveNewPreset}
      />
      <OutputDeviceModal
        open={outputModalOpen}
        active={state.outputDevice}
        onSelect={handleSelectOutputDevice}
        onClose={() => setOutputModalOpen(false)}
      />
      <EarTuneModal
        open={earModalOpen}
        curve={state.profile.earTuneCurve}
        onClose={() => setEarModalOpen(false)}
        onApply={(earCurve) => {
          const bands30 = resampleCurve(earCurve, 30);
          const allBands = buildAllBandCounts(bands30);
          updateProfile((p) => ({
            ...p,
            earTuneCurve: earCurve,
            eq: { ...p.eq, bandsL: allBands, bandsR: buildAllBandCounts(bands30) },
          }));
          showToast('นำค่าจูนตามหูไปใช้กับ EQ แล้ว');
        }}
      />
      <ConfirmResetModal
        open={resetModalOpen}
        onClose={() => setResetModalOpen(false)}
        onConfirm={() => {
          dspEngine.stopDemoLoop();
          dspEngine.stopTestSignal();
          dspEngine.stopMicrophone();
          dspEngine.stopExternalCapture();
          setExtActive(false);
          setExtLabel('');
          setExtError(null);
          setIsPlaying(false);
          setActiveTestSignal(null);
          demoElapsedRef.current = 0;
          setCurrentTimeSec(0);
          setLocked(false);
          setSleepEndTs(null);
          setSleepMinutesLeft(null);
          const fresh = createDefaultAppState();
          setState(fresh);
          window.localStorage.removeItem(STORAGE_KEY);
          showToast('คืนค่าเริ่มต้นทั้งหมดแล้ว');
        }}
      />
      <ExternalAudioModal
        open={extModalOpen}
        extActive={extActive}
        extLabel={extLabel}
        extError={extError}
        extAccepted={extAccepted}
        extBusy={extBusy}
        nativeAvailable={nativeAvailable}
        nativeActive={nativeActive}
        nativeMode={nativeMode}
        nativeSessions={nativeSessions}
        nativeHasControl={nativeHasControl}
        nativeVisualizerActive={nativeVisualizerActive}
        meters={meters}
        onAcceptChange={(accepted) => {
          setExtAccepted(accepted);
          if (accepted) setExtError(null);
        }}
        onStartCapture={handleStartExternalCapture}
        onStartNativeSystemEq={handleStartNativeSystemEq}
        onReattachNativeSystemEq={handleReattachNativeSystemEq}
        onOpenAndroidSettings={handleOpenAndroidSettings}
        onOpenAndroidBatterySettings={handleOpenAndroidBatterySettings}
        onOpenAndroidEqPanel={handleOpenAndroidEqPanel}
        onStopCapture={handleStopExternalCapture}
        onClose={() => setExtModalOpen(false)}
      />
      <FullscreenVisualizer
        open={fullscreenViz}
        meters={meters}
        flashOn={state.profile.party.flashOn}
        flashSensitivity={state.profile.party.flashSensitivity}
        onClose={() => setFullscreenViz(false)}
      />
      <FloatingYouTubePlayer
        video={activeYtVideo}
        nativeAvailable={nativeAvailable}
        onOpenExternalYouTube={handleOpenExternalYouTube}
        onWebExternalOpen={() => showToast('เปิดวิดีโอ YouTube ในแท็บใหม่แล้ว')}
        onClose={() => setActiveYtVideo(null)}
      />
      <OfflineIndicator />
    </div>
  );
}
