import test from 'node:test';
import assert from 'node:assert/strict';
import {
  biquadMagnitudeDb,
  calculateAntiClipTrimDb,
  clampFinite,
  combinedParametricDb,
  computeBeatEnergy,
  crossoverMagnitudeDb,
  dbToLinear,
  decodePresetPayload,
  encodePresetPayload,
  formatDb,
  formatFreq,
  formatTime,
  freqToNorm,
  linearToDb,
  msToCm,
  normToFreq,
  resampleCurve,
} from './dspMath';
import { BUILTIN_PRESETS, createDefaultProfile, EQ_FREQUENCIES } from './presets';
import { buildNativeSystemEqPayload } from './nativeSystemEq';

test('clampFinite prevents NaN, Infinity, and out-of-range values', () => {
  assert.equal(clampFinite(NaN, -15, 15, 0), 0);
  assert.equal(clampFinite(Infinity, -15, 15, 0), 0);
  assert.equal(clampFinite(-Infinity, -15, 15, 0), 0);
  assert.equal(clampFinite(25, -15, 15, 0), 15);
  assert.equal(clampFinite(-42, -15, 15, 0), -15);
  assert.equal(clampFinite(4.5, -15, 15, 0), 4.5);
});

test('dB and linear conversions round-trip accurately', () => {
  assert.equal(Math.abs(dbToLinear(0) - 1) < 1e-6, true);
  assert.equal(Math.abs(linearToDb(dbToLinear(-6)) - -6) < 0.01, true);
  assert.equal(linearToDb(0), -96);
  assert.equal(linearToDb(-5), -96);
});

test('frequency logarithmic mapping round-trips smoothly', () => {
  assert.equal(Math.abs(freqToNorm(20)) < 1e-6, true);
  assert.equal(Math.abs(freqToNorm(20000) - 1) < 1e-6, true);
  assert.equal(Math.abs(normToFreq(freqToNorm(1000)) - 1000) < 1, true);
  assert.equal(Math.abs(normToFreq(freqToNorm(80)) - 80) < 0.5, true);
});

test('biquadMagnitudeDb gives accurate boost/cut for Peak and Shelves', () => {
  const peakBoost = biquadMagnitudeDb(1000, { freq: 1000, gain: 6, q: 1.5, type: 'PEAK' });
  assert.equal(peakBoost > 5.5 && peakBoost < 6.5, true);

  const peakFar = biquadMagnitudeDb(60, { freq: 1000, gain: 6, q: 1.5, type: 'PEAK' });
  assert.equal(Math.abs(peakFar) < 0.5, true);

  const loShelf = biquadMagnitudeDb(40, { freq: 120, gain: 6, q: 0.7, type: 'LO SHELF' });
  assert.equal(loShelf > 4.5, true);

  const notch = biquadMagnitudeDb(1000, { freq: 1000, gain: 0, q: 4, type: 'NOTCH' });
  assert.equal(notch < -20, true);
});

test('combinedParametricDb ignores disabled points', () => {
  const res = combinedParametricDb(1000, [
    { id: 1, freq: 1000, gain: 10, q: 1, type: 'PEAK', enabled: false },
  ]);
  assert.equal(res, 0);
});

test('crossoverMagnitudeDb attenuates out-of-band frequencies', () => {
  const xov = {
    subsonicOn: false,
    subsonicHz: 25,
    highPassOn: true,
    highPassHz: 100,
    highPassSlope: 24 as const,
    lowPassOn: true,
    lowPassHz: 10000,
    lowPassSlope: 24 as const,
    sendOn: true,
    sendPct: 100,
  };
  assert.equal(crossoverMagnitudeDb(1000, xov) > -0.5, true);
  assert.equal(crossoverMagnitudeDb(30, xov) < -18, true);
  assert.equal(crossoverMagnitudeDb(18000, xov) < -10, true);
});

test('EQ_FREQUENCIES has exact band counts for all 7 modes', () => {
  for (const count of [5, 10, 15, 30, 35, 45, 60] as const) {
    assert.equal(EQ_FREQUENCIES[count].length, count);
  }
});

test('resampleCurve scales between 30 and 5/60 bands cleanly', () => {
  const flat = new Array(30).fill(3);
  assert.equal(resampleCurve(flat, 5).length, 5);
  assert.equal(resampleCurve(flat, 5)[2], 3);
  assert.equal(resampleCurve(flat, 60).length, 60);
  assert.equal(resampleCurve([], 10).length, 10);
});

test('anti-clip trim compensates high boost gently and returns 0 when off or mild', () => {
  const p = createDefaultProfile();
  assert.equal(calculateAntiClipTrimDb(p, false), 0);
  // Default profile stays under the +6 dB gentle knee
  p.eq.bandsL[30] = new Array(30).fill(0);
  p.eq.bandsR[30] = new Array(30).fill(0);
  p.fx.bassBoostOn = false;
  p.fx.subBassOn = false;
  p.fx.bassPunchOn = false;
  p.fx.loudnessOn = false;
  assert.equal(calculateAntiClipTrimDb(p, true), 0);
  // Heavy stacked boost (+12 dB EQ bands) gets balanced trim without canceling the boost
  p.eq.bandsL[30] = new Array(30).fill(12);
  p.eq.bandsR[30] = new Array(30).fill(12);
  const trim = calculateAntiClipTrimDb(p, true);
  assert.equal(trim < -1 && trim > -4, true);
});

test('preset payload encode/decode round-trip and security validation', () => {
  const src = BUILTIN_PRESETS[0];
  const code = encodePresetPayload(src);
  const decoded = decodePresetPayload(code);
  assert.equal(decoded.ok, true);
  if (decoded.ok) {
    assert.equal(decoded.preset.name, src.name);
    assert.equal(decoded.preset.bands30.length, 30);
  }

  // Reject empty
  assert.equal(decodePresetPayload('   ').ok, false);
  // Reject invalid JSON
  assert.equal(decodePresetPayload('{broken').ok, false);
  // Reject prototype pollution
  assert.equal(decodePresetPayload('{"__proto__":{},"name":"Bad","bands30":[0,0,0,0,0]}').ok, false);
  // Reject missing bands30
  assert.equal(decodePresetPayload('{"name":"NoBands"}').ok, false);
});

test('formatting helpers handle edge values safely', () => {
  assert.equal(formatFreq(80), '80');
  assert.equal(formatFreq(1000), '1.0k');
  assert.equal(formatFreq(16000), '16k');
  assert.equal(formatDb(0), '+0.0');
  assert.equal(formatDb(4.2), '+4.2');
  assert.equal(formatDb(-3.5), '-3.5');
  assert.equal(formatTime(125), '2:05');
  assert.equal(formatTime(NaN), '-:--');
  assert.equal(msToCm(1), 34.3);
});

test('buildNativeSystemEqPayload produces clamped 10-band Android DSP values', () => {
  const p = createDefaultProfile();
  p.mix.lowTrimDb = 6;
  p.mix.highTrimDb = -3;
  p.mix.main = 0;
  p.fx.bassBoostOn = true;
  p.fx.bassBoostPct = 80;
  p.spa.surroundOn = true;
  p.spa.surroundPct = 50;

  const payload = buildNativeSystemEqPayload(true, false, p, true);
  assert.equal(payload.enabled, true);
  assert.equal(payload.bands10Db.length, 10);
  assert.equal(payload.bands10Db.every((v) => v >= -15 && v <= 15), true);
  assert.equal(payload.preGainDb, -96);
  assert.equal(payload.bassStrength, 0);
  assert.equal(payload.virtualizerStrength, 0);
  assert.equal(payload.loudnessMb, 0);
  assert.equal(payload.limiterEnabled, true);

  // When both L and R channels are muted (-24 dB), output is completely muted
  const lrMute = structuredClone(p);
  lrMute.mix.main = 100;
  lrMute.spa.lVolDb = -24;
  lrMute.spa.rVolDb = -24;
  assert.equal(buildNativeSystemEqPayload(true, false, lrMute, false).preGainDb, -96);

  // MAIN 300% + PREAMP 300% (+9.5 dB) drives full boost headroom
  const maxBoost = createDefaultProfile();
  maxBoost.mix.main = 300;
  maxBoost.mix.preampDb = 9.5;
  maxBoost.mix.master = 1;
  maxBoost.dyn.gainAllDb = 0;
  maxBoost.eq.lVolDb = 0;
  maxBoost.eq.rVolDb = 0;
  maxBoost.spa.lVolDb = 0;
  maxBoost.spa.rVolDb = 0;
  const maxPayload = buildNativeSystemEqPayload(true, false, maxBoost, false);
  assert.equal(maxPayload.preGainDb >= 18, true);
  assert.equal(maxPayload.loudnessMb > 900, true);

  // Active MAIN with FX produces non-zero bass & virtualizer strength
  const active = structuredClone(p);
  active.mix.main = 100;
  const activePayload = buildNativeSystemEqPayload(true, false, active, true);
  assert.equal(activePayload.bassStrength > 0 && activePayload.bassStrength <= 1000, true);
  assert.equal(activePayload.virtualizerStrength > 0 && activePayload.virtualizerStrength <= 1000, true);

  const bypass = buildNativeSystemEqPayload(false, false, p, false);
  assert.equal(bypass.enabled, false);
});

test('computeBeatEnergy handles empty, flat, and kick onset spikes', () => {
  const empty = computeBeatEnergy([], 0.5, 0.5);
  assert.equal(empty.subEnergy, 0);
  assert.equal(empty.beatPulse < 0.5, true);

  const flat = computeBeatEnergy(new Array(48).fill(0.2), 0.2, 0.1);
  assert.equal(flat.subEnergy > 0.15 && flat.subEnergy < 0.35, true);
  assert.equal(flat.midEnergy > 0.2, true);
  assert.equal(flat.highEnergy > 0.2, true);

  const kickSpec = new Array(48).fill(0.1);
  for (let i = 0; i < 8; i++) kickSpec[i] = 0.9;
  const kick = computeBeatEnergy(kickSpec, 0.15, 0.1);
  assert.equal(kick.subEnergy > 0.85, true);
  assert.equal(kick.beatPulse > 0.9, true);
});

test('buildNativeSystemEqPayload maps PAR, Tone, XOV, Party, DYN, 20*log10 gain, and latencyMode', () => {
  const p = createDefaultProfile();
  p.eq.enabled = false;
  p.paramOn = true;
  p.mix.param = 100;
  p.paramPoints = [
    { id: 1, freq: 1000, gain: 8, q: 1.4, type: 'PEAK', enabled: true },
  ];
  p.fx.toneOn = true;
  p.fx.toneVal = 10; // bright tilt
  p.xov.sendOn = true;
  p.xov.sendPct = 100;
  p.mix.xov = 100;
  p.xov.highPassOn = true;
  p.xov.highPassHz = 120;
  p.xov.highPassSlope = 24;
  p.party.killHigh = false;
  p.party.djFilter = -0.8; // LPF cuts highs
  p.dyn.lowMidFreq = 260;
  p.dyn.midHighFreq = 4200;
  p.dyn.low.gain = 3.5;
  p.dyn.gateOn = true;
  p.dyn.gateThresh = -48;
  p.dyn.gateRatio = 4;
  p.dyn.limiterReleaseMs = 120;
  p.mix.main = 50; // ~ -6.0 dB under 20*log10(0.5)
  p.mix.master = 1;
  p.mix.preampDb = 0;
  p.dyn.gainAllDb = 0;
  p.eq.lVolDb = 0;
  p.eq.rVolDb = 0;
  p.spa.lVolDb = 0;
  p.spa.rVolDb = 0;

  const fast = buildNativeSystemEqPayload(true, false, p, false, 'FAST');
  assert.equal(fast.frameDurationMs, 10);
  assert.equal(fast.mbcLowMidHz, 260);
  assert.equal(fast.mbcMidHighHz, 4200);
  assert.equal(fast.mbcGain[0], 3.5);
  assert.equal(fast.gateEnabled, true);
  assert.equal(fast.gateThreshDb, -48);
  assert.equal(fast.gateRatio, 4);
  assert.equal(fast.limiterReleaseMs, 120);
  // 20*log10(0.5) ≈ -6.02 dB (not -3.6 dB from 12*log10!)
  assert.equal(fast.preGainDb <= -5.8 && fast.preGainDb >= -6.2, true);
  // 1kHz band (idx 5) boosted by PAR
  assert.equal(fast.bands10Db[5] > 4, true);
  // 31Hz band (idx 0) attenuated by XOV HPF + negative tone
  assert.equal(fast.bands10Db[0] < -6, true);
  // DJ LPF cuts highs relative to bright tone
  const noDj = structuredClone(p);
  noDj.party.djFilter = 0;
  const brightOnly = buildNativeSystemEqPayload(true, false, noDj, false, 'HI-RES');
  assert.equal(brightOnly.frameDurationMs, 20);
  assert.equal(fast.bands10Db[9] < brightOnly.bands10Db[9] - 5, true);

  // Party Solo Bass kills mid & high bands
  const solo = structuredClone(p);
  solo.party.soloBass = true;
  solo.party.djFilter = 0;
  const soloPayload = buildNativeSystemEqPayload(true, false, solo, false, 'MID');
  assert.equal(soloPayload.frameDurationMs, 15);
  assert.equal(soloPayload.bands10Db[5] < -5, true);
});

test('youtube URL/ID extraction and duration parsing handle valid and invalid inputs', async () => {
  const {
    buildSafeYouTubeEmbedUrl,
    buildSafeYouTubeWatchUrl,
    extractYouTubeVideoId,
    parseDurationText,
  } = await import('./youtubeApi');
  assert.equal(extractYouTubeVideoId('dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(extractYouTubeVideoId('https://youtu.be/dQw4w9WgXcQ?t=12'), 'dQw4w9WgXcQ');
  assert.equal(extractYouTubeVideoId('https://music.youtube.com/watch?v=UVuprOJLlpg&list=RD'), 'UVuprOJLlpg');
  assert.equal(extractYouTubeVideoId('https://www.youtube.com/shorts/TOubKzC0KSM'), 'TOubKzC0KSM');
  assert.equal(extractYouTubeVideoId('https://example.com/watch?v=dQw4w9WgXcQ'), null);
  assert.equal(extractYouTubeVideoId('not-a-valid-id'), null);
  assert.equal(
    buildSafeYouTubeEmbedUrl('dQw4w9WgXcQ'),
    'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1&playsinline=1&rel=0',
  );
  assert.equal(buildSafeYouTubeEmbedUrl('bad-id'), '');
  assert.equal(buildSafeYouTubeWatchUrl('dQw4w9WgXcQ'), 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  assert.equal(buildSafeYouTubeWatchUrl('bad-id'), '');
  assert.equal(parseDurationText('4:26'), 266);
  assert.equal(parseDurationText('1:37:00'), 5820);
  assert.equal(parseDurationText('LIVE'), 0);
});


