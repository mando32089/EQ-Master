import React from 'react';
import {
  BellOff,
  ChevronDown,
  Headphones,
  Lock,
  Music,
  Pin,
  Play,
  Pause,
  Radio,
  SkipBack,
  SkipForward,
  Timer,
  Unlock,
} from 'lucide-react';
import { DspProfile, EqLightMode, FxState, MeterSnapshot, MixSends, PresetRecord, SpaState, XovState } from '../../types/dsp';
import { dbToLinear, formatDb } from '../../audio/dspMath';
import { AccentColor, LedDot, ScrewCorners, VerticalFader } from '../HardwareControls';
import { moduleGlowShadow } from '../BeatLightBar';

interface MixScreenProps {
  profile: DspProfile;
  presets: PresetRecord[];
  activePresetId: string;
  onSelectPreset: (id: string) => void;
  onUpdateMix: (patch: Partial<MixSends>) => void;
  onUpdateFx: (patch: Partial<FxState>) => void;
  onUpdateXov: (patch: Partial<XovState>) => void;
  onUpdateSpa: (patch: Partial<SpaState>) => void;
  onToggleEq: () => void;
  onToggleParam: () => void;
  onToggleLimiter: () => void;
  onToggleHeadphone: () => void;
  headphoneMode: boolean;
  locked: boolean;
  onToggleLock: () => void;
  antiFeedbackGlobal: boolean;
  onToggleAntiFeedback: () => void;
  stayAwake: boolean;
  onToggleStayAwake: () => void;
  lang: 'TH' | 'EN';
  onToggleLang: () => void;
  onOpenVu: () => void;
  onOpenEarTune: () => void;
  sleepMinutesLeft: number | null;
  onCycleSleepTimer: () => void;
  isPlaying: boolean;
  currentTrackTitle: string;
  onPrev: () => void;
  onPlayPause: () => void;
  onNext: () => void;
  meters: MeterSnapshot;
  micOn: boolean;
  dspOn: boolean;
  onToggleDsp: () => void;
  extActive: boolean;
  onToggleExt: () => void;
  eqLightsOn?: boolean;
  eqLightsMode?: EqLightMode;
  hasLiveAudio?: boolean;
}

interface StripDef {
  id: string;
  title: string;
  subtitle: string;
  color: AccentColor;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
  getValue: () => number;
  onChange: (v: number) => void;
  onSetClick: () => void;
  format: (v: number) => string;
  capStyle?: 'metal' | 'red' | 'cyan' | 'amber';
  active: boolean;
  isMaster?: boolean;
  isMic?: boolean;
  pinnedEnd?: boolean;
}

export function MixScreen({
  profile,
  presets,
  activePresetId,
  onSelectPreset,
  onUpdateMix,
  onUpdateFx,
  onUpdateXov,
  onUpdateSpa,
  onToggleEq,
  onToggleParam,
  onToggleLimiter,
  onToggleHeadphone,
  headphoneMode,
  locked,
  onToggleLock,
  antiFeedbackGlobal,
  onToggleAntiFeedback,
  stayAwake,
  onToggleStayAwake,
  lang,
  onToggleLang,
  onOpenVu,
  onOpenEarTune,
  sleepMinutesLeft,
  onCycleSleepTimer,
  isPlaying,
  currentTrackTitle,
  onPrev,
  onPlayPause,
  onNext,
  meters,
  micOn,
  dspOn,
  onToggleDsp,
  extActive,
  onToggleExt,
  eqLightsOn = true,
  eqLightsMode = 'BEAT',
  hasLiveAudio = false,
}: MixScreenProps) {
  const { mix, fx, xov, spa } = profile;
  const sigNorm = Math.max(0, Math.min(1, (meters.rmsDb + 60) / 60));
  const subE = meters.subEnergy ?? Math.max(0, Math.min(1, (meters.subRmsDb + 50) / 50));
  const midE = meters.midEnergy ?? sigNorm;
  const highE = meters.highEnergy ?? sigNorm * 0.7;
  const beatE = meters.beatPulse ?? subE;
  const lightsActive = eqLightsOn && eqLightsMode !== 'OFF' && (hasLiveAudio || isPlaying || micOn || extActive);
  const earHasCurve = Array.isArray(profile.earTuneCurve) && profile.earTuneCurve.some((v) => Math.abs(v) > 0.05);

  const strips: StripDef[] = [
    {
      id: 'preampDb',
      title: 'PREAMP',
      subtitle: 'GAIN 300%',
      color: 'cyan',
      min: -36,
      max: 9.5,
      step: 0.5,
      defaultValue: 0,
      getValue: () => mix.preampDb,
      onChange: (v) => onUpdateMix({ preampDb: v }),
      onSetClick: () => onUpdateMix({ preampDb: 0 }),
      format: (v) => (v <= -35.5 ? '0% OFF' : `${Math.min(300, Math.round(dbToLinear(v) * 100))}%`),
      active: true,
    },
    {
      id: 'graphic',
      title: 'GRAPHIC',
      subtitle: `${profile.eq.activeBandCount} BAND`,
      color: 'cyan',
      min: 0,
      max: 200,
      step: 1,
      defaultValue: 100,
      getValue: () => mix.graphic,
      onChange: (v) => onUpdateMix({ graphic: v }),
      onSetClick: onToggleEq,
      format: (v) => `${Math.round(v)}%`,
      active: profile.eq.enabled,
    },
    {
      id: 'eq5',
      title: 'EQ 5',
      subtitle: '5 BAND',
      color: 'green',
      min: 0,
      max: 200,
      step: 1,
      defaultValue: 100,
      getValue: () => mix.eq5,
      onChange: (v) => onUpdateMix({ eq5: v }),
      onSetClick: () => onUpdateMix({ eq5: 100 }),
      format: (v) => `${Math.round(v)}%`,
      active: true,
    },
    {
      id: 'eq15',
      title: 'EQ 15',
      subtitle: '15 BAND',
      color: 'cyan',
      min: 0,
      max: 200,
      step: 1,
      defaultValue: 100,
      getValue: () => mix.eq15,
      onChange: (v) => onUpdateMix({ eq15: v }),
      onSetClick: () => onUpdateMix({ eq15: 100 }),
      format: (v) => `${Math.round(v)}%`,
      active: true,
    },
    {
      id: 'eq10',
      title: 'EQ 10',
      subtitle: '10 BAND',
      color: 'blue',
      min: 0,
      max: 200,
      step: 1,
      defaultValue: 100,
      getValue: () => mix.eq10,
      onChange: (v) => onUpdateMix({ eq10: v }),
      onSetClick: () => onUpdateMix({ eq10: 100 }),
      format: (v) => `${Math.round(v)}%`,
      active: true,
    },
    {
      id: 'eq35',
      title: 'EQ 35',
      subtitle: '35 BAND',
      color: 'purple',
      min: 0,
      max: 200,
      step: 1,
      defaultValue: 100,
      getValue: () => mix.eq35,
      onChange: (v) => onUpdateMix({ eq35: v }),
      onSetClick: () => onUpdateMix({ eq35: 100 }),
      format: (v) => `${Math.round(v)}%`,
      active: true,
    },
    {
      id: 'eq45',
      title: 'EQ 45',
      subtitle: '45 BAND',
      color: 'amber',
      min: 0,
      max: 200,
      step: 1,
      defaultValue: 100,
      getValue: () => mix.eq45,
      onChange: (v) => onUpdateMix({ eq45: v }),
      onSetClick: () => onUpdateMix({ eq45: 100 }),
      format: (v) => `${Math.round(v)}%`,
      active: true,
    },
    {
      id: 'eq60',
      title: 'EQ 60',
      subtitle: '60 BAND',
      color: 'blue',
      min: 0,
      max: 200,
      step: 1,
      defaultValue: 100,
      getValue: () => mix.eq60,
      onChange: (v) => onUpdateMix({ eq60: v }),
      onSetClick: () => onUpdateMix({ eq60: 100 }),
      format: (v) => `${Math.round(v)}%`,
      active: true,
    },
    {
      id: 'fine',
      title: 'FINE',
      subtitle: '±3 dB',
      color: 'pink',
      min: 0,
      max: 200,
      step: 1,
      defaultValue: 100,
      getValue: () => mix.fine,
      onChange: (v) => onUpdateMix({ fine: v }),
      onSetClick: () => onUpdateMix({ fine: 100 }),
      format: (v) => `${Math.round(v)}%`,
      active: true,
    },
    {
      id: 'auto',
      title: 'AUTO',
      subtitle: 'MIC TUNE',
      color: 'amber',
      min: 0,
      max: 200,
      step: 1,
      defaultValue: 100,
      getValue: () => mix.auto,
      onChange: (v) => onUpdateMix({ auto: v }),
      onSetClick: () => onUpdateMix({ auto: 100 }),
      format: (v) => `${Math.round(v)}%`,
      active: profile.autoTuneActive,
    },
    {
      id: 'ear',
      title: 'EAR',
      subtitle: 'HEARING',
      color: 'cyan',
      min: 0,
      max: 200,
      step: 1,
      defaultValue: 100,
      getValue: () => mix.ear,
      onChange: (v) => onUpdateMix({ ear: v }),
      onSetClick: onOpenEarTune,
      format: (v) => `${Math.round(v)}%`,
      active: earHasCurve,
    },
    {
      id: 'param',
      title: 'PARAM',
      subtitle: 'FILTER SEND',
      color: 'amber',
      min: 0,
      max: 200,
      step: 1,
      defaultValue: 100,
      getValue: () => mix.param,
      onChange: (v) => onUpdateMix({ param: v }),
      onSetClick: onToggleParam,
      format: (v) => `${Math.round(v)}%`,
      active: profile.paramOn,
    },
    {
      id: 'xover',
      title: 'XOVER',
      subtitle: 'CROSSOVER',
      color: 'amber',
      min: 0,
      max: 200,
      step: 1,
      defaultValue: 100,
      getValue: () => mix.xov,
      onChange: (v) => onUpdateMix({ xov: v }),
      onSetClick: () => onUpdateXov({ sendOn: !xov.sendOn }),
      format: (v) => `${Math.round(v)}%`,
      active: xov.sendOn,
    },
    {
      id: 'lowTrimDb',
      title: 'LOW',
      subtitle: 'TONE TRIM',
      color: 'green',
      min: -12,
      max: 12,
      step: 0.5,
      defaultValue: 0,
      getValue: () => mix.lowTrimDb ?? 0,
      onChange: (v) => onUpdateMix({ lowTrimDb: v }),
      onSetClick: () => onUpdateMix({ lowTrimDb: 0 }),
      format: (v) => `${formatDb(v)} dB`,
      active: true,
    },
    {
      id: 'midTrimDb',
      title: 'MID',
      subtitle: 'TONE TRIM',
      color: 'blue',
      min: -12,
      max: 12,
      step: 0.5,
      defaultValue: 0,
      getValue: () => mix.midTrimDb ?? 0,
      onChange: (v) => onUpdateMix({ midTrimDb: v }),
      onSetClick: () => onUpdateMix({ midTrimDb: 0 }),
      format: (v) => `${formatDb(v)} dB`,
      active: true,
    },
    {
      id: 'highTrimDb',
      title: 'HIGH',
      subtitle: 'TONE TRIM',
      color: 'purple',
      min: -12,
      max: 12,
      step: 0.5,
      defaultValue: 0,
      getValue: () => mix.highTrimDb ?? 0,
      onChange: (v) => onUpdateMix({ highTrimDb: v }),
      onSetClick: () => onUpdateMix({ highTrimDb: 0 }),
      format: (v) => `${formatDb(v)} dB`,
      active: true,
    },
    {
      id: 'bassPunch',
      title: 'BASS',
      subtitle: 'PUNCH 90Hz',
      color: 'amber',
      min: -12,
      max: 12,
      step: 0.5,
      defaultValue: 0,
      getValue: () => fx.bassPunchDb,
      onChange: (v) => onUpdateFx({ bassPunchDb: v, bassPunchOn: true }),
      onSetClick: () => onUpdateFx({ bassPunchOn: !fx.bassPunchOn }),
      format: (v) => `${formatDb(v)} dB`,
      active: fx.bassPunchOn,
    },
    {
      id: 'subsonic',
      title: 'SUBSONIC',
      subtitle: 'HIGH PASS',
      color: 'blue',
      min: 18,
      max: 60,
      step: 1,
      defaultValue: 18,
      getValue: () => (xov.subsonicOn ? xov.subsonicHz : 18),
      onChange: (v) => onUpdateXov({ subsonicOn: v > 18, subsonicHz: v }),
      onSetClick: () => onUpdateXov({ subsonicOn: !xov.subsonicOn }),
      format: (v) => (xov.subsonicOn && v > 18 ? `${Math.round(v)} Hz` : 'OFF'),
      active: xov.subsonicOn,
    },
    {
      id: 'subBass',
      title: 'SUB BASS',
      subtitle: 'LOW SHELF',
      color: 'amber',
      min: -12,
      max: 12,
      step: 0.5,
      defaultValue: 0,
      getValue: () => fx.subBassDb,
      onChange: (v) => onUpdateFx({ subBassDb: v, subBassOn: true }),
      onSetClick: () => onUpdateFx({ subBassOn: !fx.subBassOn }),
      format: (v) => `${formatDb(v)} dB`,
      active: fx.subBassOn,
    },
    {
      id: 'lVol',
      title: 'L VOL',
      subtitle: 'LEFT',
      color: 'cyan',
      min: -24,
      max: 12,
      step: 0.5,
      defaultValue: 0,
      getValue: () => spa.lVolDb,
      onChange: (v) => onUpdateSpa({ lVolDb: v }),
      onSetClick: () => onUpdateSpa({ lVolDb: 0 }),
      format: (v) => (v <= -24 ? 'MUTE' : `${formatDb(v)} dB`),
      active: true,
    },
    {
      id: 'rVol',
      title: 'R VOL',
      subtitle: 'RIGHT',
      color: 'amber',
      min: -24,
      max: 12,
      step: 0.5,
      defaultValue: 0,
      getValue: () => spa.rVolDb,
      onChange: (v) => onUpdateSpa({ rVolDb: v }),
      onSetClick: () => onUpdateSpa({ rVolDb: 0 }),
      format: (v) => (v <= -24 ? 'MUTE' : `${formatDb(v)} dB`),
      active: true,
    },
    {
      id: 'mic',
      title: 'MIC',
      subtitle: micOn ? 'ON' : 'OFF',
      color: 'pink',
      min: 0,
      max: 200,
      step: 1,
      defaultValue: 150,
      getValue: () => mix.mic,
      onChange: (v) => onUpdateMix({ mic: v }),
      onSetClick: () => onUpdateMix({ mic: 150 }),
      format: (v) => `${Math.round(v)}%`,
      active: micOn,
      isMic: true,
      pinnedEnd: true,
    },
    {
      id: 'master',
      title: 'MASTER',
      subtitle: dspOn ? 'ON' : 'OFF',
      color: 'red',
      min: 0,
      max: 2,
      step: 0.05,
      defaultValue: 1,
      getValue: () => mix.master,
      onChange: (v) => onUpdateMix({ master: v }),
      onSetClick: onToggleDsp,
      format: (v) => `x${v.toFixed(2)}`,
      active: dspOn,
      isMaster: true,
      pinnedEnd: true,
    },
    {
      id: 'main',
      title: 'MAIN',
      subtitle: dspOn ? 'ON' : 'OFF',
      color: 'red',
      min: 0,
      max: 300,
      step: 1,
      defaultValue: 100,
      getValue: () => mix.main,
      onChange: (v) => onUpdateMix({ main: v }),
      onSetClick: onToggleDsp,
      format: (v) => `${Math.round(v)}%`,
      capStyle: 'red',
      active: dspOn,
      isMaster: true,
      pinnedEnd: true,
    },
  ];

  const renderStrip = (s: StripDef) => {
    const val = s.getValue();
    const isSubStrip = s.id === 'subBass' || s.id === 'bassPunch' || s.id === 'subsonic' || s.id === 'lowTrimDb';
    const isHighStrip = s.id === 'highTrimDb' || s.id === 'eq60' || s.id === 'eq45';
    const bandEnergy = isSubStrip ? subE : isHighStrip ? highE : s.isMaster ? beatE : midE;
    const meterBase = lightsActive && dspOn ? Math.max(sigNorm * 0.75, bandEnergy) : sigNorm;
    const level = s.isMic
      ? Math.max(0, (meters.micDb + 60) / 60)
      : meterBase * (s.active ? Math.min(1, Math.max(0.2, (val - s.min) / Math.max(1e-6, s.max - s.min))) : 0.05);

    const accentHex =
      s.color === 'cyan'
        ? '#53d8d1'
        : s.color === 'green'
          ? '#4ade80'
          : s.color === 'blue'
            ? '#60a5fa'
            : s.color === 'purple'
              ? '#a78bfa'
              : s.color === 'amber'
                ? '#f4b44a'
                : s.color === 'pink'
                  ? '#f472b6'
                  : '#f87171';

    const stripGlow = moduleGlowShadow(lightsActive, s.active && (s.isMic ? micOn : dspOn), bandEnergy, accentHex);

    return (
      <div
        key={s.id}
        className="hw-panel relative rounded-lg px-1.5 pt-4 pb-2 flex flex-col items-center justify-between min-w-[74px] w-[74px] sm:w-[78px] shrink-0 transition-shadow duration-75"
        style={{
          boxShadow: stripGlow,
          borderColor: lightsActive && s.active && dspOn && bandEnergy > 0.25 ? `${accentHex}99` : undefined,
        }}
      >
        <ScrewCorners />

        {/* Top accent bar with live pulse */}
        <span
          className="block w-6 h-[3px] rounded-full mb-1"
          style={{
            backgroundColor: accentHex,
            opacity: s.active ? 1 : 0.3,
            boxShadow: lightsActive && s.active && dspOn && bandEnergy > 0.15 ? `0 0 ${Math.round(4 + bandEnergy * 10)}px ${accentHex}` : 'none',
          }}
        />

        <div className="text-center leading-tight mb-1">
          <div className="font-display font-bold text-[11px] sm:text-[12px] text-slate-100 tracking-wide whitespace-nowrap">
            {s.title}
          </div>
          <div
            className={`text-[8.5px] sm:text-[9px] font-display font-medium whitespace-nowrap ${
              s.isMaster && !dspOn ? 'text-rose-400' : 'text-slate-400'
            }`}
          >
            {s.subtitle}
          </div>
        </div>

        <button
          type="button"
          disabled={locked}
          onClick={s.onSetClick}
          aria-label={`ตั้งค่า ${s.title}`}
          className="flex items-center gap-1 text-[9px] font-display text-slate-300 hover:text-white cursor-pointer disabled:cursor-not-allowed mb-1"
        >
          <span>SET</span>
          <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-[#0d131a] border border-[#3a4a5e]">
            <LedDot on={s.active} color={s.color} size="xs" />
          </span>
        </button>

        <div className="flex-1 flex items-stretch justify-center w-full min-h-[84px] py-1 sm:py-2">
          <VerticalFader
            value={val}
            min={s.min}
            max={s.max}
            step={s.step}
            defaultValue={s.defaultValue}
            label={`${s.title} fader`}
            color={s.color}
            capStyle={s.capStyle ?? 'metal'}
            meterLevel={isPlaying || micOn || extActive || hasLiveAudio ? level : 0}
            heightClass="h-full"
            disabled={locked}
            onChange={s.onChange}
          />
        </div>

        <div className="hw-panel-deep w-full rounded px-1 py-1 text-center font-mono-tech text-[11px] font-semibold text-slate-100 whitespace-nowrap">
          {s.format(val)}
        </div>
      </div>
    );
  };

  const scrollStrips = strips.filter((s) => !s.pinnedEnd);
  const pinnedStrips = strips.filter((s) => s.pinnedEnd);

  return (
    <div className="flex flex-col h-full gap-2 p-2 min-h-0">
      {/* Toolbar */}
      <div className="flex items-center gap-1.5 overflow-x-auto hw-scroll pb-0.5 shrink-0">
        <button type="button" aria-label="เพลงก่อนหน้า" onClick={onPrev} className="hw-btn rounded-lg w-11 h-9 flex items-center justify-center text-slate-200 cursor-pointer shrink-0">
          <SkipBack className="w-4 h-4 fill-current" />
        </button>
        <button type="button" aria-label={isPlaying ? 'หยุดชั่วคราว' : 'เล่นเพลง'} onClick={onPlayPause} className={`hw-btn rounded-lg w-11 h-9 flex items-center justify-center cursor-pointer shrink-0 ${isPlaying ? 'hw-btn-active-cyan text-cyan-200' : 'text-slate-200'}`}>
          {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current" />}
        </button>
        <button type="button" aria-label="เพลงถัดไป" onClick={onNext} className="hw-btn rounded-lg w-11 h-9 flex items-center justify-center text-slate-200 cursor-pointer shrink-0">
          <SkipForward className="w-4 h-4 fill-current" />
        </button>

        <div className="hw-panel-deep rounded-lg px-2.5 h-9 flex items-center text-[10px] text-slate-300 max-w-[140px] truncate shrink-0">
          {currentTrackTitle || (lang === 'TH' ? 'พร้อมเล่นเพลงเดโม' : 'Ready to play')}
        </div>

        {/* Preset Dropdown */}
        <label className="relative hw-btn rounded-lg px-2.5 h-9 flex items-center gap-1.5 cursor-pointer shrink-0">
          <Music className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
          <select
            aria-label="เลือกพรีเซ็ต"
            value={activePresetId}
            onChange={(e) => onSelectPreset(e.target.value)}
            className="bg-transparent text-xs font-semibold text-slate-100 pr-5 appearance-none outline-none cursor-pointer"
          >
            {presets.map((p) => (
              <option key={p.id} value={p.id} className="bg-[#121720] text-slate-100">
                {p.subtitle && lang === 'TH' ? p.subtitle : p.name}
              </option>
            ))}
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-slate-400 pointer-events-none absolute right-2" />
        </label>

        {/* Sleep Timer button (matching console screenshot) */}
        <button
          type="button"
          aria-label="ตั้งเวลาปิดเสียง"
          onClick={onCycleSleepTimer}
          title={sleepMinutesLeft ? `ปิดเสียงอัตโนมัติใน ${sleepMinutesLeft} นาที` : 'ตั้งเวลาปิดเสียงอัตโนมัติ'}
          className={`hw-btn rounded-lg px-2 min-w-[36px] h-9 flex items-center justify-center gap-1 cursor-pointer shrink-0 text-[10px] font-mono-tech font-bold ${
            sleepMinutesLeft ? 'hw-btn-active-cyan text-cyan-200' : 'text-slate-200'
          }`}
        >
          <Timer className="w-4 h-4 shrink-0" />
          {sleepMinutesLeft !== null && <span>{sleepMinutesLeft}m</span>}
        </button>

        <button type="button" aria-label={locked ? 'ปลดล็อกปุ่มปรับ' : 'ล็อกปุ่มปรับ'} onClick={onToggleLock} className={`hw-btn rounded-lg w-9 h-9 flex items-center justify-center cursor-pointer shrink-0 ${locked ? 'hw-btn-active-amber text-amber-300' : 'text-amber-300/80'}`} title="Lock Controls">
          {locked ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
        </button>

        <button type="button" aria-label="กันไมค์หอน" onClick={onToggleAntiFeedback} className={`hw-btn rounded-lg w-9 h-9 flex items-center justify-center cursor-pointer shrink-0 ${antiFeedbackGlobal ? 'text-rose-400' : 'text-slate-400'}`} title="Anti-Feedback">
          <BellOff className="w-4 h-4" />
        </button>

        <button type="button" aria-label="ปักหมุดหน้าจอ" onClick={onToggleStayAwake} className={`hw-btn rounded-lg w-9 h-9 flex items-center justify-center cursor-pointer shrink-0 ${stayAwake ? 'hw-btn-active-cyan text-cyan-300' : 'text-slate-300'}`} title="Pin / Stay Awake">
          <Pin className="w-4 h-4" />
        </button>

        <button
          type="button"
          aria-label="รับเสียงจากแอปภายนอก"
          onClick={onToggleExt}
          aria-pressed={extActive}
          className={`sm:hidden hw-btn rounded-lg px-2.5 h-9 flex items-center justify-center gap-1.5 text-xs font-display font-bold cursor-pointer shrink-0 whitespace-nowrap ${
            extActive ? 'hw-btn-active-green text-emerald-200' : 'text-cyan-200 border-cyan-500/40'
          }`}
        >
          <Radio className="w-3.5 h-3.5" />
          <span>{extActive ? 'EXT ON' : 'EXT'}</span>
        </button>

        <button type="button" aria-label="โหมดหูฟัง" onClick={onToggleHeadphone} className={`hw-btn rounded-lg px-3 h-9 flex-1 flex items-center justify-center gap-1.5 text-xs font-display font-bold cursor-pointer shrink-0 whitespace-nowrap ${headphoneMode ? 'hw-btn-active-cyan text-cyan-200' : 'text-slate-300'}`}>
          <Headphones className="w-3.5 h-3.5" />
          <LedDot on={headphoneMode} color="cyan" />
          <span>HEAD</span>
        </button>

        <button type="button" aria-label="เปิดหรือปิดลิมิตเตอร์" onClick={onToggleLimiter} className={`hw-btn rounded-lg px-3 h-9 flex-1 flex items-center justify-center gap-1.5 text-xs font-display font-bold cursor-pointer shrink-0 whitespace-nowrap ${profile.dyn.limiterOn ? 'hw-btn-active-cyan text-cyan-200' : 'text-slate-300'}`}>
          <LedDot on={profile.dyn.limiterOn} color="cyan" />
          <span>LIMITER</span>
        </button>

        <button type="button" aria-label="เปิดมิเตอร์ VU" onClick={onOpenVu} className="hw-btn hw-btn-active-cyan rounded-lg px-3 h-9 flex-1 flex items-center justify-center gap-1.5 text-xs font-display font-bold text-cyan-200 cursor-pointer shrink-0 whitespace-nowrap">
          <LedDot on color="cyan" />
          <span>VU</span>
        </button>

        <button type="button" aria-label="สลับภาษา" onClick={onToggleLang} className="hw-btn rounded-lg px-3 h-9 flex-1 flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-100 cursor-pointer shrink-0 whitespace-nowrap">
          <span>{lang === 'TH' ? '🇹🇭 ไทย' : '🇬🇧 EN'}</span>
        </button>
      </div>

      {/* Vertical Channel Fader Bank: scrollable channel strips + pinned MIC / MASTER / MAIN */}
      <div className="flex-1 min-h-0 flex items-stretch gap-1.5">
        <div className="flex-1 min-w-0 flex items-stretch gap-1.5 overflow-x-auto hw-scroll pb-1">
          {scrollStrips.map(renderStrip)}
          <div className="flex sm:hidden items-stretch gap-1.5 shrink-0 pl-1 border-l border-[#1f2937]">
            {pinnedStrips.map(renderStrip)}
          </div>
        </div>
        <div className="hidden sm:flex items-stretch gap-1.5 shrink-0 pb-1 pl-1 border-l border-[#1f2937]">
          {pinnedStrips.map(renderStrip)}
        </div>
      </div>
    </div>
  );
}
