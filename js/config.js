export const FIREBASE_DB_URL = "https://eng-quest-365-default-rtdb.asia-southeast1.firebasedatabase.app/";

export const STORAGE_KEY = "engquest365_progress_v1";
export const SETTINGS_KEY = "engquest365_settings_v1";
export const SESSION_KEY = "engquest365_active_session_v1";
export const SESSION_META_KEY = "engquest365_session_meta_v1";
export const SYNC_CODE_KEY = "engquest365_sync_code_v1";
export const WELCOME_KEY = "engquest365_welcome_dismissed_v1";

export const SPEED_OPTIONS = [0.75, 0.9, 1.0, 1.15];
export const FREEZE_COST = 50;
export const MAX_FREEZES = 5;
export const SRS_INTERVALS = { 1: 1, 2: 3, 3: 7, 4: 30 };

export const THEMES = [
  { id: "mint", name: "🌿 Mint Fresh", desc: "เขียวคลีน สบายตา (ฟรี)", cost: 0, swatch: "#10b981" },
  { id: "ocean", name: "🌊 Ocean Calm", desc: "ฟ้าสะอาด ช่วยผ่อนคลาย", cost: 60, swatch: "#0ea5e9" },
  { id: "sunset", name: "🌅 Sunset Warm", desc: "ส้มอุ่น เพิ่มพลังการฝึก", cost: 80, swatch: "#f97316" },
  { id: "dark", name: "🌙 Dark Focus", desc: "โหมดมืด ถนอมสายตาตอนกลางคืน", cost: 100, swatch: "#17231e" },
];

export const DEFAULT_REWARDS = [
  { id: "rw-default-1", title: "พักดูหนังหรือซีรีส์ 1 ตอน", cost: 60 },
  { id: "rw-default-2", title: "ซื้อของที่อยากได้ให้ตัวเอง 1 ชิ้น", cost: 200 },
];

export const THAI_MONTHS = [
  "มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน",
  "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"
];

export const LEVEL_PLANS = {
  A1: {
    label: "🌱 Lv.1 เริ่มต้น",
    desc: "ปูโครงสร้างประโยค + เก็บศัพท์ตัวแม่ที่ใช้ทุกวัน (เหมาะกับมือใหม่)",
    missions: [
      { key: "foundation", icon: "🧱", title: "ปูพื้นฐาน 1 บท", sub: "ซ้อมสูตรลัด + ฟังปิดซับ + นึกพูดจากไทย", action: "nextFoundation" },
      { key: "vocab", icon: "🗂️", title: "เก็บศัพท์จำเป็น 1 ชุด (5 คำ)", sub: "จำยกก้อน + ฝึกดึงคำจากความจำ", action: "nextVocab" },
      { key: "vocabGame", icon: "🎮", title: "เล่นเกมทายศัพท์ 1 รอบ", sub: "ทวนความจำผ่านเสียงให้ตอบได้ใน 2 วิ", action: "vocabGameEar" },
    ],
  },
  A2: {
    label: "🌿 Lv.2 สื่อสาร",
    desc: "ปลดล็อกอาการนึกไม่ออก + ฝึกฟังทันและโต้ตอบในชีวิตประจำวัน & งาน",
    missions: [
      { key: "foundation", icon: "🧱", title: "ฝึกนึกโครงสร้างประโยค 1 บท", sub: "เน้นพูดโต้ตอบโดยไม่ดูประโยคอังกฤษก่อน", action: "nextFoundation" },
      { key: "vocabGame", icon: "🎯", title: "เกมทายศัพท์ (เห็นไทย→นึกอังกฤษ)", sub: "ดึงศัพท์จากหัวมาพูด/พิมพ์ให้คล่อง", action: "vocabGameRecall" },
      { key: "arena", icon: "💬", title: "สนามฝึกจริง 1 ด่าน (ชีวิต & งาน)", sub: "ประยุกต์ใช้ในสถานการณ์สื่อสารจริง", action: "arenaLife" },
    ],
  },
  B1: {
    label: "🌳 Lv.3 ลุยจริง",
    desc: "เก็บศัพท์ระดับกลาง + ฝึกฟังข่าวและสำนวนธรรมชาติจากหนัง/เพลง",
    missions: [
      { key: "vocab", icon: "🗂️", title: "เพิ่มคลังศัพท์จำเป็น หรือ ทายศัพท์ 1 รอบ", sub: "ขยายคลังคำเชื่อมและคำทำงาน", action: "nextVocab" },
      { key: "arena", icon: "📰", title: "สนามฝึกจริง 1 ด่าน (ข่าว / หนัง & เพลง)", sub: "ฝึกฟังสปีดจริงและออกเสียงทั้งประโยค", action: "arenaMediaOrDaily" },
      { key: "vocabGame", icon: "🔄", title: "ซ้อมคำที่ยังไม่แม่น 1 รอบ", sub: "ปิดจุดอ่อนคำศัพท์ที่เคยสะดุด", action: "vocabGameWeak" },
    ],
  },
};
