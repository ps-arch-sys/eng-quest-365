import { SPEED_OPTIONS } from "./config.js";
import {
  DATA_CACHE_KEY, dom, state, sfx, applyTheme, applyAutoStreakFreeze, syncTopbarUI,
  saveSettings, focusAudio, goHomePreservingProgress, shareAppWithFriends,
  isFirebaseConfigured, syncWithCloud, registerViews, navigate, render
} from "./core.js";
import { renderHome } from "./mode-home.js";
import { STARTER_FOUNDATIONS, renderFoundationHub, renderFoundationPlay } from "./mode-foundation.js";
import { STARTER_VOCAB_SETS, renderVocabHub, renderVocabStudy, renderVocabGame, renderVocabBlitz } from "./mode-vocab.js";
import { renderArenaHub, renderLessonFamily, renderLessonListen, renderLessonSpeak, renderSummary } from "./mode-arena.js";
import { renderSRS, renderShop, renderSync } from "./mode-extras.js";

registerViews({
  home: renderHome,
  foundationHub: renderFoundationHub,
  foundationPlay: renderFoundationPlay,
  vocabHub: renderVocabHub,
  vocabStudy: renderVocabStudy,
  vocabGame: renderVocabGame,
  vocabBlitz: renderVocabBlitz,
  arenaHub: renderArenaHub,
  family: renderLessonFamily,
  listen: renderLessonListen,
  speak: renderLessonSpeak,
  summary: renderSummary,
  srs: renderSRS,
  shop: renderShop,
  sync: renderSync,
});

function mergeUniqueById(baseList, extraList) {
  const map = new Map();
  (baseList || []).forEach((x) => { if (x?.id) map.set(x.id, x); });
  (extraList || []).forEach((x) => { if (x?.id) map.set(x.id, x); });
  return Array.from(map.values());
}

// Inject SFX Toggle into Audio Panel (ไม่ต้องแก้ index.html)
const panelInner = dom.audioPanel?.querySelector(".audio-panel-inner");
if (panelInner && !document.getElementById("btnToggleSfx")) {
  const row = document.createElement("div");
  row.className = "sfx-toggle-row";
  row.innerHTML = `<span class="panel-subhead" style="margin:0;">🔔 เสียงเอฟเฟกต์เกม (Combo/ชนะ)</span><button type="button" id="btnToggleSfx" class="pill-btn"></button>`;
  panelInner.appendChild(row);
  document.getElementById("btnToggleSfx").onclick = () => {
    state.sfxEnabled = !state.sfxEnabled;
    saveSettings();
    syncTopbarUI();
    if (state.sfxEnabled) sfx.correct(2);
  };
}

// Topbar & Audio Panel Events
dom.btnHome.onclick = () => {
  if (["family", "listen", "speak", "srs"].includes(state.stage)) goHomePreservingProgress();
  else navigate("home");
};
if (dom.btnShare) dom.btnShare.onclick = shareAppWithFriends;
if (dom.btnSync) dom.btnSync.onclick = () => navigate(state.stage === "sync" ? "home" : "sync");
dom.btnShop.onclick = () => navigate(state.stage === "shop" ? "home" : "shop");
dom.btnFocus.onclick = () => dom.audioPanel.classList.toggle("hidden");
dom.btnCloseAudioPanel.onclick = () => dom.audioPanel.classList.add("hidden");
dom.btnSpeed.onclick = () => {
  state.speechRate = SPEED_OPTIONS[(SPEED_OPTIONS.indexOf(state.speechRate) + 1) % SPEED_OPTIONS.length];
  saveSettings(); syncTopbarUI(); render();
};
document.querySelectorAll(".mode-btn").forEach((b) => {
  b.onclick = () => { state.focusMode = b.dataset.sound; focusAudio.setMode(state.focusMode); syncTopbarUI(); };
});
dom.volumeSlider.oninput = () => {
  state.focusVolume = Number(dom.volumeSlider.value);
  focusAudio.setVolumePercent(state.focusVolume); saveSettings(); syncTopbarUI();
};
document.querySelectorAll(".speed-pill").forEach((b) => {
  b.onclick = () => { state.speechRate = Number(b.dataset.rate); saveSettings(); syncTopbarUI(); render(); };
});

// PWA
let deferredPrompt = null;
if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(() => {});
window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferredPrompt = e; dom.btnInstall?.classList.remove("hidden"); });
window.addEventListener("appinstalled", () => { deferredPrompt = null; dom.btnInstall?.classList.add("hidden"); });
if (dom.btnInstall) dom.btnInstall.onclick = async () => { if (!deferredPrompt) return; deferredPrompt.prompt(); await deferredPrompt.userChoice; deferredPrompt = null; dom.btnInstall.classList.add("hidden"); };

document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && isFirebaseConfigured() && state.syncCode) syncWithCloud(false); });
window.addEventListener("online", () => { if (isFirebaseConfigured() && state.syncCode) syncWithCloud(false); });

function applyDataSnapshot(snap) {
  if (!snap) return;
  if (Array.isArray(snap.lessons)) state.lessons = snap.lessons;
  if (Array.isArray(snap.dailyLessons)) state.dailyLessons = snap.dailyLessons;
  if (snap.dailyUpdatedAt) state.dailyUpdatedAt = snap.dailyUpdatedAt;
  if (Array.isArray(snap.packLessons)) state.packLessons = snap.packLessons;
  if (snap.packsUpdatedAt) state.packsUpdatedAt = snap.packsUpdatedAt;
  state.foundations = mergeUniqueById(STARTER_FOUNDATIONS, snap.remoteFd || []);
  state.vocabSets = mergeUniqueById(STARTER_VOCAB_SETS, snap.remoteVc || []);
}

// Instant Boot: โชว์ทันทีจากแคช/ชุดตั้งต้น แล้วค่อยดึงข้อมูลล่าสุดมาอัปเดตเงียบๆ
async function init() {
  applyTheme(state.progress.activeTheme);
  applyAutoStreakFreeze();
  syncTopbarUI();

  // 1) โหลดจากแคชทันที (0ms ไม่ค้างหน้าโหลด)
  state.foundations = [...STARTER_FOUNDATIONS];
  state.vocabSets = [...STARTER_VOCAB_SETS];
  try {
    const cached = JSON.parse(localStorage.getItem(DATA_CACHE_KEY) || "null");
    if (cached) applyDataSnapshot(cached);
  } catch (_) {}
  render();

  // 2) แอบซิงก์ข้อมูลล่าสุดด้านหลัง
  if (isFirebaseConfigured() && state.syncCode) syncWithCloud(false);

  const t = Date.now();
  const safeJson = async (url) => {
    try { const r = await fetch(url); return r.ok ? await r.json() : null; }
    catch (_) { return null; }
  };

  const [coreData, dailyData, packsData, fdData, vcData] = await Promise.all([
    safeJson("./lessons.json"),
    safeJson(`./daily.json?t=${t}`),
    safeJson(`./packs.json?t=${t}`),
    safeJson(`./foundations.json?t=${t}`),
    safeJson(`./core_vocab.json?t=${t}`),
  ]);

  const snap = {
    lessons: Array.isArray(coreData) ? coreData : state.lessons,
    dailyLessons: Array.isArray(dailyData?.lessons) ? dailyData.lessons : state.dailyLessons,
    dailyUpdatedAt: dailyData?.updatedAt || state.dailyUpdatedAt,
    packLessons: Array.isArray(packsData?.lessons) ? packsData.lessons : state.packLessons,
    packsUpdatedAt: packsData?.updatedAt || state.packsUpdatedAt,
    remoteFd: Array.isArray(fdData?.lessons) ? fdData.lessons : [],
    remoteVc: Array.isArray(vcData?.sets) ? vcData.sets : [],
  };

  applyDataSnapshot(snap);
  try { localStorage.setItem(DATA_CACHE_KEY, JSON.stringify(snap)); } catch (_) {}

  // อัปเดตหน้าจอเฉพาะเมื่ออยู่ที่หน้าศูนย์รวม (ไม่ขัดจังหวะตอนกำลังเล่นด่าน)
  if (["home", "vocabHub", "foundationHub", "arenaHub"].includes(state.stage)) {
    render();
  }
}

init();
