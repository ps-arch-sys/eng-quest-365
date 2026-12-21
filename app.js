const FIREBASE_DB_URL = "https://eng-quest-365-default-rtdb.asia-southeast1.firebasedatabase.app/";

const appEl = document.getElementById("app");
const btnHome = document.getElementById("btnHome");
const btnInstall = document.getElementById("btnInstall");
const btnShare = document.getElementById("btnShare");
const btnSync = document.getElementById("btnSync");
const btnShop = document.getElementById("btnShop");
const btnSpeed = document.getElementById("btnSpeed");
const btnFocus = document.getElementById("btnFocus");
const audioPanel = document.getElementById("audioPanel");
const btnCloseAudioPanel = document.getElementById("btnCloseAudioPanel");
const volumeSlider = document.getElementById("volumeSlider");
const volumeLabel = document.getElementById("volumeLabel");

const STORAGE_KEY = "engquest365_progress_v1";
const SETTINGS_KEY = "engquest365_settings_v1";
const SESSION_KEY = "engquest365_active_session_v1";
const SESSION_META_KEY = "engquest365_session_meta_v1";
const SYNC_CODE_KEY = "engquest365_sync_code_v1";
const WELCOME_KEY = "engquest365_welcome_dismissed_v1";

const SPEED_OPTIONS = [0.75, 0.9, 1.0, 1.15];
const FREEZE_COST = 50;
const MAX_FREEZES = 5;
const SRS_INTERVALS = { 1: 1, 2: 3, 3: 7, 4: 30 };

const THEMES = [
  { id: "mint", name: "🌿 Mint Fresh", desc: "เขียวคลีน สบายตา (ฟรี)", cost: 0, swatch: "#10b981" },
  { id: "ocean", name: "🌊 Ocean Calm", desc: "ฟ้าสะอาด ช่วยผ่อนคลาย", cost: 60, swatch: "#0ea5e9" },
  { id: "sunset", name: "🌅 Sunset Warm", desc: "ส้มอุ่น เพิ่มพลังการฝึก", cost: 80, swatch: "#f97316" },
  { id: "dark", name: "🌙 Dark Focus", desc: "โหมดมืด ถนอมสายตาตอนกลางคืน", cost: 100, swatch: "#17231e" },
];

const DEFAULT_REWARDS = [
  { id: "rw-default-1", title: "พักดูหนังหรือซีรีส์ 1 ตอน", cost: 60 },
  { id: "rw-default-2", title: "ซื้อของที่อยากได้ให้ตัวเอง 1 ชิ้น", cost: 200 },
];

const THAI_MONTHS = [
  "มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน",
  "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"
];

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escapeRegex(str) {
  return String(str ?? "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function formatThaiStress(str) {
  return escapeHtml(str).replace(/\*([^*]+)\*/g, "<strong>$1</strong>");
}

function showToast(msg) {
  const old = document.getElementById("eqToast");
  if (old) old.remove();
  const el = document.createElement("div");
  el.id = "eqToast";
  el.className = "toast-banner";
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => {
    if (el.parentNode) el.remove();
  }, 2600);
}

function replaceBlankInSentence(sentence, blankWord, replacementHtml) {
  const escaped = escapeRegex(blankWord);
  const wordBoundaryRegex = new RegExp(`\\b${escaped}\\b`, "i");
  if (wordBoundaryRegex.test(sentence)) {
    return sentence.replace(wordBoundaryRegex, replacementHtml);
  }
  const plainRegex = new RegExp(escaped, "i");
  if (plainRegex.test(sentence)) {
    return sentence.replace(plainRegex, replacementHtml);
  }
  return `${escapeHtml(sentence)} (${replacementHtml})`;
}

function normalizeProgress(parsed = {}) {
  return {
    points: parsed.points || 0,
    history: parsed.history || {},
    completedLessons: parsed.completedLessons || {},
    dailyLogs: parsed.dailyLogs || {},
    streakFreezes: parsed.streakFreezes || 0,
    frozenDates: Array.isArray(parsed.frozenDates) ? parsed.frozenDates : [],
    unlockedThemes: Array.isArray(parsed.unlockedThemes) && parsed.unlockedThemes.length
      ? parsed.unlockedThemes
      : ["mint"],
    activeTheme: parsed.activeTheme || "mint",
    customRewards: Array.isArray(parsed.customRewards) ? parsed.customRewards : [...DEFAULT_REWARDS],
    redeemHistory: Array.isArray(parsed.redeemHistory) ? parsed.redeemHistory : [],
    srsItems: parsed.srsItems && typeof parsed.srsItems === "object" ? parsed.srsItems : {},
    updatedAt: typeof parsed.updatedAt === "number" ? parsed.updatedAt : 0,
  };
}

function loadProgress() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return normalizeProgress(JSON.parse(raw));
  } catch (_) {}
  return normalizeProgress();
}

function saveProgress(data, options = {}) {
  if (!options.keepTimestamp) {
    data.updatedAt = Date.now();
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  if (!options.skipCloudPush) {
    scheduleCloudPush();
  }
}

function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        speechRate: SPEED_OPTIONS.includes(parsed.speechRate) ? parsed.speechRate : 1.0,
        focusVolume: typeof parsed.focusVolume === "number" ? parsed.focusVolume : 30,
      };
    }
  } catch (_) {}
  return { speechRate: 1.0, focusVolume: 30 };
}

function saveSettings() {
  localStorage.setItem(
    SETTINGS_KEY,
    JSON.stringify({
      speechRate: state.speechRate,
      focusVolume: state.focusVolume,
    })
  );
}

function loadSessionUpdatedAt() {
  try {
    return Number(localStorage.getItem(SESSION_META_KEY)) || 0;
  } catch (_) {
    return 0;
  }
}

function setSessionUpdatedAt(ts) {
  localStorage.setItem(SESSION_META_KEY, String(ts));
}

function loadSavedSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (_) {
    return null;
  }
}

function getLessonCategory(l) {
  if (l.category) return l.category;
  if (l.isDaily) return "daily";
  return "root";
}

function getAllLessons() {
  return [...state.dailyLessons, ...state.packLessons, ...state.lessons];
}

function findLessonById(id) {
  return getAllLessons().find((l) => l.id === id);
}

function isRecentDate(dateStr, maxDays = 3) {
  if (!dateStr || !dateStr.includes("-")) return false;
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = (today - dt) / (1000 * 60 * 60 * 24);
  return diffDays >= 0 && diffDays <= maxDays;
}

function saveCurrentSession(options = {}) {
  const nowTs = Date.now();
  if (state.stage === "family" || state.stage === "listen" || state.stage === "speak") {
    if (!state.lesson) return;
    const payload = {
      kind: "lesson",
      lessonId: state.lesson.id,
      root: state.lesson.root,
      rootMeaning: state.lesson.rootMeaning,
      icon: state.lesson.icon,
      stage: state.stage,
      listenIdx: state.listenIdx,
      listenAnswered: state.listenAnswered,
      listenFirstTryClean: state.listenFirstTryClean,
      listenScore: state.listenScore,
      speakIdx: state.speakIdx,
      speakPassed: state.speakPassed,
      speakAccuracyList: state.speakAccuracyList,
      lastAccuracy: state.lastAccuracy,
      lastTranscript: state.lastTranscript,
      lastWordStatuses: state.lastWordStatuses,
      savedAt: nowTs,
    };
    localStorage.setItem(SESSION_KEY, JSON.stringify(payload));
    setSessionUpdatedAt(nowTs);
    state.savedSession = payload;
    if (!options.skipCloudPush) scheduleCloudPush();
  } else if (state.stage === "srs" && state.srsQueue.length) {
    const payload = {
      kind: "srs",
      srsQueue: state.srsQueue,
      srsIdx: state.srsIdx,
      srsAnswered: state.srsAnswered,
      srsFirstTryClean: state.srsFirstTryClean,
      srsPassedCount: state.srsPassedCount,
      srsPointsEarned: state.srsPointsEarned,
      srsPromotedCount: state.srsPromotedCount,
      savedAt: nowTs,
    };
    localStorage.setItem(SESSION_KEY, JSON.stringify(payload));
    setSessionUpdatedAt(nowTs);
    state.savedSession = payload;
    if (!options.skipCloudPush) scheduleCloudPush();
  }
}

function clearSavedSession(options = {}) {
  localStorage.removeItem(SESSION_KEY);
  if (!options.keepTimestamp) {
    setSessionUpdatedAt(Date.now());
  }
  state.savedSession = null;
  if (!options.skipCloudPush) scheduleCloudPush();
}

function resumeSavedSession() {
  const s = state.savedSession;
  if (!s) return;
  stopAudioAndMic();

  if (s.kind === "srs" && Array.isArray(s.srsQueue) && s.srsQueue.length) {
    state.srsQueue = s.srsQueue;
    state.srsIdx = Math.min(s.srsIdx || 0, s.srsQueue.length - 1);
    state.srsPassedCount = s.srsPassedCount || 0;
    state.srsPointsEarned = s.srsPointsEarned || 0;
    state.srsPromotedCount = s.srsPromotedCount || 0;
    setupSRSItem(state.srsIdx);
    state.srsAnswered = !!s.srsAnswered;
    state.srsFirstTryClean = s.srsFirstTryClean !== false;
    state.stage = "srs";
    render();
    return;
  }

  const lesson = findLessonById(s.lessonId);
  if (!lesson) {
    clearSavedSession();
    render();
    return;
  }

  state.lesson = lesson;
  state.stage = s.stage || "family";
  state.expandedDictIdx = {};
  state.audioSourceStatus = {};
  state.listenIdx = Math.min(s.listenIdx || 0, lesson.listenTasks.length - 1);
  state.listenAnswered = !!s.listenAnswered;
  state.listenFirstTryClean = s.listenFirstTryClean !== false;
  state.listenScore = s.listenScore || 0;
  state.speakAccuracyList = Array.isArray(s.speakAccuracyList) ? [...s.speakAccuracyList] : [];

  const targetSpeakIdx = Math.min(s.speakIdx || 0, lesson.speakTasks.length - 1);
  setupSpeakItem(targetSpeakIdx);
  state.speakPassed = !!s.speakPassed;
  state.lastAccuracy = s.lastAccuracy ?? null;
  state.lastTranscript = s.lastTranscript || "";
  state.lastWordStatuses = s.lastWordStatuses || null;

  render();
}

function goHomePreservingProgress() {
  saveCurrentSession();
  stopAudioAndMic();
  state.stage = "home";
  render();
}

// --- Firebase Realtime Database Cloud Sync ---
let cloudPushTimer = null;

function getCleanFirebaseUrl() {
  const raw = String(FIREBASE_DB_URL || "").trim().replace(/\/+$/, "");
  if (!raw || !raw.startsWith("https://") || raw.includes("PUT_YOUR_FIREBASE")) {
    return "";
  }
  return raw;
}

function isFirebaseConfigured() {
  return !!getCleanFirebaseUrl();
}

function loadSyncCode() {
  try {
    return (localStorage.getItem(SYNC_CODE_KEY) || "").trim();
  } catch (_) {
    return "";
  }
}

function saveSyncCode(code) {
  const clean = code.trim();
  if (clean) localStorage.setItem(SYNC_CODE_KEY, clean);
  else localStorage.removeItem(SYNC_CODE_KEY);
  state.syncCode = clean;
}

function generateRandomSyncCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const part = (len) => {
    let out = "";
    for (let i = 0; i < len; i++) {
      out += chars[Math.floor(Math.random() * chars.length)];
    }
    return out;
  };
  return `EQ-${part(4)}-${part(4)}`;
}

async function hashSyncCode(code) {
  const normalized = code.trim().toLowerCase();
  if (window.crypto && window.crypto.subtle && window.TextEncoder) {
    const bytes = new TextEncoder().encode(`engquest365::${normalized}`);
    const digest = await window.crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < normalized.length; i++) {
    const c = normalized.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193);
    h2 = Math.imul(h2 ^ c, 0x85ebca6b);
  }
  return `fb_${(h1 >>> 0).toString(16).padStart(8, "0")}${(h2 >>> 0).toString(16).padStart(8, "0")}`;
}

function isProgressEmpty(p) {
  const days = Object.keys(p.history || {}).length;
  const srs = Object.keys(p.srsItems || {}).length;
  return (p.points || 0) === 0 && days === 0 && srs === 0 && (p.streakFreezes || 0) === 0;
}

function mergeProgressData(localRaw, remoteRaw) {
  const local = normalizeProgress(localRaw);
  const remote = normalizeProgress(remoteRaw);

  if (isProgressEmpty(local) && !isProgressEmpty(remote)) {
    return { merged: remote, needsPush: false };
  }
  if (!isProgressEmpty(local) && isProgressEmpty(remote)) {
    return { merged: local, needsPush: true };
  }

  const remoteIsNewer = (remote.updatedAt || 0) >= (local.updatedAt || 0);
  const primary = remoteIsNewer ? remote : local;

  const history = { ...remote.history };
  Object.entries(local.history || {}).forEach(([k, v]) => {
    history[k] = Math.max(history[k] || 0, v || 0);
  });

  const dailyLogs = {};
  const allLogDates = new Set([
    ...Object.keys(remote.dailyLogs || {}),
    ...Object.keys(local.dailyLogs || {}),
  ]);
  allLogDates.forEach((dateKey) => {
    const seen = new Set();
    const combined = [...(remote.dailyLogs?.[dateKey] || []), ...(local.dailyLogs?.[dateKey] || [])];
    dailyLogs[dateKey] = combined.filter((item) => {
      const sig = `${item.lessonId}|${item.time}|${item.points}`;
      if (seen.has(sig)) return false;
      seen.add(sig);
      return true;
    });
  });

  const completedLessons = { ...remote.completedLessons };
  Object.entries(local.completedLessons || {}).forEach(([id, info]) => {
    const prev = completedLessons[id] || { count: 0, bestSpeak: 0 };
    completedLessons[id] = {
      count: Math.max(prev.count || 0, info.count || 0),
      bestSpeak: Math.max(prev.bestSpeak || 0, info.bestSpeak || 0),
    };
  });

  const frozenDates = Array.from(new Set([...(remote.frozenDates || []), ...(local.frozenDates || [])]));
  const unlockedThemes = Array.from(
    new Set(["mint", ...(remote.unlockedThemes || []), ...(local.unlockedThemes || [])])
  );

  const srsItems = { ...(remote.srsItems || {}) };
  Object.entries(local.srsItems || {}).forEach(([k, item]) => {
    const existing = srsItems[k];
    if (!existing) {
      srsItems[k] = item;
    } else if ((item.lastReviewed || "") > (existing.lastReviewed || "")) {
      srsItems[k] = item;
    } else if (item.lastReviewed === existing.lastReviewed && (item.box || 1) > (existing.box || 1)) {
      srsItems[k] = item;
    }
  });

  const merged = normalizeProgress({
    points: primary.points,
    streakFreezes: primary.streakFreezes,
    activeTheme: unlockedThemes.includes(primary.activeTheme) ? primary.activeTheme : "mint",
    customRewards: primary.customRewards,
    redeemHistory: primary.redeemHistory,
    history,
    dailyLogs,
    completedLessons,
    frozenDates,
    unlockedThemes,
    srsItems,
    updatedAt: Math.max(local.updatedAt || 0, remote.updatedAt || 0),
  });

  const needsPush = JSON.stringify(merged) !== JSON.stringify(remote);
  return { merged, needsPush };
}

function formatSyncTime(ts) {
  if (!ts) return "";
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}:${String(
    d.getSeconds()
  ).padStart(2, "0")} น.`;
}

async function pushToCloudNow() {
  const baseUrl = getCleanFirebaseUrl();
  if (!baseUrl || !state.syncCode) return false;

  try {
    state.syncStatus = "syncing";
    syncTopbarUI();

    const profileHash = await hashSyncCode(state.syncCode);
    const url = `${baseUrl}/profiles/${profileHash}.json`;
    const body = {
      progress: state.progress,
      savedSession: state.savedSession,
      sessionUpdatedAt: loadSessionUpdatedAt(),
      pushedAt: Date.now(),
    };

    const res = await fetch(url, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    state.syncStatus = "ok";
    state.lastSyncAt = Date.now();
    state.syncError = "";
    syncTopbarUI();
    if (state.stage === "sync") renderSync();
    return true;
  } catch (err) {
    state.syncStatus = "err";
    state.syncError = `ส่งข้อมูลขึ้นคลาวด์ไม่สำเร็จ (${err.message || "ตรวจสอบเน็ตหรือ Rules"})`;
    syncTopbarUI();
    if (state.stage === "sync") renderSync();
    return false;
  }
}

function scheduleCloudPush() {
  if (!isFirebaseConfigured() || !state.syncCode) return;
  if (cloudPushTimer) clearTimeout(cloudPushTimer);
  cloudPushTimer = setTimeout(() => {
    cloudPushTimer = null;
    pushToCloudNow();
  }, 600);
}

async function syncWithCloud(showNotice = false) {
  const baseUrl = getCleanFirebaseUrl();
  if (!baseUrl || !state.syncCode) return false;

  try {
    state.syncStatus = "syncing";
    state.syncError = "";
    syncTopbarUI();
    if (state.stage === "sync") renderSync();

    const profileHash = await hashSyncCode(state.syncCode);
    const url = `${baseUrl}/profiles/${profileHash}.json`;
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const remoteDoc = await res.json();

    let shouldPushBack = false;

    if (!remoteDoc || !remoteDoc.progress) {
      shouldPushBack = true;
    } else {
      const { merged, needsPush } = mergeProgressData(state.progress, remoteDoc.progress);
      state.progress = merged;
      applyTheme(state.progress.activeTheme);
      saveProgress(state.progress, { skipCloudPush: true, keepTimestamp: true });

      const remoteSessionTs = Number(remoteDoc.sessionUpdatedAt) || 0;
      const localSessionTs = loadSessionUpdatedAt();
      if (remoteSessionTs > localSessionTs) {
        if (remoteDoc.savedSession) {
          localStorage.setItem(SESSION_KEY, JSON.stringify(remoteDoc.savedSession));
          state.savedSession = remoteDoc.savedSession;
        } else {
          localStorage.removeItem(SESSION_KEY);
          state.savedSession = null;
        }
        setSessionUpdatedAt(remoteSessionTs);
      } else if (localSessionTs > remoteSessionTs) {
        shouldPushBack = true;
      }

      if (needsPush) shouldPushBack = true;
    }

    if (shouldPushBack) {
      await pushToCloudNow();
    } else {
      state.syncStatus = "ok";
      state.lastSyncAt = Date.now();
      state.syncError = "";
    }

    if (showNotice) {
      state.syncNotice = {
        type: "ok",
        text: `☁️ ซิงก์ข้อมูลล่าสุดเรียบร้อยแล้ว (${formatSyncTime(state.lastSyncAt)})`,
      };
    }

    syncTopbarUI();
    if (state.stage === "home" || state.stage === "shop" || state.stage === "sync") {
      render();
    }
    return true;
  } catch (err) {
    state.syncStatus = "err";
    state.syncError = `เชื่อมต่อ Firebase ไม่สำเร็จ (${err.message || "เช็กอินเทอร์เน็ตหรือ Rules"})`;
    if (showNotice) {
      state.syncNotice = { type: "err", text: state.syncError };
    }
    syncTopbarUI();
    if (state.stage === "sync") renderSync();
    return false;
  }
}

// --- Share App with Friends (Never leaks Sync Code) ---
async function shareAppWithFriends() {
  const shareUrl = window.location.origin + window.location.pathname;
  const shareData = {
    title: "EngQuest 365 — ฝึกภาษาอังกฤษวันละ 3–5 นาที",
    text: "มาฝึกฟัง พูด อ่าน ภาษาอังกฤษฟรีวันละนิดกัน! มีข่าว หนัง/เพลง ชีวิตประจำวัน และตรวจออกเสียงผ่านไมค์:",
    url: shareUrl,
  };

  if (navigator.share) {
    try {
      await navigator.share(shareData);
      return;
    } catch (err) {
      if (err && err.name === "AbortError") return;
    }
  }

  try {
    await navigator.clipboard.writeText(`${shareData.text} ${shareUrl}`);
    showToast("📋 คัดลอกลิงก์เว็บแล้ว ส่งต่อให้เพื่อนได้เลย!");
  } catch (_) {
    showToast(`ลิงก์เว็บ: ${shareUrl}`);
  }
}

function getLocalDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function addDaysToKey(dateKey, days) {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return getLocalDateKey(dt);
}

function formatThaiDate(dateKey) {
  if (!dateKey || !dateKey.includes("-")) return "";
  const [y, m, d] = dateKey.split("-").map(Number);
  return `${d} ${THAI_MONTHS[m - 1]} ${y + 543}`;
}

function calculateStreak(history, frozenDates = []) {
  const frozenSet = new Set(frozenDates);
  const now = new Date();
  const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const isCovered = (k) => (history[k] || 0) > 0 || frozenSet.has(k);

  if (!isCovered(getLocalDateKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
  }

  let streak = 0;
  while (isCovered(getLocalDateKey(cursor))) {
    const k = getLocalDateKey(cursor);
    if ((history[k] || 0) > 0) streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

function applyTheme(themeId) {
  if (themeId === "mint") {
    document.body.removeAttribute("data-theme");
  } else {
    document.body.setAttribute("data-theme", themeId);
  }
}

// --- Free Dictionary API + Free Thai Translation ---
const dictCache = {};
const translateCache = {};
let currentNativeAudio = null;

async function translateEnToTh(text) {
  const trimmed = String(text || "").trim();
  if (!trimmed) return "";
  if (translateCache[trimmed]) return translateCache[trimmed];

  try {
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(trimmed)}&langpair=en|th`;
    const res = await fetch(url);
    if (!res.ok) return "";
    const json = await res.json();
    const translated = json?.responseData?.translatedText || "";
    if (
      translated &&
      translated.toLowerCase() !== trimmed.toLowerCase() &&
      !/^[\d\s\-+()]+$/.test(translated.trim())
    ) {
      translateCache[trimmed] = translated;
      return translated;
    }
  } catch (_) {}
  return "";
}

async function fetchDictionaryInfo(word, includeThaiTranslation = false) {
  const firstToken = String(word || "").trim().split(/\s+/)[0] || "";
  const clean = firstToken.toLowerCase().replace(/[^a-z'-]/g, "");
  if (!clean) return null;

  let info = dictCache[clean];
  if (!info) {
    try {
      const res = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(clean)}`);
      if (!res.ok) {
        dictCache[clean] = { ok: false };
        return dictCache[clean];
      }
      const json = await res.json();
      const entry = Array.isArray(json) ? json[0] : null;
      if (!entry) {
        dictCache[clean] = { ok: false };
        return dictCache[clean];
      }

      const phonetics = Array.isArray(entry.phonetics) ? entry.phonetics : [];
      const audioObj =
        phonetics.find((p) => p.audio && /-us\.mp3/i.test(p.audio)) ||
        phonetics.find((p) => p.audio && /-uk\.mp3/i.test(p.audio)) ||
        phonetics.find((p) => p.audio);

      const phoneticText =
        entry.phonetic || (phonetics.find((p) => p.text) || {}).text || "";

      let extraDef = "";
      let extraExample = "";
      if (Array.isArray(entry.meanings)) {
        for (const m of entry.meanings) {
          if (!Array.isArray(m.definitions)) continue;
          for (const d of m.definitions) {
            if (d.definition && d.definition.split(/\s+/).length >= 4 && !extraDef) {
              extraDef = d.definition;
            }
            if (!extraExample && d.example) extraExample = d.example;
          }
        }
        if (!extraDef) {
          for (const m of entry.meanings) {
            const firstDef = m.definitions?.[0]?.definition;
            if (firstDef) {
              extraDef = firstDef;
              break;
            }
          }
        }
      }

      info = {
        ok: true,
        word: entry.word || clean,
        phonetic: phoneticText,
        audioUrl: audioObj ? audioObj.audio : "",
        extraDef,
        extraDefTh: "",
        extraExample,
        extraExampleTh: "",
        translatedLoaded: false,
      };
      dictCache[clean] = info;
    } catch (_) {
      dictCache[clean] = { ok: false };
      return dictCache[clean];
    }
  }

  if (includeThaiTranslation && info.ok && !info.translatedLoaded) {
    const [defTh, exTh] = await Promise.all([
      info.extraDef ? translateEnToTh(info.extraDef) : Promise.resolve(""),
      info.extraExample ? translateEnToTh(info.extraExample) : Promise.resolve(""),
    ]);
    info.extraDefTh = defTh;
    info.extraExampleTh = exTh;
    info.translatedLoaded = true;
  }

  return info;
}

async function playWordNativeThenExample(word, exampleText = "", onStatus = null) {
  stopNativeAudioOnly();
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();

  const isMultiWord = String(word || "").trim().includes(" ");
  if (!isMultiWord) {
    const info = await fetchDictionaryInfo(word, false);
    if (info && info.ok && info.audioUrl) {
      try {
        const audio = new Audio(info.audioUrl);
        currentNativeAudio = audio;
        if (onStatus) onStatus("🎙️ เสียงเจ้าของภาษาแท้");
        audio.onended = () => {
          if (currentNativeAudio === audio) currentNativeAudio = null;
          if (exampleText) speakText(exampleText);
        };
        audio.onerror = () => {
          if (currentNativeAudio === audio) currentNativeAudio = null;
          if (onStatus) onStatus("🔊 เสียงระบบ");
          speakText(exampleText ? `${word}. ${exampleText}` : word);
        };
        await audio.play();
        return;
      } catch (_) {
        currentNativeAudio = null;
      }
    }
  }

  if (onStatus) onStatus("🔊 เสียงระบบ");
  speakText(exampleText ? `${word}. ${exampleText}` : word, exampleText ? null : 0.75);
}

function stopNativeAudioOnly() {
  if (currentNativeAudio) {
    try {
      currentNativeAudio.pause();
      currentNativeAudio.currentTime = 0;
    } catch (_) {}
    currentNativeAudio = null;
  }
}

// --- Web Audio Focus Sound Engine ---
const focusAudio = {
  ctx: null,
  masterGain: null,
  activeNodes: [],
  mode: "off",
  volume: 0.3,
  micMuted: false,

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume();
    }
    return true;
  },

  stopSources() {
    this.activeNodes.forEach((node) => {
      try {
        if (typeof node.stop === "function") node.stop();
        node.disconnect();
      } catch (_) {}
    });
    this.activeNodes = [];
  },

  applyGain() {
    if (!this.ctx || !this.masterGain) return;
    const target = this.mode === "off" || this.micMuted ? 0 : this.volume * 0.45;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(target, now, 0.08);
  },

  createNoiseBuffer(type) {
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * 4;
    const buffer = this.ctx.createBuffer(2, length, sampleRate);

    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      if (type === "brown") {
        let lastOut = 0.0;
        for (let i = 0; i < length; i++) {
          const white = Math.random() * 2 - 1;
          data[i] = (lastOut + 0.02 * white) / 1.02;
          lastOut = data[i];
          data[i] *= 3.2;
        }
      } else {
        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (let i = 0; i < length; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.96900 * b2 + white * 0.1538520;
          b3 = 0.86650 * b3 + white * 0.3104856;
          b4 = 0.55000 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.0168980;
          data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.06;
          b6 = white * 0.115926;
        }
      }

      const fade = 1024;
      for (let i = 0; i < fade; i++) {
        const ratio = i / fade;
        const tailIdx = length - fade + i;
        data[i] = data[i] * ratio + data[tailIdx] * (1 - ratio);
      }
    }
    return buffer;
  },

  setMode(newMode) {
    this.mode = newMode;
    this.stopSources();

    if (newMode === "off") {
      this.applyGain();
      return;
    }

    if (!this.ensureContext()) return;

    if (newMode === "alpha") {
      const oscL = this.ctx.createOscillator();
      const oscR = this.ctx.createOscillator();
      const merger = this.ctx.createChannelMerger(2);
      const subGain = this.ctx.createGain();

      oscL.type = "sine";
      oscR.type = "sine";
      oscL.frequency.value = 200;
      oscR.frequency.value = 210;
      subGain.gain.value = 0.32;

      oscL.connect(merger, 0, 0);
      oscR.connect(merger, 0, 1);
      merger.connect(subGain);
      subGain.connect(this.masterGain);

      oscL.start();
      oscR.start();
      this.activeNodes = [oscL, oscR, merger, subGain];
    } else if (newMode === "brown" || newMode === "rain") {
      const src = this.ctx.createBufferSource();
      src.buffer = this.createNoiseBuffer(newMode);
      src.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = newMode === "brown" ? 420 : 1150;

      src.connect(filter);
      filter.connect(this.masterGain);
      src.start();
      this.activeNodes = [src, filter];
    }

    this.applyGain();
  },

  setVolumePercent(percent) {
    this.volume = Math.max(0.05, Math.min(1, percent / 100));
    this.applyGain();
  },

  setMicMuted(muted) {
    this.micMuted = muted;
    this.applyGain();
  },
};

const initNow = new Date();
const savedSettings = loadSettings();
focusAudio.setVolumePercent(savedSettings.focusVolume);

const state = {
  lessons: [],
  dailyLessons: [],
  dailyUpdatedAt: "",
  packLessons: [],
  packsUpdatedAt: "",
  activeCategory: "all", // all | daily | life | media | root
  welcomeDismissed: localStorage.getItem(WELCOME_KEY) === "1",

  progress: loadProgress(),
  savedSession: loadSavedSession(),
  lesson: null,
  stage: "home",
  speechRate: savedSettings.speechRate,
  focusVolume: savedSettings.focusVolume,
  focusMode: "off",
  preferredVoice: null,

  // Cloud Sync state
  syncCode: loadSyncCode(),
  syncStatus: "idle",
  lastSyncAt: 0,
  syncError: "",
  syncNotice: null,

  // Monthly calendar state
  calendarYear: initNow.getFullYear(),
  calendarMonth: initNow.getMonth(),
  selectedDateKey: getLocalDateKey(initNow),

  // Notices
  autoFreezeNotice: "",
  shopNotice: null,

  // Family Dictionary UI state
  expandedDictIdx: {},
  audioSourceStatus: {},

  // Listen stage
  listenIdx: 0,
  listenAnswered: false,
  listenFirstTryClean: true,
  listenScore: 0,

  // Speak stage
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

  // SRS Review session state
  srsQueue: [],
  srsIdx: 0,
  srsAnswered: false,
  srsFirstTryClean: true,
  srsPassedCount: 0,
  srsPointsEarned: 0,
  srsPromotedCount: 0,

  // Summary
  lastEarnedPoints: 0,
};

let recognition = null;
let deferredInstallPrompt = null;

// --- Leitner SRS Helpers ---
function recordMistakeToSRS({ type, lesson, idx, task }) {
  const key = `${type}:${lesson.id}:${idx}`;
  const todayKey = getLocalDateKey();
  const prev = state.progress.srsItems[key];

  state.progress.srsItems[key] = {
    key,
    type,
    lessonId: lesson.id,
    root: lesson.root,
    sentence: task.sentence,
    thai: task.thai,
    pronounceTip: task.pronounceTip || "",
    blankWord: task.blankWord || "",
    options: Array.isArray(task.options) ? [...task.options] : [],
    box: 1,
    nextReviewDate: addDaysToKey(todayKey, SRS_INTERVALS[1]),
    mistakes: (prev?.mistakes || 0) + 1,
    lastReviewed: todayKey,
  };
  saveProgress(state.progress);
}

function getSRSStats() {
  const todayKey = getLocalDateKey();
  const items = Object.values(state.progress.srsItems || {});
  const counts = { 1: 0, 2: 0, 3: 0, 4: 0 };
  const due = [];
  const active = [];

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

function updateSRSResult(itemKey, passedCleanly) {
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
  return { oldBox, newBox, nextReviewDate: item.nextReviewDate };
}

function startSRSSession(onlyDue = true) {
  const { due, active } = getSRSStats();
  const pool = onlyDue && due.length ? due : active.length ? active : Object.values(state.progress.srsItems || {});
  if (!pool.length) return;

  stopAudioAndMic();
  state.srsQueue = pool.slice(0, 10).map((it) => ({ ...it }));
  state.srsIdx = 0;
  state.srsPassedCount = 0;
  state.srsPointsEarned = 0;
  state.srsPromotedCount = 0;
  state.stage = "srs";
  setupSRSItem(0);
  saveCurrentSession();
  render();

  const first = state.srsQueue[0];
  if (first && first.type === "listen") {
    speakText(first.sentence);
  }
}

function setupSRSItem(idx) {
  stopAudioAndMic();
  state.srsIdx = idx;
  state.srsAnswered = false;
  state.srsFirstTryClean = true;
  state.lastTranscript = "";
  state.lastAccuracy = null;
  state.lastWordStatuses = null;
  state.useFallback = false;

  const item = state.srsQueue[idx];
  if (item && item.type === "speak") {
    const words = item.sentence.split(/\s+/).filter(Boolean);
    state.fallbackPool = shuffleArray(words.map((text, i) => ({ id: i, text, used: false })));
    state.fallbackSelected = [];
  }
}

// --- Auto Streak Freeze Check ---
function applyAutoStreakFreeze() {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  const dayBefore = new Date(today);
  dayBefore.setDate(today.getDate() - 2);

  const yKey = getLocalDateKey(yesterday);
  const dbKey = getLocalDateKey(dayBefore);
  const frozenSet = new Set(state.progress.frozenDates);

  const playedYesterday = (state.progress.history[yKey] || 0) > 0;
  const frozenYesterday = frozenSet.has(yKey);
  const coveredDayBefore = (state.progress.history[dbKey] || 0) > 0 || frozenSet.has(dbKey);

  if (!playedYesterday && !frozenYesterday && coveredDayBefore && state.progress.streakFreezes > 0) {
    state.progress.streakFreezes -= 1;
    state.progress.frozenDates.push(yKey);
    saveProgress(state.progress);
    state.autoFreezeNotice = `❄️ ระบบใช้ Streak Freeze อัตโนมัติสำหรับวันที่ ${formatThaiDate(yKey)} เพื่อรักษาสถิติของคุณไว้แล้ว!`;
  }
}

// --- Sync Topbar & Audio Panel UI ---
function syncTopbarUI() {
  if (btnSync) {
    if (!state.syncCode) {
      btnSync.textContent = "☁️ ซิงก์";
    } else if (state.syncStatus === "syncing") {
      btnSync.textContent = "☁️ ...";
    } else if (state.syncStatus === "err") {
      btnSync.textContent = "☁️ !";
    } else {
      btnSync.textContent = "☁️ ✓";
    }
    btnSync.classList.toggle("active", state.stage === "sync" || (!!state.syncCode && state.syncStatus === "ok"));
  }

  btnShop.textContent = `🛍️ ${state.progress.points}`;
  btnShop.classList.toggle("active", state.stage === "shop");
  btnSpeed.textContent = `🔊 ${state.speechRate}x`;

  const modeLabels = {
    off: "🎧 ปิด",
    alpha: "🧠 Alpha",
    brown: "🌊 Brown",
    rain: "🌧️ Rain",
  };
  btnFocus.textContent = modeLabels[state.focusMode] || "🎧 ปิด";
  btnFocus.classList.toggle("active", state.focusMode !== "off");

  volumeSlider.value = String(state.focusVolume);
  volumeLabel.textContent = `${state.focusVolume}%`;

  document.querySelectorAll(".mode-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.sound === state.focusMode);
  });

  document.querySelectorAll(".speed-pill").forEach((b) => {
    b.classList.toggle("active", Number(b.dataset.rate) === state.speechRate);
  });
}

// --- Smart Voice Picker ---
function pickBestVoice() {
  const voices = window.speechSynthesis ? window.speechSynthesis.getVoices() : [];
  if (!voices.length) return;

  const priority = [
    (v) => /Google US English/i.test(v.name),
    (v) => /Microsoft (Aria|Jenny|Guy|Ana).*Online/i.test(v.name),
    (v) => /Google UK English/i.test(v.name),
    (v) => v.lang === "en-US" && !v.localService,
    (v) => v.lang === "en-US",
    (v) => v.lang.startsWith("en"),
  ];

  for (const rule of priority) {
    const found = voices.find(rule);
    if (found) {
      state.preferredVoice = found;
      return;
    }
  }
}

if ("speechSynthesis" in window) {
  pickBestVoice();
  window.speechSynthesis.onvoiceschanged = pickBestVoice;
}

function speakText(text, customRate = null) {
  if (!("speechSynthesis" in window)) return;
  stopNativeAudioOnly();
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = "en-US";
  utter.rate = customRate ?? state.speechRate;
  if (state.preferredVoice) utter.voice = state.preferredVoice;
  window.speechSynthesis.speak(utter);
}

function stopAudioAndMic() {
  stopNativeAudioOnly();
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  if (recognition && state.isRecording) {
    try { recognition.stop(); } catch (_) {}
  }
  state.isRecording = false;
  focusAudio.setMicMuted(false);
}

function normalizeToken(word) {
  return word.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function evaluateSpeech(targetSentence, spokenText) {
  const targetRaw = targetSentence.split(/\s+/).filter(Boolean);
  const spokenCounts = {};
  spokenText
    .split(/\s+/)
    .map(normalizeToken)
    .filter(Boolean)
    .forEach((w) => {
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

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function recordLessonCompletion(lesson, listenScore, listenTotal, avgSpeak) {
  const now = new Date();
  const todayKey = getLocalDateKey(now);
  const prevCount = state.progress.history[todayKey] || 0;
  state.progress.history[todayKey] = prevCount + 1;

  let earned = 20;
  if (listenScore === listenTotal) earned += 5;
  if (avgSpeak >= 90) earned += 10;
  if (prevCount === 0) earned += 10;

  state.progress.points += earned;
  state.lastEarnedPoints = earned;

  const existing = state.progress.completedLessons[lesson.id] || { count: 0, bestSpeak: 0 };
  state.progress.completedLessons[lesson.id] = {
    count: existing.count + 1,
    bestSpeak: Math.max(existing.bestSpeak, avgSpeak),
  };

  if (!state.progress.dailyLogs[todayKey]) {
    state.progress.dailyLogs[todayKey] = [];
  }
  const timeStr = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  state.progress.dailyLogs[todayKey].push({
    lessonId: lesson.id,
    root: lesson.root,
    rootMeaning: lesson.rootMeaning,
    icon: lesson.icon,
    time: timeStr,
    listenScore,
    listenTotal,
    avgSpeak,
    points: earned,
  });

  state.calendarYear = now.getFullYear();
  state.calendarMonth = now.getMonth();
  state.selectedDateKey = todayKey;

  clearSavedSession({ skipCloudPush: true });
  saveProgress(state.progress);
  syncTopbarUI();
}

// --- PWA Registration ---
function initPWA() {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    if (btnInstall) btnInstall.classList.remove("hidden");
  });

  window.addEventListener("appinstalled", () => {
    deferredInstallPrompt = null;
    if (btnInstall) btnInstall.classList.add("hidden");
  });

  if (btnInstall) {
    btnInstall.onclick = async () => {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      await deferredInstallPrompt.userChoice;
      deferredInstallPrompt = null;
      btnInstall.classList.add("hidden");
    };
  }
}

// --- Init (Load lessons.json + daily.json + packs.json + Cloud Sync) ---
async function init() {
  applyTheme(state.progress.activeTheme);
  applyAutoStreakFreeze();
  syncTopbarUI();
  initPWA();

  const bust = Date.now();
  try {
    const [coreRes, dailyRes, packsRes] = await Promise.all([
      fetch("./lessons.json"),
      fetch(`./daily.json?t=${bust}`).catch(() => null),
      fetch(`./packs.json?t=${bust}`).catch(() => null),
    ]);

    if (!coreRes.ok) throw new Error("โหลด lessons.json ไม่สำเร็จ");
    state.lessons = await coreRes.json();

    if (dailyRes && dailyRes.ok) {
      try {
        const dailyJson = await dailyRes.json();
        if (Array.isArray(dailyJson.lessons)) {
          state.dailyLessons = dailyJson.lessons;
          state.dailyUpdatedAt = dailyJson.updatedAt || "";
        }
      } catch (_) {}
    }

    if (packsRes && packsRes.ok) {
      try {
        const packsJson = await packsRes.json();
        if (Array.isArray(packsJson.lessons)) {
          state.packLessons = packsJson.lessons;
          state.packsUpdatedAt = packsJson.updatedAt || "";
        }
      } catch (_) {}
    }

    render();

    if (isFirebaseConfigured() && state.syncCode) {
      syncWithCloud(false);
    }
  } catch (err) {
    appEl.innerHTML = `
      <div class="card">
        <h2>ไม่สามารถโหลดไฟล์ lessons.json ได้</h2>
        <p style="margin:10px 0;color:var(--muted);">
          กรุณารีเฟรชหน้าเว็บหรือตรวจสอบการเชื่อมต่ออินเทอร์เน็ตครับ
        </p>
      </div>
    `;
  }
}

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && isFirebaseConfigured() && state.syncCode) {
    syncWithCloud(false);
  }
});

window.addEventListener("online", () => {
  if (isFirebaseConfigured() && state.syncCode) {
    syncWithCloud(false);
  }
});

// --- Navigation & Stage Setup ---
function openShop() {
  saveCurrentSession();
  stopAudioAndMic();
  state.stage = "shop";
  state.shopNotice = null;
  render();
}

function openSync() {
  saveCurrentSession();
  stopAudioAndMic();
  state.stage = "sync";
  state.syncNotice = null;
  render();
}

function openLessonFromList(lessonId) {
  if (state.savedSession && state.savedSession.kind === "lesson" && state.savedSession.lessonId === lessonId) {
    resumeSavedSession();
    return;
  }
  startLesson(lessonId);
}

function startLesson(lessonId) {
  stopAudioAndMic();
  state.lesson = findLessonById(lessonId);
  if (!state.lesson) return;
  state.stage = "family";
  state.expandedDictIdx = {};
  state.audioSourceStatus = {};
  state.listenIdx = 0;
  state.listenAnswered = false;
  state.listenFirstTryClean = true;
  state.listenScore = 0;
  state.speakIdx = 0;
  state.speakPassed = false;
  state.speakAccuracyList = [];
  saveCurrentSession();
  render();
}

function startSurpriseLesson() {
  const all = getAllLessons();
  if (!all.length) return;
  const counts = all.map((l) => ({
    id: l.id,
    count: state.progress.completedLessons[l.id]?.count || 0,
  }));
  const minCount = Math.min(...counts.map((c) => c.count));
  const candidates = counts.filter((c) => c.count === minCount);
  const picked = candidates[Math.floor(Math.random() * candidates.length)];
  startLesson(picked.id);
}

function startListenStage() {
  stopAudioAndMic();
  state.stage = "listen";
  state.listenIdx = 0;
  state.listenAnswered = false;
  state.listenFirstTryClean = true;
  state.listenScore = 0;
  saveCurrentSession();
  render();
  speakText(state.lesson.listenTasks[0].sentence);
}

function setupSpeakItem(idx) {
  stopAudioAndMic();
  state.speakIdx = idx;
  state.speakPassed = false;
  state.lastTranscript = "";
  state.lastAccuracy = null;
  state.lastWordStatuses = null;
  state.lastSavedToSRS = false;
  state.useFallback = false;

  const words = state.lesson.speakTasks[idx].sentence.split(/\s+/).filter(Boolean);
  state.fallbackPool = shuffleArray(words.map((text, i) => ({ id: i, text, used: false })));
  state.fallbackSelected = [];
}

function startSpeakStage() {
  state.stage = "speak";
  state.speakAccuracyList = [];
  setupSpeakItem(0);
  saveCurrentSession();
  render();
}

// --- Welcome Guide for New Visitors / Friends ---
function buildWelcomeCardHtml(totalGreenDays) {
  if (state.welcomeDismissed || totalGreenDays > 0) return "";
  return `
    <section class="welcome-card">
      <div class="welcome-head">
        <span class="welcome-title">👋 ยินดีต้อนรับสู่ EngQuest 365 (เล่นฟรี มีด่านใหม่เพิ่มทุกเช้า!)</span>
        <button type="button" class="panel-close" id="btnDismissWelcome" title="ปิดคำแนะนำ">✕</button>
      </div>
      <ul class="welcome-list">
        <li><strong>ฝึกวันละ 3–5 นาที:</strong> จบ 1 ด่านเพื่อเปิดช่องสีเขียวและสะสมแต้มแลกธีมหรือรางวัลให้ตัวเอง</li>
        <li><strong>เล่นแบบแอปบนมือถือ:</strong> กดจุด 3 จุดของ Chrome → เลือก <em>เพิ่มลงในหน้าจอหลัก</em></li>
        <li><strong>เล่นข้ามเครื่อง:</strong> กด <strong>☁️ ซิงก์</strong> ด้านบนแล้วกดสุ่มรหัสส่วนตัว (แยกข้อมูลของใครของมัน)</li>
      </ul>
    </section>
  `;
}

// --- Build Resume Banner HTML ---
function buildResumeBannerHtml() {
  const s = state.savedSession;
  if (!s) return "";

  if (s.kind === "srs" && Array.isArray(s.srsQueue) && s.srsQueue.length) {
    return `
      <section class="resume-card">
        <div class="resume-info">
          <div class="resume-title">⏸️ มีรอบทบทวน SRS ที่เล่นค้างไว้</div>
          <div class="resume-sub">ค้างอยู่ที่ข้อ ${(s.srsIdx || 0) + 1}/${s.srsQueue.length} — กดเล่นต่อได้ทันทีโดยไม่ต้องเริ่มใหม่</div>
        </div>
        <div class="resume-actions">
          <button type="button" class="btn-buy" id="btnResumeSession">▶ ทำต่อเลย</button>
          <button type="button" class="btn-del" id="btnDiscardSession" title="ยกเลิกรอบที่ค้างไว้">✕</button>
        </div>
      </section>
    `;
  }

  const lesson = findLessonById(s.lessonId);
  if (!lesson) return "";

  let stageDesc = "1/3 เรียนรู้ศัพท์ & ประโยค";
  if (s.stage === "listen") {
    stageDesc = `2/3 ฟังเติมคำ (ข้อ ${(s.listenIdx || 0) + 1}/${lesson.listenTasks.length})`;
  } else if (s.stage === "speak") {
    stageDesc = `3/3 ฝึกพูดออกเสียง (ประโยค ${(s.speakIdx || 0) + 1}/${lesson.speakTasks.length})`;
  }

  return `
    <section class="resume-card">
      <div class="resume-info">
        <div class="resume-title">⏸️ เล่นค้างไว้: ${lesson.icon || "📘"} ${escapeHtml(lesson.root)}</div>
        <div class="resume-sub">อยู่ที่ด่าน <strong>${stageDesc}</strong> — กลับไปทำต่อจากจุดเดิมได้เลย</div>
      </div>
      <div class="resume-actions">
        <button type="button" class="btn-buy" id="btnResumeSession">▶ เล่นต่อทันที</button>
        <button type="button" class="btn-del" id="btnDiscardSession" title="ยกเลิกด่านที่ค้างไว้">✕</button>
      </div>
    </section>
  `;
}

// --- Build Real Monthly Calendar HTML ---
function buildMonthlyCalendarHtml() {
  const year = state.calendarYear;
  const month = state.calendarMonth;
  const todayKey = getLocalDateKey();
  const frozenSet = new Set(state.progress.frozenDates);

  const firstWeekday = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells = [];
  for (let i = 0; i < firstWeekday; i++) {
    cells.push(`<div class="cal-empty"></div>`);
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const key = getLocalDateKey(new Date(year, month, day));
    const count = state.progress.history[key] || 0;
    const isFrozen = frozenSet.has(key) && count === 0;

    let lvlClass = "";
    if (count === 1) lvlClass = "lvl-1";
    else if (count === 2) lvlClass = "lvl-2";
    else if (count >= 3) lvlClass = "lvl-3";
    else if (isFrozen) lvlClass = "frozen";

    const isToday = key === todayKey ? "today" : "";
    const isSelected = key === state.selectedDateKey ? "selected" : "";
    const isFuture = key > todayKey ? "future" : "";

    let badgeHtml = "";
    if (count > 0) {
      badgeHtml = `<span class="cal-badge">${count === 1 ? "✓" : `×${count}`}</span>`;
    } else if (isFrozen) {
      badgeHtml = `<span class="cal-badge">❄️</span>`;
    }

    cells.push(`
      <button type="button" class="cal-day ${lvlClass} ${isToday} ${isSelected} ${isFuture}" data-date="${key}">
        <span class="cal-num">${day}</span>
        ${badgeHtml}
      </button>
    `);
  }

  return cells.join("");
}

function buildDayDetailHtml() {
  const key = state.selectedDateKey;
  const todayKey = getLocalDateKey();
  const isToday = key === todayKey;
  const isFuture = key > todayKey;
  const isFrozen = state.progress.frozenDates.includes(key);
  const totalCount = state.progress.history[key] || 0;
  const logs = state.progress.dailyLogs[key] || [];
  const legacyCount = Math.max(0, totalCount - logs.length);

  let bodyHtml = "";

  if (isFuture) {
    bodyHtml = `<div class="empty-day-note">ยังไม่ถึงวันที่ ${formatThaiDate(key)} — ไว้กลับมาสะสมช่องสีเขียวในวันนั้นกันครับ</div>`;
  } else if (totalCount === 0 && isFrozen) {
    bodyHtml = `<div class="empty-day-note">❄️ วันนี้ได้รับการป้องกันด้วย <strong>Streak Freeze</strong> เรียบร้อยแล้ว สถิติวันติดกันไม่ขาดครับ</div>`;
  } else if (totalCount === 0) {
    bodyHtml = `<div class="empty-day-note">${
      isToday
        ? "วันนี้ยังไม่ได้เริ่มฝึกเลย กดปุ่มด้านล่างเพื่อเปิดช่องสีเขียววันแรกของวันนี้ครับ"
        : "ไม่มีบันทึกการฝึกในวันนี้"
    }</div>`;
  } else {
    const itemsHtml = logs
      .map((item) => {
        const exists = !!findLessonById(item.lessonId);
        return `
      <div class="log-item">
        <div class="log-left">
          <div class="log-icon">${item.icon || "📘"}</div>
          <div>
            <div class="log-name">${escapeHtml(item.root)} (${escapeHtml(item.rootMeaning)})</div>
            <div class="log-meta">เวลา ${item.time} น. • ฟัง ${item.listenScore}/${item.listenTotal} • พูด ${item.avgSpeak}% • +${item.points} แต้ม</div>
          </div>
        </div>
        ${exists ? `<button type="button" class="btn-mini" data-replay-id="${item.lessonId}">เล่นซ้ำ</button>` : ""}
      </div>
    `;
      })
      .join("");

    const legacyHtml =
      legacyCount > 0
        ? `<div class="empty-day-note">✓ ฝึกสำเร็จไปแล้ว ${legacyCount} ด่าน (บันทึกก่อนอัปเดตระบบดูชื่อบทเรียน)</div>`
        : "";

    bodyHtml = `<div class="log-list">${itemsHtml}</div>${legacyHtml}`;
  }

  const addMoreBtn = isToday
    ? `<button type="button" class="btn-add-more" id="btnPracticeMoreToday">➕ ${
        totalCount > 0 ? "ฝึกเพิ่มอีกด่านวันนี้ (สะสมสีเขียวเข้มขึ้น!)" : "เริ่มฝึกด่านแรกของวันนี้เลย"
      }</button>`
    : "";

  const statusTag =
    totalCount > 0 ? `ฝึกแล้ว ${totalCount} ด่าน` : isFrozen ? "❄️ แช่แข็ง Streak" : "ยังไม่ฝึก";

  return `
    <div class="day-detail">
      <div class="day-detail-head">
        <span class="day-detail-title">📌 ${formatThaiDate(key)} ${isToday ? "(วันนี้)" : ""}</span>
        <span class="badge">${statusTag}</span>
      </div>
      ${bodyHtml}
      ${addMoreBtn}
    </div>
  `;
}

// --- Build SRS Dashboard Card ---
function buildSRSCardHtml() {
  const srs = getSRSStats();

  let actionArea = "";
  if (srs.total === 0) {
    actionArea = `<div class="empty-day-note" style="margin-bottom:0;">ยังไม่มีคำหรือประโยคติดขัด — เวลาฟังผิดหรือพูดไม่ผ่านในด่านต่างๆ ระบบจะเก็บมาใส่กล่องนี้ให้ทบทวนอัตโนมัติครับ</div>`;
  } else {
    actionArea = `
      <div class="srs-actions">
        ${
          srs.due.length > 0
            ? `<button type="button" class="btn btn-primary" id="btnStartSRSDue">🧠 ทบทวนที่ถึงกำหนดวันนี้ (${srs.due.length} ข้อ)</button>`
            : ""
        }
        <button type="button" class="btn ${srs.due.length > 0 ? "btn-outline" : "btn-primary"}" id="btnStartSRSAll">
          ⚡ ซ้อมทบทวน${srs.due.length > 0 ? "ทั้งหมด" : "ล่วงหน้า"} (${srs.active.length || srs.total} ข้อ)
        </button>
      </div>
    `;
  }

  return `
    <section class="srs-card">
      <div class="srs-head">
        <span class="srs-title">🧠 คลังทบทวนคำติดขัด (Leitner SRS)</span>
        <span class="badge ${srs.due.length > 0 ? "warn-tag" : ""}">
          ${srs.due.length > 0 ? `ถึงกำหนด ${srs.due.length} ข้อ` : `ในคลัง ${srs.total} ข้อ`}
        </span>
      </div>
      <p class="srs-sub">คำที่ตอบผิดหรือพูดไม่ผ่านจะวนกลับมาให้ซ้อมตามรอบ 1 วัน → 3 วัน → 7 วัน จนคล่องถาวร (+5 ⭐/ข้อ)</p>

      <div class="srs-boxes">
        <div class="srs-box-item">
          <div class="srs-box-num">${srs.counts[1]}</div>
          <div class="srs-box-label">กล่อง 1 (1 วัน)</div>
        </div>
        <div class="srs-box-item">
          <div class="srs-box-num">${srs.counts[2]}</div>
          <div class="srs-box-label">กล่อง 2 (3 วัน)</div>
        </div>
        <div class="srs-box-item">
          <div class="srs-box-num">${srs.counts[3]}</div>
          <div class="srs-box-label">กล่อง 3 (7 วัน)</div>
        </div>
        <div class="srs-box-item mastered">
          <div class="srs-box-num">${srs.counts[4]}</div>
          <div class="srs-box-label">กล่อง 4 (คล่อง)</div>
        </div>
      </div>

      ${actionArea}
    </section>
  `;
}

// --- Render Single Lesson Card with Thumbnail Illustration ---
function buildLessonCardHtml(l, pausedLessonId) {
  const cat = getLessonCategory(l);
  const info = state.progress.completedLessons[l.id];
  const isPaused = pausedLessonId === l.id;
  const isNew = cat !== "root" && isRecentDate(l.addedDate || l.publishedDate, 3);

  const cardClassMap = {
    daily: "daily-card",
    life: "life-card",
    media: "media-card",
    root: "",
  };
  const badgeClassMap = {
    daily: "daily-tag",
    life: "life-tag",
    media: "media-tag",
    root: "",
  };
  const badgeTextMap = {
    daily: `📰 ${l.source || "ข่าวรายวัน"} • ${l.level || "B1"}`,
    life: `💬 ชีวิตประจำวัน & งาน • ${l.level || "A2-B1"}`,
    media: `🎬 หนัง & เพลง • ${l.level || "A2-B1"}`,
    root: `${l.level || "A2"} • Word Family`,
  };

  const visualHtml = l.imageUrl
    ? `<img class="lesson-thumb" src="${escapeHtml(l.imageUrl)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.display='none';if(this.nextElementSibling)this.nextElementSibling.style.display='grid';" /><div class="lesson-icon" style="display:none;">${l.icon || "📘"}</div>`
    : `<div class="lesson-icon">${l.icon || "📘"}</div>`;

  const titleText = cat === "root" ? `${l.root} (${l.rootMeaning})` : l.root;

  return `
    <div class="lesson-card ${cardClassMap[cat] || ""} ${isPaused ? "paused" : info ? "completed" : ""}" data-id="${escapeHtml(l.id)}">
      <div class="lesson-left">
        ${visualHtml}
        <div>
          <div class="badge-row">
            <span class="badge ${badgeClassMap[cat] || ""}">${escapeHtml(badgeTextMap[cat])}</span>
            ${isNew ? `<span class="badge new-tag">🆕 ใหม่</span>` : ""}
            ${isPaused ? `<span class="badge warn-tag">⏸ เล่นค้างไว้</span>` : ""}
            ${info ? `<span class="badge done-tag">✓ ผ่านแล้ว ${info.count} ครั้ง</span>` : ""}
          </div>
          <div class="lesson-title">${escapeHtml(titleText)}</div>
          <div class="lesson-sub">${escapeHtml(l.topicTh || l.topic || "")}</div>
        </div>
      </div>
      <span>▶</span>
    </div>
  `;
}

// --- Build Category Tabs & Filtered Lesson List ---
function buildCatalogSectionHtml(pausedLessonId) {
  const all = getAllLessons();
  const dailyList = state.dailyLessons;
  const lifeList = state.packLessons.filter((l) => getLessonCategory(l) === "life");
  const mediaList = state.packLessons.filter((l) => getLessonCategory(l) === "media");
  const rootList = state.lessons;

  const tabs = [
    { id: "all", label: `✨ ทั้งหมด (${all.length})` },
    { id: "daily", label: `📰 ข่าววันนี้ (${dailyList.length})` },
    { id: "life", label: `💬 ชีวิต & งาน (${lifeList.length})` },
    { id: "media", label: `🎬 หนัง & เพลง (${mediaList.length})` },
    { id: "root", label: `📚 รากศัพท์ (${rootList.length})` },
  ];

  const tabHtml = `
    <div class="cat-tabs" role="tablist">
      ${tabs
        .map(
          (t) =>
            `<button type="button" class="cat-tab ${state.activeCategory === t.id ? "active" : ""}" data-cat="${t.id}">${t.label}</button>`
        )
        .join("")}
    </div>
  `;

  let listToShow = all;
  let headingText = `คลังบทเรียนทั้งหมด (${all.length} ด่าน)`;
  let updatedTag = state.dailyUpdatedAt ? `อัปเดต ${formatThaiDate(state.dailyUpdatedAt)}` : "";

  if (state.activeCategory === "daily") {
    listToShow = dailyList;
    headingText = `📰 ด่านข่าวอัปเดตประจำวัน (${dailyList.length} ด่าน)`;
  } else if (state.activeCategory === "life") {
    listToShow = lifeList;
    headingText = `💬 ชีวิตประจำวัน & ทำงาน (${lifeList.length} ด่าน — เพิ่มใหม่อัตโนมัติทุกเช้า)`;
    updatedTag = state.packsUpdatedAt ? `ล่าสุด ${formatThaiDate(state.packsUpdatedAt)}` : "";
  } else if (state.activeCategory === "media") {
    listToShow = mediaList;
    headingText = `🎬 ประโยคเด็ดจากหนัง & เพลง (${mediaList.length} ด่าน — เพิ่มใหม่อัตโนมัติทุกเช้า)`;
    updatedTag = state.packsUpdatedAt ? `ล่าสุด ${formatThaiDate(state.packsUpdatedAt)}` : "";
  } else if (state.activeCategory === "root") {
    listToShow = rootList;
    headingText = `📚 คลังรากศัพท์ Word Family (${rootList.length} ด่าน)`;
    updatedTag = "";
  }

  const bodyHtml = listToShow.length
    ? `<section class="lesson-grid">${listToShow.map((l) => buildLessonCardHtml(l, pausedLessonId)).join("")}</section>`
    : `<div class="empty-day-note">ยังไม่มีด่านในหมวดนี้ — ระบบจะสร้างเพิ่มให้อัตโนมัติทุกเช้า 06:00 น. (หรือกด Run workflow ใน GitHub Actions เพื่อสร้างชุดแรกทันที)</div>`;

  return `
    ${tabHtml}
    <div class="daily-header-row" style="margin-top:4px;">
      <div class="section-title">${headingText}</div>
      ${updatedTag ? `<span class="badge daily-tag">🕒 ${updatedTag}</span>` : ""}
    </div>
    ${bodyHtml}
  `;
}

// --- Views ---
function render() {
  syncTopbarUI();
  if (state.stage === "home") renderHome();
  else if (state.stage === "sync") renderSync();
  else if (state.stage === "shop") renderShop();
  else if (state.stage === "srs") renderSRS();
  else if (state.stage === "srsSummary") renderSRSSummary();
  else if (state.stage === "family") renderFamily();
  else if (state.stage === "listen") renderListen();
  else if (state.stage === "speak") renderSpeak();
  else if (state.stage === "summary") renderSummary();
}

// --- Cloud Sync View ---
function renderSync() {
  const configured = isFirebaseConfigured();
  const connected = configured && !!state.syncCode;

  let statusBadge = `<span class="badge">ยังไม่เชื่อมต่อ</span>`;
  let statusSub = "ตั้งรหัสซิงก์เดียวกันบนคอม Windows และมือถือ Android เพื่อเชื่อมข้อมูลเป็นก้อนเดียวกัน";

  if (!configured) {
    statusBadge = `<span class="badge warn-tag">ยังไม่ใส่ลิงก์ Firebase</span>`;
    statusSub = "กรุณานำลิงก์ Firebase Realtime Database ไปวางในบรรทัดที่ 1 ของไฟล์ app.js ก่อนครับ";
  } else if (connected) {
    if (state.syncStatus === "syncing") {
      statusBadge = `<span class="badge warn-tag">⏳ กำลังซิงก์...</span>`;
      statusSub = "กำลังดึงและรวมข้อมูลล่าสุดกับ Firebase";
    } else if (state.syncStatus === "err") {
      statusBadge = `<span class="badge" style="background:var(--danger-soft);color:var(--danger-text);">⚠️ ซิงก์ไม่สำเร็จ</span>`;
      statusSub = state.syncError || "ตรวจสอบอินเทอร์เน็ตหรือ Rules ใน Firebase";
    } else {
      statusBadge = `<span class="badge done-tag">✅ เชื่อมต่อแล้ว</span>`;
      statusSub = state.lastSyncAt
        ? `ซิงก์ล่าสุดเมื่อ ${formatSyncTime(state.lastSyncAt)} (ระบบจะซิงก์ให้อัตโนมัติทุกครั้งที่เล่น)`
        : "พร้อมซิงก์ข้อมูลข้ามเครื่องอัตโนมัติ";
    }
  }

  const noticeHtml = state.syncNotice
    ? `<div class="feedback ${state.syncNotice.type}">${escapeHtml(state.syncNotice.text)}</div>`
    : "";

  appEl.innerHTML = `
    <div class="shop-header">
      <button type="button" class="pill-btn" id="btnBackFromSync">← กลับหน้าหลัก</button>
      ${statusBadge}
    </div>

    ${noticeHtml}

    <section class="shop-section">
      <h3>☁️ ซิงก์ข้อมูลข้ามเครื่อง (Windows ↔ Android)</h3>
      <p class="shop-desc">ข้อมูลที่ซิงก์ให้ครบ: แต้มสะสม, ปฏิทินรายเดือน, Streak, Streak Freeze, ธีมสี, รางวัลที่ตั้งไว้, คลังทบทวน SRS และด่านที่เล่นค้างไว้</p>

      <div class="sync-status-card">
        <div>
          <div class="log-name">${connected ? "สถานะการซิงก์: เปิดใช้งานอยู่" : "สถานะการซิงก์: ยังไม่ได้เชื่อมต่อ"}</div>
          <div class="log-meta">${escapeHtml(statusSub)}</div>
        </div>
        ${connected ? `<span class="sync-code-pill">${escapeHtml(state.syncCode)}</span>` : ""}
      </div>

      ${
        !configured
          ? `<div class="feedback err">ยังไม่ได้ใส่ค่า <code>FIREBASE_DB_URL</code> ในบรรทัดที่ 1 ของไฟล์ <code>app.js</code> บน GitHub</div>`
          : !connected
            ? `
              <form id="syncConnectForm">
                <div class="sync-form-row">
                  <input type="text" id="syncCodeInput" class="shop-input" placeholder="ตั้งรหัสซิงก์ส่วนตัว (อย่างน้อย 6 ตัว เช่น EQ-XXXX-XXXX)" minlength="6" maxlength="40" required />
                  <button type="button" class="btn-buy secondary" id="btnGenSyncCode">🎲 สุ่มรหัส</button>
                </div>
                <button type="submit" class="btn btn-primary">🔗 เชื่อมต่อและซิงก์เดี๋ยวนี้</button>
              </form>
              <p class="shop-desc" style="margin-top:10px;margin-bottom:0;">
                💡 <strong>วิธีเชื่อม 2 เครื่อง:</strong> กดสุ่มรหัสหรือตั้งรหัสเองในเครื่องแรกแล้วกดเชื่อมต่อ จากนั้นนำ<strong>รหัสเดียวกันเป๊ะ</strong>มากรอกในอีกเครื่อง ระบบจะดึงแต้มและปฏิทินมาชนกันให้อัตโนมัติครับ
              </p>
            `
            : `
              <div class="sync-btn-group">
                <button type="button" class="btn btn-primary" id="btnSyncNow" ${state.syncStatus === "syncing" ? "disabled" : ""}>🔄 ซิงก์เดี๋ยวนี้</button>
                <button type="button" class="btn btn-outline" id="btnCopySyncCode">📋 คัดลอกรหัสซิงก์</button>
              </div>
              <button type="button" class="link-btn" id="btnDisconnectSync" style="margin-top:14px;margin-bottom:0;">
                🔌 ตัดการเชื่อมต่อเครื่องนี้ (ข้อมูลในเครื่องไม่หาย)
              </button>
            `
      }
    </section>
  `;

  document.getElementById("btnBackFromSync").onclick = () => {
    state.stage = "home";
    render();
  };

  const btnGen = document.getElementById("btnGenSyncCode");
  if (btnGen) {
    btnGen.onclick = () => {
      const inp = document.getElementById("syncCodeInput");
      if (inp) inp.value = generateRandomSyncCode();
    };
  }

  const form = document.getElementById("syncConnectForm");
  if (form) {
    form.onsubmit = async (e) => {
      e.preventDefault();
      const inp = document.getElementById("syncCodeInput");
      const code = (inp ? inp.value : "").trim();
      if (code.length < 6) {
        state.syncNotice = { type: "err", text: "กรุณาตั้งรหัสซิงก์อย่างน้อย 6 ตัวอักษรเพื่อความปลอดภัยครับ" };
        renderSync();
        return;
      }
      saveSyncCode(code);
      state.syncNotice = null;
      await syncWithCloud(true);
    };
  }

  const btnNow = document.getElementById("btnSyncNow");
  if (btnNow) {
    btnNow.onclick = () => syncWithCloud(true);
  }

  const btnCopy = document.getElementById("btnCopySyncCode");
  if (btnCopy) {
    btnCopy.onclick = async () => {
      try {
        await navigator.clipboard.writeText(state.syncCode);
        state.syncNotice = { type: "ok", text: `คัดลอกรหัส "${state.syncCode}" แล้ว นำไปวางในอีกเครื่องได้เลยครับ` };
      } catch (_) {
        state.syncNotice = { type: "info", text: `รหัสซิงก์ของคุณคือ: ${state.syncCode}` };
      }
      renderSync();
    };
  }

  const btnDisc = document.getElementById("btnDisconnectSync");
  if (btnDisc) {
    btnDisc.onclick = () => {
      saveSyncCode("");
      state.syncStatus = "idle";
      state.lastSyncAt = 0;
      state.syncError = "";
      state.syncNotice = { type: "info", text: "ตัดการเชื่อมต่อคลาวด์แล้ว (ข้อมูลเดิมยังอยู่ในเครื่องนี้ครบ)" };
      renderSync();
    };
  }
}

function renderHome() {
  const streak = calculateStreak(state.progress.history, state.progress.frozenDates);
  const todayKey = getLocalDateKey();
  const todayCount = state.progress.history[todayKey] || 0;
  const totalGreenDays = Object.values(state.progress.history).filter((c) => c > 0).length;
  const monthLabel = `${THAI_MONTHS[state.calendarMonth]} ${state.calendarYear + 543}`;
  const pausedLessonId =
    state.savedSession && state.savedSession.kind === "lesson" ? state.savedSession.lessonId : null;

  appEl.innerHTML = `
    ${buildWelcomeCardHtml(totalGreenDays)}
    ${buildResumeBannerHtml()}

    <section class="dashboard-card">
      <div class="stats-row">
        <div class="mini-stat">
          <div class="mini-stat-val">🔥 ${streak}</div>
          <div class="mini-stat-label">Streak (วันติดกัน)</div>
          ${
            state.progress.streakFreezes > 0
              ? `<div class="mini-stat-hint">❄️ Freeze ×${state.progress.streakFreezes}</div>`
              : ""
          }
        </div>
        <div class="mini-stat clickable" id="statOpenShop" role="button" tabindex="0">
          <div class="mini-stat-val">⭐ ${state.progress.points}</div>
          <div class="mini-stat-label">แต้มสะสม</div>
          <div class="mini-stat-hint">🛍️ แลกของรางวัล ›</div>
        </div>
        <div class="mini-stat">
          <div class="mini-stat-val">🟩 ${totalGreenDays}</div>
          <div class="mini-stat-label">วันที่ฝึกสำเร็จ</div>
        </div>
      </div>

      ${
        state.autoFreezeNotice
          ? `<div class="status-banner ice">${state.autoFreezeNotice}</div>`
          : ""
      }

      <div class="status-banner ${todayCount > 0 ? "done" : "pending"}">
        ${
          todayCount > 0
            ? `✅ เช็กอินวันนี้แล้ว (${todayCount} ด่าน) — แตะวันที่ในปฏิทินเพื่อดูประวัติที่ฝึกได้เลย`
            : "⏳ วันนี้ยังไม่ได้เช็กอิน — เล่นจบ 1 ด่านเพื่อเปิดช่องสีเขียววันนี้"
        }
      </div>

      <div class="calendar-box">
        <div class="cal-nav">
          <div class="cal-nav-left">
            <button type="button" class="cal-nav-btn" id="btnPrevMonth" title="เดือนก่อนหน้า">‹</button>
            <span class="cal-month-title">${monthLabel}</span>
            <button type="button" class="cal-nav-btn" id="btnNextMonth" title="เดือนถัดไป">›</button>
          </div>
          <button type="button" class="cal-nav-btn" id="btnJumpToday">วันนี้</button>
        </div>

        <div class="cal-weekdays">
          <span>อา.</span><span>จ.</span><span>อ.</span><span>พ.</span><span>พฤ.</span><span>ศ.</span><span>ส.</span>
        </div>

        <div class="cal-grid">${buildMonthlyCalendarHtml()}</div>

        <div class="cal-legend">
          <span class="legend-item"><span class="legend-dot"></span>ยังไม่ฝึก</span>
          <span class="legend-item"><span class="legend-dot lvl-1"></span>1 ด่าน</span>
          <span class="legend-item"><span class="legend-dot lvl-2"></span>2 ด่าน</span>
          <span class="legend-item"><span class="legend-dot lvl-3"></span>3+ ด่าน</span>
          <span class="legend-item"><span class="legend-dot frozen"></span>Freeze</span>
        </div>

        ${buildDayDetailHtml()}
      </div>

      <button class="surprise-btn" id="btnSurprise">
        🎲 Surprise Me — สุ่มด่านฝึกทันที (3–5 นาที)
      </button>
    </section>

    ${buildSRSCardHtml()}

    ${buildCatalogSectionHtml(pausedLessonId)}
  `;

  const btnDismissWelcome = document.getElementById("btnDismissWelcome");
  if (btnDismissWelcome) {
    btnDismissWelcome.onclick = () => {
      state.welcomeDismissed = true;
      localStorage.setItem(WELCOME_KEY, "1");
      render();
    };
  }

  const btnResume = document.getElementById("btnResumeSession");
  if (btnResume) btnResume.onclick = resumeSavedSession;
  const btnDiscard = document.getElementById("btnDiscardSession");
  if (btnDiscard) {
    btnDiscard.onclick = () => {
      clearSavedSession();
      render();
    };
  }

  document.getElementById("statOpenShop").onclick = openShop;

  const btnSRSDue = document.getElementById("btnStartSRSDue");
  if (btnSRSDue) btnSRSDue.onclick = () => startSRSSession(true);
  const btnSRSAll = document.getElementById("btnStartSRSAll");
  if (btnSRSAll) btnSRSAll.onclick = () => startSRSSession(false);

  document.getElementById("btnPrevMonth").onclick = () => {
    state.calendarMonth--;
    if (state.calendarMonth < 0) {
      state.calendarMonth = 11;
      state.calendarYear--;
    }
    render();
  };

  document.getElementById("btnNextMonth").onclick = () => {
    state.calendarMonth++;
    if (state.calendarMonth > 11) {
      state.calendarMonth = 0;
      state.calendarYear++;
    }
    render();
  };

  document.getElementById("btnJumpToday").onclick = () => {
    const now = new Date();
    state.calendarYear = now.getFullYear();
    state.calendarMonth = now.getMonth();
    state.selectedDateKey = getLocalDateKey(now);
    render();
  };

  document.querySelectorAll(".cal-day").forEach((btn) => {
    btn.onclick = () => {
      state.selectedDateKey = btn.dataset.date;
      render();
    };
  });

  document.querySelectorAll("[data-replay-id]").forEach((btn) => {
    btn.onclick = () => startLesson(btn.dataset.replayId);
  });

  const btnAddMore = document.getElementById("btnPracticeMoreToday");
  if (btnAddMore) btnAddMore.onclick = startSurpriseLesson;

  document.getElementById("btnSurprise").onclick = startSurpriseLesson;

  document.querySelectorAll(".cat-tab").forEach((tab) => {
    tab.onclick = () => {
      state.activeCategory = tab.dataset.cat;
      render();
    };
  });

  document.querySelectorAll(".lesson-card").forEach((card) => {
    card.addEventListener("click", () => openLessonFromList(card.dataset.id));
  });
}

// --- SRS Review Stage ---
function renderSRS() {
  const item = state.srsQueue[state.srsIdx];
  if (!item) {
    clearSavedSession();
    state.stage = "home";
    render();
    return;
  }

  const liveItem = state.progress.srsItems[item.key] || item;
  const progressText = `ทบทวน ${state.srsIdx + 1}/${state.srsQueue.length} • กล่อง ${liveItem.box}`;

  if (item.type === "listen") {
    const displaySentence = state.srsAnswered
      ? replaceBlankInSentence(item.sentence, item.blankWord, `<span class="word-hit">${escapeHtml(item.blankWord)}</span>`)
      : replaceBlankInSentence(item.sentence, item.blankWord, `<span class="blank-slot">_____</span>`);

    appEl.innerHTML = `
      <div class="card">
        <div class="stage-header">
          <button class="pill-btn" id="btnBackHome">⏸ พักไว้ก่อน (กลับหน้าหลัก)</button>
          <span class="badge warn-tag">🧠 SRS ฟังเติมคำ • ${escapeHtml(item.root)}</span>
          <span class="badge">${progressText}</span>
        </div>

        <div class="sentence-box">${displaySentence}</div>

        <div class="audio-row">
          <button class="btn btn-outline" id="btnSRSPlay">🔊 ฟังเสียง (${state.speechRate}x)</button>
          <button class="btn btn-outline" id="btnSRSPlaySlow">🐢 ฟังช้าพิเศษ (0.7x)</button>
        </div>

        <div class="options-grid">
          ${item.options
            .map(
              (opt) => `
            <button class="btn btn-option ${
              state.srsAnswered && opt.toLowerCase() === item.blankWord.toLowerCase() ? "correct" : ""
            }" data-srs-opt="${escapeHtml(opt)}" ${state.srsAnswered ? "disabled" : ""}>
              ${escapeHtml(opt)}
            </button>
          `
            )
            .join("")}
        </div>

        <div id="srsFeedback">
          ${
            state.srsAnswered
              ? `<div class="feedback ok"><strong>${
                  state.srsFirstTryClean ? "ยอดเยี่ยม! เลื่อนขึ้นกล่อง " + liveItem.box + " (+5 ⭐)" : "ตอบถูกแล้ว! ข้อนี้เก็บไว้ซ้อมกล่อง 1 ต่อพรุ่งนี้ครับ"
                }</strong><div style="margin-top:4px;">${escapeHtml(item.thai)}</div></div>`
              : ""
          }
        </div>

        <button class="btn btn-primary" id="btnSRSNext" ${state.srsAnswered ? "" : "disabled"}>
          ${state.srsIdx + 1 < state.srsQueue.length ? "ข้อถัดไป →" : "จบการทบทวน ดูสรุปผล 🎉"}
        </button>
      </div>
    `;

    document.getElementById("btnBackHome").onclick = goHomePreservingProgress;
    document.getElementById("btnSRSPlay").onclick = () => speakText(item.sentence);
    document.getElementById("btnSRSPlaySlow").onclick = () => speakText(item.sentence, 0.7);

    document.querySelectorAll("[data-srs-opt]").forEach((btn) => {
      btn.onclick = () => {
        const picked = btn.dataset.srsOpt;
        if (picked.toLowerCase() === item.blankWord.toLowerCase()) {
          state.srsAnswered = true;
          updateSRSResult(item.key, state.srsFirstTryClean);
          saveCurrentSession();
          speakText(item.sentence);
          render();
        } else {
          state.srsFirstTryClean = false;
          saveCurrentSession();
          btn.classList.add("wrong");
          btn.disabled = true;
          document.getElementById("srsFeedback").innerHTML =
            `<div class="feedback err">ยังไม่ตรง ลองกดฟังเสียงแล้วเลือกใหม่อีกครั้งครับ</div>`;
        }
      };
    });

    document.getElementById("btnSRSNext").onclick = goNextSRSItem;
    return;
  }

  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  const hasMissedWord = state.lastWordStatuses && state.lastWordStatuses.some((w) => !w.hit);
  const sentenceDisplay = state.lastWordStatuses
    ? state.lastWordStatuses
        .map(
          (w) =>
            `<span class="${w.hit ? "word-hit" : "word-miss"}" data-speak-word="${escapeHtml(w.raw)}" title="แตะเพื่อฟังคำนี้">${escapeHtml(w.raw)}</span>`
        )
        .join(" ")
    : escapeHtml(item.sentence);

  let feedbackHtml = "";
  if (state.lastAccuracy !== null && !state.useFallback) {
    const pass = state.lastAccuracy >= 80;
    feedbackHtml = `
      <div class="feedback ${pass ? "ok" : "err"}">
        <strong>ความแม่นยำ: ${state.lastAccuracy}%</strong> ${
          pass
            ? state.srsFirstTryClean
              ? `— ผ่าน! เลื่อนขึ้นกล่อง ${liveItem.box} (+5 ⭐)`
              : "— ผ่านแล้ว! (เก็บไว้ทวนกล่อง 1 อีกครั้งพรุ่งนี้)"
            : "— ยังไม่ถึง 80% ลองแตะคำสีแดงฟังเสียงแล้วพูดใหม่ครับ"
        }
        <div style="margin-top:4px;font-size:0.86rem;">เสียงที่ระบบจับได้: "${escapeHtml(state.lastTranscript)}"</div>
      </div>
    `;
  } else if (state.useFallback && state.srsAnswered) {
    feedbackHtml = `<div class="feedback ok"><strong>เรียงประโยคถูกต้อง!</strong> เลื่อนกล่องเรียบร้อยครับ</div>`;
  }

  appEl.innerHTML = `
    <div class="card">
      <div class="stage-header">
        <button class="pill-btn" id="btnBackHome">⏸ พักไว้ก่อน (กลับหน้าหลัก)</button>
        <span class="badge warn-tag">🧠 SRS ฝึกพูด • ${escapeHtml(item.root)}</span>
        <span class="badge">${progressText}</span>
      </div>

      <div class="sentence-box">
        <div>${sentenceDisplay}</div>
        ${hasMissedWord ? `<div class="tap-hint">💡 แตะที่คำสีแดงเพื่อฟังเสียงเจ้าของภาษาแท้ทีละคำ</div>` : ""}
        <div style="font-size:0.92rem;font-weight:400;color:var(--muted);margin-top:8px;">${escapeHtml(item.thai)}</div>
      </div>

      ${item.pronounceTip ? `<div class="speak-tip-box">🗣️ <strong>ทริคออกเสียงให้ชัด:</strong> ${escapeHtml(item.pronounceTip)}</div>` : ""}

      <div class="audio-row">
        <button class="btn btn-outline" id="btnSRSSample">🔊 ฟังตัวอย่าง (${state.speechRate}x)</button>
        <button class="btn btn-outline" id="btnSRSSampleSlow">🐢 ฟังช้าพิเศษ (0.7x)</button>
      </div>

      ${
        !state.useFallback
          ? `
            ${
              SpeechRec
                ? `<button class="btn btn-mic ${state.isRecording ? "recording" : ""}" id="btnMic">
                    ${state.isRecording ? "🛑 กำลังฟัง... (แตะเพื่อหยุด)" : "🎙️ กดแล้วอ่านประโยคด้านบน"}
                   </button>`
                : `<div class="feedback info">เบราว์เซอร์นี้ไม่รองรับไมค์ สามารถใช้โหมดเรียงคำด้านล่างแทนได้ครับ</div>`
            }
            ${feedbackHtml}
            <button class="link-btn" id="btnToggleFallback">ไม่สะดวกใช้ไมค์? สลับเป็นโหมดเรียงคำ</button>
          `
          : `
            <p style="font-size:0.9rem;color:var(--muted);margin-bottom:8px;">แตะคำด้านล่างเพื่อเรียงประโยคให้ถูกต้อง:</p>
            <div class="fallback-zone">
              ${
                state.fallbackSelected.length
                  ? state.fallbackSelected
                      .map((w, idx) => `<button class="word-chip" data-sel="${idx}">${escapeHtml(w.text)}</button>`)
                      .join("")
                  : `<span style="color:var(--muted);font-size:0.88rem;">แตะคำเพื่อนำมาวางที่นี่...</span>`
              }
            </div>
            <div class="chip-pool">
              ${state.fallbackPool
                .map((w) => `<button class="word-chip ${w.used ? "used" : ""}" data-pool="${w.id}">${escapeHtml(w.text)}</button>`)
                .join("")}
            </div>
            ${feedbackHtml}
            <button class="link-btn" id="btnToggleFallback">กลับไปใช้โหมดพูดผ่านไมค์</button>
          `
      }

      <button class="btn btn-primary" id="btnSRSNext" ${state.srsAnswered ? "" : "disabled"}>
        ${state.srsIdx + 1 < state.srsQueue.length ? "ข้อถัดไป →" : "จบการทบทวน ดูสรุปผล 🎉"}
      </button>
      ${
        !state.srsAnswered
          ? `<button class="link-btn" id="btnSRSSkip">ข้ามข้อนี้ไปก่อน (คงไว้กล่อง 1)</button>`
          : ""
      }
    </div>
  `;

  document.getElementById("btnBackHome").onclick = goHomePreservingProgress;
  document.getElementById("btnSRSSample").onclick = () => speakText(item.sentence);
  document.getElementById("btnSRSSampleSlow").onclick = () => speakText(item.sentence, 0.7);

  document.querySelectorAll("[data-speak-word]").forEach((el) => {
    el.onclick = () => {
      const clean = el.dataset.speakWord.replace(/[^a-zA-Z0-9'-]/g, "");
      if (clean) playWordNativeThenExample(clean);
    };
  });

  document.getElementById("btnToggleFallback").onclick = () => {
    stopAudioAndMic();
    state.useFallback = !state.useFallback;
    render();
  };

  const btnMic = document.getElementById("btnMic");
  if (btnMic && SpeechRec) {
    btnMic.onclick = () => {
      if (state.isRecording) {
        stopAudioAndMic();
        render();
        return;
      }

      stopNativeAudioOnly();
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
      focusAudio.setMicMuted(true);

      recognition = new SpeechRec();
      recognition.lang = "en-US";
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      state.isRecording = true;
      render();

      recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        const { accuracy, statuses } = evaluateSpeech(item.sentence, transcript);
        state.isRecording = false;
        focusAudio.setMicMuted(false);
        state.lastTranscript = transcript;
        state.lastAccuracy = accuracy;
        state.lastWordStatuses = statuses;

        if (accuracy >= 80) {
          if (!state.srsAnswered) {
            state.srsAnswered = true;
            updateSRSResult(item.key, state.srsFirstTryClean);
          }
        } else {
          state.srsFirstTryClean = false;
        }
        saveCurrentSession();
        render();
      };

      recognition.onerror = (event) => {
        state.isRecording = false;
        focusAudio.setMicMuted(false);
        state.lastTranscript = `(จับเสียงไม่สำเร็จ: ${event.error})`;
        state.lastAccuracy = 0;
        render();
      };

      recognition.onend = () => {
        focusAudio.setMicMuted(false);
        if (state.isRecording) {
          state.isRecording = false;
          render();
        }
      };

      recognition.start();
    };
  }

  document.querySelectorAll("[data-pool]").forEach((btn) => {
    btn.onclick = () => {
      const id = Number(btn.dataset.pool);
      const chip = state.fallbackPool.find((x) => x.id === id);
      if (!chip || chip.used) return;
      chip.used = true;
      state.fallbackSelected.push(chip);

      const built = state.fallbackSelected.map((x) => x.text).join(" ");
      if (normalizeToken(built) === normalizeToken(item.sentence)) {
        if (!state.srsAnswered) {
          state.srsAnswered = true;
          updateSRSResult(item.key, state.srsFirstTryClean);
          saveCurrentSession();
        }
        speakText(item.sentence);
      }
      render();
    };
  });

  document.querySelectorAll("[data-sel]").forEach((btn) => {
    btn.onclick = () => {
      if (state.srsAnswered) return;
      const idx = Number(btn.dataset.sel);
      const [removed] = state.fallbackSelected.splice(idx, 1);
      const poolItem = state.fallbackPool.find((x) => x.id === removed.id);
      if (poolItem) poolItem.used = false;
      render();
    };
  });

  document.getElementById("btnSRSNext").onclick = goNextSRSItem;
  const btnSkip = document.getElementById("btnSRSSkip");
  if (btnSkip) {
    btnSkip.onclick = () => {
      updateSRSResult(item.key, false);
      goNextSRSItem();
    };
  }
}

function goNextSRSItem() {
  if (state.srsIdx + 1 < state.srsQueue.length) {
    setupSRSItem(state.srsIdx + 1);
    saveCurrentSession();
    render();
    const nextItem = state.srsQueue[state.srsIdx];
    if (nextItem && nextItem.type === "listen") {
      speakText(nextItem.sentence);
    }
  } else {
    stopAudioAndMic();
    clearSavedSession();
    state.stage = "srsSummary";
    render();
  }
}

function renderSRSSummary() {
  appEl.innerHTML = `
    <div class="card" style="text-align:center;">
      <div style="font-size:3rem;">🧠✨</div>
      <h2 style="margin:8px 0;">ทบทวนคำติดขัดครบแล้ว!</h2>
      <p style="color:var(--muted);">สมองจะจำคำที่เคยพลาดได้แม่นขึ้นทุกครั้งที่วนกลับมาซ้อมครับ</p>

      <div class="summary-stats">
        <div class="stat-box">
          <div class="stat-val">+${state.srsPointsEarned}</div>
          <div class="stat-label">แต้มทบทวนที่ได้</div>
        </div>
        <div class="stat-box">
          <div class="stat-val">${state.srsPassedCount}/${state.srsQueue.length}</div>
          <div class="stat-label">ผ่านในรอบแรก</div>
        </div>
        <div class="stat-box">
          <div class="stat-val">${state.srsPromotedCount}</div>
          <div class="stat-label">ข้อที่ได้เลื่อนกล่อง</div>
        </div>
      </div>

      <button class="btn btn-primary" id="btnFinishSRS">กลับหน้าหลัก</button>
    </div>
  `;

  document.getElementById("btnFinishSRS").onclick = () => {
    state.stage = "home";
    render();
  };
}

// --- Point Shop View ---
function renderShop() {
  const pts = state.progress.points;
  const freezes = state.progress.streakFreezes;
  const canBuyFreeze = pts >= FREEZE_COST && freezes < MAX_FREEZES;

  const noticeHtml = state.shopNotice
    ? `<div class="feedback ${state.shopNotice.type}">${escapeHtml(state.shopNotice.text)}</div>`
    : "";

  const themesHtml = THEMES.map((t) => {
    const unlocked = state.progress.unlockedThemes.includes(t.id);
    const isActive = state.progress.activeTheme === t.id;
    let actionBtn = "";
    if (isActive) {
      actionBtn = `<button type="button" class="btn-buy secondary" disabled>✓ กำลังใช้งาน</button>`;
    } else if (unlocked) {
      actionBtn = `<button type="button" class="btn-buy" data-apply-theme="${t.id}">เลือกใช้ธีมนี้</button>`;
    } else {
      actionBtn = `<button type="button" class="btn-buy" data-buy-theme="${t.id}" ${
        pts >= t.cost ? "" : "disabled"
      }>ปลดล็อก (${t.cost} ⭐)</button>`;
    }

    return `
      <div class="theme-card ${isActive ? "active" : ""}">
        <div>
          <div class="theme-swatch-row">
            <span class="theme-swatch" style="background:${t.swatch};"></span>
            <span class="theme-name">${t.name}</span>
          </div>
          <div class="theme-sub" style="margin-top:4px;">${t.desc}</div>
        </div>
        ${actionBtn}
      </div>
    `;
  }).join("");

  const rewardsHtml = state.progress.customRewards.length
    ? state.progress.customRewards
        .map(
          (rw) => `
      <div class="reward-item">
        <div>
          <div class="log-name">🎁 ${escapeHtml(rw.title)}</div>
          <div class="log-meta">ใช้ ${rw.cost} แต้ม</div>
        </div>
        <div class="reward-actions">
          <button type="button" class="btn-buy" data-redeem-id="${rw.id}" ${
            pts >= rw.cost ? "" : "disabled"
          }>แลกเลย</button>
          <button type="button" class="btn-del" data-del-reward="${rw.id}" title="ลบรางวัลนี้">🗑️</button>
        </div>
      </div>
    `
        )
        .join("")
    : `<div class="empty-day-note">ยังไม่มีรางวัลชีวิตจริง ลองตั้งรางวัลให้ตัวเองด้านบนได้เลยครับ</div>`;

  const historyHtml = state.progress.redeemHistory.length
    ? state.progress.redeemHistory
        .slice(0, 10)
        .map(
          (h) => `
      <div class="history-item">
        <span>✅ ${escapeHtml(h.title)}</span>
        <span style="color:var(--muted);">-${h.cost} ⭐ • ${h.dateText}</span>
      </div>
    `
        )
        .join("")
    : `<div class="empty-day-note" style="margin-bottom:0;">ยังไม่มีประวัติการแลกรางวัล</div>`;

  appEl.innerHTML = `
    <div class="shop-header">
      <button type="button" class="pill-btn" id="btnBackFromShop">← กลับหน้าหลัก</button>
      <div class="shop-balance">⭐ แต้มคงเหลือ: ${pts} แต้ม</div>
    </div>

    ${noticeHtml}

    <section class="shop-section">
      <h3>🛡️ ไอเทมช่วยรักษาสถิติ</h3>
      <p class="shop-desc">หากวันไหนติดธุระจนลืมเล่น ระบบจะใช้ Streak Freeze แช่แข็งวันนั้นให้อัตโนมัติ (เก็บได้สูงสุด ${MAX_FREEZES} ชิ้น)</p>
      <div class="shop-item-row">
        <div class="shop-item-left">
          <div class="shop-item-icon">❄️</div>
          <div>
            <div class="log-name">Streak Freeze (กันวันขาด 1 วัน)</div>
            <div class="log-meta">มีอยู่แล้ว: <strong>${freezes}/${MAX_FREEZES} ชิ้น</strong></div>
          </div>
        </div>
        <button type="button" class="btn-buy" id="btnBuyFreeze" ${canBuyFreeze ? "" : "disabled"}>
          ${freezes >= MAX_FREEZES ? "เต็มแล้ว" : `ซื้อ (${FREEZE_COST} ⭐)`}
        </button>
      </div>
    </section>

    <section class="shop-section">
      <h3>🎨 ธีมหน้าจอ (ปลดล็อกถาวร)</h3>
      <p class="shop-desc">เปลี่ยนบรรยากาศการฝึกให้ไม่จำเจ ซื้อครั้งเดียวสลับใช้ได้ตลอด</p>
      <div class="theme-grid">${themesHtml}</div>
    </section>

    <section class="shop-section">
      <h3>🎁 รางวัลชีวิตจริง (ตั้งเองได้)</h3>
      <p class="shop-desc">ตั้งรางวัลที่อยากให้ตัวเองเมื่อเก็บแต้มครบ เพื่อสร้างแรงจูงใจให้ฝึกต่อเนื่อง</p>
      <form class="reward-form" id="rewardForm">
        <input type="text" id="rewardTitle" class="shop-input" placeholder="เช่น ซื้อขนมของโปรด, ดูซีรีส์ 1 ตอน..." maxlength="60" required />
        <input type="number" id="rewardCost" class="shop-input" placeholder="แต้ม" min="10" max="9999" value="50" required />
        <button type="submit" class="btn-buy">➕ เพิ่ม</button>
      </form>
      <div class="reward-list">${rewardsHtml}</div>
    </section>

    <section class="shop-section">
      <h3>📜 ประวัติการแลกล่าสุด</h3>
      <p class="shop-desc">บันทึกของรางวัลและไอเทมที่คุณแลกไปแล้ว</p>
      <div class="history-list">${historyHtml}</div>
    </section>
  `;

  document.getElementById("btnBackFromShop").onclick = () => {
    state.stage = "home";
    render();
  };

  document.getElementById("btnBuyFreeze").onclick = () => {
    if (state.progress.points < FREEZE_COST || state.progress.streakFreezes >= MAX_FREEZES) return;
    state.progress.points -= FREEZE_COST;
    state.progress.streakFreezes += 1;
    addRedeemHistory("❄️ ซื้อ Streak Freeze (1 ชิ้น)", FREEZE_COST);
    saveProgress(state.progress);
    state.shopNotice = {
      type: "ok",
      text: `ซื้อ Streak Freeze สำเร็จ! ตอนนี้คุณมีไว้กันเหนียวทั้งหมด ${state.progress.streakFreezes} ชิ้น`,
    };
    render();
  };

  document.querySelectorAll("[data-buy-theme]").forEach((btn) => {
    btn.onclick = () => {
      const id = btn.dataset.buyTheme;
      const theme = THEMES.find((t) => t.id === id);
      if (!theme || state.progress.points < theme.cost) return;
      state.progress.points -= theme.cost;
      if (!state.progress.unlockedThemes.includes(id)) {
        state.progress.unlockedThemes.push(id);
      }
      state.progress.activeTheme = id;
      applyTheme(id);
      addRedeemHistory(`🎨 ปลดล็อกธีม ${theme.name}`, theme.cost);
      saveProgress(state.progress);
      state.shopNotice = { type: "ok", text: `ปลดล็อกและเปลี่ยนเป็นธีม ${theme.name} เรียบร้อยแล้ว!` };
      render();
    };
  });

  document.querySelectorAll("[data-apply-theme]").forEach((btn) => {
    btn.onclick = () => {
      const id = btn.dataset.applyTheme;
      const theme = THEMES.find((t) => t.id === id);
      if (!theme) return;
      state.progress.activeTheme = id;
      applyTheme(id);
      saveProgress(state.progress);
      state.shopNotice = { type: "ok", text: `เปลี่ยนเป็นธีม ${theme.name} แล้วครับ` };
      render();
    };
  });

  document.getElementById("rewardForm").onsubmit = (e) => {
    e.preventDefault();
    const titleInput = document.getElementById("rewardTitle");
    const costInput = document.getElementById("rewardCost");
    const title = titleInput.value.trim();
    const cost = Math.max(10, Math.min(9999, parseInt(costInput.value, 10) || 50));
    if (!title) return;

    state.progress.customRewards.unshift({
      id: `rw-${Date.now()}`,
      title,
      cost,
    });
    saveProgress(state.progress);
    state.shopNotice = { type: "ok", text: `เพิ่มรางวัล "${title}" (${cost} แต้ม) เรียบร้อยแล้ว` };
    render();
  };

  document.querySelectorAll("[data-redeem-id]").forEach((btn) => {
    btn.onclick = () => {
      const rw = state.progress.customRewards.find((r) => r.id === btn.dataset.redeemId);
      if (!rw || state.progress.points < rw.cost) return;
      state.progress.points -= rw.cost;
      addRedeemHistory(`🎁 ${rw.title}`, rw.cost);
      saveProgress(state.progress);
      state.shopNotice = {
        type: "ok",
        text: `🎉 แลกรางวัล "${rw.title}" สำเร็จ! ให้รางวัลตัวเองได้เลยครับ`,
      };
      render();
    };
  });

  document.querySelectorAll("[data-del-reward]").forEach((btn) => {
    btn.onclick = () => {
      state.progress.customRewards = state.progress.customRewards.filter(
        (r) => r.id !== btn.dataset.delReward
      );
      saveProgress(state.progress);
      state.shopNotice = null;
      render();
    };
  });
}

function addRedeemHistory(title, cost) {
  const now = new Date();
  const dateText = `${now.getDate()}/${now.getMonth() + 1}/${now.getFullYear() + 543} ${String(
    now.getHours()
  ).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  state.progress.redeemHistory.unshift({ title, cost, dateText });
  if (state.progress.redeemHistory.length > 30) {
    state.progress.redeemHistory = state.progress.redeemHistory.slice(0, 30);
  }
}

function renderStageHeader(stepNum, label) {
  return `
    <div class="stage-header">
      <button class="pill-btn" id="btnBackHome">⏸ พักไว้ก่อน</button>
      <div class="step-dots" aria-label="${label}">
        <span class="dot ${stepNum >= 1 ? "active" : ""}"></span>
        <span class="dot ${stepNum >= 2 ? "active" : ""}"></span>
        <span class="dot ${stepNum >= 3 ? "active" : ""}"></span>
      </div>
      <span class="badge">${label}</span>
    </div>
  `;
}

// --- Stage 1: Word Family / News / Real-Life & Work / Movies & Songs ---
function renderFamily() {
  const l = state.lesson;
  const cat = getLessonCategory(l);
  const stageLabels = {
    daily: "1/3 ศัพท์ข่าวประจำวัน",
    life: "1/3 ชีวิตประจำวัน & งาน",
    media: "1/3 หนัง & เพลง",
    root: "1/3 Word Family",
  };
  const stageLabel = stageLabels[cat] || "1/3 เรียนรู้ศัพท์";

  const coverHtml = l.imageUrl
    ? `
      <figure class="cover-figure">
        <img class="cover-img" src="${escapeHtml(l.imageUrl)}" alt="${escapeHtml(l.topic || l.root)}" referrerpolicy="no-referrer" onerror="this.parentElement.style.display='none';" />
        ${l.imageCredit ? `<figcaption class="cover-credit">${escapeHtml(l.imageCredit)}</figcaption>` : ""}
      </figure>
    `
    : "";

  const briefBtnLabel =
    cat === "daily" ? "🔊 ฟังสรุปข่าวทั้งหมด" : cat === "media" ? "🔊 ฟังฉาก/ประโยคตัวอย่าง" : "🔊 ฟังบทสนทนาตัวอย่าง";

  const newsBriefHtml = l.newsSummary
    ? `
      <div class="news-brief-box">
        <div class="news-brief-en">${escapeHtml(l.newsSummary)}</div>
        ${l.newsSummaryTh ? `<div class="news-brief-th">🇹🇭 ${escapeHtml(l.newsSummaryTh)}</div>` : ""}
        <div class="news-brief-actions">
          <button type="button" class="btn-mini" id="btnReadNewsBrief">${briefBtnLabel}</button>
          ${
            l.sourceUrl
              ? `<a class="news-source-link" href="${escapeHtml(l.sourceUrl)}" target="_blank" rel="noopener noreferrer">อ่านข่าวต้นฉบับ (${escapeHtml(l.source || "RSS")}) ↗</a>`
              : ""
          }
        </div>
      </div>
    `
    : "";

  appEl.innerHTML = `
    <div class="card">
      ${renderStageHeader(1, stageLabel)}
      ${coverHtml}

      <div class="root-banner">
        <div class="big-icon">${l.icon || "📘"}</div>
        <h2>${escapeHtml(l.root)}</h2>
        <p>${escapeHtml(cat === "root" ? `${l.rootMeaning} — ${l.topicTh}` : l.topicTh || l.rootMeaning)}</p>
      </div>

      ${newsBriefHtml}
      ${l.rootTip ? `<div class="root-tip-box">🧠 <strong>ทริคประจำด่านนี้:</strong> ${escapeHtml(l.rootTip)}</div>` : ""}

      <p style="font-size:0.88rem;color:var(--muted);margin-bottom:10px;">
        แตะที่การ์ดเพื่อฟังเสียงอ่าน (ขีดเส้นใต้ในคำอ่านไทย = พยางค์ที่ต้องเน้นเสียงหนัก):
      </p>
      <div class="family-list">
        ${l.family
          .map((f, idx) => {
            const expanded = state.expandedDictIdx[idx];
            const firstToken = String(f.word || "").trim().split(/\s+/)[0].toLowerCase().replace(/[^a-z'-]/g, "");
            const cached = dictCache[firstToken];
            const statusText = state.audioSourceStatus[idx] || "";
            let dictHtml = "";

            if (expanded) {
              if (!cached || (cached.ok && !cached.translatedLoaded)) {
                dictHtml = `<div class="dict-box">กำลังดึง Dictionary และแปลเป็นไทยให้...</div>`;
              } else if (!cached.ok) {
                dictHtml = `<div class="dict-box">ไม่พบข้อมูลเพิ่มเติมสำหรับคำนี้ (หรือออฟไลน์อยู่)</div>`;
              } else {
                dictHtml = `
                  <div class="dict-box">
                    ${
                      cached.extraDef
                        ? `<div class="dict-row">
                             <div><strong>คำอธิบายเพิ่มเติม (${escapeHtml(cached.word)}):</strong> ${escapeHtml(cached.extraDef)}</div>
                             ${cached.extraDefTh ? `<div class="dict-th">🇹🇭 แปล: ${escapeHtml(cached.extraDefTh)}</div>` : ""}
                           </div>`
                        : ""
                    }
                    ${
                      cached.extraExample
                        ? `<div class="dict-row">
                             <div class="dict-ex-head">
                               <strong>ตัวอย่างเพิ่มเติม:</strong>
                               <button type="button" class="btn-mini" data-speak-extra="${escapeHtml(cached.extraExample)}">🔊 ฟังประโยคนี้</button>
                             </div>
                             <div style="margin-top:4px;">"${escapeHtml(cached.extraExample)}"</div>
                             ${cached.extraExampleTh ? `<div class="dict-th">🇹🇭 แปล: ${escapeHtml(cached.extraExampleTh)}</div>` : ""}
                           </div>`
                        : `<div class="dict-row" style="color:var(--muted);">ไม่มีประโยคตัวอย่างเพิ่มเติมใน Dictionary สำหรับคำนี้</div>`
                    }
                  </div>
                `;
              }
            }

            return `
          <div class="word-item" data-idx="${idx}">
            <div class="word-top">
              <div>
                <span class="word-main">${escapeHtml(f.word)}</span>
                <span class="word-pos">${escapeHtml(f.pos)}</span>
              </div>
              <div class="word-read-box">
                ${f.thaiRead ? `<span class="word-thai-read">🔊 ${formatThaiStress(f.thaiRead)}</span>` : ""}
                <span class="word-ipa">${escapeHtml(f.ipa)}</span>
              </div>
            </div>
            <div class="word-meaning">${escapeHtml(f.meaning)}</div>

            <div class="word-example-box">
              <div class="word-example">"${escapeHtml(f.example)}"</div>
              ${f.exampleTh ? `<div class="word-example-th">🇹🇭 ${escapeHtml(f.exampleTh)}</div>` : ""}
            </div>

            ${f.tip ? `<div class="word-tip">💡 <strong>Tip:</strong> ${escapeHtml(f.tip)}</div>` : ""}

            <div class="word-footer-row">
              <span class="native-tag" id="nativeStatus-${idx}">${statusText}</span>
              <button type="button" class="btn-mini" data-dict-idx="${idx}">
                ${expanded ? "ซ่อน Dictionary ▲" : "📖 ดูตัวอย่าง & คำแปลเพิ่ม"}
              </button>
            </div>
            ${dictHtml}
          </div>
        `;
          })
          .join("")}
      </div>
      <button class="btn btn-primary" id="btnGoListen">พร้อมแล้ว → ไปด่านฝึกฟังและเติมคำ</button>
    </div>
  `;

  document.getElementById("btnBackHome").onclick = goHomePreservingProgress;

  const btnReadNews = document.getElementById("btnReadNewsBrief");
  if (btnReadNews && l.newsSummary) {
    btnReadNews.onclick = () => speakText(l.newsSummary);
  }

  document.querySelectorAll(".word-item").forEach((el) => {
    el.onclick = () => {
      const idx = Number(el.dataset.idx);
      const f = l.family[idx];
      const tagEl = document.getElementById(`nativeStatus-${idx}`);
      if (tagEl) tagEl.textContent = "กำลังโหลดเสียง...";
      playWordNativeThenExample(f.word, f.example, (status) => {
        state.audioSourceStatus[idx] = status;
        const liveTag = document.getElementById(`nativeStatus-${idx}`);
        if (liveTag) liveTag.textContent = status;
      });
    };
  });

  document.querySelectorAll(".dict-box").forEach((box) => {
    box.onclick = (e) => e.stopPropagation();
  });

  document.querySelectorAll("[data-speak-extra]").forEach((btn) => {
    btn.onclick = (e) => {
      e.stopPropagation();
      speakText(btn.dataset.speakExtra);
    };
  });

  document.querySelectorAll("[data-dict-idx]").forEach((btn) => {
    btn.onclick = async (e) => {
      e.stopPropagation();
      const idx = Number(btn.dataset.dictIdx);
      const isOpen = !!state.expandedDictIdx[idx];
      state.expandedDictIdx[idx] = !isOpen;
      render();

      if (!isOpen) {
        const f = l.family[idx];
        await fetchDictionaryInfo(f.word, true);
        if (state.stage === "family" && state.expandedDictIdx[idx]) {
          render();
        }
      }
    };
  });

  document.getElementById("btnGoListen").onclick = startListenStage;
}

// --- Stage 2: Listen & Fill ---
function renderListen() {
  const l = state.lesson;
  const task = l.listenTasks[state.listenIdx];
  const displaySentence = state.listenAnswered
    ? replaceBlankInSentence(task.sentence, task.blankWord, `<span class="word-hit">${escapeHtml(task.blankWord)}</span>`)
    : replaceBlankInSentence(task.sentence, task.blankWord, `<span class="blank-slot">_____</span>`);

  appEl.innerHTML = `
    <div class="card">
      ${renderStageHeader(2, `2/3 ฟังเติมคำ (${state.listenIdx + 1}/${l.listenTasks.length})`)}
      <div class="sentence-box">${displaySentence}</div>

      <div class="audio-row">
        <button class="btn btn-outline" id="btnPlayNormal">🔊 ฟังเสียง (${state.speechRate}x)</button>
        <button class="btn btn-outline" id="btnPlaySlow">🐢 ฟังช้าพิเศษ (0.7x)</button>
      </div>

      <div class="options-grid">
        ${task.options
          .map(
            (opt) => `
          <button class="btn btn-option ${
            state.listenAnswered && opt.toLowerCase() === task.blankWord.toLowerCase() ? "correct" : ""
          }" data-opt="${escapeHtml(opt)}" ${state.listenAnswered ? "disabled" : ""}>
            ${escapeHtml(opt)}
          </button>
        `
          )
          .join("")}
      </div>

      <div id="listenFeedback">
        ${
          state.listenAnswered
            ? `<div class="feedback ok"><strong>ถูกต้อง!</strong> — ${escapeHtml(task.thai)}${
                !state.listenFirstTryClean ? `<div style="margin-top:4px;font-size:0.84rem;">📌 บันทึกข้อนี้เข้าคลังทบทวน (กล่อง 1) ไว้ให้ซ้อมซ้ำแล้วครับ</div>` : ""
              }</div>`
            : ""
        }
      </div>

      <button class="btn btn-primary" id="btnNextListen" ${state.listenAnswered ? "" : "disabled"}>
        ${state.listenIdx + 1 < l.listenTasks.length ? "ข้อถัดไป →" : "ไปด่านฝึกพูดออกเสียง →"}
      </button>
    </div>
  `;

  document.getElementById("btnBackHome").onclick = goHomePreservingProgress;
  document.getElementById("btnPlayNormal").onclick = () => speakText(task.sentence);
  document.getElementById("btnPlaySlow").onclick = () => speakText(task.sentence, 0.7);

  document.querySelectorAll(".btn-option").forEach((btn) => {
    btn.onclick = () => {
      const picked = btn.dataset.opt;
      if (picked.toLowerCase() === task.blankWord.toLowerCase()) {
        state.listenAnswered = true;
        if (state.listenFirstTryClean) state.listenScore++;
        saveCurrentSession();
        speakText(task.sentence);
        render();
      } else {
        state.listenFirstTryClean = false;
        recordMistakeToSRS({ type: "listen", lesson: l, idx: state.listenIdx, task });
        saveCurrentSession();
        btn.classList.add("wrong");
        btn.disabled = true;
        document.getElementById("listenFeedback").innerHTML =
          `<div class="feedback err">ยังไม่ตรง ลองกดฟังเสียงแล้วเลือกใหม่อีกครั้งครับ<div style="margin-top:4px;font-size:0.84rem;">📌 เก็บข้อนี้เข้าคลังทบทวน (กล่อง 1) แล้ว</div></div>`;
      }
    };
  });

  document.getElementById("btnNextListen").onclick = () => {
    if (state.listenIdx + 1 < l.listenTasks.length) {
      state.listenIdx++;
      state.listenAnswered = false;
      state.listenFirstTryClean = true;
      saveCurrentSession();
      render();
      speakText(l.listenTasks[state.listenIdx].sentence);
    } else {
      startSpeakStage();
    }
  };
}

// --- Stage 3: Speak to Clear ---
function renderSpeak() {
  const l = state.lesson;
  const task = l.speakTasks[state.speakIdx];
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;

  const hasMissedWord = state.lastWordStatuses && state.lastWordStatuses.some((w) => !w.hit);

  const sentenceDisplay = state.lastWordStatuses
    ? state.lastWordStatuses
        .map(
          (w) =>
            `<span class="${w.hit ? "word-hit" : "word-miss"}" data-speak-word="${escapeHtml(w.raw)}" title="แตะเพื่อฟังคำนี้">${escapeHtml(w.raw)}</span>`
        )
        .join(" ")
    : escapeHtml(task.sentence);

  let feedbackHtml = "";
  if (state.lastAccuracy !== null && !state.useFallback) {
    const pass = state.lastAccuracy >= 80;
    feedbackHtml = `
      <div class="feedback ${pass ? "ok" : "err"}">
        <strong>ความแม่นยำ: ${state.lastAccuracy}%</strong> ${pass ? "— ผ่านด่าน!" : "— ลองพูดใหม่อีกครั้ง (เกณฑ์ผ่าน 80%)"}
        <div style="margin-top:4px;font-size:0.86rem;">เสียงที่ระบบจับได้: "${escapeHtml(state.lastTranscript)}"</div>
        ${state.lastSavedToSRS && !pass ? `<div style="margin-top:4px;font-size:0.84rem;">📌 บันทึกประโยคนี้เข้าคลังทบทวน (กล่อง 1) แล้ว</div>` : ""}
      </div>
    `;
  } else if (state.useFallback && state.speakPassed) {
    feedbackHtml = `<div class="feedback ok"><strong>เรียงประโยคถูกต้อง!</strong> ผ่านข้อนี้แล้วครับ</div>`;
  }

  appEl.innerHTML = `
    <div class="card">
      ${renderStageHeader(3, `3/3 ฝึกพูด (${state.speakIdx + 1}/${l.speakTasks.length})`)}

      <div class="sentence-box">
        <div>${sentenceDisplay}</div>
        ${hasMissedWord ? `<div class="tap-hint">💡 แตะที่คำสีแดงเพื่อฟังเสียงเจ้าของภาษาแท้ทีละคำ</div>` : ""}
        <div style="font-size:0.92rem;font-weight:400;color:var(--muted);margin-top:8px;">${escapeHtml(task.thai)}</div>
      </div>

      ${task.pronounceTip ? `<div class="speak-tip-box">🗣️ <strong>ทริคออกเสียงให้ชัด:</strong> ${escapeHtml(task.pronounceTip)}</div>` : ""}

      <div class="audio-row">
        <button class="btn btn-outline" id="btnSample">🔊 ฟังตัวอย่าง (${state.speechRate}x)</button>
        <button class="btn btn-outline" id="btnSampleSlow">🐢 ฟังช้าพิเศษ (0.7x)</button>
      </div>

      ${
        !state.useFallback
          ? `
            ${
              SpeechRec
                ? `<button class="btn btn-mic ${state.isRecording ? "recording" : ""}" id="btnMic">
                    ${state.isRecording ? "🛑 กำลังฟัง... (แตะเพื่อหยุด)" : "🎙️ กดแล้วอ่านประโยคด้านบน"}
                   </button>`
                : `<div class="feedback info">เบราว์เซอร์นี้ไม่รองรับไมค์ตรวจเสียงพูด สามารถใช้โหมดเรียงคำด้านล่างแทนได้ครับ</div>`
            }
            ${feedbackHtml}
            <button class="link-btn" id="btnToggleFallback">ไม่สะดวกใช้ไมค์? สลับเป็นโหมดเรียงคำ</button>
          `
          : `
            <p style="font-size:0.9rem;color:var(--muted);margin-bottom:8px;">แตะคำด้านล่างเพื่อเรียงประโยคให้ตรงกับเสียงตัวอย่าง:</p>
            <div class="fallback-zone" id="fallbackZone">
              ${
                state.fallbackSelected.length
                  ? state.fallbackSelected
                      .map((item, idx) => `<button class="word-chip" data-sel="${idx}">${escapeHtml(item.text)}</button>`)
                      .join("")
                  : `<span style="color:var(--muted);font-size:0.88rem;">แตะคำเพื่อนำมาวางที่นี่...</span>`
              }
            </div>
            <div class="chip-pool">
              ${state.fallbackPool
                .map(
                  (item) => `
                <button class="word-chip ${item.used ? "used" : ""}" data-pool="${item.id}">${escapeHtml(item.text)}</button>
              `
                )
                .join("")}
            </div>
            ${feedbackHtml}
            <button class="link-btn" id="btnToggleFallback">กลับไปใช้โหมดพูดผ่านไมค์</button>
          `
      }

      <button class="btn btn-primary" id="btnNextSpeak" ${state.speakPassed ? "" : "disabled"}>
        ${state.speakIdx + 1 < l.speakTasks.length ? "ประโยคถัดไป →" : "จบด่าน รับแต้ม & บันทึกลงปฏิทิน 🎉"}
      </button>
    </div>
  `;

  document.getElementById("btnBackHome").onclick = goHomePreservingProgress;
  document.getElementById("btnSample").onclick = () => speakText(task.sentence);
  document.getElementById("btnSampleSlow").onclick = () => speakText(task.sentence, 0.7);

  document.querySelectorAll("[data-speak-word]").forEach((el) => {
    el.onclick = () => {
      const clean = el.dataset.speakWord.replace(/[^a-zA-Z0-9'-]/g, "");
      if (clean) playWordNativeThenExample(clean);
    };
  });

  document.getElementById("btnToggleFallback").onclick = () => {
    stopAudioAndMic();
    state.useFallback = !state.useFallback;
    render();
  };

  const btnMic = document.getElementById("btnMic");
  if (btnMic && SpeechRec) {
    btnMic.onclick = () => {
      if (state.isRecording) {
        stopAudioAndMic();
        render();
        return;
      }

      stopNativeAudioOnly();
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
      focusAudio.setMicMuted(true);

      recognition = new SpeechRec();
      recognition.lang = "en-US";
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      state.isRecording = true;
      render();

      recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        const { accuracy, statuses } = evaluateSpeech(task.sentence, transcript);
        state.isRecording = false;
        focusAudio.setMicMuted(false);
        state.lastTranscript = transcript;
        state.lastAccuracy = accuracy;
        state.lastWordStatuses = statuses;
        if (accuracy >= 80) {
          state.speakPassed = true;
        } else {
          recordMistakeToSRS({ type: "speak", lesson: l, idx: state.speakIdx, task });
          state.lastSavedToSRS = true;
        }
        saveCurrentSession();
        render();
      };

      recognition.onerror = (event) => {
        state.isRecording = false;
        focusAudio.setMicMuted(false);
        state.lastTranscript = `(จับเสียงไม่สำเร็จ: ${event.error})`;
        state.lastAccuracy = 0;
        render();
      };

      recognition.onend = () => {
        focusAudio.setMicMuted(false);
        if (state.isRecording) {
          state.isRecording = false;
          render();
        }
      };

      recognition.start();
    };
  }

  document.querySelectorAll("[data-pool]").forEach((btn) => {
    btn.onclick = () => {
      const id = Number(btn.dataset.pool);
      const item = state.fallbackPool.find((x) => x.id === id);
      if (!item || item.used) return;
      item.used = true;
      state.fallbackSelected.push(item);

      const built = state.fallbackSelected.map((x) => x.text).join(" ");
      if (normalizeToken(built) === normalizeToken(task.sentence)) {
        state.speakPassed = true;
        state.lastAccuracy = 100;
        saveCurrentSession();
        speakText(task.sentence);
      }
      render();
    };
  });

  document.querySelectorAll("[data-sel]").forEach((btn) => {
    btn.onclick = () => {
      if (state.speakPassed) return;
      const idx = Number(btn.dataset.sel);
      const [removed] = state.fallbackSelected.splice(idx, 1);
      const poolItem = state.fallbackPool.find((x) => x.id === removed.id);
      if (poolItem) poolItem.used = false;
      render();
    };
  });

  document.getElementById("btnNextSpeak").onclick = () => {
    state.speakAccuracyList.push(state.lastAccuracy ?? 100);
    if (state.speakIdx + 1 < l.speakTasks.length) {
      setupSpeakItem(state.speakIdx + 1);
      saveCurrentSession();
      render();
    } else {
      stopAudioAndMic();
      const avgSpeak = state.speakAccuracyList.length
        ? Math.round(state.speakAccuracyList.reduce((a, b) => a + b, 0) / state.speakAccuracyList.length)
        : 100;
      recordLessonCompletion(l, state.listenScore, l.listenTasks.length, avgSpeak);
      state.stage = "summary";
      render();
    }
  };
}

function renderSummary() {
  const l = state.lesson;
  const avgSpeak = state.speakAccuracyList.length
    ? Math.round(state.speakAccuracyList.reduce((a, b) => a + b, 0) / state.speakAccuracyList.length)
    : 100;

  appEl.innerHTML = `
    <div class="card" style="text-align:center;">
      <div style="font-size:3rem;">🎉</div>
      <h2 style="margin:8px 0;">เคลียร์ด่าน ${escapeHtml(l.root)} สำเร็จ!</h2>
      <p style="color:var(--muted);">บันทึกชื่อบทเรียนและช่องสีเขียวลงปฏิทินวันนี้เรียบร้อยแล้ว</p>

      <div class="summary-stats">
        <div class="stat-box">
          <div class="stat-val">+${state.lastEarnedPoints}</div>
          <div class="stat-label">แต้มที่ได้รับ</div>
        </div>
        <div class="stat-box">
          <div class="stat-val">${state.listenScore}/${l.listenTasks.length}</div>
          <div class="stat-label">ฟังถูกในครั้งแรก</div>
        </div>
        <div class="stat-box">
          <div class="stat-val">${avgSpeak}%</div>
          <div class="stat-label">ความแม่นยำการพูด</div>
        </div>
      </div>

      <button class="btn btn-primary" id="btnFinishHome" style="margin-bottom:10px;">กลับหน้าหลัก ดูปฏิทิน & คลังทบทวน 📅</button>
      <button class="btn btn-outline" id="btnGoShopFromSummary" style="width:100%;margin-bottom:10px;">🛍️ ไปร้านแลกแต้ม (มี ${state.progress.points} ⭐)</button>
      <button class="btn btn-outline" id="btnSurpriseAgain" style="width:100%;">🎲 ฝึกเพิ่มอีกด่านเลย</button>
    </div>
  `;

  document.getElementById("btnFinishHome").onclick = () => {
    state.stage = "home";
    render();
  };
  document.getElementById("btnGoShopFromSummary").onclick = openShop;
  document.getElementById("btnSurpriseAgain").onclick = startSurpriseLesson;
}

// --- Topbar & Audio Panel Events ---
btnHome.onclick = () => {
  if (state.stage === "family" || state.stage === "listen" || state.stage === "speak" || state.stage === "srs") {
    goHomePreservingProgress();
  } else {
    stopAudioAndMic();
    state.stage = "home";
    render();
  }
};

if (btnShare) {
  btnShare.onclick = shareAppWithFriends;
}

if (btnSync) {
  btnSync.onclick = () => {
    if (state.stage === "sync") {
      state.stage = "home";
      render();
    } else {
      openSync();
    }
  };
}

btnShop.onclick = () => {
  if (state.stage === "shop") {
    state.stage = "home";
    render();
  } else {
    openShop();
  }
};

btnFocus.onclick = () => {
  audioPanel.classList.toggle("hidden");
};

btnCloseAudioPanel.onclick = () => {
  audioPanel.classList.add("hidden");
};

btnSpeed.onclick = () => {
  const idx = SPEED_OPTIONS.indexOf(state.speechRate);
  state.speechRate = SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length];
  saveSettings();
  syncTopbarUI();
  if (state.stage === "listen" || state.stage === "speak" || state.stage === "srs") render();
};

document.querySelectorAll(".mode-btn").forEach((btn) => {
  btn.onclick = () => {
    state.focusMode = btn.dataset.sound;
    focusAudio.setMode(state.focusMode);
    syncTopbarUI();
  };
});

volumeSlider.oninput = () => {
  state.focusVolume = Number(volumeSlider.value);
  focusAudio.setVolumePercent(state.focusVolume);
  saveSettings();
  syncTopbarUI();
};

document.querySelectorAll(".speed-pill").forEach((btn) => {
  btn.onclick = () => {
    state.speechRate = Number(btn.dataset.rate);
    saveSettings();
    syncTopbarUI();
    if (state.stage === "listen" || state.stage === "speak" || state.stage === "srs") render();
  };
});

init();
