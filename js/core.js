import {
  FIREBASE_DB_URL, STORAGE_KEY, SETTINGS_KEY, SESSION_KEY, SESSION_META_KEY,
  SYNC_CODE_KEY, WELCOME_KEY, SPEED_OPTIONS, SRS_INTERVALS, DEFAULT_REWARDS, THAI_MONTHS
} from "./config.js";

export const dom = {
  appEl: document.getElementById("app"),
  btnHome: document.getElementById("btnHome"),
  btnInstall: document.getElementById("btnInstall"),
  btnShare: document.getElementById("btnShare"),
  btnSync: document.getElementById("btnSync"),
  btnShop: document.getElementById("btnShop"),
  btnSpeed: document.getElementById("btnSpeed"),
  btnFocus: document.getElementById("btnFocus"),
  audioPanel: document.getElementById("audioPanel"),
  btnCloseAudioPanel: document.getElementById("btnCloseAudioPanel"),
  volumeSlider: document.getElementById("volumeSlider"),
  volumeLabel: document.getElementById("volumeLabel"),
};

export function escapeHtml(str) {
  return String(str ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export function escapeRegex(str) {
  return String(str ?? "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function formatThaiStress(str) {
  return escapeHtml(str).replace(/\*([^*]+)\*/g, "<strong>$1</strong>");
}

export function showToast(msg) {
  const old = document.getElementById("eqToast");
  if (old) old.remove();
  const el = document.createElement("div");
  el.id = "eqToast";
  el.className = "toast-banner";
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => { if (el.parentNode) el.remove(); }, 2600);
}

export function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function normalizeToken(word) {
  return String(word || "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function evaluateSpeech(targetSentence, spokenText) {
  const targetRaw = targetSentence.split(/\s+/).filter(Boolean);
  const spokenCounts = {};
  spokenText.split(/\s+/).map(normalizeToken).filter(Boolean).forEach((w) => {
    spokenCounts[w] = (spokenCounts[w] || 0) + 1;
  });
  let hits = 0;
  const statuses = targetRaw.map((raw) => {
    const norm = normalizeToken(raw);
    if (spokenCounts[norm] > 0) {
      spokenCounts[norm]--;
      hits++;
      return { raw, hit: true };
    }
    return { raw, hit: false };
  });
  const accuracy = targetRaw.length ? Math.round((hits / targetRaw.length) * 100) : 0;
  return { accuracy, statuses };
}

export function replaceBlankInSentence(sentence, blankWord, replacementHtml) {
  const escaped = escapeRegex(blankWord);
  const r1 = new RegExp(`\\b${escaped}\\b`, "i");
  if (r1.test(sentence)) return sentence.replace(r1, replacementHtml);
  const r2 = new RegExp(escaped, "i");
  if (r2.test(sentence)) return sentence.replace(r2, replacementHtml);
  return `${escapeHtml(sentence)} (${replacementHtml})`;
}

export function getLocalDateKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function addDaysToKey(dateKey, days) {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return getLocalDateKey(dt);
}

export function formatThaiDate(dateKey) {
  if (!dateKey || !dateKey.includes("-")) return "";
  const [y, m, d] = dateKey.split("-").map(Number);
  return `${d} ${THAI_MONTHS[m - 1]} ${y + 543}`;
}

export function isRecentDate(dateStr, maxDays = 3) {
  if (!dateStr || !dateStr.includes("-")) return false;
  const [y, m, d] = dateStr.split("-").map(Number);
  const now = new Date();
  const diff = (new Date(now.getFullYear(), now.getMonth(), now.getDate()) - new Date(y, m - 1, d)) / 86400000;
  return diff >= 0 && diff <= maxDays;
}

export function calculateStreak(history, frozenDates = []) {
  const frozenSet = new Set(frozenDates);
  const now = new Date();
  const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const isCovered = (k) => (history[k] || 0) > 0 || frozenSet.has(k);
  if (!isCovered(getLocalDateKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  while (isCovered(getLocalDateKey(cursor))) {
    if ((history[getLocalDateKey(cursor)] || 0) > 0) streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function applyTheme(themeId) {
  if (themeId === "mint") document.body.removeAttribute("data-theme");
  else document.body.setAttribute("data-theme", themeId);
}

export function normalizeProgress(p = {}) {
  return {
    points: p.points || 0,
    history: p.history || {},
    completedLessons: p.completedLessons || {},
    dailyLogs: p.dailyLogs || {},
    streakFreezes: p.streakFreezes || 0,
    frozenDates: Array.isArray(p.frozenDates) ? p.frozenDates : [],
    unlockedThemes: Array.isArray(p.unlockedThemes) && p.unlockedThemes.length ? p.unlockedThemes : ["mint"],
    activeTheme: p.activeTheme || "mint",
    customRewards: Array.isArray(p.customRewards) ? p.customRewards : [...DEFAULT_REWARDS],
    redeemHistory: Array.isArray(p.redeemHistory) ? p.redeemHistory : [],
    srsItems: p.srsItems && typeof p.srsItems === "object" ? p.srsItems : {},
    // V2 New fields
    userLevel: ["A1", "A2", "B1"].includes(p.userLevel) ? p.userLevel : "A2",
    completedFoundations: p.completedFoundations && typeof p.completedFoundations === "object" ? p.completedFoundations : {},
    completedVocabSets: p.completedVocabSets && typeof p.completedVocabSets === "object" ? p.completedVocabSets : {},
    masteredWords: p.masteredWords && typeof p.masteredWords === "object" ? p.masteredWords : {},
    dailyMissions: p.dailyMissions && typeof p.dailyMissions === "object" ? p.dailyMissions : {},
    updatedAt: typeof p.updatedAt === "number" ? p.updatedAt : 0,
  };
}

function loadProgress() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return normalizeProgress(JSON.parse(raw));
  } catch (_) {}
  return normalizeProgress();
}

function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      return {
        speechRate: SPEED_OPTIONS.includes(p.speechRate) ? p.speechRate : 1.0,
        focusVolume: typeof p.focusVolume === "number" ? p.focusVolume : 30,
      };
    }
  } catch (_) {}
  return { speechRate: 1.0, focusVolume: 30 };
}

function loadSavedSession() {
  try { return JSON.parse(localStorage.getItem(SESSION_KEY) || "null"); } catch (_) { return null; }
}

const initNow = new Date();
const savedSettings = loadSettings();

export const state = {
  lessons: [],
  dailyLessons: [],
  dailyUpdatedAt: "",
  packLessons: [],
  packsUpdatedAt: "",
  foundations: [],
  vocabSets: [],

  stage: "home",
  calendarOpen: false, // พับปฏิทินไว้ก่อนตามต้องการ
  activeCategory: "all",
  welcomeDismissed: localStorage.getItem(WELCOME_KEY) === "1",

  progress: loadProgress(),
  savedSession: loadSavedSession(),
  speechRate: savedSettings.speechRate,
  focusVolume: savedSettings.focusVolume,
  focusMode: "off",
  preferredVoice: null,

  syncCode: (localStorage.getItem(SYNC_CODE_KEY) || "").trim(),
  syncStatus: "idle",
  lastSyncAt: 0,
  syncError: "",
  syncNotice: null,

  calendarYear: initNow.getFullYear(),
  calendarMonth: initNow.getMonth(),
  selectedDateKey: getLocalDateKey(initNow),
  autoFreezeNotice: "",
  shopNotice: null,

  // Active Arena Lesson
  lesson: null,
  expandedDictIdx: {},
  audioSourceStatus: {},
  listenIdx: 0,
  listenAnswered: false,
  listenFirstTryClean: true,
  listenScore: 0,
  speakIdx: 0,
  speakPassed: false,
  speakAccuracyList: [],
  lastTranscript: "",
  lastAccuracy: null,
  lastWordStatuses: null,
  lastSavedToSRS: false,
  isRecording: false,
  useFallback: false,
  fallbackPool: [],
  fallbackSelected: [],

  // Active SRS
  srsQueue: [],
  srsIdx: 0,
  srsAnswered: false,
  srsFirstTryClean: true,
  srsPassedCount: 0,
  srsPointsEarned: 0,
  srsPromotedCount: 0,

  // Active Foundation & Vocab states (managed by their own modules)
  foundation: null,
  vocab: null,
  vocabGame: null,

  // Summary
  summaryData: null,
};

// --- View Router ---
const views = {};
export function registerViews(map) {
  Object.assign(views, map);
}

export function render() {
  syncTopbarUI();
  const fn = views[state.stage] || views.home;
  if (fn) fn();
}

export function navigate(stage) {
  stopAudioAndMic();
  state.stage = stage;
  render();
  window.scrollTo({ top: 0, behavior: "instant" });
}

// --- Data Lookups ---
export function getLessonCategory(l) {
  if (l.category) return l.category;
  return l.isDaily ? "daily" : "root";
}
export function getAllArenaLessons() {
  return [...state.dailyLessons, ...state.packLessons, ...state.lessons];
}
export function findArenaLessonById(id) {
  return getAllArenaLessons().find((l) => l.id === id);
}
export function getAllVocabWords() {
  const seen = new Set();
  const out = [];
  state.vocabSets.forEach((set) => {
    (set.words || []).forEach((w) => {
      const key = w.word.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        out.push({ ...w, level: set.level, setId: set.id, setTitle: set.titleTh });
      }
    });
  });
  return out;
}

// --- Progress & Mission Helpers ---
export function saveProgress(data = state.progress, options = {}) {
  if (!options.keepTimestamp) data.updatedAt = Date.now();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  if (!options.skipCloudPush) scheduleCloudPush();
}

export function saveSettings() {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify({ speechRate: state.speechRate, focusVolume: state.focusVolume }));
}

export function markDailyMission(missionKey) {
  const today = getLocalDateKey();
  if (!state.progress.dailyMissions[today]) state.progress.dailyMissions[today] = {};
  state.progress.dailyMissions[today][missionKey] = true;
}

export function recordActivityCompletion({
  id, root, rootMeaning, icon, listenScore, listenTotal, avgSpeak, basePoints = 20, missionKey, isArena = false
}) {
  const now = new Date();
  const todayKey = getLocalDateKey(now);
  const prevCount = state.progress.history[todayKey] || 0;
  state.progress.history[todayKey] = prevCount + 1;

  let earned = basePoints;
  if (listenTotal > 0 && listenScore === listenTotal) earned += 5;
  if (avgSpeak >= 90) earned += 10;
  if (prevCount === 0) earned += 10;

  state.progress.points += earned;
  if (missionKey) markDailyMission(missionKey);

  if (isArena && id) {
    const existing = state.progress.completedLessons[id] || { count: 0, bestSpeak: 0 };
    state.progress.completedLessons[id] = {
      count: existing.count + 1,
      bestSpeak: Math.max(existing.bestSpeak, avgSpeak || 0),
    };
  }

  if (!state.progress.dailyLogs[todayKey]) state.progress.dailyLogs[todayKey] = [];
  const timeStr = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  state.progress.dailyLogs[todayKey].push({
    lessonId: id || "",
    root,
    rootMeaning: rootMeaning || "",
    icon: icon || "📘",
    time: timeStr,
    listenScore: listenScore ?? 0,
    listenTotal: listenTotal ?? 0,
    avgSpeak: avgSpeak ?? 100,
    points: earned,
  });

  state.calendarYear = now.getFullYear();
  state.calendarMonth = now.getMonth();
  state.selectedDateKey = todayKey;

  clearSavedSession({ skipCloudPush: true });
  saveProgress(state.progress);
  syncTopbarUI();
  return earned;
}

// --- Session Save/Clear ---
export function saveCurrentSession(options = {}) {
  const nowTs = Date.now();
  if (["family", "listen", "speak"].includes(state.stage) && state.lesson) {
    const payload = {
      kind: "lesson", lessonId: state.lesson.id, root: state.lesson.root, icon: state.lesson.icon,
      stage: state.stage, listenIdx: state.listenIdx, listenAnswered: state.listenAnswered,
      listenFirstTryClean: state.listenFirstTryClean, listenScore: state.listenScore,
      speakIdx: state.speakIdx, speakPassed: state.speakPassed, speakAccuracyList: state.speakAccuracyList,
      lastAccuracy: state.lastAccuracy, lastTranscript: state.lastTranscript, lastWordStatuses: state.lastWordStatuses,
      savedAt: nowTs,
    };
    localStorage.setItem(SESSION_KEY, JSON.stringify(payload));
    localStorage.setItem(SESSION_META_KEY, String(nowTs));
    state.savedSession = payload;
    if (!options.skipCloudPush) scheduleCloudPush();
  } else if (state.stage === "srs" && state.srsQueue.length) {
    const payload = {
      kind: "srs", srsQueue: state.srsQueue, srsIdx: state.srsIdx, srsAnswered: state.srsAnswered,
      srsFirstTryClean: state.srsFirstTryClean, srsPassedCount: state.srsPassedCount,
      srsPointsEarned: state.srsPointsEarned, srsPromotedCount: state.srsPromotedCount, savedAt: nowTs,
    };
    localStorage.setItem(SESSION_KEY, JSON.stringify(payload));
    localStorage.setItem(SESSION_META_KEY, String(nowTs));
    state.savedSession = payload;
    if (!options.skipCloudPush) scheduleCloudPush();
  }
}

export function clearSavedSession(options = {}) {
  localStorage.removeItem(SESSION_KEY);
  if (!options.keepTimestamp) localStorage.setItem(SESSION_META_KEY, String(Date.now()));
  state.savedSession = null;
  if (!options.skipCloudPush) scheduleCloudPush();
}

export function goHomePreservingProgress() {
  saveCurrentSession();
  navigate("home");
}

// --- SRS Helpers ---
export function recordMistakeToSRS({ type, lessonId, root, idx, task }) {
  const key = `${type}:${lessonId}:${idx}`;
  const todayKey = getLocalDateKey();
  const prev = state.progress.srsItems[key];
  state.progress.srsItems[key] = {
    key, type, lessonId, root,
    sentence: task.sentence, thai: task.thai, pronounceTip: task.pronounceTip || "",
    blankWord: task.blankWord || "", options: Array.isArray(task.options) ? [...task.options] : [],
    box: 1, nextReviewDate: addDaysToKey(todayKey, SRS_INTERVALS[1]),
    mistakes: (prev?.mistakes || 0) + 1, lastReviewed: todayKey,
  };
  saveProgress(state.progress);
}

export function getSRSStats() {
  const todayKey = getLocalDateKey();
  const items = Object.values(state.progress.srsItems || {});
  const counts = { 1: 0, 2: 0, 3: 0, 4: 0 };
  const due = [], active = [];
  items.forEach((it) => {
    const b = Math.max(1, Math.min(4, it.box || 1));
    counts[b]++;
    if (it.nextReviewDate <= todayKey) due.push(it);
    if (b < 4) active.push(it);
  });
  due.sort((a, b) => a.box - b.box);
  active.sort((a, b) => a.box - b.box);
  return { total: items.length, counts, due, active };
}

export function updateSRSResult(itemKey, passedCleanly) {
  const item = state.progress.srsItems[itemKey];
  if (!item) return null;
  const todayKey = getLocalDateKey();
  const oldBox = item.box || 1;
  const newBox = passedCleanly ? Math.min(4, oldBox + 1) : 1;
  item.box = newBox;
  item.nextReviewDate = addDaysToKey(todayKey, SRS_INTERVALS[newBox]);
  item.lastReviewed = todayKey;
  if (passedCleanly) {
    state.srsPassedCount++;
    if (newBox > oldBox) state.srsPromotedCount++;
    state.srsPointsEarned += 5;
    state.progress.points += 5;
  }
  saveProgress(state.progress);
  syncTopbarUI();
  return { oldBox, newBox };
}

// --- Auto Streak Freeze ---
export function applyAutoStreakFreeze() {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const y = new Date(today); y.setDate(today.getDate() - 1);
  const db = new Date(today); db.setDate(today.getDate() - 2);
  const yKey = getLocalDateKey(y), dbKey = getLocalDateKey(db);
  const frozenSet = new Set(state.progress.frozenDates);
  const playedY = (state.progress.history[yKey] || 0) > 0;
  const coveredDB = (state.progress.history[dbKey] || 0) > 0 || frozenSet.has(dbKey);
  if (!playedY && !frozenSet.has(yKey) && coveredDB && state.progress.streakFreezes > 0) {
    state.progress.streakFreezes -= 1;
    state.progress.frozenDates.push(yKey);
    saveProgress(state.progress);
    state.autoFreezeNotice = `❄️ ใช้ Streak Freeze อัตโนมัติสำหรับวันที่ ${formatThaiDate(yKey)} แล้ว!`;
  }
}

// --- Audio, Focus Engine, Dictionary & Mic ---
export const dictCache = {};
const translateCache = {};
let currentNativeAudio = null;
let recognition = null;

export const focusAudio = {
  ctx: null, masterGain: null, activeNodes: [], mode: "off", volume: savedSettings.focusVolume / 100, micMuted: false,
  ensureContext() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") this.ctx.resume();
    return true;
  },
  stopSources() {
    this.activeNodes.forEach((n) => { try { if (n.stop) n.stop(); n.disconnect(); } catch (_) {} });
    this.activeNodes = [];
  },
  applyGain() {
    if (!this.ctx || !this.masterGain) return;
    const target = this.mode === "off" || this.micMuted ? 0 : this.volume * 0.45;
    this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
    this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
  },
  createNoiseBuffer(type) {
    const sr = this.ctx.sampleRate, len = sr * 4;
    const buf = this.ctx.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      if (type === "brown") {
        let last = 0;
        for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.2; }
      } else {
        let b0=0,b1=0,b2=0,b3=0,b4=0,b5=0,b6=0;
        for (let i = 0; i < len; i++) {
          const w = Math.random() * 2 - 1;
          b0 = 0.99886*b0 + w*0.0555179; b1 = 0.99332*b1 + w*0.0750759; b2 = 0.96900*b2 + w*0.1538520;
          b3 = 0.86650*b3 + w*0.3104856; b4 = 0.55000*b4 + w*0.5329522; b5 = -0.7616*b5 - w*0.0168980;
          d[i] = (b0+b1+b2+b3+b4+b5+b6+w*0.5362)*0.06; b6 = w*0.115926;
        }
      }
      for (let i = 0; i < 1024; i++) { const r = i / 1024; d[i] = d[i]*r + d[len-1024+i]*(1-r); }
    }
    return buf;
  },
  setMode(m) {
    this.mode = m; this.stopSources();
    if (m === "off") { this.applyGain(); return; }
    if (!this.ensureContext()) return;
    if (m === "alpha") {
      const oL = this.ctx.createOscillator(), oR = this.ctx.createOscillator(), mg = this.ctx.createChannelMerger(2), sg = this.ctx.createGain();
      oL.frequency.value = 200; oR.frequency.value = 210; sg.gain.value = 0.32;
      oL.connect(mg, 0, 0); oR.connect(mg, 0, 1); mg.connect(sg); sg.connect(this.masterGain);
      oL.start(); oR.start(); this.activeNodes = [oL, oR, mg, sg];
    } else {
      const src = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter();
      src.buffer = this.createNoiseBuffer(m); src.loop = true;
      f.type = "lowpass"; f.frequency.value = m === "brown" ? 420 : 1150;
      src.connect(f); f.connect(this.masterGain); src.start(); this.activeNodes = [src, f];
    }
    this.applyGain();
  },
  setVolumePercent(p) { this.volume = Math.max(0.05, Math.min(1, p / 100)); this.applyGain(); },
  setMicMuted(m) { this.micMuted = m; this.applyGain(); },
};

function pickBestVoice() {
  const voices = window.speechSynthesis ? window.speechSynthesis.getVoices() : [];
  const rules = [
    (v) => /Google US English/i.test(v.name),
    (v) => /Microsoft (Aria|Jenny|Guy|Ana).*Online/i.test(v.name),
    (v) => /Google UK English/i.test(v.name),
    (v) => v.lang === "en-US" && !v.localService,
    (v) => v.lang === "en-US",
    (v) => v.lang.startsWith("en"),
  ];
  for (const r of rules) { const f = voices.find(r); if (f) { state.preferredVoice = f; return; } }
}
if ("speechSynthesis" in window) { pickBestVoice(); window.speechSynthesis.onvoiceschanged = pickBestVoice; }

export function stopNativeAudioOnly() {
  if (currentNativeAudio) { try { currentNativeAudio.pause(); currentNativeAudio.currentTime = 0; } catch (_) {} currentNativeAudio = null; }
}

export function speakText(text, customRate = null) {
  if (!("speechSynthesis" in window)) return;
  stopNativeAudioOnly();
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "en-US";
  u.rate = customRate ?? state.speechRate;
  if (state.preferredVoice) u.voice = state.preferredVoice;
  window.speechSynthesis.speak(u);
}

export function stopAudioAndMic() {
  stopNativeAudioOnly();
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  if (recognition && state.isRecording) { try { recognition.stop(); } catch (_) {} }
  state.isRecording = false;
  focusAudio.setMicMuted(false);
}

export function startMicRecognition({ onResult, onError, onEnd }) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return false;
  if (state.isRecording) {
    stopAudioAndMic();
    if (onEnd) onEnd();
    return true;
  }
  stopNativeAudioOnly();
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  focusAudio.setMicMuted(true);

  recognition = new SR();
  recognition.lang = "en-US";
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;
  state.isRecording = true;

  recognition.onresult = (e) => {
    const transcript = e.results[0][0].transcript;
    state.isRecording = false;
    focusAudio.setMicMuted(false);
    if (onResult) onResult(transcript);
  };
  recognition.onerror = (e) => {
    state.isRecording = false;
    focusAudio.setMicMuted(false);
    if (onError) onError(e.error);
  };
  recognition.onend = () => {
    focusAudio.setMicMuted(false);
    if (state.isRecording) { state.isRecording = false; if (onEnd) onEnd(); }
  };
  recognition.start();
  return true;
}

async function translateEnToTh(text) {
  const t = String(text || "").trim();
  if (!t) return "";
  if (translateCache[t]) return translateCache[t];
  try {
    const res = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(t)}&langpair=en|th`);
    if (!res.ok) return "";
    const out = (await res.json())?.responseData?.translatedText || "";
    if (out && out.toLowerCase() !== t.toLowerCase() && !/^[\d\s\-+()]+$/.test(out.trim())) {
      translateCache[t] = out; return out;
    }
  } catch (_) {}
  return "";
}

export async function fetchDictionaryInfo(word, includeThai = false) {
  const clean = (String(word || "").trim().split(/\s+/)[0] || "").toLowerCase().replace(/[^a-z'-]/g, "");
  if (!clean) return null;
  let info = dictCache[clean];
  if (!info) {
    try {
      const res = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(clean)}`);
      if (!res.ok) { dictCache[clean] = { ok: false }; return dictCache[clean]; }
      const entry = (await res.json())?.[0];
      if (!entry) { dictCache[clean] = { ok: false }; return dictCache[clean]; }
      const ph = entry.phonetics || [];
      const aObj = ph.find((p) => p.audio && /-us\.mp3/i.test(p.audio)) || ph.find((p) => p.audio);
      let extraDef = "", extraExample = "";
      for (const m of entry.meanings || []) {
        for (const d of m.definitions || []) {
          if (d.definition && d.definition.split(/\s+/).length >= 4 && !extraDef) extraDef = d.definition;
          if (!extraExample && d.example) extraExample = d.example;
        }
      }
      if (!extraDef) extraDef = entry.meanings?.[0]?.definitions?.[0]?.definition || "";
      info = { ok: true, word: entry.word || clean, phonetic: entry.phonetic || ph.find((p) => p.text)?.text || "", audioUrl: aObj?.audio || "", extraDef, extraDefTh: "", extraExample, extraExampleTh: "", translatedLoaded: false };
      dictCache[clean] = info;
    } catch (_) { dictCache[clean] = { ok: false }; return dictCache[clean]; }
  }
  if (includeThai && info.ok && !info.translatedLoaded) {
    const [dTh, eTh] = await Promise.all([info.extraDef ? translateEnToTh(info.extraDef) : "", info.extraExample ? translateEnToTh(info.extraExample) : ""]);
    info.extraDefTh = dTh; info.extraExampleTh = eTh; info.translatedLoaded = true;
  }
  return info;
}

export async function playWordNativeThenExample(word, exampleText = "", onStatus = null) {
  stopNativeAudioOnly();
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  if (!String(word || "").trim().includes(" ")) {
    const info = await fetchDictionaryInfo(word, false);
    if (info?.ok && info.audioUrl) {
      try {
        const audio = new Audio(info.audioUrl);
        currentNativeAudio = audio;
        if (onStatus) onStatus("🎙️ เสียงเจ้าของภาษาแท้");
        audio.onended = () => { if (currentNativeAudio === audio) currentNativeAudio = null; if (exampleText) speakText(exampleText); };
        audio.onerror = () => { currentNativeAudio = null; if (onStatus) onStatus("🔊 เสียงระบบ"); speakText(exampleText ? `${word}. ${exampleText}` : word); };
        await audio.play();
        return;
      } catch (_) { currentNativeAudio = null; }
    }
  }
  if (onStatus) onStatus("🔊 เสียงระบบ");
  speakText(exampleText ? `${word}. ${exampleText}` : word, exampleText ? null : 0.75);
}

// --- Firebase Realtime Database Sync ---
let cloudPushTimer = null;
function getCleanFirebaseUrl() {
  const raw = String(FIREBASE_DB_URL || "").trim().replace(/\/+$/, "");
  return raw.startsWith("https://") && !raw.includes("PUT_YOUR_FIREBASE") ? raw : "";
}
export function isFirebaseConfigured() { return !!getCleanFirebaseUrl(); }
export function saveSyncCode(code) {
  const c = code.trim();
  if (c) localStorage.setItem(SYNC_CODE_KEY, c); else localStorage.removeItem(SYNC_CODE_KEY);
  state.syncCode = c;
}
export function generateRandomSyncCode() {
  const ch = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const p = (n) => Array.from({ length: n }, () => ch[Math.floor(Math.random() * ch.length)]).join("");
  return `EQ-${p(4)}-${p(4)}`;
}
export function formatSyncTime(ts) {
  if (!ts) return "";
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}:${String(d.getSeconds()).padStart(2, "0")} น.`;
}
async function hashSyncCode(code) {
  const norm = code.trim().toLowerCase();
  if (window.crypto?.subtle && window.TextEncoder) {
    const dig = await window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(`engquest365::${norm}`));
    return Array.from(new Uint8Array(dig)).map((b) => b.toString(16).padStart(2, "0")).join("");
  }
  let h = 0x811c9dc5;
  for (let i = 0; i < norm.length; i++) h = Math.imul(h ^ norm.charCodeAt(i), 0x01000193);
  return `fb_${(h >>> 0).toString(16).padStart(8, "0")}`;
}

function mergeProgressData(localRaw, remoteRaw) {
  const l = normalizeProgress(localRaw), r = normalizeProgress(remoteRaw);
  const empty = (p) => p.points === 0 && !Object.keys(p.history).length && !Object.keys(p.srsItems).length && !Object.keys(p.masteredWords).length;
  if (empty(l) && !empty(r)) return { merged: r, needsPush: false };
  if (!empty(l) && empty(r)) return { merged: l, needsPush: true };
  const primary = r.updatedAt >= l.updatedAt ? r : l;
  const history = { ...r.history };
  Object.entries(l.history).forEach(([k, v]) => { history[k] = Math.max(history[k] || 0, v || 0); });
  const dailyLogs = {};
  new Set([...Object.keys(r.dailyLogs), ...Object.keys(l.dailyLogs)]).forEach((dk) => {
    const seen = new Set();
    dailyLogs[dk] = [...(r.dailyLogs[dk] || []), ...(l.dailyLogs[dk] || [])].filter((it) => {
      const sig = `${it.lessonId}|${it.time}|${it.points}`;
      if (seen.has(sig)) return false; seen.add(sig); return true;
    });
  });
  const completedLessons = { ...r.completedLessons };
  Object.entries(l.completedLessons).forEach(([id, info]) => {
    const p = completedLessons[id] || { count: 0, bestSpeak: 0 };
    completedLessons[id] = { count: Math.max(p.count, info.count), bestSpeak: Math.max(p.bestSpeak, info.bestSpeak) };
  });
  const completedFoundations = { ...r.completedFoundations };
  Object.entries(l.completedFoundations).forEach(([id, c]) => { completedFoundations[id] = Math.max(completedFoundations[id] || 0, c); });
  const completedVocabSets = { ...r.completedVocabSets };
  Object.entries(l.completedVocabSets).forEach(([id, c]) => { completedVocabSets[id] = Math.max(completedVocabSets[id] || 0, c); });
  const masteredWords = { ...r.masteredWords };
  Object.entries(l.masteredWords).forEach(([w, info]) => {
    const p = masteredWords[w];
    masteredWords[w] = p ? { hits: Math.max(p.hits || 0, info.hits || 0), misses: Math.min(p.misses || 0, info.misses || 0), lastSeen: (info.lastSeen || "") > (p.lastSeen || "") ? info.lastSeen : p.lastSeen } : info;
  });
  const dailyMissions = { ...r.dailyMissions };
  Object.entries(l.dailyMissions).forEach(([dk, obj]) => { dailyMissions[dk] = { ...(dailyMissions[dk] || {}), ...obj }; });
  const srsItems = { ...r.srsItems };
  Object.entries(l.srsItems).forEach(([k, it]) => {
    const ex = srsItems[k];
    if (!ex || (it.lastReviewed || "") > (ex.lastReviewed || "")) srsItems[k] = it;
  });
  const unlockedThemes = Array.from(new Set(["mint", ...r.unlockedThemes, ...l.unlockedThemes]));
  const frozenDates = Array.from(new Set([...r.frozenDates, ...l.frozenDates]));
  const merged = normalizeProgress({
    points: primary.points, streakFreezes: primary.streakFreezes, userLevel: primary.userLevel,
    activeTheme: unlockedThemes.includes(primary.activeTheme) ? primary.activeTheme : "mint",
    customRewards: primary.customRewards, redeemHistory: primary.redeemHistory,
    history, dailyLogs, completedLessons, completedFoundations, completedVocabSets, masteredWords, dailyMissions,
    frozenDates, unlockedThemes, srsItems, updatedAt: Math.max(l.updatedAt, r.updatedAt),
  });
  return { merged, needsPush: JSON.stringify(merged) !== JSON.stringify(r) };
}

export async function pushToCloudNow() {
  const baseUrl = getCleanFirebaseUrl();
  if (!baseUrl || !state.syncCode) return false;
  try {
    state.syncStatus = "syncing"; syncTopbarUI();
    const h = await hashSyncCode(state.syncCode);
    const res = await fetch(`${baseUrl}/profiles/${h}.json`, {
      method: "PUT", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ progress: state.progress, savedSession: state.savedSession, sessionUpdatedAt: Number(localStorage.getItem(SESSION_META_KEY)) || 0, pushedAt: Date.now() }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    state.syncStatus = "ok"; state.lastSyncAt = Date.now(); state.syncError = "";
    syncTopbarUI(); if (state.stage === "sync") render();
    return true;
  } catch (err) {
    state.syncStatus = "err"; state.syncError = `ส่งข้อมูลไม่สำเร็จ (${err.message})`;
    syncTopbarUI(); if (state.stage === "sync") render();
    return false;
  }
}

export function scheduleCloudPush() {
  if (!isFirebaseConfigured() || !state.syncCode) return;
  if (cloudPushTimer) clearTimeout(cloudPushTimer);
  cloudPushTimer = setTimeout(() => { cloudPushTimer = null; pushToCloudNow(); }, 600);
}

export async function syncWithCloud(showNotice = false) {
  const baseUrl = getCleanFirebaseUrl();
  if (!baseUrl || !state.syncCode) return false;
  try {
    state.syncStatus = "syncing"; state.syncError = ""; syncTopbarUI();
    if (state.stage === "sync") render();
    const h = await hashSyncCode(state.syncCode);
    const res = await fetch(`${baseUrl}/profiles/${h}.json`, { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const remote = await res.json();
    let needPush = false;
    if (!remote?.progress) needPush = true;
    else {
      const { merged, needsPush } = mergeProgressData(state.progress, remote.progress);
      state.progress = merged; applyTheme(state.progress.activeTheme);
      saveProgress(state.progress, { skipCloudPush: true, keepTimestamp: true });
      const rTs = Number(remote.sessionUpdatedAt) || 0, lTs = Number(localStorage.getItem(SESSION_META_KEY)) || 0;
      if (rTs > lTs) {
        if (remote.savedSession) { localStorage.setItem(SESSION_KEY, JSON.stringify(remote.savedSession)); state.savedSession = remote.savedSession; }
        else { localStorage.removeItem(SESSION_KEY); state.savedSession = null; }
        localStorage.setItem(SESSION_META_KEY, String(rTs));
      } else if (lTs > rTs) needPush = true;
      if (needsPush) needPush = true;
    }
    if (needPush) await pushToCloudNow();
    else { state.syncStatus = "ok"; state.lastSyncAt = Date.now(); state.syncError = ""; }
    if (showNotice) state.syncNotice = { type: "ok", text: `☁️ ซิงก์ข้อมูลเรียบร้อยแล้ว (${formatSyncTime(state.lastSyncAt)})` };
    syncTopbarUI();
    if (["home", "shop", "sync", "vocabHub", "foundationHub"].includes(state.stage)) render();
    return true;
  } catch (err) {
    state.syncStatus = "err"; state.syncError = `เชื่อมต่อ Firebase ไม่สำเร็จ (${err.message})`;
    if (showNotice) state.syncNotice = { type: "err", text: state.syncError };
    syncTopbarUI(); if (state.stage === "sync") render();
    return false;
  }
}

export async function shareAppWithFriends() {
  const url = window.location.origin + window.location.pathname;
  const data = { title: "EngQuest 365 — ฝึกภาษาอังกฤษวันละ 3–5 นาที", text: "มาฝึกปูพื้นฐาน ศัพท์จำเป็น เกมทายคำ และฝึกพูดภาษาอังกฤษฟรีกัน:", url };
  if (navigator.share) { try { await navigator.share(data); return; } catch (e) { if (e?.name === "AbortError") return; } }
  try { await navigator.clipboard.writeText(`${data.text} ${url}`); showToast("📋 คัดลอกลิงก์เว็บแล้ว ส่งให้เพื่อนได้เลย!"); }
  catch (_) { showToast(`ลิงก์เว็บ: ${url}`); }
}

export function syncTopbarUI() {
  if (dom.btnSync) {
    dom.btnSync.textContent = !state.syncCode ? "☁️ ซิงก์" : state.syncStatus === "syncing" ? "☁️ ..." : state.syncStatus === "err" ? "☁️ !" : "☁️ ✓";
    dom.btnSync.classList.toggle("active", state.stage === "sync" || (!!state.syncCode && state.syncStatus === "ok"));
  }
  dom.btnShop.textContent = `🛍️ ${state.progress.points}`;
  dom.btnShop.classList.toggle("active", state.stage === "shop");
  dom.btnSpeed.textContent = `🔊 ${state.speechRate}x`;
  const labels = { off: "🎧 ปิด", alpha: "🧠 Alpha", brown: "🌊 Brown", rain: "🌧️ Rain" };
  dom.btnFocus.textContent = labels[state.focusMode] || "🎧 ปิด";
  dom.btnFocus.classList.toggle("active", state.focusMode !== "off");
  dom.volumeSlider.value = String(state.focusVolume);
  dom.volumeLabel.textContent = `${state.focusVolume}%`;
  document.querySelectorAll(".mode-btn").forEach((b) => b.classList.toggle("active", b.dataset.sound === state.focusMode));
  document.querySelectorAll(".speed-pill").forEach((b) => b.classList.toggle("active", Number(b.dataset.rate) === state.speechRate));
}
