import React from 'react';
import { MeterSnapshot, VuSource } from '../../types/dsp';
import { AnalogVuMeter, SegmentedBarMeter } from '../HardwareControls';

interface VuScreenProps {
  meters: MeterSnapshot;
  captureOn: boolean;
  vuSource: VuSource;
  onToggleCapture: () => void;
  onCycleSource: () => void;
}

const SOURCE_TEXT: Record<VuSource, string> = {
  AUTO: 'อัตโนมัติ',
  PLAYER: 'เครื่องเล่น',
  MIC: 'ไมโครโฟน',
  DEMO: 'เดโม',
};

export function VuScreen({
  meters,
  captureOn,
  vuSource,
  onToggleCapture,
  onCycleSource,
}: VuScreenProps) {
  const rmsDisplay = vuSource === 'MIC' ? meters.micDb : meters.rmsDb;
  const peakDisplay = vuSource === 'MIC' ? meters.micDb + 2 : meters.peakDb;

  return (
    <div className="flex flex-col h-full min-h-full gap-2 p-2 pb-4 short:gap-1 short:p-1.5 short:pb-1.5">
      {/* Dual Large Analog VU Meters */}
      <div className="flex-1 grid grid-cols-2 gap-2 items-stretch min-h-[155px] short:min-h-0 short:gap-1.5">
        <div className="hw-panel rounded-xl p-2 short:p-1 flex items-stretch justify-center min-h-0">
          <AnalogVuMeter dbValue={rmsDisplay} label="OUTPUT RMS" />
        </div>
        <div className="hw-panel rounded-xl p-2 short:p-1 flex items-stretch justify-center min-h-0">
          <AnalogVuMeter dbValue={peakDisplay} label="OUTPUT PEAK" />
        </div>
      </div>

      {/* Horizontal Segmented Meters */}
      <div className="hw-panel rounded-xl px-4 py-3 short:px-3 short:py-1.5 flex flex-col gap-2 short:gap-1 shrink-0">
        <SegmentedBarMeter label="RMS" dbValue={rmsDisplay} segments={36} />
        <SegmentedBarMeter label="PEAK" dbValue={peakDisplay} segments={36} />
        <div className="flex justify-between font-mono-tech text-[11px] short:text-[9px] text-slate-400 pl-12">
          <span>-60</span>
          <span>-45</span>
          <span>-30</span>
          <span>-15</span>
          <span>0</span>
        </div>
      </div>

      {/* Bottom Controls */}
      <div className="flex items-center justify-between gap-2 shrink-0">
        <span className="font-mono-tech text-xs short:text-[10px] text-slate-300 px-1">
          ALL AUDIO · {meters.fps} fps
        </span>
        <div className="flex items-center gap-2 short:gap-1.5">
          <button
            type="button"
            onClick={onToggleCapture}
            className={`hw-btn rounded-lg px-5 h-10 short:h-7 short:px-3 short:text-[11px] text-xs font-bold cursor-pointer whitespace-nowrap ${
              captureOn ? 'hw-btn-active-cyan text-cyan-200' : 'text-slate-100'
            }`}
          >
            {captureOn ? 'จับเสียง: กำลังทำงาน' : 'จับเสียง: กดอนุญาต'}
          </button>
          <button
            type="button"
            onClick={onCycleSource}
            className="hw-btn rounded-lg px-5 h-10 short:h-7 short:px-3 short:text-[11px] text-xs font-bold text-slate-100 cursor-pointer whitespace-nowrap"
          >
            SOURCE: {SOURCE_TEXT[vuSource]}
          </button>
        </div>
      </div>
    </div>
  );
}
