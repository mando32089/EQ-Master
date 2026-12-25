import {
  DspProfile,
  EqBandCount,
  FilterType,
  ParametricPoint,
  PresetRecord,
  SlopeDb,
  XovState,
} from '../types/dsp';

export const MIN_FREQ = 20;
export const MAX_FREQ = 20000;
export const SAMPLE_RATE = 48000;

export const EQ_FREQUENCIES: Record<EqBandCount, number[]> = {
  5: [60, 230, 910, 3600, 14000],
  10: [31, 63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000],
  15: [25, 40, 63, 100, 160, 250, 400, 630, 1000, 1600, 2500, 4000, 6300, 10000, 16000],
  30: [
    25, 32, 40, 50, 63, 80, 100, 125, 160, 200,
    250, 315, 400, 500, 630, 800, 1000, 1300, 1600, 2000,
    2500, 3200, 4000, 5000, 6300, 8000, 10000, 12500, 16000, 20000,
  ],
  35: [
    20, 25, 31, 40, 50, 63, 80, 100, 125, 160,
    200, 250, 315, 400, 500, 630, 800, 1000, 1250, 1600,
    2000, 2500, 3150, 4000, 5000, 6300, 8000, 9500, 11000, 12500,
    14000, 16000, 17500, 19000, 20000,
  ],
  45: Array.from({ length: 45 }, (_, i) =>
    Math.round(20 * Math.pow(1000, i / 44)),
  ),
  60: Array.from({ length: 60 }, (_, i) =>
    Math.round(20 * Math.pow(1000, i / 59)),
  ),
};

export const ROOM_TUNE_FREQS = [31, 63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];

/** Clamp any value to a safe finite number within [min, max]. */
export function clampFinite(value: unknown, min: number, max: number, fallback: number): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  if (n < min) return min;
  if (n > max) return max;
  return n;
}

export function dbToLinear(db: number): number {
  const safe = clampFinite(db, -96, 36, 0);
  return Math.pow(10, safe / 20);
}

export function linearToDb(linear: number): number {
  if (!Number.isFinite(linear) || linear <= 0.0000158) return -96;
  return clampFinite(20 * Math.log10(linear), -96, 24, -96);
}

export function formatFreq(hz: number): string {
  const safe = clampFinite(hz, MIN_FREQ, MAX_FREQ, 1000);
  if (safe >= 10000) return `${Math.round(safe / 1000)}k`;
  if (safe >= 1000) {
    const k = safe / 1000;
    return Number.isInteger(k) ? `${k}.0k` : `${k.toFixed(1)}k`;
  }
  return `${Math.round(safe)}`;
}

export function formatDb(db: number, decimals = 1): string {
  const safe = clampFinite(db, -96, 36, 0);
  if (Math.abs(safe) < 0.05) return `+0${decimals > 0 ? `.${'0'.repeat(decimals)}` : ''}`;
  const sign = safe > 0 ? '+' : '';
  return `${sign}${safe.toFixed(decimals)}`;
}

export function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '-:--';
  const total = Math.floor(sec);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

/** Map frequency (20..20000 Hz) logarithmically to normalized [0..1]. */
export function freqToNorm(freq: number): number {
  const f = clampFinite(freq, MIN_FREQ, MAX_FREQ, 1000);
  return Math.log10(f / MIN_FREQ) / Math.log10(MAX_FREQ / MIN_FREQ);
}

/** Map normalized [0..1] logarithmically back to frequency (20..20000 Hz). */
export function normToFreq(norm: number): number {
  const n = clampFinite(norm, 0, 1, 0.5);
  return MIN_FREQ * Math.pow(MAX_FREQ / MIN_FREQ, n);
}

/** Convert speaker time-alignment delay in ms to acoustic distance in cm (343 m/s). */
export function msToCm(ms: number): number {
  return Math.round(clampFinite(ms, 0, 30, 0) * 34.3 * 10) / 10;
}

/** Compute normalized sub/mid/high energies (0..1) and beat pulse onset (0..1) from a 48-bar log spectrum. */
export function computeBeatEnergy(
  spectrum: ArrayLike<number>,
  prevSub: number,
  prevBeat: number,
): { subEnergy: number; midEnergy: number; highEnergy: number; beatPulse: number } {
  const len = spectrum.length;
  if (len === 0) {
    return { subEnergy: 0, midEnergy: 0, highEnergy: 0, beatPulse: Math.max(0, prevBeat * 0.78) };
  }
  const subEnd = Math.max(1, Math.floor(len * 0.2));
  const midEnd = Math.max(subEnd + 1, Math.floor(len * 0.65));

  let subSum = 0;
  let midSum = 0;
  let highSum = 0;
  for (let i = 0; i < subEnd; i++) subSum += clampFinite(spectrum[i], 0, 1, 0);
  for (let i = subEnd; i < midEnd; i++) midSum += clampFinite(spectrum[i], 0, 1, 0);
  for (let i = midEnd; i < len; i++) highSum += clampFinite(spectrum[i], 0, 1, 0);

  const subEnergy = clampFinite((subSum / subEnd) * 1.15, 0, 1, 0);
  const midEnergy = clampFinite((midSum / Math.max(1, midEnd - subEnd)) * 1.25, 0, 1, 0);
  const highEnergy = clampFinite((highSum / Math.max(1, len - midEnd)) * 1.45, 0, 1, 0);

  const delta = Math.max(0, subEnergy - clampFinite(prevSub, 0, 1, 0));
  const kickHit = delta > 0.04 ? Math.min(1, delta * 3.8 + subEnergy * 0.35) : subEnergy * 0.28;
  const beatPulse = clampFinite(Math.max(prevBeat * 0.78, kickHit), 0, 1, 0);

  return { subEnergy, midEnergy, highEnergy, beatPulse };
}

/** Compute RBJ audio EQ biquad magnitude response in dB at a given frequency. */
export function biquadMagnitudeDb(
  freq: number,
  point: { freq: number; gain: number; q: number; type: FilterType },
  sampleRate = SAMPLE_RATE,
): number {
  const f = clampFinite(freq, 10, sampleRate / 2 - 10, 1000);
  const f0 = clampFinite(point.freq, 10, sampleRate / 2 - 10, 1000);
  const Q = clampFinite(point.q, 0.1, 20, 1);
  const gainDb = clampFinite(point.gain, -36, 36, 0);

  const w0 = (2 * Math.PI * f0) / sampleRate;
  const cosw0 = Math.cos(w0);
  const sinw0 = Math.sin(w0);
  const alpha = sinw0 / (2 * Q);
  const A = Math.pow(10, gainDb / 40);

  let b0 = 1;
  let b1 = 0;
  let b2 = 0;
  let a0 = 1;
  let a1 = 0;
  let a2 = 0;

  switch (point.type) {
    case 'PEAK':
      b0 = 1 + alpha * A;
      b1 = -2 * cosw0;
      b2 = 1 - alpha * A;
      a0 = 1 + alpha / A;
      a1 = -2 * cosw0;
      a2 = 1 - alpha / A;
      break;
    case 'LO SHELF': {
      const sqrtA2 = 2 * Math.sqrt(A) * alpha;
      b0 = A * (A + 1 - (A - 1) * cosw0 + sqrtA2);
      b1 = 2 * A * (A - 1 - (A + 1) * cosw0);
      b2 = A * (A + 1 - (A - 1) * cosw0 - sqrtA2);
      a0 = A + 1 + (A - 1) * cosw0 + sqrtA2;
      a1 = -2 * (A - 1 + (A + 1) * cosw0);
      a2 = A + 1 + (A - 1) * cosw0 - sqrtA2;
      break;
    }
    case 'HI SHELF': {
      const sqrtA2 = 2 * Math.sqrt(A) * alpha;
      b0 = A * (A + 1 + (A - 1) * cosw0 + sqrtA2);
      b1 = -2 * A * (A - 1 + (A + 1) * cosw0);
      b2 = A * (A + 1 + (A - 1) * cosw0 - sqrtA2);
      a0 = A + 1 - (A - 1) * cosw0 + sqrtA2;
      a1 = 2 * (A - 1 - (A + 1) * cosw0);
      a2 = A + 1 - (A - 1) * cosw0 - sqrtA2;
      break;
    }
    case 'LPF':
      b0 = (1 - cosw0) / 2;
      b1 = 1 - cosw0;
      b2 = (1 - cosw0) / 2;
      a0 = 1 + alpha;
      a1 = -2 * cosw0;
      a2 = 1 - alpha;
      break;
    case 'HPF':
      b0 = (1 + cosw0) / 2;
      b1 = -(1 + cosw0);
      b2 = (1 + cosw0) / 2;
      a0 = 1 + alpha;
      a1 = -2 * cosw0;
      a2 = 1 - alpha;
      break;
    case 'NOTCH':
      b0 = 1;
      b1 = -2 * cosw0;
      b2 = 1;
      a0 = 1 + alpha;
      a1 = -2 * cosw0;
      a2 = 1 - alpha;
      break;
    case 'BANDPASS':
      b0 = alpha;
      b1 = 0;
      b2 = -alpha;
      a0 = 1 + alpha;
      a1 = -2 * cosw0;
      a2 = 1 - alpha;
      break;
  }

  const w = (2 * Math.PI * f) / sampleRate;
  const cw = Math.cos(w);
  const sw = Math.sin(w);
  const c2w = Math.cos(2 * w);
  const s2w = Math.sin(2 * w);

  const numRe = (b0 + b1 * cw + b2 * c2w) / a0;
  const numIm = -(b1 * sw + b2 * s2w) / a0;
  const denRe = 1 + (a1 * cw + a2 * c2w) / a0;
  const denIm = -(a1 * sw + a2 * s2w) / a0;

  const magSq = (numRe * numRe + numIm * numIm) / Math.max(1e-18, denRe * denRe + denIm * denIm);
  return clampFinite(10 * Math.log10(Math.max(1e-18, magSq)), -48, 36, 0);
}

export function combinedParametricDb(freq: number, points: ParametricPoint[]): number {
  let total = 0;
  for (const pt of points) {
    if (!pt.enabled) continue;
    total += biquadMagnitudeDb(freq, pt);
  }
  return clampFinite(total, -42, 30, 0);
}

/** Calculate crossover magnitude curve in dB at frequency f. */
export function crossoverMagnitudeDb(freq: number, xov: XovState): number {
  const f = clampFinite(freq, MIN_FREQ, MAX_FREQ, 1000);
  let db = 0;

  const orderDb = (fc: number, isHighPass: boolean, slope: SlopeDb): number => {
    const safeFc = clampFinite(fc, 15, 22000, isHighPass ? 80 : 16000);
    const ratio = isHighPass ? safeFc / f : f / safeFc;
    const order = slope / 6; // 12dB=2, 24dB=4, 36dB=6
    const mag = 1 / Math.sqrt(1 + Math.pow(Math.max(0, ratio), 2 * order));
    return clampFinite(20 * Math.log10(Math.max(1e-6, mag)), -48, 0, 0);
  };

  if (xov.subsonicOn) {
    db += orderDb(xov.subsonicHz, true, 24);
  }
  if (xov.highPassOn) {
    db += orderDb(xov.highPassHz, true, xov.highPassSlope);
  }
  if (xov.lowPassOn) {
    db += orderDb(xov.lowPassHz, false, xov.lowPassSlope);
  }

  return clampFinite(db * (clampFinite(xov.sendPct, 0, 100, 100) / 100), -36, 12, 0);
}

/** Interpolate a 30-band curve onto any band count (5..60). */
export function resampleCurve(sourceBands: number[], targetCount: number): number[] {
  if (!Array.isArray(sourceBands) || sourceBands.length === 0 || targetCount <= 0) {
    return new Array(Math.max(0, targetCount)).fill(0);
  }
  if (sourceBands.length === targetCount) {
    return sourceBands.map((v) => clampFinite(v, -15, 15, 0));
  }
  const result: number[] = [];
  for (let i = 0; i < targetCount; i++) {
    const pos = targetCount === 1 ? 0 : (i / (targetCount - 1)) * (sourceBands.length - 1);
    const lo = Math.floor(pos);
    const hi = Math.min(sourceBands.length - 1, lo + 1);
    const frac = pos - lo;
    const vLo = clampFinite(sourceBands[lo], -15, 15, 0);
    const vHi = clampFinite(sourceBands[hi], -15, 15, 0);
    result.push(Math.round((vLo + (vHi - vLo) * frac) * 10) / 10);
  }
  return result;
}

/**
 * Anti-clip headroom compensation (กันเสียงแตก):
 * Computes negative dB trim matching the maximum positive EQ + FX + Parametric boost.
 */
export function calculateAntiClipTrimDb(profile: DspProfile, antiClipOn: boolean): number {
  if (!antiClipOn) return 0;
  let maxBoost = 0;

  if (profile.eq.enabled) {
    const modeKeyMap: Record<EqBandCount, keyof DspProfile['mix']> = {
      5: 'eq5',
      10: 'eq10',
      15: 'eq15',
      30: 'graphic',
      35: 'eq35',
      45: 'eq45',
      60: 'eq60',
    };
    const graphicScale = clampFinite(profile.mix.graphic, 0, 200, 100) / 100;
    const modeKey = modeKeyMap[profile.eq.activeBandCount];
    const modeScale = modeKey === 'graphic' ? 1 : clampFinite(profile.mix[modeKey], 0, 200, 100) / 100;
    const sendScale = graphicScale * modeScale;
    const lBands = profile.eq.bandsL[profile.eq.activeBandCount] ?? [];
    const rBands = profile.eq.bandsR[profile.eq.activeBandCount] ?? [];
    for (const v of lBands) {
      if (Number.isFinite(v) && v * sendScale > maxBoost) maxBoost = v * sendScale;
    }
    for (const v of rBands) {
      if (Number.isFinite(v) && v * sendScale > maxBoost) maxBoost = v * sendScale;
    }
  }

  if (profile.autoTuneActive && Array.isArray(profile.autoTuneCurve)) {
    const autoScale = clampFinite(profile.mix.auto, 0, 200, 100) / 100;
    let autoMax = 0;
    for (const v of profile.autoTuneCurve) {
      if (Number.isFinite(v) && v * autoScale > autoMax) autoMax = v * autoScale;
    }
    maxBoost += autoMax * 0.5;
  }

  if (profile.paramOn) {
    const paramScale = clampFinite(profile.mix.param, 0, 200, 100) / 100;
    for (const pt of profile.paramPoints) {
      if (pt.enabled && pt.gain > 0) {
        maxBoost += pt.gain * 0.55 * paramScale;
      }
    }
  }

  if (profile.fx.subBassOn && profile.fx.subBassDb > 0) maxBoost += profile.fx.subBassDb * 0.4;
  if (profile.fx.bassPunchOn && profile.fx.bassPunchDb > 0) maxBoost += profile.fx.bassPunchDb * 0.4;
  if (profile.fx.loudnessOn && profile.fx.loudnessDb > 0) maxBoost += profile.fx.loudnessDb * 0.5;
  if (profile.car.subLevelDb > 0) maxBoost += profile.car.subLevelDb * 0.35;
  const trimMax = Math.max(
    0,
    profile.mix.lowTrimDb ?? 0,
    profile.mix.midTrimDb ?? 0,
    profile.mix.highTrimDb ?? 0,
  );
  if (trimMax > 0) maxBoost += trimMax * 0.45;
  if (Array.isArray(profile.earTuneCurve)) {
    const earScale = clampFinite(profile.mix.ear, 0, 200, 100) / 100;
    let earMax = 0;
    for (const v of profile.earTuneCurve) {
      if (Number.isFinite(v) && v * earScale > earMax) earMax = v * earScale;
    }
    maxBoost += earMax * 0.25;
  }

  // Balanced anti-clip: preserve audible EQ punch up to +6 dB, gently trim excess above that
  const excess = maxBoost - 6;
  return excess <= 0 ? 0 : -clampFinite(excess * 0.4, 0, 8, 0);
}

/** Map Web Audio native BiquadFilterType from UI FilterType. */
export function toBiquadType(type: FilterType): BiquadFilterType {
  switch (type) {
    case 'LO SHELF':
      return 'lowshelf';
    case 'HI SHELF':
      return 'highshelf';
    case 'LPF':
      return 'lowpass';
    case 'HPF':
      return 'highpass';
    case 'NOTCH':
      return 'notch';
    case 'BANDPASS':
      return 'bandpass';
    case 'PEAK':
    default:
      return 'peaking';
  }
}

/** Encode a preset/profile safely for sharing or QR code payload. */
export function encodePresetPayload(preset: Pick<PresetRecord, 'name' | 'subtitle' | 'bands30' | 'profilePatch'>): string {
  const clean = {
    v: 1,
    app: 'EQ Master',
    name: String(preset.name || 'Custom').slice(0, 40),
    subtitle: String(preset.subtitle || 'Shared Preset').slice(0, 60),
    bands30: resampleCurve(preset.bands30, 30),
    profilePatch: preset.profilePatch ?? undefined,
  };
  const json = JSON.stringify(clean);
  // UTF-8 safe base64url encoding
  if (typeof btoa === 'function' && typeof TextEncoder === 'function') {
    const bytes = new TextEncoder().encode(json);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  return Buffer.from(json, 'utf-8').toString('base64url');
}

export interface DecodePresetResult {
  ok: true;
  preset: PresetRecord;
}

export interface DecodePresetError {
  ok: false;
  error: string;
}

/** Strictly validate and decode an imported JSON or base64 preset code. */
export function decodePresetPayload(rawInput: string): DecodePresetResult | DecodePresetError {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { ok: false, error: 'กรุณาวางโค้ดหรือ JSON พรีเซ็ตก่อนนำเข้า' };
  }
  if (trimmed.length > 50000) {
    return { ok: false, error: 'ข้อมูลพรีเซ็ตมีขนาดใหญ่เกินกำหนด' };
  }

  let jsonText = trimmed;
  if (!trimmed.startsWith('{')) {
    try {
      const b64 = trimmed.replace(/-/g, '+').replace(/_/g, '/');
      const padded = b64 + '==='.slice((b64.length + 3) % 4);
      if (typeof atob === 'function' && typeof TextDecoder === 'function') {
        const bin = atob(padded);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        jsonText = new TextDecoder().decode(bytes);
      } else {
        jsonText = Buffer.from(padded, 'base64').toString('utf-8');
      }
    } catch {
      return { ok: false, error: 'รูปแบบโค้ดไม่ถูกต้อง (ไม่สามารถถอดรหัส Base64 ได้)' };
    }
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return { ok: false, error: 'รูปแบบ JSON ไม่ถูกต้อง' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'โครงสร้างข้อมูลพรีเซ็ตไม่ถูกต้อง' };
  }

  const obj = parsed as Record<string, unknown>;
  // Reject dangerous prototype pollution keys
  if (
    Object.prototype.hasOwnProperty.call(obj, '__proto__') ||
    Object.prototype.hasOwnProperty.call(obj, 'constructor') ||
    Object.prototype.hasOwnProperty.call(obj, 'prototype')
  ) {
    return { ok: false, error: 'ตรวจพบคีย์ที่ไม่ปลอดภัยในข้อมูลนำเข้า' };
  }

  const nameRaw = typeof obj.name === 'string' ? obj.name.trim() : '';
  if (!nameRaw) {
    return { ok: false, error: 'พรีเซ็ตไม่มีชื่อ (name)' };
  }

  if (!Array.isArray(obj.bands30) || obj.bands30.length < 5) {
    return { ok: false, error: 'ข้อมูลย่านความถี่ EQ (bands30) ไม่ครบถ้วน' };
  }

  const bands30 = resampleCurve(
    obj.bands30.map((v) => clampFinite(v, -15, 15, 0)),
    30,
  );

  const subtitle =
    typeof obj.subtitle === 'string' && obj.subtitle.trim()
      ? obj.subtitle.trim().slice(0, 60)
      : 'พรีเซ็ตนำเข้า';

  return {
    ok: true,
    preset: {
      id: `user_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: nameRaw.slice(0, 40),
      subtitle,
      isUser: true,
      bands30,
    },
  };
}
