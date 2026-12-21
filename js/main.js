import { SPEED_OPTIONS } from "./config.js";
import {
  dom, state, applyTheme, applyAutoStreakFreeze, syncTopbarUI, saveSettings,
  focusAudio, goHomePreservingProgress, shareAppWithFriends, isFirebaseConfigured,
  syncWithCloud, registerViews, navigate, render
} from "./core.js";
import { renderHome } from "./mode-home.js";
import { STARTER_FOUNDATIONS, renderFoundationHub, renderFoundationPlay } from "./mode-foundation.js";
import { STARTER_VOCAB_SETS, renderVocabHub, renderVocabStudy, renderVocabGame } from "./mode-vocab.js";
import { renderArenaHub, renderLessonFamily, renderLessonListen, renderLessonSpeak, renderSummary } from "./mode-arena.js";
import { renderSRS, renderShop, renderSync } from "./mode-extras.js";

registerViews({
  home: renderHome,
  foundationHub: renderFoundationHub,
  foundationPlay: renderFoundationPlay,
  vocabHub: renderVocabHub,
  vocabStudy: renderVocabStudy,
  vocabGame: renderVocabGame,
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
  baseList.forEach((x) => map.set(x.id, x));
  extraList.forEach((x) => map.set(x.id, x));
  return Array.from(map.values());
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

// Boot
async function init() {
  applyTheme(state.progress.activeTheme);
  applyAutoStreakFreeze();
  syncTopbarUI();
  const t = Date.now();
  try {
    const [coreRes, dailyRes, packsRes, fdRes, vcRes] = await Promise.all([
      fetch("./lessons.json"),
      fetch(`./daily.json?t=${t}`).catch(() => null),
      fetch(`./packs.json?t=${t}`).catch(() => null),
      fetch(`./foundations.json?t=${t}`).catch(() => null),
      fetch(`./core_vocab.json?t=${t}`).catch(() => null),
    ]);
    state.lessons = coreRes.ok ? await coreRes.json() : [];
    if (dailyRes?.ok) { const d = await dailyRes.json().catch(() => null); if (d?.lessons) { state.dailyLessons = d.lessons; state.dailyUpdatedAt = d.updatedAt || ""; } }
    if (packsRes?.ok) { const p = await packsRes.json().catch(() => null); if (p?.lessons) { state.packLessons = p.lessons; state.packsUpdatedAt = p.updatedAt || ""; } }
    const remoteFd = fdRes?.ok ? (await fdRes.json().catch(() => null))?.lessons || [] : [];
    const remoteVc = vcRes?.ok ? (await vcRes.json().catch(() => null))?.sets || [] : [];
    state.foundations = mergeUniqueById(STARTER_FOUNDATIONS, remoteFd);
    state.vocabSets = mergeUniqueById(STARTER_VOCAB_SETS, remoteVc);
    render();
    if (isFirebaseConfigured() && state.syncCode) syncWithCloud(false);
  } catch (err) {
    dom.appEl.innerHTML = `<div class="card"><h2>โหลดบทเรียนไม่สำเร็จ</h2><p style="color:var(--muted);margin-top:8px;">กรุณารีเฟรชหน้าเว็บอีกครั้งครับ</p></div>`;
  }
}

init();
