import React from 'react';
import {
  Activity,
  AudioLines,
  AudioWaveform,
  Bookmark,
  Car,
  Disc3,
  Gauge,
  GitFork,
  Headphones,
  Lock,
  Mic,
  Music,
  PlayCircle,
  QrCode,
  Radio,
  RotateCcw,
  Settings,
  ShieldCheck,
  Sliders,
  SlidersHorizontal,
  Sparkles,
  Spline,
  Star,
  Timer,
  Waves,
} from 'lucide-react';
import { TabId } from '../../types/dsp';
import { ScrewCorners } from '../HardwareControls';

interface HelpScreenProps {
  onNavigateTab: (tab: TabId) => void;
}

interface FeatureGuide {
  tab: TabId;
  name: string;
  accent: 'cyan' | 'amber' | 'purple' | 'emerald';
  icon: React.ComponentType<{ className?: string }>;
  controls: string;
  capabilities: string;
}

const GUIDE_GROUPS: Array<{
  title: string;
  subtitle: string;
  titleColor: string;
  items: FeatureGuide[];
}> = [
  {
    title: 'กลุ่มปรับแต่งเสียงหลัก',
    subtitle: 'ควบคุมระดับเสียง อีควอไลเซอร์ เอฟเฟกต์ ไดนามิกส์ เวทีเสียง และพรีเซ็ต',
    titleColor: 'text-cyan-300',
    items: [
      {
        tab: 'MIX',
        name: 'มิกเซอร์ 24 ช่อง (MIX)',
        accent: 'cyan',
        icon: SlidersHorizontal,
        controls: 'เฟดเดอร์แนวตั้ง 24 ช่อง (PREAMP, GRAPHIC, EQ 5–60, FINE, AUTO, EAR, PARAM, XOVER, LOW, MID, HIGH, BASS, SUBSONIC, SUB BASS, L/R VOL, MIC, MASTER, MAIN), ปุ่ม SET และปุ่มตั้งเวลาปิดเสียง',
        capabilities: 'รวมปุ่มคุมทุกโมดูลไว้ในหน้าเดียว เปิด/ปิดแยกช่องได้ทันที ซิงก์ค่าจริงกับหน้า FX, XOV, SPA และเปิดหน้าต่างจูนตามหู (EAR) พร้อมช่อง MIC/MASTER/MAIN ที่ตรึงไว้ด้านขวาบนจอกว้าง',
      },
      {
        tab: 'EQ',
        name: 'กราฟิกอีควอไลเซอร์ (EQ)',
        accent: 'cyan',
        icon: AudioLines,
        controls: 'เลือกโหมด 5 / 10 / 15 / 30 / 35 / 45 / 60 แบนด์, ปุ่ม LINK L/R, ปุ่ม SWEEP และแถบสไลด์แนวตั้ง',
        capabilities: 'ปรับลดหรือบูสต์ความถี่แยกละเอียดได้สูงสุด 60 แบนด์ต่อข้าง แยกปรับซ้าย-ขวาอิสระเมื่อปิด LINK L/R และไล่เช็กย่านความถี่ที่มีปัญหาหรือเสียงก้องได้ด้วย SWEEP',
      },
      {
        tab: 'PAR',
        name: 'พาราเมตริก EQ (PAR)',
        accent: 'cyan',
        icon: Spline,
        controls: 'กราฟโต้ตอบแบบลากจุดได้, ปุ่มเพิ่ม/ลดจุดสูงสุด 8 จุด, เลือกชนิดฟิลเตอร์ และปุ่มหมุน FREQ / GAIN / Q',
        capabilities: 'ตัดหรือเน้นความถี่เฉพาะจุดอย่างแม่นยำ รองรับ PEAK, LO SHELF, HI SHELF, LPF, HPF, NOTCH และ BANDPASS เหมาะสำหรับเก็บเสียงฮัมหรือแต่งโทนเสียงตามลำโพง',
      },
      {
        tab: 'FX',
        name: 'เบสและเอฟเฟกต์โทนเสียง (FX)',
        accent: 'cyan',
        icon: Star,
        controls: 'ปุ่มหมุน Sub Bass (<55 Hz), Bass Punch (90 Hz), Bass Boost, Contour, Loudness+, Tone และ Vocal',
        capabilities: 'เติมน้ำหนักเบสลึกและแรงปะทะ ปรับความอิ่มของเสียงเมื่อเปิดเบา (Loudness+) ไล่โทนเสียงนุ่มอุ่นไปจนถึงสว่างใส และดันเสียงร้องให้คมชัดโดดเด่นขึ้น',
      },
      {
        tab: 'DYN',
        name: 'ไดนามิกส์และกันเสียงแตก (DYN)',
        accent: 'cyan',
        icon: Activity,
        controls: 'Noise Gate, Multiband Compressor 3 ย่าน (Low / Mid / High) และ Brickwall Limiter',
        capabilities: 'ตัดเสียงซ่าช่วงเงียบ ควบคุมความดังของย่านทุ้ม กลาง แหลมแยกกันให้เสียงแน่นสม่ำเสมอ และกันสัญญาณเกินขีดจำกัดจนลำโพงเสียงแตก',
      },
      {
        tab: 'SPA',
        name: 'เวทีเสียง 3 มิติ (SPA)',
        accent: 'purple',
        icon: Radio,
        controls: 'ปุ่มหมุน 3D SURROUND, BALANCE, แผ่นลากตำแหน่ง STEREO IMAGE, L/R VOL และปุ่ม TEST L / TEST R',
        capabilities: 'ขยายมิติเสียงรอบตัวสำหรับหูฟังหรือลำโพงสเตอริโอ ย้ายจุดโฟกัสเสียงซ้าย-ขวา/ใกล้-ไกลแบบเรียลไทม์ และกดทดสอบเสียงแยกข้างซ้ายหรือขวาได้ทันที',
      },
      {
        tab: 'XOV',
        name: 'ครอสโอเวอร์กรองความถี่ (XOV)',
        accent: 'cyan',
        icon: Waves,
        controls: 'กราฟตัดความถี่, ปุ่มหมุน SUBSONIC (24 dB/oct), HIGH PASS, LOW PASS, ปุ่มเลือกความชัน 12/24/36 dB และ XOVER SEND',
        capabilities: 'ตัดความถี่ต่ำเกินกำลังดอกลำโพง (Subsonic) แบ่งย่านความถี่ซับและกลางแหลม พร้อมปรับความแรงการส่งสัญญาณเข้าชุดกรองได้ละเอียด',
      },
      {
        tab: 'CON',
        name: 'คอนโซลปรับเร็ว (CON)',
        accent: 'cyan',
        icon: Sliders,
        controls: 'เฟดเดอร์ชุดหลักเรียงเลขช่องและช่อง MAIN',
        capabilities: 'ปรับระดับความแรงของโมดูลหลักทั้งหมดอย่างรวดเร็วในมุมมองกระชับ เหมาะสำหรับจูนสดหน้างานหรือสลับบาลานซ์เสียงระหว่างเล่นเพลง',
      },
      {
        tab: 'PRE',
        name: 'คลังพรีเซ็ต (PRE)',
        accent: 'cyan',
        icon: Bookmark,
        controls: 'พรีเซ็ตมาตรฐาน 15 แนว, ช่องบันทึกด่วน S1–S4, ปุ่มสลับเทียบเสียง A/B และปุ่มบันทึกพรีเซ็ตใหม่',
        capabilities: 'เรียกใช้ค่าเสียงสำเร็จรูป เช่น ลูกทุ่ง, หมอลำ, สามช่า, เบสแน่น, บลูทูธ และหูฟัง เปรียบเทียบเสียงก่อน-หลังได้ทันที และบันทึกสูตรเสียงส่วนตัวเก็บไว้ใช้ต่อ',
      },
    ],
  },
  {
    title: 'กลุ่มเพลง ความบันเทิง และรถยนต์',
    subtitle: 'เครื่องเล่นไฟล์เสียง ร้องคาราโอเกะ ดีเจ โหมดปาร์ตี้ และตั้งค่าดีเลย์ลำโพงรถยนต์',
    titleColor: 'text-amber-300',
    items: [
      {
        tab: 'SONG',
        name: 'เครื่องเล่นเพลงและแหล่งเสียง (SONG)',
        accent: 'amber',
        icon: Music,
        controls: 'เพลย์ลิสต์เพลงเดโม, ปุ่มเลือกไฟล์เสียง, เล่น/หยุด/ข้ามเพลง และแถบเวลา',
        capabilities: 'เปิดเพลงเดโมในตัวหรืออัปโหลดไฟล์เพลงจากเครื่อง (MP3, WAV, FLAC, M4A, AAC, OGG ฯลฯ) เพื่อฟังผลลัพธ์จากการปรับแต่ง DSP ได้แบบสดทันที',
      },
      {
        tab: 'KTV',
        name: 'คาราโอเกะและไมโครโฟน (KTV)',
        accent: 'amber',
        icon: Mic,
        controls: 'ปุ่มเปิดไมค์จริง, ปรับระดับไมค์, Echo, Reverb, Low Cut และระบบกันไมค์หอน',
        capabilities: 'รับเสียงจากไมโครโฟนจริงผ่านอุปกรณ์ ใส่เอฟเฟกต์เสียงก้องสำหรับร้องเพลงหรือพูดประกาศ ตัดเสียงทุ้มพร่า และช่วยลดอาการไมค์หอนอัตโนมัติ',
      },
      {
        tab: 'DJ',
        name: 'เครื่องเล่นดีเจคู่ (DJ)',
        accent: 'amber',
        icon: Disc3,
        controls: 'เด็คเล่นคู่ A / B, แผ่นเฟดสลับเพลง และแผ่นกดเสียงเอฟเฟกต์ 8 แผ่น',
        capabilities: 'โหลดและเล่นเพลงคู่สลับกันได้ต่อเนื่อง ควบคุมจังหวะการผสมเสียง และกดแผ่นเสียงประกอบจังหวะเพื่อสร้างสีสันระหว่างเปิดเพลง',
      },
      {
        tab: 'PARTY',
        name: 'โหมดปาร์ตี้ (PARTY)',
        accent: 'amber',
        icon: Sparkles,
        controls: 'ปุ่มตัดเบส/กลาง/แหลม (Kill), DJ Filter, โหมดเสียง 8D และไฟแฟลชตามจังหวะเบส',
        capabilities: 'สร้างลูกเล่นเร้าใจแบบงานปาร์ตี้ กดตัดย่านเสียงเฉพาะจังหวะ หมุนเสียง 8D รอบตัว และเปิดเอฟเฟกต์แสงกะพริบตามแรงเบสของเพลง',
      },
      {
        tab: 'CAR',
        name: 'ปรับเสียงในรถยนต์ (CAR)',
        accent: 'amber',
        icon: Car,
        controls: 'ปุ่มเลือกทรงห้องโดยสาร (เก๋ง, SUV, กระบะ, 5 ประตู, รถแห่) และปุ่มหมุน Time Alignment 5 ช่อง (FL, FR, RL, RR, SUB)',
        capabilities: 'ตั้งค่าหน่วงเวลาลำโพงแต่ละจุดพร้อมแปลงเป็นระยะทาง (เซนติเมตร) อัตโนมัติ เพื่อให้เสียงจากทุกลำโพงเดินทางถึงหูผู้ฟังพร้อมกันตรงเวทีกลาง',
      },
    ],
  },
  {
    title: 'กลุ่มเครื่องมือวัด แชร์ และตั้งค่าระบบ',
    subtitle: 'จูนห้อง วัดคลื่นเสียง ทดสอบลำโพง แชร์พรีเซ็ต และปรับแต่งการทำงานของแอป',
    titleColor: 'text-purple-300',
    items: [
      {
        tab: 'MIC',
        name: 'จูนเสียงห้องด้วยไมค์ (MIC)',
        accent: 'emerald',
        icon: Mic,
        controls: 'ปุ่มปล่อยสัญญาณ Pink Noise, ปุ่มรับเสียงไมค์ และระบบ Auto Tune',
        capabilities: 'วิเคราะห์การตอบสนองความถี่ของลำโพงและห้องจริงด้วยไมโครโฟน จากนั้นคำนวณกราฟชดเชยเสียงอัตโนมัติให้โทนเสียงสมดุลขึ้น',
      },
      {
        tab: 'RTA',
        name: 'เครื่องวิเคราะห์สเปกตรัม (RTA)',
        accent: 'cyan',
        icon: AudioWaveform,
        controls: 'จอแสดงกราฟคลื่นความถี่สดความละเอียดสูง',
        capabilities: 'ดูปริมาณพลังงานเสียงทุกย่านความถี่ตั้งแต่เบสลึกถึงแหลมใสแบบเรียลไทม์ เพื่อช่วยหาจุดเสียงโด่งหรือเสียงหายก่อนนำไปปรับ EQ',
      },
      {
        tab: 'VU',
        name: 'มาตรวัดเข็มอนาล็อก (VU)',
        accent: 'amber',
        icon: Gauge,
        controls: 'หน้าปัดเข็มระดับเสียงแยกซ้าย-ขวา (L / R)',
        capabilities: 'ติดตามความดังและแรงขับสัญญาณออกในสไตล์เครื่องเสียงอนาล็อก ช่วยสังเกตช่วงที่สัญญาณใกล้แดงหรือข้างซ้าย-ขวาไม่เท่ากัน',
      },
      {
        tab: 'SIG',
        name: 'กำเนิดสัญญาณทดสอบ (SIG)',
        accent: 'cyan',
        icon: GitFork,
        controls: 'ปุ่มสัญญาณทดสอบ L / R, Sine Wave, Pink Noise และเครื่องมือทดสอบเฟส',
        capabilities: 'เช็กสายลำโพงและช่องสัญญาณซ้าย-ขวาให้ถูกต้อง ทดสอบย่านความถี่ตอบสนอง และหาเสียงสั่นค้างของตู้ลำโพงหรือห้อง',
      },
      {
        tab: 'LINK',
        name: 'แชร์และนำเข้าพรีเซ็ต (LINK)',
        accent: 'purple',
        icon: QrCode,
        controls: 'ปุ่มเปิดแชร์, สร้างโค้ด/ลิงก์, แสดง QR Code, คัดลอกโค้ด และช่องนำเข้าพรีเซ็ต',
        capabilities: 'ส่งต่อค่าเสียงที่จูนเสร็จแล้วให้เพื่อนหรือย้ายข้ามอุปกรณ์ด้วยโค้ด ลิงก์ หรือ QR Code รวมถึงจัดการรายการพรีเซ็ตส่วนตัวที่บันทึกไว้',
      },
      {
        tab: 'ADV',
        name: 'ตั้งค่าขั้นสูงและติดตั้งแอป (ADV)',
        accent: 'purple',
        icon: Settings,
        controls: 'โหมดเครื่องเสียง (AUTO / ALL AUDIO / PER APP), ความหน่วง (FAST / MID / HI-RES), จำเสียงแยกช่องออก, กันเสียงแตก, การหมุนจอ, ปุ่มติดตั้งแอป และคืนค่าโรงงาน',
        capabilities: 'เลือกให้เสียงละเอียดสุดหรือตอบสนองไวเหมาะกับวิดีโอ/เกม จำค่าแยกตามลำโพง บลูทูธ และหูฟัง ติดตั้งใช้งานออฟไลน์ได้ทุก OS หรือรีเซ็ตล้างค่าทั้งหมดกลับค่าเริ่มต้น',
      },
    ],
  },
];

const ACCENT_CLASSES: Record<FeatureGuide['accent'], { heading: string; btn: string; icon: string }> = {
  cyan: {
    heading: 'text-cyan-300',
    btn: 'text-cyan-300 hover:text-cyan-200 border-cyan-500/35 hover:border-cyan-400/60',
    icon: 'text-cyan-300 bg-cyan-500/10 border-cyan-400/30',
  },
  amber: {
    heading: 'text-amber-300',
    btn: 'text-amber-300 hover:text-amber-200 border-amber-500/35 hover:border-amber-400/60',
    icon: 'text-amber-300 bg-amber-500/10 border-amber-400/30',
  },
  purple: {
    heading: 'text-purple-300',
    btn: 'text-purple-300 hover:text-purple-200 border-purple-500/35 hover:border-purple-400/60',
    icon: 'text-purple-300 bg-purple-500/10 border-purple-400/30',
  },
  emerald: {
    heading: 'text-emerald-300',
    btn: 'text-emerald-300 hover:text-emerald-200 border-emerald-500/35 hover:border-emerald-400/60',
    icon: 'text-emerald-300 bg-emerald-500/10 border-emerald-400/30',
  },
};

export function HelpScreen({ onNavigateTab }: HelpScreenProps) {
  return (
    <div className="flex flex-col h-full gap-2 p-2 min-h-0">
      {/* Header strip */}
      <div className="flex items-center justify-between gap-2 shrink-0 px-1">
        <div className="font-display font-bold text-xs sm:text-sm text-cyan-300 whitespace-nowrap truncate">
          EQ Master 3.6 · คู่มือการใช้งาน
        </div>
        <div className="hw-btn rounded-lg px-2.5 sm:px-5 h-8 sm:h-9 flex items-center text-[11px] sm:text-xs font-bold text-emerald-200 border-emerald-500/40 whitespace-nowrap shrink-0">
          <span className="sm:hidden">✓ ครบ 20 โมดูล</span>
          <span className="hidden sm:inline">✓ พร้อมใช้งานครบ 20 โมดูล</span>
        </div>
      </div>

      {/* Scrollable Guide */}
      <div className="hw-panel-deep rounded-xl flex-1 min-h-0 overflow-y-auto hw-scroll p-4 sm:p-6">
        <div className="max-w-6xl mx-auto flex flex-col gap-6">
          {/* Intro */}
          <div className="border-b border-[#1e2733] pb-4">
            <h1 className="text-xl sm:text-2xl font-bold text-amber-400">
              วิธีการใช้งานและหน้าที่ของแต่ละเครื่องมือ
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-1.5 leading-relaxed">
              สรุปขั้นตอนการเริ่มใช้งาน ปุ่มควบคุมหลัก และความสามารถของทุกหน้าในคอนโซล EQ Master PRO เพื่อให้รู้ว่าควรใช้เมนูไหนและปรับอะไรได้บ้าง
            </p>
          </div>

          {/* Quick Start (3 Steps) */}
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <PlayCircle className="w-4 h-4 text-emerald-400 shrink-0" />
              <h2 className="text-sm sm:text-base font-bold text-emerald-300">
                เริ่มต้นใช้งานใน 3 ขั้นตอน
              </h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="hw-panel relative rounded-xl p-4 space-y-1.5">
                <ScrewCorners />
                <div className="font-display text-xs font-bold text-cyan-300 tracking-wide">
                  ขั้นที่ 1 · เปิดระบบประมวลผล
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  กดปุ่ม <strong className="text-slate-100">DSP OFF</strong> มุมขวาบนให้เป็น{' '}
                  <strong className="text-emerald-300">DSP ON</strong> เพื่อให้เสียงผ่านวงจร EQ, FX, DYN และ XOV เต็มรูปแบบ (กด <strong className="text-slate-100">SUPER DSP</strong> เมื่อต้องการเพิ่มแรงประมวลผล)
                </p>
              </div>
              <div className="hw-panel relative rounded-xl p-4 space-y-1.5">
                <ScrewCorners />
                <div className="font-display text-xs font-bold text-amber-300 tracking-wide">
                  ขั้นที่ 2 · เปิดเพลงหรือแหล่งเสียง
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  เข้าไปที่หน้า <strong className="text-slate-100">SONG</strong> เพื่อเล่นเพลงเดโมหรือเลือกไฟล์เพลงจากเครื่อง หรือเปิดไมค์ในหน้า{' '}
                  <strong className="text-slate-100">KTV / MIC</strong> และสัญญาณทดสอบในหน้า{' '}
                  <strong className="text-slate-100">SIG</strong>
                </p>
              </div>
              <div className="hw-panel relative rounded-xl p-4 space-y-1.5">
                <ScrewCorners />
                <div className="font-display text-xs font-bold text-purple-300 tracking-wide">
                  ขั้นที่ 3 · ปรับแต่งและบันทึกสูตรเสียง
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  ปรับเฟดเดอร์หรือกราฟตามชอบ หากต้องการเก็บค่าไว้ให้ไปที่หน้า{' '}
                  <strong className="text-slate-100">PRE</strong> (ช่องบันทึก S1–S4) หรือแชร์โค้ด/QR ในหน้า{' '}
                  <strong className="text-slate-100">LINK</strong> ระบบบันทึกค่าล่าสุดลงเครื่องให้อัตโนมัติ
                </p>
              </div>
            </div>
          </section>

          {/* Essential Controls & Tips */}
          <section className="space-y-3">
            <h2 className="text-sm sm:text-base font-bold text-slate-100">
              เครื่องมือควบคุมหลักที่ใช้ได้ทุกหน้า
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <div className="hw-panel rounded-xl p-3.5 flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-cyan-500/10 border border-cyan-400/30 flex items-center justify-center shrink-0">
                  <RotateCcw className="w-4 h-4 text-cyan-300" />
                </div>
                <div className="space-y-0.5">
                  <div className="text-xs font-bold text-slate-100">แตะสองครั้งเพื่อรีเซ็ต</div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    ดับเบิลคลิกที่ปุ่มหมุนหรือเฟดเดอร์ใดก็ได้ เพื่อดีดกลับค่ากลางมาตรฐานทันที
                  </p>
                </div>
              </div>
              <div className="hw-panel rounded-xl p-3.5 flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-400/30 flex items-center justify-center shrink-0">
                  <Lock className="w-4 h-4 text-amber-300" />
                </div>
                <div className="space-y-0.5">
                  <div className="text-xs font-bold text-slate-100">ล็อกปุ่มปรับ</div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    กดไอคอนแม่กุญแจในหน้า MIX เพื่อล็อกเฟดเดอร์และปุ่มหมุน กันมือไปแตะโดนระหว่างใช้งาน
                  </p>
                </div>
              </div>
              <div className="hw-panel rounded-xl p-3.5 flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-purple-500/10 border border-purple-400/30 flex items-center justify-center shrink-0">
                  <Timer className="w-4 h-4 text-purple-300" />
                </div>
                <div className="space-y-0.5">
                  <div className="text-xs font-bold text-slate-100">ตั้งเวลาปิดเสียง</div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    กดปุ่มนาฬิกาในหน้า MIX เลือกปิดอัตโนมัติได้ 15 / 30 / 60 นาที หรือปิดตัวจับเวลา
                  </p>
                </div>
              </div>
              <div className="hw-panel rounded-xl p-3.5 flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-400/30 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-4 h-4 text-emerald-300" />
                </div>
                <div className="space-y-0.5">
                  <div className="text-xs font-bold text-slate-100">กันเสียงแตกและหูฟัง</div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    เปิด <strong className="text-slate-100">กันเสียงแตก</strong> ในหน้า ADV และ{' '}
                    <strong className="text-slate-100">HEAD / LIMITER</strong> ในหน้า MIX เมื่อบูสต์เบสหรือ EQ สูง
                  </p>
                </div>
              </div>
            </div>
            <div className="hw-panel rounded-xl px-4 py-3 flex items-start gap-3 border-cyan-500/20">
              <Headphones className="w-4 h-4 text-cyan-300 shrink-0 mt-0.5" />
              <p className="text-xs text-slate-300 leading-relaxed">
                <strong className="text-slate-100">รองรับทุกอุปกรณ์และใช้งานออฟไลน์ได้:</strong> สามารถติดตั้งแอปผ่านปุ่มติดตั้งในหน้า ADV เพื่อเปิดใช้เต็มจอบน Windows, macOS, Linux, ChromeOS, Android และ iOS/iPadOS โดยแนะนำมุมมองแนวนอนสำหรับปรับเฟดเดอร์และกราฟ EQ ได้ถนัดที่สุด
              </p>
            </div>
          </section>

          {/* Detailed Module Guides by Group */}
          {GUIDE_GROUPS.map((group) => (
            <section key={group.title} className="space-y-3 pt-2 border-t border-[#1e2733]">
              <div>
                <h2 className={`text-sm sm:text-base font-bold ${group.titleColor}`}>
                  {group.title}
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">{group.subtitle}</p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const style = ACCENT_CLASSES[item.accent];
                  return (
                    <article
                      key={item.tab}
                      className="hw-panel rounded-xl p-4 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div
                              className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${style.icon}`}
                            >
                              <Icon className="w-4 h-4" />
                            </div>
                            <h3 className={`text-sm font-bold leading-snug ${style.heading}`}>
                              {item.name}
                            </h3>
                          </div>
                        </div>
                        <div className="space-y-1.5 text-xs leading-relaxed">
                          <div>
                            <span className="font-bold text-slate-200">ใช้เครื่องมืออะไร: </span>
                            <span className="text-slate-300">{item.controls}</span>
                          </div>
                          <div>
                            <span className="font-bold text-slate-200">ทำอะไรได้บ้าง: </span>
                            <span className="text-slate-300">{item.capabilities}</span>
                          </div>
                        </div>
                      </div>
                      <div className="pt-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() => onNavigateTab(item.tab)}
                          className={`hw-btn rounded-lg px-3.5 h-8 text-xs font-display font-bold border cursor-pointer whitespace-nowrap ${style.btn}`}
                        >
                          เปิดหน้า {item.tab} ▸
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
