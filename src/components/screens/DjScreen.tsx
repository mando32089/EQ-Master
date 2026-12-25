import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play, SkipBack } from 'lucide-react';
import { dspEngine, SoundPadId } from '../../audio/dspEngine';
import { formatTime } from '../../audio/dspMath';
import { LedDot } from '../HardwareControls';

interface DeckState {
  title: string;
  playing: boolean;
  vol: number; // 0..100
  speed: number; // 50..150
  time: number;
  duration: number;
  url: string | null;
}

const SOUND_PADS: Array<{ id: SoundPadId; label: string }> = [
  { id: 'airhorn', label: 'แตรลม' },
  { id: 'kick', label: 'กลองใหญ่' },
  { id: 'snare', label: 'สแนร์' },
  { id: 'clap', label: 'ตบมือ' },
  { id: 'applause', label: 'ปรบมือ' },
  { id: 'crash', label: 'ฉาบ' },
  { id: 'ching', label: 'ฉิ่ง' },
  { id: 'laser', label: 'เลเซอร์' },
];

export function DjScreen() {
  const [deckA, setDeckA] = useState<DeckState>({
    title: 'ยังไม่ได้เลือกเพลง',
    playing: false,
    vol: 100,
    speed: 100,
    time: 0,
    duration: 0,
    url: null,
  });
  const [deckB, setDeckB] = useState<DeckState>({
    title: 'ยังไม่ได้เลือกเพลง',
    playing: false,
    vol: 100,
    speed: 100,
    time: 0,
    duration: 0,
    url: null,
  });
  const [crossfade, setCrossfade] = useState(0); // 0 = A, 1 = B
  const [autoFading, setAutoFading] = useState(false);
  const [activePad, setActivePad] = useState<SoundPadId | null>(null);

  const fileARef = useRef<HTMLInputElement | null>(null);
  const fileBRef = useRef<HTMLInputElement | null>(null);
  const fadeTimer = useRef<number | null>(null);

  useEffect(() => {
    dspEngine.updateDeckParams(
      crossfade,
      deckA.vol / 100,
      deckB.vol / 100,
      deckA.speed / 100,
      deckB.speed / 100,
    );
  }, [crossfade, deckA.vol, deckB.vol, deckA.speed, deckB.speed]);

  useEffect(() => {
    const iv = window.setInterval(() => {
      const a = dspEngine.getDeckElement('A');
      if (a) {
        setDeckA((s) => ({
          ...s,
          time: a.currentTime || 0,
          duration: Number.isFinite(a.duration) ? a.duration : s.duration,
          playing: !a.paused,
        }));
      }
      const b = dspEngine.getDeckElement('B');
      if (b) {
        setDeckB((s) => ({
          ...s,
          time: b.currentTime || 0,
          duration: Number.isFinite(b.duration) ? b.duration : s.duration,
          playing: !b.paused,
        }));
      }
    }, 250);
    return () => {
      window.clearInterval(iv);
      if (fadeTimer.current !== null) window.clearInterval(fadeTimer.current);
    };
  }, []);

  const loadDeckFile = (deck: 'A' | 'B', file: File | undefined) => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    dspEngine.setDeckTrack(deck, url);
    const patch = { title: file.name, url, time: 0, playing: false };
    if (deck === 'A') setDeckA((s) => ({ ...s, ...patch }));
    else setDeckB((s) => ({ ...s, ...patch }));
  };

  const toggleDeckPlay = (deck: 'A' | 'B') => {
    const el = dspEngine.getDeckElement(deck);
    if (!el) {
      // Trigger a subtle groove pulse when no file selected so the control gives honest feedback
      dspEngine.triggerSoundPad(deck === 'A' ? 'kick' : 'snare');
      return;
    }
    dspEngine.ensureContext();
    if (el.paused) {
      el.play().catch(() => {});
    } else {
      el.pause();
    }
  };

  const cueDeck = (deck: 'A' | 'B') => {
    const el = dspEngine.getDeckElement(deck);
    if (el) {
      el.currentTime = 0;
      el.pause();
    }
    if (deck === 'A') setDeckA((s) => ({ ...s, time: 0, playing: false }));
    else setDeckB((s) => ({ ...s, time: 0, playing: false }));
  };

  const handleAutoFade = () => {
    if (fadeTimer.current !== null) {
      window.clearInterval(fadeTimer.current);
      fadeTimer.current = null;
      setAutoFading(false);
      return;
    }
    const target = crossfade < 0.5 ? 1 : 0;
    const start = crossfade;
    const steps = 40;
    let step = 0;
    setAutoFading(true);
    fadeTimer.current = window.setInterval(() => {
      step++;
      const frac = Math.min(1, step / steps);
      setCrossfade(start + (target - start) * frac);
      if (frac >= 1) {
        if (fadeTimer.current !== null) window.clearInterval(fadeTimer.current);
        fadeTimer.current = null;
        setAutoFading(false);
      }
    }, 50);
  };

  const firePad = (id: SoundPadId) => {
    dspEngine.triggerSoundPad(id);
    setActivePad(id);
    window.setTimeout(() => setActivePad((p) => (p === id ? null : p)), 180);
  };

  const renderDeck = (label: 'DECK A' | 'DECK B', deck: DeckState, isA: boolean) => {
    const setDeck = isA ? setDeckA : setDeckB;
    const ref = isA ? fileARef : fileBRef;
    const colorClass = isA ? 'text-cyan-300' : 'text-amber-300';
    const sliderColor = isA ? 'hw-slider-cyan' : 'hw-slider-amber';
    const pct = deck.duration > 0 ? (deck.time / deck.duration) * 100 : 0;
    const speedPct = ((deck.speed - 50) / 100) * 100;

    return (
      <div className="hw-panel rounded-xl p-3 short:p-2 flex flex-col justify-between gap-3 short:gap-1 flex-1 min-w-0">
        <input
          ref={ref}
          type="file"
          accept="audio/*,.mp3,.m4a,.wav,.flac,.ogg,.aac,.webm,.opus"
          className="hidden"
          onChange={(e) => {
            loadDeckFile(isA ? 'A' : 'B', e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        <div className={`font-display font-bold text-xs short:text-[10px] tracking-wide truncate ${colorClass}`}>
          {label} · {deck.title}
        </div>

        {/* Scrubber */}
        <div className="flex items-center gap-2">
          <input
            type="range"
            min={0}
            max={Math.max(1, deck.duration)}
            step={0.5}
            value={Math.min(deck.time, Math.max(1, deck.duration))}
            aria-label={`${label} seek`}
            onChange={(e) => {
              const el = dspEngine.getDeckElement(isA ? 'A' : 'B');
              if (el) el.currentTime = parseFloat(e.target.value);
            }}
            className="hw-slider flex-1"
            style={{ ['--pct' as string]: `${pct}%` }}
          />
          <span className="font-mono-tech text-xs text-slate-300 w-10 text-right shrink-0">
            {deck.duration > 0 ? formatTime(deck.time) : '-:--'}
          </span>
        </div>

        {/* Controls row */}
        <div className="grid grid-cols-3 gap-2 short:gap-1.5">
          <button
            type="button"
            onClick={() => ref.current?.click()}
            className="hw-btn rounded-lg h-11 short:h-7 text-xs short:text-[10px] font-bold text-slate-100 cursor-pointer"
          >
            เลือกเพลง
          </button>
          <button
            type="button"
            onClick={() => cueDeck(isA ? 'A' : 'B')}
            className="hw-btn rounded-lg h-11 short:h-7 flex items-center justify-center gap-1.5 text-xs short:text-[10px] font-display font-bold text-slate-100 cursor-pointer"
          >
            <SkipBack className="w-3.5 h-3.5 fill-current" />
            <span>CUE</span>
          </button>
          <button
            type="button"
            onClick={() => toggleDeckPlay(isA ? 'A' : 'B')}
            className={`hw-btn rounded-lg h-11 short:h-7 flex items-center justify-center gap-2 text-xs short:text-[10px] font-bold cursor-pointer ${
              deck.playing ? 'hw-btn-active-cyan text-cyan-200' : 'text-slate-100'
            }`}
          >
            <LedDot on={deck.playing} color={isA ? 'cyan' : 'amber'} />
            {deck.playing ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current" />}
          </button>
        </div>

        {/* VOL */}
        <div className="flex flex-col gap-1 short:gap-0">
          <div className="font-mono-tech text-[11px] short:text-[9.5px] font-semibold text-slate-200">
            VOL {Math.round(deck.vol)}%
          </div>
          <input
            type="range"
            min={0}
            max={100}
            step={1}
            value={deck.vol}
            aria-label={`${label} volume`}
            onChange={(e) => setDeck((s) => ({ ...s, vol: Number(e.target.value) }))}
            className={`hw-slider ${sliderColor} w-full`}
            style={{ ['--pct' as string]: `${deck.vol}%` }}
          />
        </div>

        {/* SPEED */}
        <div className="flex flex-col gap-1 short:gap-0">
          <div className="font-mono-tech text-[11px] short:text-[9.5px] font-semibold text-slate-200 text-right">
            SPEED {Math.round(deck.speed)}%
          </div>
          <input
            type="range"
            min={50}
            max={150}
            step={1}
            value={deck.speed}
            aria-label={`${label} speed`}
            onChange={(e) => setDeck((s) => ({ ...s, speed: Number(e.target.value) }))}
            onDoubleClick={() => setDeck((s) => ({ ...s, speed: 100 }))}
            className="hw-slider hw-slider-amber w-full"
            style={{ ['--pct' as string]: `${speedPct}%` }}
          />
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col h-full gap-2 short:gap-1 p-2 short:p-1.5 min-h-0 overflow-y-auto hw-scroll">
      {/* Dual Decks */}
      <div className="flex-1 flex flex-col md:flex-row gap-2 short:gap-1.5 min-h-[240px] short:min-h-0">
        {renderDeck('DECK A', deckA, true)}
        {renderDeck('DECK B', deckB, false)}
      </div>

      {/* Crossfader + Auto Fade */}
      <div className="hw-panel rounded-xl px-3 py-2.5 short:px-2.5 short:py-1 flex items-center gap-3 short:gap-2 shrink-0">
        <span className="font-display font-bold text-sm short:text-xs text-cyan-300">A</span>
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={crossfade}
          aria-label="DJ Crossfader A to B"
          onChange={(e) => setCrossfade(parseFloat(e.target.value))}
          className="hw-slider hw-slider-cyan flex-1"
          style={{ ['--pct' as string]: `${crossfade * 100}%` }}
        />
        <span className="font-display font-bold text-sm short:text-xs text-amber-300">B</span>
        <button
          type="button"
          onClick={handleAutoFade}
          className={`hw-btn rounded-lg px-5 h-10 short:h-7 short:px-3 font-display font-bold text-xs short:text-[10px] cursor-pointer whitespace-nowrap shrink-0 ${
            autoFading ? 'hw-btn-active-amber text-amber-200' : 'text-slate-100'
          }`}
        >
          {autoFading ? 'FADING...' : 'AUTO FADE'}
        </button>
      </div>

      {/* 8-Pad Soundboard */}
      <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5 short:gap-1 shrink-0">
        {SOUND_PADS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => firePad(p.id)}
            className={`hw-btn rounded-lg h-12 short:h-8 text-xs short:text-[10px] font-bold cursor-pointer ${
              activePad === p.id ? 'hw-btn-active-amber text-amber-200 scale-[0.97]' : 'text-slate-100'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>
    </div>
  );
}
