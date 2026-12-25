import React, { useEffect, useState } from 'react';
import {
  Activity,
  AudioWaveform,
  Bookmark,
  Car,
  Disc3,
  Gauge,
  GitFork,
  HelpCircle,
  Mic,
  Music,
  QrCode,
  Radio,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Spline,
  Sliders,
  Volume2,
  AudioLines,
  Waves,
  Star,
} from 'lucide-react';
import { DspProfile, EqLightMode, LatencyMode, MeterSnapshot, OutputDeviceId, TabId } from '../types/dsp';
import { LedDot } from './HardwareControls';
import { BeatLightBar } from './BeatLightBar';
import { PWAInstallButton } from './PWAControls';

interface ConsoleHeaderProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  dspOn: boolean;
  onToggleDsp: () => void;
  superDspOn: boolean;
  onToggleSuperDsp: () => void;
  extActive: boolean;
  onToggleExt: () => void;
  outputDevice: OutputDeviceId;
  latencyMode: LatencyMode;
  peakDb: number;
  profile: DspProfile;
  clipWarning: boolean;
  lang: 'TH' | 'EN';
  locked: boolean;
  meters: MeterSnapshot;
  eqLightsOn: boolean;
  eqLightsMode: EqLightMode;
  onCycleEqLights: () => void;
  hasLiveAudio: boolean;
  nativeActive: boolean;
  nativeHasControl: boolean;
}

const OUTPUT_LABEL: Record<OutputDeviceId, string> = {
  PHONE_SPEAKER: 'PHONE SPEAKER',
  BLUETOOTH: 'BLUETOOTH',
  USB_DAC: 'USB DAC',
  CAR_AUX: 'CAR AUX',
  HEADPHONES: 'HEADPHONES',
};

const LATENCY_MS: Record<LatencyMode, string> = {
  FAST: '10 ms',
  MID: '20 ms',
  'HI-RES': '40 ms',
};

interface TabDef {
  id: TabId;
  label: string;
  group: 'core' | 'media' | 'util';
  icon: React.ComponentType<{ className?: string }>;
  tint?: string;
}

const TABS: TabDef[] = [
  { id: 'MIX', label: 'MIX', group: 'core', icon: SlidersHorizontal },
  { id: 'EQ', label: 'EQ', group: 'core', icon: AudioLines },
  { id: 'PAR', label: 'PAR', group: 'core', icon: Spline },
  { id: 'FX', label: 'FX', group: 'core', icon: Star },
  { id: 'DYN', label: 'DYN', group: 'core', icon: Activity },
  { id: 'SPA', label: 'SPA', group: 'core', icon: Radio },
  { id: 'XOV', label: 'XOV', group: 'core', icon: Waves },
  { id: 'CON', label: 'CON', group: 'core', icon: Sliders },
  { id: 'PRE', label: 'PRE', group: 'core', icon: Bookmark },
  { id: 'SONG', label: 'SONG', group: 'media', icon: Music, tint: 'amber' },
  { id: 'KTV', label: 'KTV', group: 'media', icon: Mic, tint: 'amber' },
  { id: 'DJ', label: 'DJ', group: 'media', icon: Disc3, tint: 'amber' },
  { id: 'PARTY', label: 'PARTY', group: 'media', icon: Sparkles, tint: 'amber' },
  { id: 'CAR', label: 'CAR', group: 'media', icon: Car, tint: 'amber' },
  { id: 'MIC', label: 'MIC', group: 'util', icon: Mic },
  { id: 'RTA', label: 'RTA', group: 'util', icon: AudioWaveform },
  { id: 'VU', label: 'VU', group: 'util', icon: Gauge },
  { id: 'SIG', label: 'SIG', group: 'util', icon: GitFork },
  { id: 'LINK', label: 'LINK', group: 'util', icon: QrCode, tint: 'pink' },
  { id: 'ADV', label: 'ADV', group: 'util', icon: Settings, tint: 'purple' },
  { id: 'HELP', label: 'HELP', group: 'util', icon: HelpCircle },
];

export function ConsoleHeader({
  activeTab,
  onSelectTab,
  dspOn,
  onToggleDsp,
  superDspOn,
  onToggleSuperDsp,
  extActive,
  onToggleExt,
  outputDevice,
  latencyMode,
  peakDb,
  profile,
  clipWarning,
  locked,
  meters,
  eqLightsOn,
  eqLightsMode,
  onCycleEqLights,
  hasLiveAudio,
  nativeActive,
  nativeHasControl,
}: ConsoleHeaderProps) {
  const [clock, setClock] = useState(() => {
    const d = new Date();
    return d.toTimeString().slice(0, 8);
  });

  useEffect(() => {
    const t = window.setInterval(() => {
      setClock(new Date().toTimeString().slice(0, 8));
    }, 1000);
    return () => window.clearInterval(t);
  }, []);

  const isModuleDotOn = (id: TabId): 'amber' | 'cyan' | 'purple' | null => {
    switch (id) {
      case 'EQ':
        return profile.eq.enabled ? 'amber' : null;
      case 'PAR':
        return profile.paramOn ? 'cyan' : null;
      case 'FX':
        return profile.fx.subBassOn || profile.fx.bassPunchOn || profile.fx.bassBoostOn || profile.fx.loudnessOn
          ? 'amber'
          : null;
      case 'DYN':
        return profile.dyn.compOn || profile.dyn.limiterOn ? 'amber' : null;
      case 'SPA':
        return profile.spa.surroundOn ? 'cyan' : null;
      case 'XOV':
        return profile.xov.subsonicOn || profile.xov.highPassOn || profile.xov.lowPassOn ? 'cyan' : null;
      case 'PRE':
        return 'amber';
      case 'CAR':
        return 'amber';
      case 'PARTY':
        return profile.party.mode8dOn || profile.party.flashOn || profile.party.killBass || profile.party.killMid || profile.party.killHigh
          ? 'amber'
          : null;
      case 'ADV':
        return 'purple';
      default:
        return null;
    }
  };

  const outText = peakDb > -60 ? `${peakDb.toFixed(1)} dB` : '—';
  const engineLabel = nativeActive
    ? nativeHasControl
      ? 'ANDROID SESSION 0 · CONTROL OK'
      : 'ANDROID CONTROL LOST · กด RE-ATTACH'
    : extActive
      ? 'WEB EXTERNAL AUDIO ACTIVE'
      : hasLiveAudio
        ? 'WEB DSP ENGINE · LIVE'
        : 'WEB ENGINE · STANDBY';
  const marqueeText = `${engineLabel} · ${
    dspOn ? (superDspOn ? 'SUPER DSP ACTIVE' : 'DSP ACTIVE') : 'BYPASS'
  } · EQ ${profile.eq.activeBandCount}B · ${profile.dyn.compOn ? 'MBC ON' : 'MBC OFF'} · ${
    profile.dyn.limiterOn ? 'LIMITER ON' : 'LIMITER OFF'
  } · ${eqLightsOn && eqLightsMode !== 'OFF' ? `LIGHTS ${eqLightsMode}` : 'LIGHTS OFF'} · FRAME ${LATENCY_MS[latencyMode]}`;
  const beatEnergy = eqLightsOn && eqLightsMode !== 'OFF' && hasLiveAudio ? Math.min(1, meters.beatPulse ?? 0) : 0;

  return (
    <header className="w-full shrink-0 px-2 pt-1.5 pb-1 short:pt-1 short:pb-0.5 flex flex-col gap-1 short:gap-0.5 bg-[#06080b] border-b border-[#18202a]">
      {/* Row 1: Brand + LCD Status + DSP Switches */}
      <div className="flex items-stretch justify-between gap-1.5 min-w-0">
        {/* Brand Module */}
        <div className="hw-panel rounded-lg px-2.5 py-1 short:px-2 short:py-0.5 flex flex-col justify-center shrink-0 border-[#2e3a4a]">
          <div className="flex items-center gap-2">
            <img
              src="/icon.svg"
              alt="EQ Master PRO"
              className="w-7 h-7 short:w-5 short:h-5 rounded-md border border-cyan-500/35 shrink-0"
            />
            <div className="leading-none">
              <div className="text-[9px] short:text-[7.5px] font-display font-semibold tracking-wider text-slate-300 uppercase">
                DIGITAL SOUND CONSOLE
              </div>
              <div className="flex items-baseline gap-1.5 mt-0.5">
                <span className="font-display font-bold text-base sm:text-lg short:text-sm tracking-tight text-cyan-300 whitespace-nowrap">
                  EQ Master
                </span>
                <span className="font-display font-bold text-sm sm:text-base short:text-xs text-amber-400 whitespace-nowrap">
                  PRO
                </span>
                <span className="hidden sm:inline-flex items-center gap-1 ml-1" aria-hidden="true">
                  {[0, 1, 2, 3, 4, 5].map((i) => {
                    const colors = ['#f59e0b', '#f59e0b', '#2dd4bf', '#34d399', '#a78bfa', clipWarning ? '#ef4444' : '#34d399'];
                    const lit = dspOn && (!hasLiveAudio || !eqLightsOn || beatEnergy > i * 0.14 || i < 2);
                    return (
                      <span
                        key={i}
                        className="w-[5px] h-[5px] rounded-full transition-opacity duration-75"
                        style={{
                          backgroundColor: dspOn ? (lit ? colors[i] : '#1c2430') : '#2dd4bf',
                          boxShadow: dspOn && lit ? `0 0 ${Math.round(4 + beatEnergy * 6)}px ${colors[i]}` : '0 0 3px #2dd4bf66',
                          opacity: dspOn ? (lit ? 1 : 0.4) : 0.72,
                        }}
                      />
                    );
                  })}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* LCD Telemetry Readout (hidden on very narrow phones so DSP/Install buttons never clip) */}
        <div className="hw-panel-deep rounded-lg hidden sm:flex flex-1 min-w-0 px-2.5 py-1 short:py-0.5 flex-col justify-center overflow-hidden">
          <div className="flex items-center gap-2 text-[10px] short:text-[9px] font-mono-tech text-amber-300/90 whitespace-nowrap overflow-hidden">
            <span className="inline-flex items-center gap-1 shrink-0">
              <Volume2 className="w-3 h-3 text-amber-400 shrink-0" />
              <span>{dspOn ? 'DSP ON' : 'DSP OFF'}</span>
            </span>
            <span aria-hidden="true" className="hidden xl:inline">·</span>
            <span className="hidden xl:inline truncate">{OUTPUT_LABEL[outputDevice]}</span>
            <span aria-hidden="true" className="hidden md:inline">·</span>
            <span className="hidden md:inline shrink-0">≈ {LATENCY_MS[latencyMode]}</span>
            <span aria-hidden="true" className="hidden sm:inline">·</span>
            <span className="hidden sm:inline shrink-0">OUT {outText}</span>
            <span aria-hidden="true" className="hidden lg:inline">·</span>
            <span className="hidden lg:inline text-amber-200 shrink-0">{clock}</span>
            {locked && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-amber-400 font-semibold">LOCKED</span>
              </>
            )}
          </div>
          <div className="relative overflow-hidden h-5 short:h-3.5 flex items-center mt-0.5 short:mt-0">
            <div
              className={`font-mono-tech text-[12px] sm:text-[13px] short:text-[10px] font-semibold tracking-[0.12em] whitespace-nowrap lcd-marquee ${
                dspOn ? 'text-emerald-400 drop-shadow-[0_0_6px_rgba(52,211,153,0.4)]' : 'text-rose-400 drop-shadow-[0_0_6px_rgba(248,113,113,0.35)]'
              }`}
            >
              {marqueeText}
            </div>
          </div>
        </div>

        {/* DSP ON / OFF Button */}
        <button
          type="button"
          onClick={onToggleDsp}
          aria-pressed={dspOn}
          className={`rounded-lg px-2.5 sm:px-4 py-1.5 short:py-0.5 short:px-2.5 flex items-center gap-2 shrink-0 font-display font-bold text-xs sm:text-sm short:text-[11px] tracking-wide cursor-pointer whitespace-nowrap ${
            dspOn ? 'hw-btn hw-btn-active-cyan text-cyan-200' : 'hw-btn text-slate-200'
          }`}
        >
          <LedDot on={dspOn} color="cyan" />
          <span>{dspOn ? 'DSP ON' : 'DSP OFF'}</span>
        </button>

        {/* SUPER DSP ON / OFF Button */}
        <button
          type="button"
          onClick={onToggleSuperDsp}
          aria-pressed={superDspOn}
          className={`rounded-lg px-2.5 sm:px-4 py-1.5 short:py-0.5 short:px-2.5 flex items-center gap-2 shrink-0 font-display font-bold text-xs sm:text-sm short:text-[11px] tracking-wide cursor-pointer whitespace-nowrap ${
            superDspOn ? 'hw-btn hw-btn-active-amber text-amber-200' : 'hw-btn text-slate-200'
          }`}
        >
          <LedDot on={superDspOn} color="amber" />
          <span className="hidden sm:inline">{superDspOn ? 'SUPER DSP ON' : 'SUPER DSP OFF'}</span>
          <span className="sm:hidden">{superDspOn ? 'SUPER ON' : 'SUPER'}</span>
        </button>

        {/* External App Audio ON / OFF (shown sm+ in header; available in MIX/SONG on narrow phones) */}
        <button
          type="button"
          onClick={onToggleExt}
          aria-pressed={extActive}
          title="รับเสียงจากแอปภายนอก (YouTube · Spotify · Line-In)"
          className={`hidden sm:flex rounded-lg px-2 sm:px-3 py-1.5 short:py-0.5 short:px-2.5 items-center gap-1.5 shrink-0 font-display font-bold text-xs sm:text-sm short:text-[11px] tracking-wide cursor-pointer whitespace-nowrap ${
            extActive ? 'hw-btn hw-btn-active-green text-emerald-200' : 'hw-btn text-slate-200'
          }`}
        >
          <LedDot on={extActive} color="green" />
          <span className="hidden md:inline">{extActive ? 'EXT ON' : 'EXT OFF'}</span>
          <span className="md:hidden">EXT</span>
        </button>

        {/* Beat-Reactive EQ Lighting Toggle / Mode Cycle */}
        <button
          type="button"
          onClick={onCycleEqLights}
          aria-pressed={eqLightsOn && eqLightsMode !== 'OFF'}
          title={`ไฟ EQ ตามจังหวะเพลง: ${eqLightsOn ? eqLightsMode : 'OFF'} (แตะเพื่อเปลี่ยนโหมด)`}
          className={`rounded-lg px-2 sm:px-2.5 py-1.5 short:py-0.5 short:px-2 flex items-center gap-1 shrink-0 font-display font-bold text-xs short:text-[10.5px] cursor-pointer whitespace-nowrap ${
            eqLightsOn && eqLightsMode !== 'OFF' ? 'hw-btn hw-btn-active-amber text-amber-200' : 'hw-btn text-slate-300'
          }`}
          style={
            eqLightsOn && eqLightsMode !== 'OFF' && beatEnergy > 0.15
              ? { boxShadow: `0 0 ${Math.round(6 + beatEnergy * 14)}px rgba(244, 180, 74, ${(0.25 + beatEnergy * 0.45).toFixed(2)})` }
              : undefined
          }
        >
          <Sparkles className={`w-3.5 h-3.5 short:w-3 short:h-3 ${eqLightsOn && eqLightsMode !== 'OFF' ? 'text-amber-300' : 'text-slate-400'}`} />
          <span className="hidden lg:inline">{eqLightsOn && eqLightsMode !== 'OFF' ? eqLightsMode : 'OFF'}</span>
        </button>

        {/* Cross-OS PWA Install Button (auto-hides when installed standalone) */}
        <PWAInstallButton compact />
      </div>

      {/* Slim Global Beat & Active-Module LED Rail */}
      <BeatLightBar
        meters={meters}
        profile={profile}
        dspOn={dspOn}
        lightsOn={eqLightsOn}
        lightsMode={eqLightsMode}
        hasLiveAudio={hasLiveAudio}
      />

      {/* Row 2: 21-Button Hardware Module Tab Rack */}
      <nav
        aria-label="Console Modules"
        className="flex items-center gap-1 overflow-x-auto hw-scroll pb-0.5"
      >
        {TABS.map((tab, idx) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          const dotColor = isModuleDotOn(tab.id);
          const extraGap = idx === 9 || idx === 14 ? 'ml-1.5' : '';
          const iconColor = isActive
            ? 'text-rose-300'
            : tab.tint === 'amber'
              ? 'text-amber-400/90'
              : tab.tint === 'pink'
                ? 'text-pink-400/90'
                : tab.tint === 'purple'
                  ? 'text-purple-400/90'
                  : 'text-slate-300';

          const borderAccent = isActive
            ? 'border-rose-400 shadow-[0_0_8px_rgba(248,113,113,0.35)] bg-gradient-to-b from-[#3d1c20] to-[#211012]'
            : tab.group === 'media'
              ? 'border-amber-700/55 hover:border-amber-500/80'
              : tab.tint === 'pink'
                ? 'border-pink-700/55 hover:border-pink-500/80'
                : tab.tint === 'purple'
                  ? 'border-purple-700/55 hover:border-purple-500/80'
                  : 'border-[#2f3b4a]';

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`hw-btn relative rounded-md px-1.5 py-1 short:py-0.5 min-w-[44px] short:min-w-[38px] flex-1 h-[42px] short:h-[32px] flex flex-col items-center justify-center gap-0.5 short:gap-0 shrink-0 cursor-pointer transition-colors ${borderAccent} ${extraGap}`}
            >
              {dotColor && (
                <span className="absolute top-[3px] right-[3px]">
                  <LedDot on color={dotColor} size="xs" />
                </span>
              )}
              <Icon className={`w-[16px] h-[16px] short:w-[13px] short:h-[13px] ${iconColor}`} />
              <span
                className={`text-[9px] short:text-[8px] font-display font-semibold leading-none tracking-wide ${
                  isActive
                    ? 'text-rose-200'
                    : tab.tint === 'amber'
                      ? 'text-amber-300'
                      : tab.tint === 'pink'
                        ? 'text-pink-300'
                        : tab.tint === 'purple'
                          ? 'text-purple-300'
                          : 'text-slate-300'
                }`}
              >
                {tab.label}
              </span>
            </button>
          );
        })}
      </nav>
    </header>
  );
}
