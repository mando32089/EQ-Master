export type TabId =
  | 'MIX'
  | 'EQ'
  | 'PAR'
  | 'FX'
  | 'DYN'
  | 'SPA'
  | 'XOV'
  | 'CON'
  | 'PRE'
  | 'SONG'
  | 'KTV'
  | 'DJ'
  | 'PARTY'
  | 'CAR'
  | 'MIC'
  | 'RTA'
  | 'VU'
  | 'SIG'
  | 'LINK'
  | 'ADV'
  | 'HELP';

export type EqBandCount = 5 | 10 | 15 | 30 | 35 | 45 | 60;

export type FilterType =
  | 'PEAK'
  | 'LO SHELF'
  | 'HI SHELF'
  | 'LPF'
  | 'HPF'
  | 'NOTCH'
  | 'BANDPASS';

export type SlopeDb = 12 | 24 | 36;

export type OutputDeviceId = 'PHONE_SPEAKER' | 'BLUETOOTH' | 'USB_DAC' | 'CAR_AUX' | 'HEADPHONES';

export type AudioMode = 'AUTO' | 'ALL AUDIO' | 'PER APP';
export type LatencyMode = 'FAST' | 'MID' | 'HI-RES';
export type OrientationMode = 'LANDSCAPE' | 'PORTRAIT' | 'AUTO';
export type Language = 'TH' | 'EN';
export type RepeatMode = 'ALL' | 'ONE' | 'OFF';
export type VuSource = 'AUTO' | 'PLAYER' | 'MIC' | 'DEMO';
export type KtvMode = 'NATURAL' | 'KARAOKE' | 'HEAVY_ECHO' | 'HALL' | 'LIVE';
export type DynPreset = 'OFF' | 'GENTLE' | 'PUNCHY' | 'NIGHT' | 'LOUD';
export type CarCabin = 'SEDAN' | 'SUV' | 'PICKUP' | 'HATCHBACK' | 'OPEN_CAB';
export type EqLightMode = 'BEAT' | 'SPECTRUM' | 'SUB' | 'OFF';

export type TestSignalType =
  | 'LEFT'
  | 'RIGHT'
  | 'PINK'
  | 'WHITE'
  | 'SWEEP'
  | '60HZ'
  | '1KHZ'
  | '10KHZ';

export interface ParametricPoint {
  id: number;
  freq: number; // 20..20000
  gain: number; // -20..+20
  q: number; // 0.2..10
  type: FilterType;
  enabled: boolean;
}

export interface BandCompState {
  thresh: number; // -60..0 dB
  ratio: number; // 1..20
  gain: number; // -12..+12 dB
  attack: number; // 1..200 ms
  release: number; // 20..1000 ms
}

export interface MixSends {
  preampDb: number; // -36 (0% mute)..+9.54 (300% boost)
  graphic: number; // 0..200%
  eq5: number;
  eq15: number;
  eq10: number;
  eq35: number;
  eq45: number;
  eq60: number;
  fine: number;
  auto: number;
  ear: number;
  param: number;
  xov: number;
  lowTrimDb: number; // -12..+12 dB
  midTrimDb: number; // -12..+12 dB
  highTrimDb: number; // -12..+12 dB
  mic: number;
  master: number; // 0.0..2.0 multiplier
  main: number; // 0..300%
}

export interface EqState {
  enabled: boolean;
  linkLR: boolean;
  activeBandCount: EqBandCount;
  lVolDb: number;
  rVolDb: number;
  sweepActive: boolean;
  bandsL: Record<EqBandCount, number[]>;
  bandsR: Record<EqBandCount, number[]>;
  fineAdjust: number; // -3..+3 multiplier fine trim
}

export interface FxState {
  subBassDb: number;
  subBassOn: boolean;
  bassPunchDb: number;
  bassPunchOn: boolean;
  bassBoostPct: number;
  bassBoostOn: boolean;
  contourPct: number;
  contourOn: boolean;
  loudnessDb: number;
  loudnessOn: boolean;
  toneVal: number; // -10 (warm) .. +10 (bright)
  toneOn: boolean;
  vocalPct: number;
  vocalOn: boolean;
}

export interface DynState {
  preset: DynPreset;
  gateOn: boolean;
  gateThresh: number;
  gateRatio: number;
  compOn: boolean;
  lowMidFreq: number;
  midHighFreq: number;
  low: BandCompState;
  mid: BandCompState;
  high: BandCompState;
  gainAllDb: number;
  limiterOn: boolean;
  limiterCeilingDb: number;
  limiterReleaseMs: number;
}

export interface SpaState {
  surroundOn: boolean;
  surroundPct: number;
  balance: number; // -1 (L) .. +1 (R)
  imageX: number; // -1..1
  imageY: number; // 0..1
  lVolDb: number;
  rVolDb: number;
}

export interface XovState {
  subsonicOn: boolean;
  subsonicHz: number;
  highPassOn: boolean;
  highPassHz: number;
  highPassSlope: SlopeDb;
  lowPassOn: boolean;
  lowPassHz: number;
  lowPassSlope: SlopeDb;
  sendOn: boolean;
  sendPct: number;
}

export interface KtvState {
  mode: KtvMode;
  micOn: boolean;
  micLevelPct: number;
  echoPct: number;
  timeMs: number;
  repeatPct: number;
  reverbPct: number;
  lowCutOn: boolean;
  antiFeedbackOn: boolean;
}

export interface PartyState {
  killBass: boolean;
  soloBass: boolean;
  killMid: boolean;
  soloMid: boolean;
  killHigh: boolean;
  soloHigh: boolean;
  djFilter: number; // -1 (LPF muddy) .. 0 (off) .. +1 (HPF thin)
  mode8dOn: boolean;
  mode8dSeconds: number; // 2..16
  flashOn: boolean;
  flashSensitivity: number; // 0..100
}

export interface CarState {
  cabin: CarCabin;
  delayFL: number; // ms
  delayFR: number;
  delayRL: number;
  delayRR: number;
  delaySub: number;
  subPhaseInverted: boolean;
  subLevelDb: number;
  subLpfHz: number;
}

export interface AdvState {
  audioMode: AudioMode;
  latencyMode: LatencyMode;
  rememberPerOutput: boolean;
  antiClipOn: boolean;
  orientation: OrientationMode;
  language: Language;
  headphoneMode: boolean;
  antiFeedbackGlobal: boolean;
  stayAwake: boolean;
  eqLightsOn: boolean;
  eqLightsMode: EqLightMode;
}

export interface DspProfile {
  name: string;
  mix: MixSends;
  eq: EqState;
  paramOn: boolean;
  paramPoints: ParametricPoint[];
  fx: FxState;
  dyn: DynState;
  spa: SpaState;
  xov: XovState;
  party: PartyState;
  car: CarState;
  autoTuneCurve: number[]; // 10-band room compensation
  autoTuneActive: boolean;
  earTuneCurve: number[]; // 10-band ear tune compensation
}

export interface PresetRecord {
  id: string;
  name: string;
  subtitle: string;
  isUser?: boolean;
  bands30: number[];
  profilePatch?: Partial<DspProfile>;
}

export interface TrackItem {
  id: string;
  title: string;
  artist?: string;
  durationSec: number;
  kind: 'demo' | 'file' | 'youtube';
  demoType?: 'lukthung' | 'samcha' | 'acoustic';
  url?: string;
  bpm?: number;
}

export interface MeterSnapshot {
  rmsDb: number;
  peakDb: number;
  subRmsDb: number;
  subPeakDb: number;
  micDb: number;
  dominantHz: number;
  fps: number;
  spectrum: Float32Array;
  clipWarning: boolean;
  feedbackDetected: boolean;
  subEnergy?: number; // 0..1
  midEnergy?: number; // 0..1
  highEnergy?: number; // 0..1
  beatPulse?: number; // 0..1
}

export interface SavedAppState {
  dspOn: boolean;
  superDspOn: boolean;
  outputDevice: OutputDeviceId;
  activePresetId: string;
  profile: DspProfile;
  ktv: KtvState;
  adv: AdvState;
  userPresets: PresetRecord[];
  slotA: DspProfile | null;
  slotB: DspProfile | null;
  quickSlots: Array<DspProfile | null>; // S1..S4
  outputProfiles: Partial<Record<OutputDeviceId, DspProfile>>;
}
