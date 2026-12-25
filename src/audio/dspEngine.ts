import {
  DspProfile,
  KtvState,
  MeterSnapshot,
  TestSignalType,
  TrackItem,
} from '../types/dsp';
import {
  calculateAntiClipTrimDb,
  clampFinite,
  computeBeatEnergy,
  dbToLinear,
  EQ_FREQUENCIES,
  linearToDb,
  toBiquadType,
} from './dspMath';

export type SoundPadId =
  | 'airhorn'
  | 'kick'
  | 'snare'
  | 'clap'
  | 'applause'
  | 'crash'
  | 'ching'
  | 'laser';

export const DEMO_TRACKS: TrackItem[] = [
  {
    id: 'demo_lukthung',
    title: 'ลูกทุ่ง เบสแน่น (Demo Audio)',
    artist: 'EQ Master Built-in Synth',
    durationSec: 184,
    kind: 'demo',
    demoType: 'lukthung',
    bpm: 112,
  },
  {
    id: 'demo_samcha',
    title: 'สามช่า รถแห่ (Demo Groove)',
    artist: 'EQ Master Built-in Synth',
    durationSec: 156,
    kind: 'demo',
    demoType: 'samcha',
    bpm: 128,
  },
  {
    id: 'demo_acoustic',
    title: 'อะคูสติก ซาวด์เช็ก (Demo Check)',
    artist: 'EQ Master Built-in Synth',
    durationSec: 142,
    kind: 'demo',
    demoType: 'acoustic',
    bpm: 92,
  },
];

function createNoiseBuffer(ctx: AudioContext, type: 'white' | 'pink', seconds = 3): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const out = buffer.getChannelData(ch);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      if (type === 'white') {
        out[i] = white * 0.3;
      } else {
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.055;
        b6 = white * 0.115926;
      }
    }
  }
  return buffer;
}

function createReverbImpulse(ctx: AudioContext, duration = 2.0, decay = 2.4): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * duration);
  const impulse = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    for (let i = 0; i < len; i++) {
      const env = Math.pow(1 - i / len, decay);
      data[i] = (Math.random() * 2 - 1) * env;
    }
  }
  return impulse;
}

/**
 * Full real-time Web Audio DSP engine.
 * Safely guards every parameter against NaN/Infinity and lazily boots AudioContext.
 */
class DspEngine {
  private ctx: AudioContext | null = null;
  private inputBus: GainNode | null = null;
  private preampNode: GainNode | null = null;
  private antiClipNode: GainNode | null = null;
  private eqNodesL: BiquadFilterNode[] = [];
  private eqNodesR: BiquadFilterNode[] = [];
  private paramNodes: BiquadFilterNode[] = [];
  private subBassNode: BiquadFilterNode | null = null;
  private bassPunchNode: BiquadFilterNode | null = null;
  private bassBoostNode: BiquadFilterNode | null = null;
  private loudnessLowNode: BiquadFilterNode | null = null;
  private loudnessHighNode: BiquadFilterNode | null = null;
  private toneNode: BiquadFilterNode | null = null;
  private vocalNode: BiquadFilterNode | null = null;
  private lowTrimNode: BiquadFilterNode | null = null;
  private midTrimNode: BiquadFilterNode | null = null;
  private highTrimNode: BiquadFilterNode | null = null;
  private carSubNode: BiquadFilterNode | null = null;
  private subInvertLp: BiquadFilterNode | null = null;
  private subInvertGain: GainNode | null = null;
  private subPhaseSum: GainNode | null = null;
  private surroundAirNode: BiquadFilterNode | null = null;
  private subsonicNode: BiquadFilterNode | null = null;
  private xovHpNode: BiquadFilterNode | null = null;
  private xovHp2Node: BiquadFilterNode | null = null;
  private xovLpNode: BiquadFilterNode | null = null;
  private xovLp2Node: BiquadFilterNode | null = null;
  private partyLowNode: BiquadFilterNode | null = null;
  private partyMidNode: BiquadFilterNode | null = null;
  private partyHighNode: BiquadFilterNode | null = null;
  private djFilterNode: BiquadFilterNode | null = null;
  private pannerNode: StereoPannerNode | null = null;
  private splitterNode: ChannelSplitterNode | null = null;
  private delayLNode: DelayNode | null = null;
  private delayRNode: DelayNode | null = null;
  private gainLNode: GainNode | null = null;
  private gainRNode: GainNode | null = null;
  private mergerNode: ChannelMergerNode | null = null;
  private gateGainNode: GainNode | null = null;
  private mbcBypassGain: GainNode | null = null;
  private mbcWetGain: GainNode | null = null;
  private mbcLowLp: BiquadFilterNode | null = null;
  private mbcMidHp: BiquadFilterNode | null = null;
  private mbcMidLp: BiquadFilterNode | null = null;
  private mbcHighHp: BiquadFilterNode | null = null;
  private compLowNode: DynamicsCompressorNode | null = null;
  private compMidNode: DynamicsCompressorNode | null = null;
  private compHighNode: DynamicsCompressorNode | null = null;
  private compLowGain: GainNode | null = null;
  private compMidGain: GainNode | null = null;
  private compHighGain: GainNode | null = null;
  private mbcSumNode: GainNode | null = null;
  private limiterNode: DynamicsCompressorNode | null = null;
  private masterGainNode: GainNode | null = null;
  private bypassDryGain: GainNode | null = null;
  private dspWetGain: GainNode | null = null;
  private outputBus: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private subAnalyser: AnalyserNode | null = null;
  private subFilter: BiquadFilterNode | null = null;

  // Player / HTMLAudioElement
  private audioEl: HTMLAudioElement | null = null;
  private mediaSourceNode: MediaElementAudioSourceNode | null = null;

  // DJ Decks (HTMLAudioElement or demo synth)
  private deckAEl: HTMLAudioElement | null = null;
  private deckBEl: HTMLAudioElement | null = null;
  private deckAGain: GainNode | null = null;
  private deckBGain: GainNode | null = null;

  // Demo loop scheduler
  private demoTimer: number | null = null;
  private demoStep = 0;
  private demoActiveType: 'lukthung' | 'samcha' | 'acoustic' | null = null;

  // Test generator
  private testSource: AudioNode | null = null;
  private testStopFn: (() => void) | null = null;
  private activeTestSignal: TestSignalType | null = null;

  // Mic / KTV
  private micStream: MediaStream | null = null;
  private micSource: MediaStreamAudioSourceNode | null = null;
  private micGain: GainNode | null = null;
  private micLowCut: BiquadFilterNode | null = null;
  private micNotch: BiquadFilterNode | null = null;
  private micDelay: DelayNode | null = null;
  private micFeedback: GainNode | null = null;
  private micEchoGain: GainNode | null = null;
  private micReverb: ConvolverNode | null = null;
  private micReverbGain: GainNode | null = null;
  private micAnalyser: AnalyserNode | null = null;

  // External App / System / Line-In Audio Capture (YouTube, Spotify Web, AUX, etc.)
  private extStream: MediaStream | null = null;
  private extSource: MediaStreamAudioSourceNode | null = null;
  private extGain: GainNode | null = null;
  private extMode: 'display' | 'input' | null = null;
  private extLabel = '';
  private extOnEndedCb: (() => void) | null = null;

  // 8D auto-pan phase
  private pan8dTimer: number | null = null;
  private pan8dPhase = 0;

  // Buffers cached
  private whiteNoiseBuf: AudioBuffer | null = null;
  private pinkNoiseBuf: AudioBuffer | null = null;

  // Metering scratch buffers
  private timeBuf = new Float32Array(2048);
  private freqBuf = new Uint8Array(1024);
  private subBuf = new Float32Array(1024);
  private micBuf = new Float32Array(512);
  private spectrumOut = new Float32Array(48);
  private lastFrameTs = 0;
  private smoothedFps = 60;
  private lastEqCount = 0;
  private prevSubEnergy = 0;
  private prevBeatPulse = 0;

  // State cache
  private currentDspOn = false;
  private currentProfile: DspProfile | null = null;
  private currentAntiClip = true;
  private currentSuperDsp = false;
  private currentKtv: KtvState | null = null;
  private currentAntiFeedbackGlobal = true;
  private lastDominantHz = 0;
  private lastDeckParams = { crossfade: 0, volA: 1, volB: 1, speedA: 1, speedB: 1 };
  private deckAUrl: string | null = null;
  private deckBUrl: string | null = null;

  public ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();
        this.buildGraph(this.ctx);
      } catch {
        return null;
      }
    }
    if (
      this.ctx.state === 'suspended' ||
      (this.ctx.state as string) === 'interrupted'
    ) {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public resumeIfNeeded(): void {
    if (!this.ctx) return;
    const state = this.ctx.state as string;
    if (state === 'suspended' || state === 'interrupted') {
      this.ctx.resume().catch(() => {});
    }
  }

  private buildGraph(ctx: AudioContext): void {
    this.inputBus = ctx.createGain();
    this.bypassDryGain = ctx.createGain();
    this.dspWetGain = ctx.createGain();
    this.outputBus = ctx.createGain();

    this.preampNode = ctx.createGain();
    this.antiClipNode = ctx.createGain();

    // True independent Dual L/R 10-node pooled Graphic EQ banks
    this.eqNodesL = EQ_FREQUENCIES[10].map((hz, i) => {
      const f = ctx.createBiquadFilter();
      f.type = i === 0 ? 'lowshelf' : i === 9 ? 'highshelf' : 'peaking';
      f.frequency.value = hz;
      f.Q.value = i === 0 || i === 9 ? 0.7071 : 1.9;
      f.gain.value = 0;
      return f;
    });
    this.eqNodesR = EQ_FREQUENCIES[10].map((hz, i) => {
      const f = ctx.createBiquadFilter();
      f.type = i === 0 ? 'lowshelf' : i === 9 ? 'highshelf' : 'peaking';
      f.frequency.value = hz;
      f.Q.value = i === 0 || i === 9 ? 0.7071 : 1.9;
      f.gain.value = 0;
      return f;
    });

    // Parametric EQ pool (max 8 points)
    this.paramNodes = Array.from({ length: 8 }, () => {
      const f = ctx.createBiquadFilter();
      f.type = 'peaking';
      f.frequency.value = 1000;
      f.Q.value = 1.0;
      f.gain.value = 0;
      return f;
    });

    // FX chain
    this.subBassNode = ctx.createBiquadFilter();
    this.subBassNode.type = 'lowshelf';
    this.subBassNode.frequency.value = 55;

    this.bassPunchNode = ctx.createBiquadFilter();
    this.bassPunchNode.type = 'peaking';
    this.bassPunchNode.frequency.value = 90;
    this.bassPunchNode.Q.value = 1.2;

    this.bassBoostNode = ctx.createBiquadFilter();
    this.bassBoostNode.type = 'lowshelf';
    this.bassBoostNode.frequency.value = 110;

    this.loudnessLowNode = ctx.createBiquadFilter();
    this.loudnessLowNode.type = 'lowshelf';
    this.loudnessLowNode.frequency.value = 100;

    this.loudnessHighNode = ctx.createBiquadFilter();
    this.loudnessHighNode.type = 'highshelf';
    this.loudnessHighNode.frequency.value = 8000;

    this.toneNode = ctx.createBiquadFilter();
    this.toneNode.type = 'highshelf';
    this.toneNode.frequency.value = 3200;

    this.vocalNode = ctx.createBiquadFilter();
    this.vocalNode.type = 'peaking';
    this.vocalNode.frequency.value = 2600;
    this.vocalNode.Q.value = 0.9;

    // MIX Tone Trim strips (LOW / MID / HIGH)
    this.lowTrimNode = ctx.createBiquadFilter();
    this.lowTrimNode.type = 'lowshelf';
    this.lowTrimNode.frequency.value = 120;
    this.lowTrimNode.gain.value = 0;

    this.midTrimNode = ctx.createBiquadFilter();
    this.midTrimNode.type = 'peaking';
    this.midTrimNode.frequency.value = 1000;
    this.midTrimNode.Q.value = 0.9;
    this.midTrimNode.gain.value = 0;

    this.highTrimNode = ctx.createBiquadFilter();
    this.highTrimNode.type = 'highshelf';
    this.highTrimNode.frequency.value = 6000;
    this.highTrimNode.gain.value = 0;

    this.carSubNode = ctx.createBiquadFilter();
    this.carSubNode.type = 'lowshelf';
    this.carSubNode.frequency.value = 80;
    this.carSubNode.gain.value = 0;

    // Parallel sub polarity inverter: sum = x + gain * LP(x); gain=0 (0°), gain=-2 (180°)
    this.subInvertLp = ctx.createBiquadFilter();
    this.subInvertLp.type = 'lowpass';
    this.subInvertLp.frequency.value = 80;
    this.subInvertLp.Q.value = 0.7071;
    this.subInvertGain = ctx.createGain();
    this.subInvertGain.gain.value = 0;
    this.subPhaseSum = ctx.createGain();

    this.surroundAirNode = ctx.createBiquadFilter();
    this.surroundAirNode.type = 'highshelf';
    this.surroundAirNode.frequency.value = 6500;
    this.surroundAirNode.gain.value = 0;

    // Crossover (Butterworth Q = 0.7071 avoids resonant hump; dual stages for 24/36 dB slopes)
    this.subsonicNode = ctx.createBiquadFilter();
    this.subsonicNode.type = 'highpass';
    this.subsonicNode.frequency.value = 10;
    this.subsonicNode.Q.value = 0.7071;

    this.xovHpNode = ctx.createBiquadFilter();
    this.xovHpNode.type = 'highpass';
    this.xovHpNode.frequency.value = 10;
    this.xovHpNode.Q.value = 0.7071;

    this.xovHp2Node = ctx.createBiquadFilter();
    this.xovHp2Node.type = 'highpass';
    this.xovHp2Node.frequency.value = 10;
    this.xovHp2Node.Q.value = 0.7071;

    this.xovLpNode = ctx.createBiquadFilter();
    this.xovLpNode.type = 'lowpass';
    this.xovLpNode.frequency.value = 22000;
    this.xovLpNode.Q.value = 0.7071;

    this.xovLp2Node = ctx.createBiquadFilter();
    this.xovLp2Node.type = 'lowpass';
    this.xovLp2Node.frequency.value = 22000;
    this.xovLp2Node.Q.value = 0.7071;

    // Party 3-band kill/solo
    this.partyLowNode = ctx.createBiquadFilter();
    this.partyLowNode.type = 'lowshelf';
    this.partyLowNode.frequency.value = 220;

    this.partyMidNode = ctx.createBiquadFilter();
    this.partyMidNode.type = 'peaking';
    this.partyMidNode.frequency.value = 1200;
    this.partyMidNode.Q.value = 0.55;

    this.partyHighNode = ctx.createBiquadFilter();
    this.partyHighNode.type = 'highshelf';
    this.partyHighNode.frequency.value = 4200;

    this.djFilterNode = ctx.createBiquadFilter();
    this.djFilterNode.type = 'allpass';
    this.djFilterNode.frequency.value = 1000;

    // Spatial / Car time alignment / L-R balance
    this.pannerNode = ctx.createStereoPanner();
    this.splitterNode = ctx.createChannelSplitter(2);
    this.delayLNode = ctx.createDelay(0.05);
    this.delayRNode = ctx.createDelay(0.05);
    this.gainLNode = ctx.createGain();
    this.gainRNode = ctx.createGain();
    this.mergerNode = ctx.createChannelMerger(2);

    // Dynamics: real 3-band Multiband Compressor (Low < 220 Hz, Mid 220–3000 Hz, High > 3000 Hz)
    this.gateGainNode = ctx.createGain();
    this.mbcBypassGain = ctx.createGain();
    this.mbcBypassGain.gain.value = 1;
    this.mbcWetGain = ctx.createGain();
    this.mbcWetGain.gain.value = 0;

    this.mbcLowLp = ctx.createBiquadFilter();
    this.mbcLowLp.type = 'lowpass';
    this.mbcLowLp.frequency.value = 220;
    this.mbcLowLp.Q.value = 0.7071;

    this.mbcMidHp = ctx.createBiquadFilter();
    this.mbcMidHp.type = 'highpass';
    this.mbcMidHp.frequency.value = 220;
    this.mbcMidHp.Q.value = 0.7071;
    this.mbcMidLp = ctx.createBiquadFilter();
    this.mbcMidLp.type = 'lowpass';
    this.mbcMidLp.frequency.value = 3000;
    this.mbcMidLp.Q.value = 0.7071;

    this.mbcHighHp = ctx.createBiquadFilter();
    this.mbcHighHp.type = 'highpass';
    this.mbcHighHp.frequency.value = 3000;
    this.mbcHighHp.Q.value = 0.7071;

    this.compLowNode = ctx.createDynamicsCompressor();
    this.compLowNode.knee.value = 12;
    this.compMidNode = ctx.createDynamicsCompressor();
    this.compMidNode.knee.value = 12;
    this.compHighNode = ctx.createDynamicsCompressor();
    this.compHighNode.knee.value = 12;

    this.compLowGain = ctx.createGain();
    this.compMidGain = ctx.createGain();
    this.compHighGain = ctx.createGain();

    this.mbcSumNode = ctx.createGain();

    this.limiterNode = ctx.createDynamicsCompressor();
    this.limiterNode.threshold.value = -1;
    this.limiterNode.knee.value = 0;
    this.limiterNode.ratio.value = 20;
    this.limiterNode.attack.value = 0.002;
    this.limiterNode.release.value = 0.06;

    this.masterGainNode = ctx.createGain();

    // Analysers
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 2048;
    this.analyser.smoothingTimeConstant = 0.78;

    this.subFilter = ctx.createBiquadFilter();
    this.subFilter.type = 'lowpass';
    this.subFilter.frequency.value = 85;
    this.subAnalyser = ctx.createAnalyser();
    this.subAnalyser.fftSize = 1024;

    // Connect dry bypass path
    this.inputBus.connect(this.bypassDryGain);
    this.bypassDryGain.connect(this.outputBus);

    // Connect DSP wet path
    let node: AudioNode = this.inputBus;
    node.connect(this.preampNode);
    node = this.preampNode;
    node.connect(this.antiClipNode);
    node = this.antiClipNode;

    for (const pt of this.paramNodes) {
      node.connect(pt);
      node = pt;
    }

    const fxChain: AudioNode[] = [
      this.subBassNode,
      this.bassPunchNode,
      this.bassBoostNode,
      this.loudnessLowNode,
      this.loudnessHighNode,
      this.toneNode,
      this.vocalNode,
      this.lowTrimNode,
      this.midTrimNode,
      this.highTrimNode,
      this.carSubNode,
    ];
    for (const fx of fxChain) {
      node.connect(fx);
      node = fx;
    }

    // Parallel sub polarity flip (1 - 2*LP when 180°, transparent when 0°)
    node.connect(this.subPhaseSum);
    node.connect(this.subInvertLp);
    this.subInvertLp.connect(this.subInvertGain);
    this.subInvertGain.connect(this.subPhaseSum);
    node = this.subPhaseSum;

    const postPhaseChain: AudioNode[] = [
      this.surroundAirNode,
      this.subsonicNode,
      this.xovHpNode,
      this.xovHp2Node,
      this.xovLpNode,
      this.xovLp2Node,
      this.partyLowNode,
      this.partyMidNode,
      this.partyHighNode,
      this.djFilterNode,
      this.pannerNode,
    ];
    for (const fx of postPhaseChain) {
      node.connect(fx);
      node = fx;
    }

    // Dual L/R stereo split: independent 10-band EQ + time alignment delay + L/R trim
    node.connect(this.splitterNode);

    let nodeL: AudioNode = this.delayLNode;
    this.splitterNode.connect(this.delayLNode, 0);
    for (const eq of this.eqNodesL) {
      nodeL.connect(eq);
      nodeL = eq;
    }
    nodeL.connect(this.gainLNode);
    this.gainLNode.connect(this.mergerNode, 0, 0);

    let nodeR: AudioNode = this.delayRNode;
    this.splitterNode.connect(this.delayRNode, 1);
    for (const eq of this.eqNodesR) {
      nodeR.connect(eq);
      nodeR = eq;
    }
    nodeR.connect(this.gainRNode);
    this.gainRNode.connect(this.mergerNode, 0, 1);

    this.mergerNode.connect(this.gateGainNode);

    // Parallel 3-band Multiband Compressor with clean dry bypass when MBC is off
    this.gateGainNode.connect(this.mbcBypassGain);
    this.mbcBypassGain.connect(this.mbcSumNode);

    this.gateGainNode.connect(this.mbcLowLp);
    this.mbcLowLp.connect(this.compLowNode);
    this.compLowNode.connect(this.compLowGain);
    this.compLowGain.connect(this.mbcWetGain);

    this.gateGainNode.connect(this.mbcMidHp);
    this.mbcMidHp.connect(this.mbcMidLp);
    this.mbcMidLp.connect(this.compMidNode);
    this.compMidNode.connect(this.compMidGain);
    this.compMidGain.connect(this.mbcWetGain);

    this.gateGainNode.connect(this.mbcHighHp);
    this.mbcHighHp.connect(this.compHighNode);
    this.compHighNode.connect(this.compHighGain);
    this.compHighGain.connect(this.mbcWetGain);

    this.mbcWetGain.connect(this.mbcSumNode);
    this.mbcSumNode.connect(this.limiterNode);
    this.limiterNode.connect(this.masterGainNode);
    this.masterGainNode.connect(this.dspWetGain);
    this.dspWetGain.connect(this.outputBus);

    // Output + meters
    this.outputBus.connect(this.analyser);
    this.outputBus.connect(this.subFilter);
    this.subFilter.connect(this.subAnalyser);
    this.outputBus.connect(ctx.destination);

    // Cache noise buffers
    this.whiteNoiseBuf = createNoiseBuffer(ctx, 'white', 3);
    this.pinkNoiseBuf = createNoiseBuffer(ctx, 'pink', 3);

    // Apply initial cached settings if any
    if (this.currentProfile) {
      this.applySettings(this.currentDspOn, this.currentSuperDsp, this.currentProfile, this.currentAntiClip);
    } else {
      this.bypassDryGain.gain.value = 1;
      this.dspWetGain.gain.value = 0;
    }
  }

  public applySettings(
    dspOn: boolean,
    superDspOn: boolean,
    profile: DspProfile,
    antiClipOn: boolean,
  ): void {
    this.currentDspOn = dspOn;
    this.currentSuperDsp = superDspOn;
    this.currentProfile = profile;
    this.currentAntiClip = antiClipOn;

    if (!this.ctx || !this.bypassDryGain || !this.dspWetGain || !this.preampNode || !this.antiClipNode) {
      return;
    }

    const now = this.ctx.currentTime;
    const tau = 0.025;

    // Crossfade smoothly between dry bypass and full DSP chain
    this.bypassDryGain.gain.setTargetAtTime(dspOn ? 0 : 1, now, tau);
    this.dspWetGain.gain.setTargetAtTime(dspOn ? 1 : 0, now, tau);

    // Preamp + input boost (0% true mute at -36 dB up to 300% at +9.54 dB)
    const preampDb = clampFinite(profile.mix.preampDb, -36, 9.54, 0);
    const preampLin = preampDb <= -35.5 ? 0 : dbToLinear(preampDb);
    this.preampNode.gain.setTargetAtTime(preampLin, now, preampLin === 0 ? 0.008 : tau);

    const trimDb = calculateAntiClipTrimDb(profile, antiClipOn);
    this.antiClipNode.gain.setTargetAtTime(dbToLinear(trimDb), now, tau);

    // Map active graphic EQ curve + Auto Tune + per-mode send into the 10 real-time biquad nodes
    const activeCount = profile.eq.activeBandCount;
    const srcL = profile.eq.bandsL[activeCount] ?? [];
    const srcR = profile.eq.bandsR[activeCount] ?? [];
    const modeKeyMap: Record<number, keyof DspProfile['mix']> = {
      5: 'eq5',
      10: 'eq10',
      15: 'eq15',
      30: 'graphic',
      35: 'eq35',
      45: 'eq45',
      60: 'eq60',
    };
    const modeKey = modeKeyMap[activeCount] ?? 'graphic';
    const graphicScale = clampFinite(profile.mix.graphic, 0, 200, 100) / 100;
    const modeScale = modeKey === 'graphic' ? 1 : clampFinite(profile.mix[modeKey], 0, 200, 100) / 100;
    const eqScale = graphicScale * modeScale * (superDspOn ? 1.15 : 1.0);
    const fineScale = clampFinite(profile.mix.fine, 0, 200, 100) / 100;
    const fineBoost = clampFinite(profile.eq.fineAdjust, -3, 3, 0) * 0.25 * fineScale;
    const autoScale = clampFinite(profile.mix.auto, 0, 200, 100) / 100;
    const earScale = clampFinite(profile.mix.ear, 0, 200, 100) / 100;

    this.eqNodesL.forEach((nodeL, i) => {
      const nodeR = this.eqNodesR[i];
      const autoOffset = profile.autoTuneActive
        ? clampFinite(profile.autoTuneCurve[i] ?? 0, -12, 12, 0) * autoScale
        : 0;
      const earOffset =
        profile.earTuneCurve && profile.earTuneCurve.length > i
          ? clampFinite(profile.earTuneCurve[i] ?? 0, -12, 12, 0) * earScale * 0.5
          : 0;
      if (!profile.eq.enabled) {
        const gOff = clampFinite(autoOffset + earOffset, -18, 18, 0);
        nodeL.gain.setTargetAtTime(gOff, now, tau);
        nodeR?.gain.setTargetAtTime(gOff, now, tau);
        return;
      }
      const sampleLinear = (arr: number[], pos: number): number => {
        if (arr.length === 0) return 0;
        const lo = Math.floor(pos);
        const hi = Math.min(arr.length - 1, lo + 1);
        const frac = pos - lo;
        const vLo = clampFinite(arr[lo], -15, 15, 0);
        const vHi = clampFinite(arr[hi], -15, 15, 0);
        return vLo + (vHi - vLo) * frac;
      };
      const posL = srcL.length > 1 ? (i / (this.eqNodesL.length - 1)) * (srcL.length - 1) : 0;
      const posR = srcR.length > 1 ? (i / (this.eqNodesL.length - 1)) * (srcR.length - 1) : 0;
      const vL = sampleLinear(srcL, posL);
      const vR = sampleLinear(srcR, posR);
      nodeL.gain.setTargetAtTime(clampFinite(vL * eqScale + fineBoost + autoOffset + earOffset, -18, 18, 0), now, tau);
      nodeR?.gain.setTargetAtTime(clampFinite(vR * eqScale + fineBoost + autoOffset + earOffset, -18, 18, 0), now, tau);
    });
    this.lastEqCount = activeCount;

    // Parametric EQ nodes
    const paramScale = clampFinite(profile.mix.param, 0, 200, 100) / 100;
    this.paramNodes.forEach((node, i) => {
      const pt = profile.paramPoints[i];
      if (!profile.paramOn || !pt || !pt.enabled) {
        node.type = 'peaking';
        node.gain.setTargetAtTime(0, now, tau);
        return;
      }
      node.type = toBiquadType(pt.type);
      node.frequency.setTargetAtTime(clampFinite(pt.freq, 20, 20000, 1000), now, tau);
      node.Q.setTargetAtTime(clampFinite(pt.q, 0.2, 10, 1), now, tau);
      node.gain.setTargetAtTime(clampFinite(pt.gain * paramScale, -24, 24, 0), now, tau);
    });

    // FX
    const { fx } = profile;
    this.subBassNode?.gain.setTargetAtTime(
      fx.subBassOn ? clampFinite(fx.subBassDb, -12, 12, 0) : 0,
      now,
      tau,
    );
    this.bassPunchNode?.gain.setTargetAtTime(
      fx.bassPunchOn ? clampFinite(fx.bassPunchDb, -12, 12, 0) : 0,
      now,
      tau,
    );
    this.bassBoostNode?.gain.setTargetAtTime(
      fx.bassBoostOn ? clampFinite((fx.bassBoostPct / 100) * 10, 0, 12, 0) : 0,
      now,
      tau,
    );
    const loudGain = fx.loudnessOn ? clampFinite(fx.loudnessDb, 0, 9, 0) : 0;
    const contourBoost = fx.contourOn ? clampFinite(fx.contourPct / 100, 0, 1, 0) * 4.5 : 0;
    this.loudnessLowNode?.gain.setTargetAtTime(loudGain * 0.7 + contourBoost, now, tau);
    this.loudnessHighNode?.gain.setTargetAtTime(loudGain * 0.45 + contourBoost * 0.7, now, tau);
    this.toneNode?.gain.setTargetAtTime(
      fx.toneOn ? clampFinite(fx.toneVal, -10, 10, 0) * 0.8 : 0,
      now,
      tau,
    );
    this.vocalNode?.gain.setTargetAtTime(
      fx.vocalOn ? clampFinite(fx.vocalPct / 100, 0, 1, 0) * 8 : 0,
      now,
      tau,
    );

    // MIX Tone Trim strips (LOW / MID / HIGH)
    this.lowTrimNode?.gain.setTargetAtTime(clampFinite(profile.mix.lowTrimDb ?? 0, -12, 12, 0), now, tau);
    this.midTrimNode?.gain.setTargetAtTime(clampFinite(profile.mix.midTrimDb ?? 0, -12, 12, 0), now, tau);
    this.highTrimNode?.gain.setTargetAtTime(clampFinite(profile.mix.highTrimDb ?? 0, -12, 12, 0), now, tau);

    // Car sub lowshelf + true 180° polarity inverter below subLpfHz
    const subLpf = clampFinite(profile.car.subLpfHz, 40, 160, 80);
    this.carSubNode?.frequency.setTargetAtTime(subLpf, now, tau);
    this.carSubNode?.gain.setTargetAtTime(
      clampFinite(profile.car.subLevelDb, -12, 12, 0),
      now,
      tau,
    );
    this.subInvertLp?.frequency.setTargetAtTime(subLpf, now, tau);
    this.subInvertGain?.gain.setTargetAtTime(profile.car.subPhaseInverted ? -2 : 0, now, tau);
    this.surroundAirNode?.gain.setTargetAtTime(
      profile.spa.surroundOn ? clampFinite((profile.spa.surroundPct / 100) * 4.5, 0, 6, 0) : 0,
      now,
      tau,
    );

    // Crossover (with real 2nd cascaded stage for 24/36 dB slopes & CON xov send)
    const { xov } = profile;
    const xovMixSend = clampFinite(profile.mix.xov, 0, 200, 100) / 100;
    const xovOn = xov.sendOn && xov.sendPct > 0 && xovMixSend > 0.01;
    const hpHz = xovOn && xov.highPassOn ? clampFinite(xov.highPassHz, 20, 2000, 80) : 10;
    const lpHz = xovOn && xov.lowPassOn ? clampFinite(xov.lowPassHz, 500, 20000, 16000) : 22000;

    this.subsonicNode?.frequency.setTargetAtTime(
      xovOn && xov.subsonicOn ? clampFinite(xov.subsonicHz, 18, 60, 25) : 10,
      now,
      tau,
    );
    this.xovHpNode?.frequency.setTargetAtTime(hpHz, now, tau);
    this.xovHp2Node?.frequency.setTargetAtTime(
      xovOn && xov.highPassOn && xov.highPassSlope >= 24 ? hpHz : 10,
      now,
      tau,
    );
    this.xovLpNode?.frequency.setTargetAtTime(lpHz, now, tau);
    this.xovLp2Node?.frequency.setTargetAtTime(
      xovOn && xov.lowPassOn && xov.lowPassSlope >= 24 ? lpHz : 22000,
      now,
      tau,
    );

    // Party kill / solo
    const { party } = profile;
    const anySolo = party.soloBass || party.soloMid || party.soloHigh;
    const lowMute = anySolo ? !party.soloBass : party.killBass;
    const midMute = anySolo ? !party.soloMid : party.killMid;
    const highMute = anySolo ? !party.soloHigh : party.killHigh;

    this.partyLowNode?.gain.setTargetAtTime(lowMute ? -30 : 0, now, tau);
    this.partyMidNode?.gain.setTargetAtTime(midMute ? -26 : 0, now, tau);
    this.partyHighNode?.gain.setTargetAtTime(highMute ? -30 : 0, now, tau);

    if (this.djFilterNode) {
      const df = clampFinite(party.djFilter, -1, 1, 0);
      if (Math.abs(df) < 0.04) {
        this.djFilterNode.type = 'allpass';
        this.djFilterNode.frequency.setTargetAtTime(1000, now, tau);
      } else if (df < 0) {
        this.djFilterNode.type = 'lowpass';
        const fc = 18000 * Math.pow(180 / 18000, Math.abs(df));
        this.djFilterNode.frequency.setTargetAtTime(clampFinite(fc, 150, 20000, 1000), now, tau);
      } else {
        this.djFilterNode.type = 'highpass';
        const fc = 40 * Math.pow(6500 / 40, df);
        this.djFilterNode.frequency.setTargetAtTime(clampFinite(fc, 30, 8000, 400), now, tau);
      }
    }

    // 8D auto-pan timer
    if (party.mode8dOn && dspOn) {
      if (this.pan8dTimer === null) {
        this.pan8dTimer = window.setInterval(() => {
          if (!this.pannerNode || !this.currentProfile || !this.ctx) return;
          const period = clampFinite(this.currentProfile.party.mode8dSeconds, 2, 16, 8);
          this.pan8dPhase += (0.05 / period) * Math.PI * 2;
          const val = Math.sin(this.pan8dPhase) * 0.92;
          this.pannerNode.pan.setTargetAtTime(val, this.ctx.currentTime, 0.04);
        }, 50);
      }
    } else {
      if (this.pan8dTimer !== null) {
        window.clearInterval(this.pan8dTimer);
        this.pan8dTimer = null;
      }
      this.pannerNode?.pan.setTargetAtTime(clampFinite(profile.spa.balance, -1, 1, 0), now, tau);
    }

    // L / R channel trim + Car time alignment & optional subtle Haas 3D width
    const haasMs = profile.spa.surroundOn ? (clampFinite(profile.spa.surroundPct, 0, 100, 0) / 100) * 1.4 : 0;
    const delL = clampFinite((profile.car.delayFL + haasMs) / 1000, 0, 0.045, 0);
    const delR = clampFinite(profile.car.delayFR / 1000, 0, 0.045, 0);
    this.delayLNode?.delayTime.setTargetAtTime(delL, now, tau);
    this.delayRNode?.delayTime.setTargetAtTime(delR, now, tau);

    const lMuted = profile.spa.lVolDb <= -24 || profile.eq.lVolDb <= -24;
    const rMuted = profile.spa.rVolDb <= -24 || profile.eq.rVolDb <= -24;
    const lGain = lMuted ? 0 : dbToLinear(clampFinite(profile.spa.lVolDb + profile.eq.lVolDb, -36, 12, 0));
    const rGain = rMuted ? 0 : dbToLinear(clampFinite(profile.spa.rVolDb + profile.eq.rVolDb, -36, 12, 0));
    this.gainLNode?.gain.setTargetAtTime(lGain, now, lMuted ? 0.008 : tau);
    this.gainRNode?.gain.setTargetAtTime(rGain, now, rMuted ? 0.008 : tau);

    // Dynamics: real 3-band Multiband Compressor (dynamic crossovers + per-band makeup gain) + brickwall limiter
    const { dyn } = profile;
    const lowMidHz = clampFinite(dyn.lowMidFreq, 80, 800, 200);
    const midHighHz = clampFinite(dyn.midHighFreq, 1200, 8000, 3000);
    this.mbcLowLp?.frequency.setTargetAtTime(lowMidHz, now, tau);
    this.mbcMidHp?.frequency.setTargetAtTime(lowMidHz, now, tau);
    this.mbcMidLp?.frequency.setTargetAtTime(midHighHz, now, tau);
    this.mbcHighHp?.frequency.setTargetAtTime(midHighHz, now, tau);

    if (this.mbcBypassGain && this.mbcWetGain) {
      this.mbcBypassGain.gain.setTargetAtTime(dyn.compOn ? 0 : 1, now, tau);
      this.mbcWetGain.gain.setTargetAtTime(dyn.compOn ? 1 : 0, now, tau);
    }
    const applyBand = (
      node: DynamicsCompressorNode | null,
      gainNode: GainNode | null,
      band: typeof dyn.low,
    ) => {
      if (node) {
        node.threshold.setTargetAtTime(clampFinite(band.thresh, -60, 0, -22), now, tau);
        node.ratio.setTargetAtTime(clampFinite(band.ratio, 1, 20, 2), now, tau);
        node.attack.setTargetAtTime(clampFinite(band.attack / 1000, 0.001, 0.5, 0.02), now, tau);
        node.release.setTargetAtTime(clampFinite(band.release / 1000, 0.02, 1, 0.15), now, tau);
      }
      if (gainNode) {
        gainNode.gain.setTargetAtTime(dbToLinear(clampFinite(band.gain, -12, 12, 0)), now, tau);
      }
    };
    if (dyn.compOn) {
      applyBand(this.compLowNode, this.compLowGain, dyn.low);
      applyBand(this.compMidNode, this.compMidGain, dyn.mid);
      applyBand(this.compHighNode, this.compHighGain, dyn.high);
    }
    if (this.limiterNode) {
      if (dyn.limiterOn) {
        this.limiterNode.threshold.setTargetAtTime(clampFinite(dyn.limiterCeilingDb, -18, 0, -1), now, tau);
        this.limiterNode.ratio.setTargetAtTime(20, now, tau);
        this.limiterNode.release.setTargetAtTime(clampFinite(dyn.limiterReleaseMs / 1000, 0.01, 0.5, 0.06), now, tau);
      } else {
        this.limiterNode.threshold.setTargetAtTime(0, now, tau);
        this.limiterNode.ratio.setTargetAtTime(1, now, tau);
      }
    }

    // Master output gain (true 0% silent mute through 100% nominal up to 300% boost)
    const masterScale = clampFinite(profile.mix.master, 0, 2, 1);
    const mainNorm = clampFinite(profile.mix.main, 0, 300, 100) / 100;
    const gainAll = dbToLinear(clampFinite(dyn.gainAllDb, -12, 12, 0));
    const muted = mainNorm <= 0.005 || masterScale <= 0.005 || preampLin === 0;
    const safeOut = muted ? 0 : clampFinite(masterScale * mainNorm * gainAll, 0, 3.0, 1.0);
    this.masterGainNode?.gain.setTargetAtTime(safeOut, now, muted ? 0.008 : tau);
  }

  // ===== Track Player & Demo Synth =====
  public getAudioElement(): HTMLAudioElement | null {
    return this.audioEl;
  }

  public playFileTrack(url: string): void {
    this.stopDemoLoop();
    const ctx = this.ensureContext();
    if (!ctx || !this.inputBus) return;
    if (!this.audioEl) {
      this.audioEl = new Audio();
      this.audioEl.preload = 'auto';
      this.audioEl.setAttribute('playsinline', '');
      this.audioEl.setAttribute('webkit-playsinline', '');
      if (!url.startsWith('blob:')) {
        this.audioEl.crossOrigin = 'anonymous';
      }
      this.mediaSourceNode = ctx.createMediaElementSource(this.audioEl);
      this.mediaSourceNode.connect(this.inputBus);
    }
    if (this.audioEl.src !== url) {
      if (!url.startsWith('blob:')) {
        this.audioEl.crossOrigin = 'anonymous';
      } else {
        this.audioEl.removeAttribute('crossorigin');
      }
      this.audioEl.src = url;
    }
    this.audioEl.play().catch(() => {});
  }

  public pausePlayer(): void {
    this.audioEl?.pause();
    this.stopDemoLoop();
  }

  public seekPlayer(sec: number): void {
    if (this.audioEl && Number.isFinite(sec)) {
      this.audioEl.currentTime = Math.max(0, sec);
    }
  }

  public startDemoLoop(type: 'lukthung' | 'samcha' | 'acoustic'): void {
    this.audioEl?.pause();
    this.stopDemoLoop();
    const ctx = this.ensureContext();
    if (!ctx || !this.inputBus) return;

    this.demoActiveType = type;
    this.demoStep = 0;

    const bpm = type === 'samcha' ? 128 : type === 'lukthung' ? 112 : 92;
    const stepMs = (60 / bpm / 2) * 1000;

    const triggerStep = () => {
      if (!this.ctx || !this.inputBus) return;
      const now = this.ctx.currentTime;
      const s = this.demoStep % 16;

      if (type === 'lukthung' || type === 'samcha') {
        // Punchy kick
        if (s % 4 === 0 || (type === 'samcha' && s === 10)) {
          this.synthKick(now, type === 'samcha' ? 0.52 : 0.45);
        }
        // Crisp snare / rim
        if (s === 4 || s === 12 || (type === 'samcha' && s === 14)) {
          this.synthSnare(now, 0.22);
        }
        // Hi-hat / Ching pulse
        if (s % 2 === 1) {
          this.synthHat(now, s % 4 === 3 ? 0.14 : 0.08);
        }
        // Bassline
        const bassPattern =
          type === 'lukthung'
            ? [110, 0, 110, 130.8, 146.8, 0, 110, 98]
            : [130.8, 130.8, 0, 146.8, 164.8, 0, 196, 146.8];
        if (s % 2 === 0) {
          const bf = bassPattern[(s / 2) % bassPattern.length];
          if (bf > 0) this.synthBass(now, bf, 0.22, stepMs / 1000 * 1.6);
        }
        // Phin / lead melodic note
        const leadNotes =
          type === 'lukthung'
            ? [440, 523.25, 587.33, 659.25, 587.33, 523.25, 440, 392]
            : [523.25, 659.25, 783.99, 659.25, 587.33, 783.99, 880, 783.99];
        if (s % 2 === 0 || (s === 7 && type === 'lukthung')) {
          const freq = leadNotes[s % leadNotes.length];
          this.synthPluck(now, freq, 0.12, 0.22);
        }
      } else {
        // Acoustic chord arpeggio (sound check)
        const chord = [261.63, 329.63, 392.0, 493.88, 392.0, 329.63, 293.66, 369.99];
        if (s % 2 === 0) {
          this.synthPluck(now, chord[(s / 2) % chord.length], 0.18, 0.45, 'triangle');
        }
        if (s === 0 || s === 8) {
          this.synthBass(now, s === 0 ? 130.8 : 146.8, 0.18, 0.9);
        }
      }

      this.demoStep++;
    };

    triggerStep();
    this.demoTimer = window.setInterval(triggerStep, stepMs);
  }

  public stopDemoLoop(): void {
    if (this.demoTimer !== null) {
      window.clearInterval(this.demoTimer);
      this.demoTimer = null;
    }
    this.demoActiveType = null;
  }

  public getDemoActiveType(): 'lukthung' | 'samcha' | 'acoustic' | null {
    return this.demoActiveType;
  }

  private synthKick(t: number, vol: number): void {
    if (!this.ctx || !this.inputBus) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.frequency.setValueAtTime(145, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    osc.connect(g);
    g.connect(this.inputBus);
    osc.start(t);
    osc.stop(t + 0.26);
  }

  private synthSnare(t: number, vol: number): void {
    if (!this.ctx || !this.inputBus || !this.whiteNoiseBuf) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.whiteNoiseBuf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 1400;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.inputBus);
    src.start(t);
    src.stop(t + 0.16);
  }

  private synthHat(t: number, vol: number): void {
    if (!this.ctx || !this.inputBus || !this.whiteNoiseBuf) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.whiteNoiseBuf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 6500;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.inputBus);
    src.start(t);
    src.stop(t + 0.07);
  }

  private synthBass(t: number, freq: number, vol: number, dur: number): void {
    if (!this.ctx || !this.inputBus) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(this.inputBus);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private synthPluck(
    t: number,
    freq: number,
    vol: number,
    dur: number,
    type: OscillatorType = 'sawtooth',
  ): void {
    if (!this.ctx || !this.inputBus) return;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(freq * 4, t);
    filter.frequency.exponentialRampToValueAtTime(Math.max(400, freq * 1.2), t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(filter);
    filter.connect(g);
    g.connect(this.inputBus);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  // ===== DJ Soundboard Pads =====
  public triggerSoundPad(pad: SoundPadId): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.inputBus) return;
    const now = ctx.currentTime;

    switch (pad) {
      case 'kick':
        this.synthKick(now, 0.72);
        break;
      case 'snare':
        this.synthSnare(now, 0.48);
        break;
      case 'clap':
        this.synthSnare(now, 0.35);
        this.synthSnare(now + 0.018, 0.3);
        this.synthSnare(now + 0.036, 0.25);
        break;
      case 'applause':
        for (let i = 0; i < 8; i++) {
          this.synthSnare(now + i * 0.045 + Math.random() * 0.02, 0.16);
        }
        break;
      case 'crash':
        this.synthHat(now, 0.45);
        if (this.whiteNoiseBuf) {
          const src = ctx.createBufferSource();
          src.buffer = this.whiteNoiseBuf;
          const hp = ctx.createBiquadFilter();
          hp.type = 'highpass';
          hp.frequency.value = 3800;
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.32, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
          src.connect(hp);
          hp.connect(g);
          g.connect(this.inputBus);
          src.start(now);
          src.stop(now + 0.95);
        }
        break;
      case 'ching': {
        // Metallic Thai ching bell ring
        [2850, 4210, 5620].forEach((f, idx) => {
          const osc = ctx.createOscillator();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(f, now);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.16 / (idx + 1), now);
          g.gain.exponentialRampToValueAtTime(0.0005, now + 0.75);
          osc.connect(g);
          g.connect(this.inputBus!);
          osc.start(now);
          osc.stop(now + 0.8);
        });
        break;
      }
      case 'airhorn': {
        [440, 554.37, 659.25].forEach((f) => {
          const osc = ctx.createOscillator();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(f * 0.96, now);
          osc.frequency.linearRampToValueAtTime(f, now + 0.03);
          const lp = ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.value = 2600;
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.14, now);
          g.gain.setValueAtTime(0.14, now + 0.42);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.56);
          osc.connect(lp);
          lp.connect(g);
          g.connect(this.inputBus!);
          osc.start(now);
          osc.stop(now + 0.6);
        });
        break;
      }
      case 'laser': {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(2200, now);
        osc.frequency.exponentialRampToValueAtTime(120, now + 0.28);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.24, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
        osc.connect(g);
        g.connect(this.inputBus);
        osc.start(now);
        osc.stop(now + 0.32);
        break;
      }
    }
  }

  // ===== Signal Test Generator =====
  public toggleTestSignal(signal: TestSignalType): TestSignalType | null {
    if (this.activeTestSignal === signal) {
      this.stopTestSignal();
      return null;
    }
    this.stopTestSignal();
    const ctx = this.ensureContext();
    if (!ctx || !this.inputBus) return null;

    this.activeTestSignal = signal;
    const gain = ctx.createGain();
    gain.gain.value = 0.22;

    if (signal === 'PINK' || signal === 'WHITE') {
      const src = ctx.createBufferSource();
      src.buffer = signal === 'PINK' ? this.pinkNoiseBuf : this.whiteNoiseBuf;
      src.loop = true;
      src.connect(gain);
      gain.connect(this.inputBus);
      src.start();
      this.testSource = src;
      this.testStopFn = () => {
        try {
          src.stop();
        } catch {
          // ignore
        }
        gain.disconnect();
      };
    } else if (signal === 'LEFT' || signal === 'RIGHT') {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = signal === 'LEFT' ? 440 : 660;
      const pan = ctx.createStereoPanner();
      pan.pan.value = signal === 'LEFT' ? -1 : 1;
      osc.connect(gain);
      gain.connect(pan);
      pan.connect(this.outputBus ?? this.inputBus);
      osc.start();
      this.testSource = osc;
      this.testStopFn = () => {
        try {
          osc.stop();
        } catch {
          // ignore
        }
        pan.disconnect();
        gain.disconnect();
      };
    } else if (signal === 'SWEEP') {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(30, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(16000, ctx.currentTime + 4);
      osc.connect(gain);
      gain.connect(this.inputBus);
      osc.start();
      const iv = window.setInterval(() => {
        if (!this.ctx) return;
        osc.frequency.cancelScheduledValues(this.ctx.currentTime);
        osc.frequency.setValueAtTime(30, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(16000, this.ctx.currentTime + 4);
      }, 4100);
      this.testSource = osc;
      this.testStopFn = () => {
        window.clearInterval(iv);
        try {
          osc.stop();
        } catch {
          // ignore
        }
        gain.disconnect();
      };
    } else {
      const freq = signal === '60HZ' ? 60 : signal === '10KHZ' ? 10000 : 1000;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      osc.connect(gain);
      gain.connect(this.inputBus);
      osc.start();
      this.testSource = osc;
      this.testStopFn = () => {
        try {
          osc.stop();
        } catch {
          // ignore
        }
        gain.disconnect();
      };
    }

    return signal;
  }

  public stopTestSignal(): void {
    if (this.testStopFn) {
      this.testStopFn();
      this.testStopFn = null;
    }
    this.testSource = null;
    this.activeTestSignal = null;
  }

  public getActiveTestSignal(): TestSignalType | null {
    return this.activeTestSignal;
  }

  // ===== DJ Deck Playback (independent HTML5 audio elements) =====
  public setDeckTrack(deck: 'A' | 'B', url: string): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.inputBus) return;

    if (deck === 'A') {
      if (this.deckAUrl && this.deckAUrl !== url) {
        URL.revokeObjectURL(this.deckAUrl);
      }
      this.deckAUrl = url;
      if (!this.deckAEl) {
        this.deckAEl = new Audio();
        this.deckAEl.preload = 'auto';
        this.deckAEl.setAttribute('playsinline', '');
        this.deckAEl.setAttribute('webkit-playsinline', '');
        if (!url.startsWith('blob:')) {
          this.deckAEl.crossOrigin = 'anonymous';
        }
        this.deckAGain = ctx.createGain();
        const src = ctx.createMediaElementSource(this.deckAEl);
        src.connect(this.deckAGain);
        this.deckAGain.connect(this.inputBus);
      }
      this.deckAEl.src = url;
    } else {
      if (this.deckBUrl && this.deckBUrl !== url) {
        URL.revokeObjectURL(this.deckBUrl);
      }
      this.deckBUrl = url;
      if (!this.deckBEl) {
        this.deckBEl = new Audio();
        this.deckBEl.preload = 'auto';
        this.deckBEl.setAttribute('playsinline', '');
        this.deckBEl.setAttribute('webkit-playsinline', '');
        if (!url.startsWith('blob:')) {
          this.deckBEl.crossOrigin = 'anonymous';
        }
        this.deckBGain = ctx.createGain();
        const src = ctx.createMediaElementSource(this.deckBEl);
        src.connect(this.deckBGain);
        this.deckBGain.connect(this.inputBus);
      }
      this.deckBEl.src = url;
    }
    const p = this.lastDeckParams;
    this.updateDeckParams(p.crossfade, p.volA, p.volB, p.speedA, p.speedB);
  }

  public updateDeckParams(
    crossfade: number, // 0=A, 1=B
    volA: number,
    volB: number,
    speedA: number,
    speedB: number,
  ): void {
    this.lastDeckParams = { crossfade, volA, volB, speedA, speedB };
    if (this.ctx) {
      const cf = clampFinite(crossfade, 0, 1, 0);
      const gainA = Math.cos(cf * Math.PI * 0.5) * clampFinite(volA, 0, 1.5, 1);
      const gainB = Math.sin(cf * Math.PI * 0.5) * clampFinite(volB, 0, 1.5, 1);
      this.deckAGain?.gain.setTargetAtTime(gainA, this.ctx.currentTime, 0.02);
      this.deckBGain?.gain.setTargetAtTime(gainB, this.ctx.currentTime, 0.02);
    }
    if (this.deckAEl) this.deckAEl.playbackRate = clampFinite(speedA, 0.5, 1.5, 1);
    if (this.deckBEl) this.deckBEl.playbackRate = clampFinite(speedB, 0.5, 1.5, 1);
  }

  public getDeckElement(deck: 'A' | 'B'): HTMLAudioElement | null {
    return deck === 'A' ? this.deckAEl : this.deckBEl;
  }

  // ===== Microphone / KTV Path =====
  public async toggleMicrophone(enable: boolean, ktv: KtvState): Promise<{ ok: boolean; error?: string }> {
    if (!enable) {
      this.stopMicrophone();
      return { ok: true };
    }
    const ctx = this.ensureContext();
    if (!ctx || !this.outputBus) {
      return { ok: false, error: 'เบราว์เซอร์ไม่รองรับ Web Audio API' };
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      return { ok: false, error: 'ไม่พบอุปกรณ์ไมโครโฟนหรือไม่อยู่ใน HTTPS' };
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });
      this.micStream = stream;
      this.micSource = ctx.createMediaStreamSource(stream);
      this.micLowCut = ctx.createBiquadFilter();
      this.micLowCut.type = 'highpass';
      this.micNotch = ctx.createBiquadFilter();
      this.micNotch.type = 'notch';
      this.micNotch.Q.value = 12;
      this.micNotch.frequency.value = 2800;

      this.micGain = ctx.createGain();
      this.micDelay = ctx.createDelay(1.0);
      this.micFeedback = ctx.createGain();
      this.micEchoGain = ctx.createGain();
      this.micReverb = ctx.createConvolver();
      this.micReverb.buffer = createReverbImpulse(ctx, 1.8, 2.5);
      this.micReverbGain = ctx.createGain();
      this.micAnalyser = ctx.createAnalyser();
      this.micAnalyser.fftSize = 512;

      this.micSource.connect(this.micLowCut);
      this.micLowCut.connect(this.micNotch);
      this.micNotch.connect(this.micGain);
      this.micGain.connect(this.micAnalyser);

      // Dry
      this.micGain.connect(this.outputBus);
      // Echo loop
      this.micGain.connect(this.micDelay);
      this.micDelay.connect(this.micFeedback);
      this.micFeedback.connect(this.micDelay);
      this.micDelay.connect(this.micEchoGain);
      this.micEchoGain.connect(this.outputBus);
      // Reverb
      this.micGain.connect(this.micReverb);
      this.micReverb.connect(this.micReverbGain);
      this.micReverbGain.connect(this.outputBus);

      this.applyKtvSettings(ktv);
      return { ok: true };
    } catch {
      return { ok: false, error: 'ไม่สามารถเปิดไมโครโฟนได้ (กรุณาอนุญาตสิทธิ์ไมค์)' };
    }
  }

  public applyKtvSettings(ktv: KtvState, antiFeedbackGlobal = this.currentAntiFeedbackGlobal, mixMicPct?: number): void {
    this.currentKtv = ktv;
    this.currentAntiFeedbackGlobal = antiFeedbackGlobal;
    if (!this.ctx || !this.micGain || !this.micLowCut || !this.micDelay || !this.micFeedback || !this.micEchoGain || !this.micReverbGain) {
      return;
    }
    const now = this.ctx.currentTime;
    const mixMicScale = mixMicPct !== undefined ? clampFinite(mixMicPct / 150, 0, 1.5, 1) : 1;
    this.micGain.gain.setTargetAtTime(clampFinite((ktv.micLevelPct / 150) * mixMicScale, 0, 2, 1), now, 0.03);
    this.micLowCut.frequency.setTargetAtTime(ktv.lowCutOn ? 110 : 20, now, 0.03);
    if (this.micNotch) {
      const notchOn = ktv.antiFeedbackOn || antiFeedbackGlobal;
      if (notchOn) {
        this.micNotch.type = 'notch';
        this.micNotch.Q.setTargetAtTime(12, now, 0.03);
        const targetHz = this.lastDominantHz > 1000 ? clampFinite(this.lastDominantHz, 1000, 12000, 2800) : 2800;
        this.micNotch.frequency.setTargetAtTime(targetHz, now, 0.05);
      } else {
        this.micNotch.type = 'allpass';
      }
    }
    this.micDelay.delayTime.setTargetAtTime(clampFinite(ktv.timeMs / 1000, 0.04, 0.9, 0.22), now, 0.04);
    this.micFeedback.gain.setTargetAtTime(clampFinite((ktv.repeatPct / 100) * 0.72, 0, 0.78, 0.3), now, 0.04);
    this.micEchoGain.gain.setTargetAtTime(clampFinite((ktv.echoPct / 100) * 0.75, 0, 1, 0.35), now, 0.04);
    this.micReverbGain.gain.setTargetAtTime(clampFinite((ktv.reverbPct / 100) * 0.65, 0, 1, 0.25), now, 0.04);
  }

  public stopMicrophone(): void {
    if (this.micStream) {
      this.micStream.getTracks().forEach((t) => t.stop());
      this.micStream = null;
    }
    [
      this.micSource,
      this.micLowCut,
      this.micNotch,
      this.micGain,
      this.micDelay,
      this.micFeedback,
      this.micEchoGain,
      this.micReverb,
      this.micReverbGain,
      this.micAnalyser,
    ].forEach((n) => {
      try {
        n?.disconnect();
      } catch {
        // ignore already disconnected nodes
      }
    });
    this.micSource = null;
    this.micLowCut = null;
    this.micNotch = null;
    this.micGain = null;
    this.micDelay = null;
    this.micFeedback = null;
    this.micEchoGain = null;
    this.micReverb = null;
    this.micReverbGain = null;
    this.micAnalyser = null;
  }

  // ===== External App / System / Line-In Audio Capture (routed through full DSP chain) =====
  public async startExternalCapture(
    mode: 'display' | 'input',
    onEnded?: () => void,
  ): Promise<{ ok: boolean; label?: string; error?: string }> {
    this.stopExternalCapture();
    const ctx = this.ensureContext();
    if (!ctx || !this.inputBus) {
      return { ok: false, error: 'เบราว์เซอร์ไม่รองรับ Web Audio API' };
    }
    if (!navigator.mediaDevices) {
      return { ok: false, error: 'กรุณาเปิดผ่าน HTTPS หรือ localhost เพื่อขอสิทธิ์จับเสียง' };
    }

    try {
      let stream: MediaStream;
      let label = '';

      if (mode === 'display') {
        if (typeof navigator.mediaDevices.getDisplayMedia !== 'function') {
          return {
            ok: false,
            error:
              'เบราว์เซอร์นี้ไม่รองรับการจับเสียงจากแท็บ/หน้าจอ (แนะนำใช้ Chrome/Edge บนคอม หรือเลือกโหมด Line-In/ไมค์ หรือติดตั้ง APK)',
          };
        }
        stream = await navigator.mediaDevices.getDisplayMedia({
          video: true,
          audio: {
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false,
          } as MediaTrackConstraints,
        });
        const audioTracks = stream.getAudioTracks();
        if (audioTracks.length === 0) {
          stream.getTracks().forEach((t) => t.stop());
          return {
            ok: false,
            error: 'ไม่ได้ติ๊ก "แชร์เสียงแท็บ / แชร์เสียงระบบ" กรุณากดเริ่มใหม่และติ๊กเลือกเสียงด้วยครับ',
          };
        }
        // Mute video track (keep it alive if browser requires it, but disable rendering overhead)
        stream.getVideoTracks().forEach((vt) => {
          vt.enabled = false;
        });
        label = audioTracks[0].label || 'แท็บ / ระบบ (YouTube · Spotify Web)';
      } else {
        if (typeof navigator.mediaDevices.getUserMedia !== 'function') {
          return { ok: false, error: 'เบราว์เซอร์นี้ไม่รองรับการขอสิทธิ์ช่องเสียงเข้า (Line-In / ไมค์)' };
        }
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false,
          },
        });
        const audioTracks = stream.getAudioTracks();
        label = audioTracks[0]?.label || 'Line-In / AUX / ไมโครโฟน';
      }

      this.extStream = stream;
      this.extMode = mode;
      this.extLabel = label;
      this.extOnEndedCb = onEnded ?? null;

      this.extSource = ctx.createMediaStreamSource(stream);
      this.extGain = ctx.createGain();
      this.extGain.gain.value = 1.0;
      this.extSource.connect(this.extGain);
      this.extGain.connect(this.inputBus);

      // Pause internal demo/player to avoid overlapping audio
      this.pausePlayer();
      this.stopDemoLoop();

      // Auto-clean up if user clicks browser's "Stop sharing" button
      const watchTracks = stream.getAudioTracks().concat(stream.getVideoTracks());
      watchTracks.forEach((t) => {
        t.onended = () => {
          if (this.extStream === stream) {
            const cb = this.extOnEndedCb;
            this.stopExternalCapture();
            cb?.();
          }
        };
      });

      return { ok: true, label };
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        return { ok: false, error: 'คุณยกเลิกหรือไม่อนุญาตสิทธิ์จับเสียง (กดเปิดใหม่เพื่อขออนุญาตอีกครั้ง)' };
      }
      if (name === 'NotFoundError') {
        return { ok: false, error: 'ไม่พบแหล่งเสียงหรืออุปกรณ์ Line-In / ไมโครโฟน' };
      }
      return { ok: false, error: 'ไม่สามารถเริ่มรับเสียงภายนอกได้ กรุณาลองใหม่อีกครั้ง' };
    }
  }

  public stopExternalCapture(): void {
    this.extOnEndedCb = null;
    if (this.extStream) {
      this.extStream.getTracks().forEach((t) => {
        t.onended = null;
        try {
          t.stop();
        } catch {
          // ignore
        }
      });
      this.extStream = null;
    }
    try {
      this.extSource?.disconnect();
      this.extGain?.disconnect();
    } catch {
      // ignore
    }
    this.extSource = null;
    this.extGain = null;
    this.extMode = null;
    this.extLabel = '';
  }

  public getExternalCaptureStatus(): { active: boolean; mode: 'display' | 'input' | null; label: string } {
    return {
      active: Boolean(this.extStream),
      mode: this.extMode,
      label: this.extLabel,
    };
  }

  public getAudioDebugSnapshot(): {
    ctxState: string;
    dspOn: boolean;
    dryGain: number;
    wetGain: number;
    masterGain: number;
    lowTrimDb: number;
    eqL0Db: number;
    extActive: boolean;
    mbcLowMidHz: number;
    mbcMidHighHz: number;
    compLowGainDb: number;
    compMidGainDb: number;
    compHighGainDb: number;
    gateGain: number;
    xovHpHz: number;
    xovLpHz: number;
    djFilterType: string;
    subPhaseGain: number;
  } {
    return {
      ctxState: this.ctx?.state ?? 'uninitialized',
      dspOn: this.currentDspOn,
      dryGain: this.bypassDryGain?.gain.value ?? 1,
      wetGain: this.dspWetGain?.gain.value ?? 0,
      masterGain: this.masterGainNode?.gain.value ?? 1,
      lowTrimDb: this.lowTrimNode?.gain.value ?? 0,
      eqL0Db: this.eqNodesL[0]?.gain.value ?? 0,
      extActive: Boolean(this.extStream),
      mbcLowMidHz: this.mbcLowLp?.frequency.value ?? 200,
      mbcMidHighHz: this.mbcMidLp?.frequency.value ?? 3000,
      compLowGainDb: linearToDb(this.compLowGain?.gain.value ?? 1),
      compMidGainDb: linearToDb(this.compMidGain?.gain.value ?? 1),
      compHighGainDb: linearToDb(this.compHighGain?.gain.value ?? 1),
      gateGain: this.gateGainNode?.gain.value ?? 1,
      xovHpHz: this.xovHpNode?.frequency.value ?? 10,
      xovLpHz: this.xovLpNode?.frequency.value ?? 22000,
      djFilterType: this.djFilterNode?.type ?? 'allpass',
      subPhaseGain: this.subInvertGain?.gain.value ?? 0,
    };
  }

  // ===== Real-time Metering =====
  public sampleMeters(): MeterSnapshot {
    const now = performance.now();
    if (this.lastFrameTs > 0) {
      const dt = now - this.lastFrameTs;
      if (dt > 0) {
        const inst = 1000 / dt;
        this.smoothedFps = this.smoothedFps * 0.9 + clampFinite(inst, 1, 144, 60) * 0.1;
      }
    }
    this.lastFrameTs = now;

    if (!this.analyser || !this.subAnalyser || !this.ctx || this.ctx.state !== 'running') {
      this.spectrumOut.fill(0);
      this.prevSubEnergy *= 0.85;
      this.prevBeatPulse *= 0.78;
      return {
        rmsDb: -96,
        peakDb: -96,
        subRmsDb: -96,
        subPeakDb: -96,
        micDb: -96,
        dominantHz: 0,
        fps: Math.round(this.smoothedFps),
        spectrum: this.spectrumOut,
        clipWarning: false,
        feedbackDetected: false,
        subEnergy: 0,
        midEnergy: 0,
        highEnergy: 0,
        beatPulse: 0,
      };
    }

    this.analyser.getFloatTimeDomainData(this.timeBuf);
    let sumSq = 0;
    let peak = 0;
    for (let i = 0; i < this.timeBuf.length; i++) {
      const v = Math.abs(this.timeBuf[i]);
      sumSq += v * v;
      if (v > peak) peak = v;
    }
    const rms = Math.sqrt(sumSq / this.timeBuf.length);

    this.subAnalyser.getFloatTimeDomainData(this.subBuf);
    let subSum = 0;
    let subPeak = 0;
    for (let i = 0; i < this.subBuf.length; i++) {
      const v = Math.abs(this.subBuf[i]);
      subSum += v * v;
      if (v > subPeak) subPeak = v;
    }
    const subRms = Math.sqrt(subSum / this.subBuf.length);

    let micDb = -96;
    if (this.micAnalyser) {
      this.micAnalyser.getFloatTimeDomainData(this.micBuf);
      let ms = 0;
      for (let i = 0; i < this.micBuf.length; i++) ms += this.micBuf[i] * this.micBuf[i];
      micDb = linearToDb(Math.sqrt(ms / this.micBuf.length));
    }

    this.analyser.getByteFrequencyData(this.freqBuf);
    let maxVal = 0;
    let maxIdx = 0;
    for (let i = 1; i < this.freqBuf.length; i++) {
      if (this.freqBuf[i] > maxVal) {
        maxVal = this.freqBuf[i];
        maxIdx = i;
      }
    }
    const nyquist = this.ctx.sampleRate / 2;
    const dominantHz = maxVal > 12 ? Math.round((maxIdx / this.freqBuf.length) * nyquist) : 0;

    // Logarithmically map FFT into 48 display bars
    const bars = this.spectrumOut.length;
    for (let b = 0; b < bars; b++) {
      const fLo = 20 * Math.pow(1000, b / bars);
      const fHi = 20 * Math.pow(1000, (b + 1) / bars);
      const iLo = Math.max(1, Math.floor((fLo / nyquist) * this.freqBuf.length));
      const iHi = Math.min(this.freqBuf.length - 1, Math.max(iLo, Math.ceil((fHi / nyquist) * this.freqBuf.length)));
      let best = 0;
      for (let k = iLo; k <= iHi; k++) {
        if (this.freqBuf[k] > best) best = this.freqBuf[k];
      }
      this.spectrumOut[b] = best / 255;
    }

    const peakDb = linearToDb(peak);
    const rmsDb = linearToDb(rms);
    this.lastDominantHz = dominantHz;

    const energies = computeBeatEnergy(this.spectrumOut, this.prevSubEnergy, this.prevBeatPulse);
    this.prevSubEnergy = this.prevSubEnergy * 0.65 + energies.subEnergy * 0.35;
    this.prevBeatPulse = energies.beatPulse;

    // Gentle real-time noise gate envelope follower when enabled
    if (this.gateGainNode && this.currentProfile) {
      const { dyn } = this.currentProfile;
      if (this.currentDspOn && dyn.gateOn) {
        const thresh = clampFinite(dyn.gateThresh, -80, -10, -52);
        const ratio = clampFinite(dyn.gateRatio, 1, 10, 2);
        const gainTarget = rmsDb < thresh ? dbToLinear(-Math.min(48, (thresh - rmsDb) * ratio * 0.6)) : 1;
        this.gateGainNode.gain.setTargetAtTime(clampFinite(gainTarget, 0.01, 1, 1), this.ctx.currentTime, 0.03);
      } else {
        this.gateGainNode.gain.setTargetAtTime(1, this.ctx.currentTime, 0.02);
      }
    }

    const feedbackDetected = micDb > -5 && maxVal > 235 && dominantHz > 1000;
    if (feedbackDetected && this.micNotch && (this.currentKtv?.antiFeedbackOn || this.currentAntiFeedbackGlobal)) {
      this.micNotch.frequency.setTargetAtTime(clampFinite(dominantHz, 1000, 12000, 2800), this.ctx.currentTime, 0.02);
    }

    return {
      rmsDb,
      peakDb,
      subRmsDb: linearToDb(subRms),
      subPeakDb: linearToDb(subPeak),
      micDb,
      dominantHz,
      fps: Math.round(this.smoothedFps),
      spectrum: this.spectrumOut,
      clipWarning: peakDb > -0.4,
      feedbackDetected,
      subEnergy: energies.subEnergy,
      midEnergy: energies.midEnergy,
      highEnergy: energies.highEnergy,
      beatPulse: energies.beatPulse,
    };
  }

  public getEqCount(): number {
    return this.lastEqCount;
  }

  public dispose(): void {
    this.stopDemoLoop();
    this.stopTestSignal();
    this.stopMicrophone();
    this.stopExternalCapture();
    if (this.deckAUrl) {
      URL.revokeObjectURL(this.deckAUrl);
      this.deckAUrl = null;
    }
    if (this.deckBUrl) {
      URL.revokeObjectURL(this.deckBUrl);
      this.deckBUrl = null;
    }
    if (this.pan8dTimer !== null) {
      window.clearInterval(this.pan8dTimer);
      this.pan8dTimer = null;
    }
    this.ctx?.close().catch(() => {});
    this.ctx = null;
  }
}

export const dspEngine = new DspEngine();
