import {
  AdvState,
  DspProfile,
  EqBandCount,
  KtvState,
  PresetRecord,
  SavedAppState,
} from '../types/dsp';
import { EQ_FREQUENCIES, resampleCurve } from './dspMath';

export const BUILTIN_PRESETS: PresetRecord[] = [
  {
    id: 'flat',
    name: 'Flat',
    subtitle: 'เสียงเดิม',
    bands30: new Array(30).fill(0),
  },
  {
    id: 'bluetooth',
    name: 'Bluetooth Speaker',
    subtitle: 'ลำโพงบลูทูธ',
    bands30: [
      -12, -9, -4, 3, 7, 7.5, 5.5, 3, 1.5, 0,
      -1, -1.5, -1, 0, 1, 2, 2.5, 3, 3.5, 4,
      4.5, 5, 5.5, 6, 6, 5.5, 5, 4.5, 4, 3.5,
    ],
  },
  {
    id: 'car_aux',
    name: 'Car AUX',
    subtitle: 'รถยนต์ / สาย AUX',
    bands30: [
      6, 6, 5.5, 5, 4, 2.5, 1, -0.5, -2, -3.5,
      -4.5, -5, -4, -3, -2, -1, 0, 1, 2, 3,
      4, 5, 5.5, 6, 6.5, 7, 7, 6.5, 6, 5,
    ],
  },
  {
    id: 'earphone',
    name: 'Earphone',
    subtitle: 'หูฟัง',
    bands30: [
      6.5, 6, 5, 4, 3, 1.5, 0.5, -0.5, -2, -3,
      -3.5, -4, -4, -3.5, -3, -2.5, -2, -1.5, -1, 0,
      1, 2, 3, 4, 5, 6, 6.5, 7, 7, 6.5,
    ],
  },
  {
    id: 'mor_lam',
    name: 'Mor Lam',
    subtitle: 'หมอลำ',
    bands30: [
      8, 8, 7.5, 7, 6, 5, 3.5, 2, 0.5, -0.5,
      -1.5, -2.5, -3, -2.5, -1.5, 0, 1.5, 3, 4.5, 5.5,
      6.5, 7, 7.5, 7, 6.5, 6, 5.5, 5, 4.5, 3.5,
    ],
  },
  {
    id: 'tight_bass',
    name: 'Tight Bass',
    subtitle: 'เบสแน่น',
    bands30: [
      -9, -5, 0, 5, 8.5, 9, 8, 5.5, 2.5, 0,
      -2, -3, -3.5, -3, -2, -1, 0, 1, 1.5, 2,
      2, 2.5, 2.5, 3, 3, 3, 2.5, 2.5, 2, 1.5,
    ],
  },
  {
    id: 'acoustic',
    name: 'Acoustic',
    subtitle: 'อะคูสติก',
    bands30: [
      -2, -1.5, -0.5, 1, 2, 2, 1, 0, -1, -2,
      -2.5, -2.5, -2, -1, 0.5, 2, 3.5, 4.5, 5.5, 6,
      6.5, 6.5, 6, 5.5, 5, 4.5, 4, 3.5, 3, 2.5,
    ],
  },
  {
    id: 'sam_cha',
    name: 'Sam Cha',
    subtitle: 'สามช่า / รถแห่',
    bands30: [
      9, 9, 9, 8.5, 8, 7, 5.5, 4, 2, 0,
      -2, -3.5, -4, -3, -1.5, 0.5, 2.5, 4, 5.5, 6.5,
      7.5, 8, 8, 7.5, 7, 6, 5.5, 5, 4.5, 4,
    ],
  },
  {
    id: 'luk_krung',
    name: 'Luk Krung',
    subtitle: 'ลูกกรุง',
    bands30: [
      1.5, 2, 2.5, 3, 3.5, 3.5, 3, 2.5, 2, 1.5,
      1, 1, 1.5, 2.5, 3.5, 4.5, 5.5, 6, 5.5, 4.5,
      3.5, 2, 0.5, -1, -2, -3, -3.5, -4, -4.5, -4.5,
    ],
  },
  {
    id: 'ballad',
    name: 'Ballad',
    subtitle: 'เพลงช้า อกหัก',
    bands30: [
      4, 4, 4.5, 4.5, 4, 3.5, 2.5, 1.5, 0, -1,
      -1.5, -1, 0, 1.5, 3, 4.5, 5.5, 6, 5.5, 4.5,
      3, 1.5, 0, -1, -2, -2.5, -3, -3.5, -4, -4,
    ],
  },
  {
    id: 'reggae_ska',
    name: 'Reggae Ska',
    subtitle: 'เร้กเก้ / สกา',
    bands30: [
      8, 8.5, 9, 8.5, 7.5, 5.5, 3.5, 1.5, -0.5, -2,
      -3, -2.5, -1, 0.5, 2, 3, 4, 4.5, 4, 3,
      2, 1, 0, 0, 1, 1.5, 2, 2, 1.5, 1,
    ],
  },
  {
    id: 'metal',
    name: 'Metal',
    subtitle: 'เมทัล',
    bands30: [
      7, 7.5, 8, 7, 5.5, 4, 2, -1, -4, -6,
      -7.5, -8, -7, -5.5, -3.5, -1, 1.5, 3.5, 5.5, 6.5,
      7.5, 8, 8.5, 8.5, 8, 7.5, 7, 6.5, 6, 5.5,
    ],
  },
  {
    id: 'luk_thung',
    name: 'Luk Thung',
    subtitle: 'ลูกทุ่ง',
    bands30: [
      7.5, 7.5, 7.5, 7, 6.5, 5.5, 4, 2.5, 1, -0.5,
      -1, 0, 1.5, 3, 4.5, 5.5, 6.5, 6.5, 6, 5.5,
      5, 4.5, 4, 3.5, 3.5, 3.5, 3, 3, 2.5, 2.5,
    ],
  },
  {
    id: 'mor_lam_sing',
    name: 'Mor Lam Sing',
    subtitle: 'หมอลำซิ่ง',
    bands30: [
      9, 9, 8.5, 8, 7, 6, 4.5, 3, 1.5, -0.5,
      -2, -1.5, 0, 1.5, 3, 4.5, 6, 7, 7.5, 7,
      6.5, 6, 5.5, 5, 4.5, 4, 3.5, 3, 2.5, 2,
    ],
  },
  {
    id: 'phuea_chiwit',
    name: 'Phleng Phuea Chiwit',
    subtitle: 'เพื่อชีวิต',
    bands30: [
      4.5, 5, 5.5, 5.5, 5, 4, 3, 2, 1, 0,
      0.5, 1.5, 2.5, 3.5, 4.5, 5, 5.5, 5.5, 4.5, 4,
      3, 2.5, 2, 1.5, 1, 0.5, 0, -0.5, -1, -1.5,
    ],
  },
];

export function buildAllBandCounts(bands30: number[]): Record<EqBandCount, number[]> {
  return {
    5: resampleCurve(bands30, 5),
    10: resampleCurve(bands30, 10),
    15: resampleCurve(bands30, 15),
    30: resampleCurve(bands30, 30),
    35: resampleCurve(bands30, 35),
    45: resampleCurve(bands30, 45),
    60: resampleCurve(bands30, 60),
  };
}

export function createDefaultProfile(): DspProfile {
  const lukThung = BUILTIN_PRESETS.find((p) => p.id === 'luk_thung')!.bands30;
  const allBands = buildAllBandCounts(lukThung);
  return {
    name: 'Luk Thung',
    mix: {
      preampDb: 0,
      graphic: 100,
      eq5: 130,
      eq15: 68,
      eq10: 80,
      eq35: 100,
      eq45: 118,
      eq60: 64,
      fine: 114,
      auto: 138,
      ear: 124,
      param: 96,
      xov: 67,
      lowTrimDb: 0,
      midTrimDb: 0,
      highTrimDb: 0,
      mic: 150,
      master: 1.0,
      main: 100,
    },
    eq: {
      enabled: true,
      linkLR: true,
      activeBandCount: 30,
      lVolDb: 0,
      rVolDb: 0,
      sweepActive: false,
      bandsL: { ...allBands },
      bandsR: buildAllBandCounts(lukThung),
      fineAdjust: 0,
    },
    paramOn: true,
    paramPoints: [
      { id: 1, freq: 80, gain: 0, q: 1.0, type: 'LO SHELF', enabled: true },
      { id: 2, freq: 250, gain: 0, q: 1.2, type: 'PEAK', enabled: true },
      { id: 3, freq: 1000, gain: 0, q: 1.0, type: 'PEAK', enabled: true },
      { id: 4, freq: 4000, gain: 0, q: 1.2, type: 'PEAK', enabled: true },
      { id: 5, freq: 10000, gain: 0, q: 0.9, type: 'HI SHELF', enabled: true },
    ],
    fx: {
      subBassDb: 0,
      subBassOn: true,
      bassPunchDb: 0,
      bassPunchOn: true,
      bassBoostPct: 40,
      bassBoostOn: false,
      contourPct: 0,
      contourOn: false,
      loudnessDb: 3.0,
      loudnessOn: false,
      toneVal: 0,
      toneOn: false,
      vocalPct: 0,
      vocalOn: false,
    },
    dyn: {
      preset: 'GENTLE',
      gateOn: false,
      gateThresh: -60,
      gateRatio: 3.0,
      compOn: true,
      lowMidFreq: 200,
      midHighFreq: 3000,
      low: { thresh: -24, ratio: 2.0, gain: 2.0, attack: 30, release: 200 },
      mid: { thresh: -22, ratio: 1.8, gain: 1.0, attack: 20, release: 150 },
      high: { thresh: -24, ratio: 2.0, gain: 1.5, attack: 10, release: 120 },
      gainAllDb: 0,
      limiterOn: true,
      limiterCeilingDb: -1.0,
      limiterReleaseMs: 60,
    },
    spa: {
      surroundOn: false,
      surroundPct: 50,
      balance: 0,
      imageX: 0,
      imageY: 0.68,
      lVolDb: 0,
      rVolDb: 0,
    },
    xov: {
      subsonicOn: false,
      subsonicHz: 25,
      highPassOn: false,
      highPassHz: 80,
      highPassSlope: 12,
      lowPassOn: false,
      lowPassHz: 16000,
      lowPassSlope: 12,
      sendOn: true,
      sendPct: 67,
    },
    party: {
      killBass: false,
      soloBass: false,
      killMid: false,
      soloMid: false,
      killHigh: false,
      soloHigh: false,
      djFilter: 0,
      mode8dOn: false,
      mode8dSeconds: 8,
      flashOn: false,
      flashSensitivity: 50,
    },
    car: {
      cabin: 'SEDAN',
      delayFL: 1.8,
      delayFR: 0.6,
      delayRL: 2.4,
      delayRR: 2.1,
      delaySub: 0,
      subPhaseInverted: false,
      subLevelDb: 3.0,
      subLpfHz: 80,
    },
    autoTuneCurve: new Array(10).fill(0),
    autoTuneActive: false,
    earTuneCurve: new Array(10).fill(0),
  };
}

export function createDefaultKtv(): KtvState {
  return {
    mode: 'KARAOKE',
    micOn: false,
    micLevelPct: 150,
    echoPct: 35,
    timeMs: 220,
    repeatPct: 35,
    reverbPct: 25,
    lowCutOn: true,
    antiFeedbackOn: true,
  };
}

export function createDefaultAdv(): AdvState {
  return {
    audioMode: 'AUTO',
    latencyMode: 'HI-RES',
    rememberPerOutput: true,
    antiClipOn: true,
    orientation: 'LANDSCAPE',
    language: 'TH',
    headphoneMode: false,
    antiFeedbackGlobal: true,
    stayAwake: false,
    eqLightsOn: true,
    eqLightsMode: 'BEAT',
  };
}

export function createDefaultAppState(): SavedAppState {
  return {
    dspOn: true,
    superDspOn: false,
    outputDevice: 'PHONE_SPEAKER',
    activePresetId: 'luk_thung',
    profile: createDefaultProfile(),
    ktv: createDefaultKtv(),
    adv: createDefaultAdv(),
    userPresets: [],
    slotA: null,
    slotB: null,
    quickSlots: [null, null, null, null],
    outputProfiles: {},
  };
}

export { EQ_FREQUENCIES };

export function applyPresetToProfile(profile: DspProfile, preset: PresetRecord): DspProfile {
  const bands = buildAllBandCounts(preset.bands30);
  return {
    ...profile,
    name: preset.name,
    eq: {
      ...profile.eq,
      bandsL: bands,
      bandsR: buildAllBandCounts(preset.bands30),
    },
    ...(preset.profilePatch ?? {}),
  };
}
