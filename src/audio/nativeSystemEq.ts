import { DspProfile, LatencyMode } from '../types/dsp';
import {
  clampFinite,
  combinedParametricDb,
  crossoverMagnitudeDb,
  resampleCurve,
  ROOM_TUNE_FREQS,
} from './dspMath';

export interface NativeSystemEqPayload {
  enabled: boolean;
  bands10Db: number[];
  preGainDb: number;
  bassStrength: number; // 0..1000
  virtualizerStrength: number; // 0..1000
  loudnessMb: number; // 0..1200
  limiterEnabled: boolean;
  limiterThresholdDb: number; // -18..0
  limiterReleaseMs: number; // 10..500
  mbcEnabled: boolean;
  mbcLowMidHz: number;
  mbcMidHighHz: number;
  mbcThresh: [number, number, number];
  mbcRatio: [number, number, number];
  mbcGain: [number, number, number];
  mbcAttack: [number, number, number];
  mbcRelease: [number, number, number];
  gateEnabled: boolean;
  gateThreshDb: number;
  gateRatio: number;
  frameDurationMs: number;
}

export interface NativeSystemEqStatus {
  running: boolean;
  enabled: boolean;
  mode: string;
  activeSessions: number;
  hasControl?: boolean;
  controlLostCount?: number;
  visualizerActive?: boolean;
  lastError: string;
  sessionPackages: string[];
  ok?: boolean;
  error?: string;
}

export interface NativeAudioLevels {
  active: boolean;
  rms: number;
  sub: number;
  mid: number;
  high: number;
  beat: number;
  spectrum10: number[];
}

interface CapacitorSystemEqPlugin {
  isSupported(): Promise<{
    supported: boolean;
    apiLevel: number;
    deviceModel: string;
    hasDynamicsProcessing: boolean;
  }>;
  getStatus(): Promise<NativeSystemEqStatus>;
  getAudioLevels(): Promise<NativeAudioLevels>;
  start(): Promise<NativeSystemEqStatus>;
  reattach(): Promise<NativeSystemEqStatus>;
  stop(): Promise<NativeSystemEqStatus>;
  applySettings(payload: NativeSystemEqPayload): Promise<NativeSystemEqStatus>;
  openAppSettings(): Promise<{ ok: boolean; error?: string }>;
  openBatterySettings(): Promise<{ ok: boolean; error?: string }>;
  openSystemEqPanel(): Promise<{ ok: boolean; error?: string }>;
  openYouTubeVideo?(args: { videoId: string }): Promise<{ ok: boolean; error?: string }>;
  setPictureInPictureEnabled?(args: { enabled: boolean }): Promise<{ ok: boolean; supported?: boolean; error?: string }>;
}

interface CapacitorGlobal {
  isNativePlatform?: () => boolean;
  getPlatform?: () => string;
  Plugins?: {
    SystemEq?: CapacitorSystemEqPlugin;
  };
}

function getSystemEqPlugin(): CapacitorSystemEqPlugin | null {
  if (typeof window === 'undefined') return null;
  const cap = (window as unknown as { Capacitor?: CapacitorGlobal }).Capacitor;
  if (!cap?.isNativePlatform?.()) return null;
  if (cap.getPlatform?.() !== 'android') return null;
  return cap.Plugins?.SystemEq ?? null;
}

export function isNativeAndroidEqAvailable(): boolean {
  return getSystemEqPlugin() !== null;
}

/**
 * Pure converter: transforms EQ Master PRO DspProfile into full Android
 * DynamicsProcessing / Equalizer / BassBoost / Virtualizer / LoudnessEnhancer values.
 * Includes Graphic EQ, active mode scaling, Fine Tune, Parametric EQ (PAR),
 * FX (Sub/Punch/Contour/Tone/Vocal), Crossover (XOV), Party Kill/Solo/DJ Filter,
 * Car Sub level, L/R channel average offset, MBC/Gate/Limiter, and frame latency.
 */
export function buildNativeSystemEqPayload(
  dspOn: boolean,
  superDspOn: boolean,
  profile: DspProfile,
  antiClipOn: boolean,
  latencyMode: LatencyMode = 'MID',
): NativeSystemEqPayload {
  const count = profile.eq.activeBandCount;
  const srcL = profile.eq.bandsL[count] ?? [];
  const srcR = profile.eq.bandsR[count] ?? [];
  const avgSrc = srcL.map((v, i) => (v + (srcR[i] ?? v)) * 0.5);
  const resampled = resampleCurve(avgSrc, 10);

  const modeKeyMap: Record<number, keyof DspProfile['mix']> = {
    5: 'eq5',
    10: 'eq10',
    15: 'eq15',
    30: 'graphic',
    35: 'eq35',
    45: 'eq45',
    60: 'eq60',
  };
  const modeKey = modeKeyMap[count] ?? 'graphic';
  const graphicScale = clampFinite(profile.mix.graphic / 100, 0, 2, 1);
  const modeScale = modeKey === 'graphic' ? 1 : clampFinite(profile.mix[modeKey] / 100, 0, 2, 1);
  const eqSend = profile.eq.enabled ? graphicScale * modeScale * (superDspOn ? 1.12 : 1.0) : 0;
  const fineScale = clampFinite(profile.mix.fine / 100, 0, 2, 1);
  const fineBoost = clampFinite(profile.eq.fineAdjust, -3, 3, 0) * 0.25 * fineScale;
  const paramScale = clampFinite(profile.mix.param / 100, 0, 2, 1);
  const xovMixSend = clampFinite(profile.mix.xov / 100, 0, 2, 1);
  const xovEnabled = Boolean(profile.xov.sendOn && profile.xov.sendPct > 0 && xovMixSend > 0.01);

  const lowTrim = clampFinite(profile.mix.lowTrimDb, -12, 12, 0);
  const midTrim = clampFinite(profile.mix.midTrimDb, -12, 12, 0);
  const highTrim = clampFinite(profile.mix.highTrimDb, -12, 12, 0);
  const subBoost = profile.fx.subBassOn ? clampFinite(profile.fx.subBassDb, -12, 12, 0) : 0;
  const punchBoost = profile.fx.bassPunchOn ? clampFinite(profile.fx.bassPunchDb, -12, 12, 0) : 0;
  const contour = profile.fx.contourOn ? clampFinite(profile.fx.contourPct / 100, 0, 1, 0) : 0;
  const toneVal = profile.fx.toneOn ? clampFinite(profile.fx.toneVal, -10, 10, 0) : 0;
  const vocal = profile.fx.vocalOn ? clampFinite(profile.fx.vocalPct / 100, 0, 1, 0) : 0;
  const carSubDb = clampFinite(profile.car.subLevelDb, -12, 12, 0);

  // Party kill / solo / DJ filter
  const { party } = profile;
  const anySolo = party.soloBass || party.soloMid || party.soloHigh;
  const killLow = anySolo ? !party.soloBass : party.killBass;
  const killMid = anySolo ? !party.soloMid : party.killMid;
  const killHigh = anySolo ? !party.soloHigh : party.killHigh;
  const djFilter = clampFinite(party.djFilter, -1, 1, 0);

  // 10-band ISO centers: 31, 63, 125, 250, 500, 1k, 2k, 4k, 8k, 16k
  const bands10Db = resampled.map((raw, i) => {
    const hz = ROOM_TUNE_FREQS[i];
    let db = raw * eqSend + fineBoost;

    // Parametric EQ contribution (PAR tab)
    if (profile.paramOn && profile.paramPoints.length > 0) {
      db += combinedParametricDb(hz, profile.paramPoints) * paramScale * 0.85;
    }

    // Tone trim weighting
    if (i <= 2) db += lowTrim * (i === 0 ? 0.9 : i === 1 ? 1.0 : 0.7);
    else if (i <= 6) db += midTrim * 0.85;
    else db += highTrim * (i === 7 ? 0.8 : 1.0);

    // FX shaping
    if (i === 0) db += subBoost * 0.75 + carSubDb * 0.65;
    if (i === 1) db += punchBoost * 0.65 + carSubDb * 0.4;
    if (contour > 0) {
      if (i <= 1 || i >= 8) db += contour * 3.5;
      else if (i >= 4 && i <= 5) db -= contour * 2.0;
    }
    if (Math.abs(toneVal) > 0.1) {
      // Negative = warm (slight low boost, high cut), Positive = bright (high boost)
      const normIdx = (i / 9) * 2 - 1; // -1..+1
      db += toneVal * 0.45 * normIdx;
    }
    if (vocal > 0 && (i === 5 || i === 6)) {
      db += vocal * 3.8;
    }

    // Crossover attenuation approximation (XOV tab)
    if (xovEnabled) {
      db += crossoverMagnitudeDb(hz, profile.xov) * 0.7;
    }

    // Party 3-band kill/solo
    if (i <= 2 && killLow) db -= 15;
    if (i >= 3 && i <= 6 && killMid) db -= 15;
    if (i >= 7 && killHigh) db -= 15;

    // Party DJ filter tilt
    if (djFilter < -0.04) {
      // LPF sweep: attenuate highs progressively
      const amt = Math.abs(djFilter);
      if (i >= 5) db -= amt * ((i - 4) / 5) * 14;
    } else if (djFilter > 0.04) {
      // HPF sweep: attenuate lows progressively
      const amt = djFilter;
      if (i <= 4) db -= amt * ((5 - i) / 5) * 14;
    }

    // Room/Ear calibration curves
    if (profile.autoTuneActive && profile.autoTuneCurve[i] !== undefined) {
      db += profile.autoTuneCurve[i] * (profile.mix.auto / 100);
    }
    if (profile.earTuneCurve[i] !== undefined) {
      db += profile.earTuneCurve[i] * (profile.mix.ear / 100) * 0.5;
    }

    return Math.round(clampFinite(db, -15, 15, 0) * 10) / 10;
  });

  // Main / Master / Preamp / L-R avg mapping using exact 20*log10 dB law
  // 0% on MAIN, MASTER, PREAMP (<= -35.5 dB), or both L/R muted => true -96 dB silence!
  const mainRatio = clampFinite(profile.mix.main / 100, 0, 3, 1);
  const masterMult = clampFinite(profile.mix.master, 0, 2, 1);
  const preampDb = clampFinite(profile.mix.preampDb, -36, 9.54, 0);
  const gainAllDb = clampFinite(profile.dyn.gainAllDb, -12, 12, 0);
  const lMuted = profile.eq.lVolDb <= -24 || profile.spa.lVolDb <= -24;
  const rMuted = profile.eq.rVolDb <= -24 || profile.spa.rVolDb <= -24;
  const isMuted = mainRatio < 0.005 || masterMult < 0.005 || preampDb <= -35.5 || (lMuted && rMuted);

  const lEff = lMuted ? -24 : clampFinite(profile.eq.lVolDb, -24, 12, 0) + clampFinite(profile.spa.lVolDb, -24, 12, 0);
  const rEff = rMuted ? -24 : clampFinite(profile.eq.rVolDb, -24, 12, 0) + clampFinite(profile.spa.rVolDb, -24, 12, 0);
  const lrAvgDb = (lEff + rEff) * 0.5;

  let preGainDb = preampDb + gainAllDb + lrAvgDb;
  if (isMuted) {
    preGainDb = -96;
  } else {
    preGainDb += 20 * Math.log10(Math.max(0.01, mainRatio * masterMult));
    if (antiClipOn) {
      const maxPos = Math.max(0, ...bands10Db);
      preGainDb -= Math.min(5, Math.max(0, maxPos - 7) * 0.35);
    }
    preGainDb = Math.round(clampFinite(preGainDb, -60, 19.5, 0) * 10) / 10;
  }

  // BassBoost strength (0..1000)
  const rawBass = isMuted
    ? 0
    : (profile.fx.bassBoostOn ? profile.fx.bassBoostPct * 8 : 0) +
      (profile.fx.bassPunchOn ? Math.max(0, profile.fx.bassPunchDb) * 40 : 0) +
      (superDspOn ? 200 : 0);
  const bassStrength = Math.round(clampFinite(rawBass, 0, 1000, 0));

  // Virtualizer strength (0..1000)
  const rawVirt = isMuted
    ? 0
    : (profile.spa.surroundOn ? profile.spa.surroundPct * 8.5 : 0) +
      (profile.party.mode8dOn ? 250 : 0);
  const virtualizerStrength = Math.round(clampFinite(rawVirt, 0, 1000, 0));

  // LoudnessEnhancer gain in millibels (0..1900) so 300% MAIN + PREAMP really cuts through on Android
  const preampBoostRatio = Math.max(0, Math.pow(10, Math.max(0, preampDb) / 20) - 1);
  const rawLoud = isMuted
    ? 0
    : (profile.fx.loudnessOn ? Math.max(0, profile.fx.loudnessDb) * 90 : 0) +
      (mainRatio > 1 ? (mainRatio - 1) * 480 : 0) +
      preampBoostRatio * 220 +
      (superDspOn ? 220 : 0);
  const loudnessMb = Math.round(clampFinite(rawLoud, 0, 1900, 0));

  const { dyn } = profile;
  const frameDurationMs = latencyMode === 'FAST' ? 10 : latencyMode === 'HI-RES' ? 20 : 15;

  return {
    enabled: Boolean(dspOn),
    bands10Db,
    preGainDb,
    bassStrength,
    virtualizerStrength,
    loudnessMb,
    limiterEnabled: Boolean(dyn.limiterOn || antiClipOn),
    limiterThresholdDb: clampFinite(dyn.limiterCeilingDb, -18, 0, -1),
    limiterReleaseMs: clampFinite(dyn.limiterReleaseMs, 10, 500, 60),
    mbcEnabled: Boolean(dyn.compOn || superDspOn),
    mbcLowMidHz: clampFinite(dyn.lowMidFreq, 80, 800, 200),
    mbcMidHighHz: clampFinite(dyn.midHighFreq, 1200, 8000, 3000),
    mbcThresh: [
      clampFinite(dyn.low.thresh, -60, 0, -24),
      clampFinite(dyn.mid.thresh, -60, 0, -22),
      clampFinite(dyn.high.thresh, -60, 0, -24),
    ],
    mbcRatio: [
      clampFinite(dyn.low.ratio, 1, 20, 2),
      clampFinite(dyn.mid.ratio, 1, 20, 1.8),
      clampFinite(dyn.high.ratio, 1, 20, 2),
    ],
    mbcGain: [
      clampFinite(dyn.low.gain, -12, 12, 0),
      clampFinite(dyn.mid.gain, -12, 12, 0),
      clampFinite(dyn.high.gain, -12, 12, 0),
    ],
    mbcAttack: [
      clampFinite(dyn.low.attack, 1, 250, 30),
      clampFinite(dyn.mid.attack, 1, 250, 20),
      clampFinite(dyn.high.attack, 1, 250, 10),
    ],
    mbcRelease: [
      clampFinite(dyn.low.release, 20, 1000, 200),
      clampFinite(dyn.mid.release, 20, 1000, 150),
      clampFinite(dyn.high.release, 20, 1000, 120),
    ],
    gateEnabled: Boolean(dyn.gateOn),
    gateThreshDb: clampFinite(dyn.gateThresh, -90, -10, -60),
    gateRatio: clampFinite(dyn.gateRatio, 1, 10, 3),
    frameDurationMs,
  };
}

export async function startNativeSystemEq(): Promise<NativeSystemEqStatus> {
  const plugin = getSystemEqPlugin();
  if (!plugin) {
    return {
      ok: false,
      running: false,
      enabled: false,
      mode: 'WEB_UNSUPPORTED',
      activeSessions: 0,
      hasControl: false,
      lastError: 'Not running inside Android APK',
      sessionPackages: [],
      error: 'ฟีเจอร์ดักเสียงเบื้องหลังใช้ได้เฉพาะบนแอป Android APK เท่านั้นครับ',
    };
  }
  return plugin.start();
}

export async function reattachNativeSystemEq(): Promise<NativeSystemEqStatus | null> {
  const plugin = getSystemEqPlugin();
  if (!plugin) return null;
  try {
    return await plugin.reattach();
  } catch {
    return null;
  }
}

export async function stopNativeSystemEq(): Promise<NativeSystemEqStatus> {
  const plugin = getSystemEqPlugin();
  if (!plugin) {
    return {
      ok: false,
      running: false,
      enabled: false,
      mode: 'IDLE',
      activeSessions: 0,
      hasControl: false,
      lastError: '',
      sessionPackages: [],
    };
  }
  return plugin.stop();
}

export async function getNativeSystemEqStatus(): Promise<NativeSystemEqStatus | null> {
  const plugin = getSystemEqPlugin();
  if (!plugin) return null;
  try {
    return await plugin.getStatus();
  } catch {
    return null;
  }
}

export async function getNativeAudioLevels(): Promise<NativeAudioLevels | null> {
  const plugin = getSystemEqPlugin();
  if (!plugin) return null;
  try {
    return await plugin.getAudioLevels();
  } catch {
    return null;
  }
}

// Trailing 35ms throttle keeps Android slider response fluid without flooding Capacitor IPC
// while guaranteeing the final value always arrives immediately.
let syncTimer: number | null = null;
let lastSyncTs = 0;
let pendingPayload: NativeSystemEqPayload | null = null;

function flushNativePayload(): void {
  const plugin = getSystemEqPlugin();
  if (!plugin || !pendingPayload) return;
  const payload = pendingPayload;
  pendingPayload = null;
  lastSyncTs = Date.now();
  plugin.applySettings(payload).catch(() => {
    // Ignore transient bridge errors when service is stopped
  });
}

export function syncNativeSystemEqSettings(
  dspOn: boolean,
  superDspOn: boolean,
  profile: DspProfile,
  antiClipOn: boolean,
  latencyMode: LatencyMode = 'MID',
  immediate = false,
): void {
  const plugin = getSystemEqPlugin();
  if (!plugin) return;
  pendingPayload = buildNativeSystemEqPayload(dspOn, superDspOn, profile, antiClipOn, latencyMode);
  const elapsed = Date.now() - lastSyncTs;
  if (immediate || elapsed >= 35) {
    if (syncTimer !== null) {
      window.clearTimeout(syncTimer);
      syncTimer = null;
    }
    flushNativePayload();
    return;
  }
  if (syncTimer === null) {
    syncTimer = window.setTimeout(() => {
      syncTimer = null;
      flushNativePayload();
    }, Math.max(8, 35 - elapsed));
  }
}

export async function openAndroidAppSettings(): Promise<boolean> {
  const plugin = getSystemEqPlugin();
  if (!plugin) return false;
  try {
    const res = await plugin.openAppSettings();
    return Boolean(res.ok);
  } catch {
    return false;
  }
}

export async function openAndroidBatterySettings(): Promise<boolean> {
  const plugin = getSystemEqPlugin();
  if (!plugin) return false;
  try {
    const res = await plugin.openBatterySettings();
    return Boolean(res.ok);
  } catch {
    return false;
  }
}

export async function openAndroidSystemEqPanel(): Promise<boolean> {
  const plugin = getSystemEqPlugin();
  if (!plugin) return false;
  try {
    const res = await plugin.openSystemEqPanel();
    return Boolean(res.ok);
  } catch {
    return false;
  }
}

export async function openAndroidYouTubeVideo(videoId: string): Promise<boolean> {
  const plugin = getSystemEqPlugin();
  if (!plugin || typeof plugin.openYouTubeVideo !== 'function' || !/^[A-Za-z0-9_-]{11}$/.test(videoId)) {
    return false;
  }
  try {
    const res = await plugin.openYouTubeVideo({ videoId });
    return Boolean(res.ok);
  } catch {
    return false;
  }
}

export async function setAndroidPictureInPictureEnabled(enabled: boolean): Promise<boolean> {
  const plugin = getSystemEqPlugin();
  if (!plugin || typeof plugin.setPictureInPictureEnabled !== 'function') return false;
  try {
    const res = await plugin.setPictureInPictureEnabled({ enabled });
    return Boolean(res.ok && res.supported);
  } catch {
    return false;
  }
}
