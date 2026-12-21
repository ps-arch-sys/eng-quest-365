import { FREEZE_COST, MAX_FREEZES, THEMES } from "./config.js";
import {
  dom, state, escapeHtml, shuffleArray, normalizeToken, evaluateSpeech, replaceBlankInSentence,
  getSRSStats, updateSRSResult, markDailyMission, saveProgress, applyTheme,
  speakText, stopAudioAndMic, startMicRecognition, playWordNativeThenExample,
  saveCurrentSession, clearSavedSession, goHomePreservingProgress, findArenaLessonById,
  isFirebaseConfigured, saveSyncCode, generateRandomSyncCode, syncWithCloud, formatSyncTime,
  navigate, render
} from "./core.js";
import { setupSpeakItem } from "./mode-arena.js";

function setupSRSItem(idx) {
  stopAudioAndMic();
  state.srsIdx = idx; state.srsAnswered = false; state.srsFirstTryClean = true;
  state.lastTranscript = ""; state.lastAccuracy = null; state.lastWordStatuses = null; state.useFallback = false;
  const it = state.srsQueue[idx];
  if (it?.type === "speak") {
    state.fallbackPool = shuffleArray(it.sentence.split(/\s+/).filter(Boolean).map((text, i) => ({ id: i, text, used: false })));
    state.fallbackSelected = [];
  }
}

export function startSRSSession(onlyDue = true) {
  const { due, active } = getSRSStats();
  const pool = onlyDue && due.length ? due : active.length ? active : Object.values(state.progress.srsItems || {});
  if (!pool.length) return;
  stopAudioAndMic();
  state.srsQueue = pool.slice(0, 10).map((x) => ({ ...x }));
  state.srsPassedCount = 0; state.srsPointsEarned = 0; state.srsPromotedCount = 0;
  setupSRSItem(0); state.stage = "srs"; saveCurrentSession(); render();
  if (state.srsQueue[0]?.type === "listen") speakText(state.srsQueue[0].sentence);
}

export function resumeSavedSession() {
  const s = state.savedSession;
  if (!s) return;
  stopAudioAndMic();
  if (s.kind === "srs" && s.srsQueue?.length) {
    state.srsQueue = s.srsQueue; state.srsPassedCount = s.srsPassedCount || 0;
    state.srsPointsEarned = s.srsPointsEarned || 0; state.srsPromotedCount = s.srsPromotedCount || 0;
    setupSRSItem(Math.min(s.srsIdx || 0, s.srsQueue.length - 1));
    state.srsAnswered = !!s.srsAnswered; state.srsFirstTryClean = s.srsFirstTryClean !== false;
    state.stage = "srs"; render(); return;
  }
  const l = findArenaLessonById(s.lessonId);
  if (!l) { clearSavedSession(); render(); return; }
  state.lesson = l; state.stage = s.stage || "family";
  state.listenIdx = Math.min(s.listenIdx || 0, l.listenTasks.length - 1);
  state.listenAnswered = !!s.listenAnswered; state.listenFirstTryClean = s.listenFirstTryClean !== false; state.listenScore = s.listenScore || 0;
  state.speakAccuracyList = Array.isArray(s.speakAccuracyList) ? [...s.speakAccuracyList] : [];
  setupSpeakItem(Math.min(s.speakIdx || 0, l.speakTasks.length - 1));
  state.speakPassed = !!s.speakPassed; state.lastAccuracy = s.lastAccuracy ?? null; state.lastTranscript = s.lastTranscript || ""; state.lastWordStatuses = s.lastWordStatuses || null;
  render();
}

function goNextSRS() {
  if (state.srsIdx + 1 < state.srsQueue.length) {
    setupSRSItem(state.srsIdx + 1); saveCurrentSession(); render();
    if (state.srsQueue[state.srsIdx]?.type === "listen") speakText(state.srsQueue[state.srsIdx].sentence);
  } else {
    stopAudioAndMic(); clearSavedSession(); markDailyMission("srs"); saveProgress();
    state.summaryData = { title: "ทบทวนคำติดขัดครบแล้ว!", earned: state.srsPointsEarned, stat2: `${state.srsPassedCount}/${state.srsQueue.length}`, stat2Label: "ผ่านรอบแรก", stat3: `${state.srsPromotedCount}`, stat3Label: "เลื่อนกล่อง", backStage: "home" };
    navigate("summary");
  }
}

export function renderSRS() {
  const item = state.srsQueue[state.srsIdx];
  if (!item) { clearSavedSession(); return navigate("home"); }
  const live = state.progress.srsItems[item.key] || item;
  const pTxt = `${state.srsIdx + 1}/${state.srsQueue.length} • กล่อง ${live.box}`;

  if (item.type === "listen") {
    const sent = state.srsAnswered
      ? replaceBlankInSentence(item.sentence, item.blankWord, `<span class="word-hit">${escapeHtml(item.blankWord)}</span>`)
      : replaceBlankInSentence(item.sentence, item.blankWord, `<span class="blank-slot">_____</span>`);
    dom.appEl.innerHTML = `
      <div class="card">
        <div class="stage-header"><button class="pill-btn" id="btnBackHome">⏸ พักไว้ก่อน</button><span class="badge warn-tag">🧠 SRS ฟัง</span><span class="badge">${pTxt}</span></div>
        <div class="sentence-box">${sent}</div>
        <div class="audio-row"><button class="btn btn-outline" id="btnP1">🔊 ฟัง</button><button class="btn btn-outline" id="btnP2">🐢 ช้า</button></div>
        <div class="options-grid">${item.options.map((o) => `<button class="btn btn-option ${state.srsAnswered && o.toLowerCase() === item.blankWord.toLowerCase() ? "correct" : ""}" data-so="${escapeHtml(o)}" ${state.srsAnswered ? "disabled" : ""}>${escapeHtml(o)}</button>`).join("")}</div>
        <div id="sFb">${state.srsAnswered ? `<div class="feedback ok"><strong>${state.srsFirstTryClean ? `เลื่อนขึ้นกล่อง ${live.box} (+5 ⭐)` : "ตอบถูกแล้ว!"}</strong><div>${escapeHtml(item.thai)}</div></div>` : ""}</div>
        <button class="btn btn-primary" id="btnSNext" ${state.srsAnswered ? "" : "disabled"}>ถัดไป →</button>
      </div>`;
    document.getElementById("btnBackHome").onclick = goHomePreservingProgress;
    document.getElementById("btnP1").onclick = () => speakText(item.sentence);
    document.getElementById("btnP2").onclick = () => speakText(item.sentence, 0.7);
    document.querySelectorAll("[data-so]").forEach((b) => {
      b.onclick = () => {
        if (b.dataset.so.toLowerCase() === item.blankWord.toLowerCase()) { state.srsAnswered = true; updateSRSResult(item.key, state.srsFirstTryClean); saveCurrentSession(); speakText(item.sentence); render(); }
        else { state.srsFirstTryClean = false; b.classList.add("wrong"); b.disabled = true; document.getElementById("sFb").innerHTML = `<div class="feedback err">ยังไม่ตรง ลองเลือกใหม่ครับ</div>`; }
      };
    });
    document.getElementById("btnSNext").onclick = goNextSRS;
    return;
  }

  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const disp = state.lastWordStatuses ? state.lastWordStatuses.map((w) => `<span class="${w.hit ? "word-hit" : "word-miss"}" data-sw="${escapeHtml(w.raw)}">${escapeHtml(w.raw)}</span>`).join(" ") : escapeHtml(item.sentence);
  dom.appEl.innerHTML = `
    <div class="card">
      <div class="stage-header"><button class="pill-btn" id="btnBackHome">⏸ พักไว้ก่อน</button><span class="badge warn-tag">🧠 SRS พูด</span><span class="badge">${pTxt}</span></div>
      <div class="sentence-box"><div>${disp}</div><div style="font-size:0.9rem;color:var(--muted);margin-top:8px;">${escapeHtml(item.thai)}</div></div>
      <div class="audio-row"><button class="btn btn-outline" id="btnP1">🔊 ตัวอย่าง</button><button class="btn btn-outline" id="btnP2">🐢 ช้า</button></div>
      ${SR ? `<button class="btn btn-mic ${state.isRecording ? "recording" : ""}" id="btnMic">${state.isRecording ? "🛑 กำลังฟัง..." : "🎙️ กดแล้วอ่านประโยค"}</button>` : ""}
      ${state.lastAccuracy !== null ? `<div class="feedback ${state.lastAccuracy >= 80 ? "ok" : "err"}"><strong>${state.lastAccuracy}%</strong> — "${escapeHtml(state.lastTranscript)}"</div>` : ""}
      <button class="btn btn-primary" id="btnSNext" ${state.srsAnswered ? "" : "disabled"}>ถัดไป →</button>
      ${!state.srsAnswered ? `<button class="link-btn" id="btnSkip">ข้ามไปก่อน (คงไว้กล่อง 1)</button>` : ""}
    </div>`;
  document.getElementById("btnBackHome").onclick = goHomePreservingProgress;
  document.getElementById("btnP1").onclick = () => speakText(item.sentence);
  document.getElementById("btnP2").onclick = () => speakText(item.sentence, 0.7);
  document.querySelectorAll("[data-sw]").forEach((el) => { el.onclick = () => playWordNativeThenExample(el.dataset.sw.replace(/[^a-zA-Z'-]/g, "")); });
  const mic = document.getElementById("btnMic");
  if (mic && SR) mic.onclick = () => {
    startMicRecognition({
      onResult: (tr) => {
        const { accuracy, statuses } = evaluateSpeech(item.sentence, tr);
        state.lastTranscript = tr; state.lastAccuracy = accuracy; state.lastWordStatuses = statuses;
        if (accuracy >= 80 && !state.srsAnswered) { state.srsAnswered = true; updateSRSResult(item.key, state.srsFirstTryClean); }
        else if (accuracy < 80) state.srsFirstTryClean = false;
        saveCurrentSession(); render();
      },
      onError: (e) => { state.lastTranscript = `(${e})`; state.lastAccuracy = 0; render(); },
      onEnd: () => render(),
    });
    render();
  };
  document.getElementById("btnSNext").onclick = goNextSRS;
  const sk = document.getElementById("btnSkip"); if (sk) sk.onclick = () => { updateSRSResult(item.key, false); goNextSRS(); };
}

function addRedeemHistory(title, cost) {
  const n = new Date();
  const dateText = `${n.getDate()}/${n.getMonth() + 1}/${n.getFullYear() + 543} ${String(n.getHours()).padStart(2, "0")}:${String(n.getMinutes()).padStart(2, "0")}`;
  state.progress.redeemHistory.unshift({ title, cost, dateText });
  if (state.progress.redeemHistory.length > 30) state.progress.redeemHistory.length = 30;
}

export function renderShop() {
  const pts = state.progress.points, frz = state.progress.streakFreezes;
  dom.appEl.innerHTML = `
    <div class="shop-header"><button type="button" class="pill-btn" id="btnBack">← กลับหน้าหลัก</button><div class="shop-balance">⭐ ${pts} แต้ม</div></div>
    ${state.shopNotice ? `<div class="feedback ${state.shopNotice.type}">${escapeHtml(state.shopNotice.text)}</div>` : ""}
    <section class="shop-section">
      <h3>🛡️ Streak Freeze (มี ${frz}/${MAX_FREEZES})</h3>
      <div class="shop-item-row"><div class="shop-item-left"><div class="shop-item-icon">❄️</div><div><div class="log-name">กันวันขาด 1 วัน</div><div class="log-meta">ทำงานอัตโนมัติเมื่อลืมเล่น</div></div></div><button class="btn-buy" id="btnFreeze" ${pts >= FREEZE_COST && frz < MAX_FREEZES ? "" : "disabled"}>${frz >= MAX_FREEZES ? "เต็มแล้ว" : `ซื้อ (${FREEZE_COST} ⭐)`}</button></div>
    </section>
    <section class="shop-section">
      <h3>🎨 ธีมหน้าจอ</h3>
      <div class="theme-grid">${THEMES.map((t) => {
        const unl = state.progress.unlockedThemes.includes(t.id), act = state.progress.activeTheme === t.id;
        return `<div class="theme-card ${act ? "active" : ""}"><div><div class="theme-swatch-row"><span class="theme-swatch" style="background:${t.swatch};"></span><span class="theme-name">${t.name}</span></div><div class="theme-sub">${t.desc}</div></div>${act ? `<button class="btn-buy secondary" disabled>✓ ใช้อยู่</button>` : unl ? `<button class="btn-buy" data-at="${t.id}">เลือกใช้</button>` : `<button class="btn-buy" data-bt="${t.id}" ${pts >= t.cost ? "" : "disabled"}>ปลดล็อก (${t.cost} ⭐)</button>`}</div>`;
      }).join("")}</div>
    </section>
    <section class="shop-section">
      <h3>🎁 รางวัลชีวิตจริง (ตั้งเองได้)</h3>
      <form class="reward-form" id="rwForm"><input type="text" id="rwT" class="shop-input" placeholder="ตั้งรางวัลให้ตัวเอง..." required /><input type="number" id="rwC" class="shop-input" value="50" min="10" max="9999" required /><button type="submit" class="btn-buy">➕ เพิ่ม</button></form>
      <div class="reward-list">${state.progress.customRewards.map((r) => `<div class="reward-item"><div><div class="log-name">🎁 ${escapeHtml(r.title)}</div><div class="log-meta">${r.cost} ⭐</div></div><div class="reward-actions"><button class="btn-buy" data-rd="${r.id}" ${pts >= r.cost ? "" : "disabled"}>แลก</button><button class="btn-del" data-dr="${r.id}">🗑️</button></div></div>`).join("")}</div>
    </section>
    <section class="shop-section"><h3>📜 ประวัติการแลก</h3><div class="history-list">${state.progress.redeemHistory.slice(0, 10).map((h) => `<div class="history-item"><span>✅ ${escapeHtml(h.title)}</span><span style="color:var(--muted);">-${h.cost} ⭐ • ${h.dateText}</span></div>`).join("") || `<div class="empty-day-note" style="margin:0;">ยังไม่มีประวัติ</div>`}</div></section>`;

  document.getElementById("btnBack").onclick = () => navigate("home");
  document.getElementById("btnFreeze").onclick = () => { state.progress.points -= FREEZE_COST; state.progress.streakFreezes++; addRedeemHistory("❄️ Streak Freeze", FREEZE_COST); saveProgress(); state.shopNotice = { type: "ok", text: "ซื้อ Streak Freeze แล้ว!" }; render(); };
  document.querySelectorAll("[data-bt]").forEach((b) => { b.onclick = () => { const t = THEMES.find((x) => x.id === b.dataset.bt); state.progress.points -= t.cost; state.progress.unlockedThemes.push(t.id); state.progress.activeTheme = t.id; applyTheme(t.id); addRedeemHistory(`🎨 ${t.name}`, t.cost); saveProgress(); state.shopNotice = { type: "ok", text: `เปลี่ยนเป็น ${t.name} แล้ว!` }; render(); }; });
  document.querySelectorAll("[data-at]").forEach((b) => { b.onclick = () => { state.progress.activeTheme = b.dataset.at; applyTheme(b.dataset.at); saveProgress(); render(); }; });
  document.getElementById("rwForm").onsubmit = (e) => { e.preventDefault(); const title = document.getElementById("rwT").value.trim(), cost = Math.max(10, parseInt(document.getElementById("rwC").value, 10) || 50); state.progress.customRewards.unshift({ id: `rw-${Date.now()}`, title, cost }); saveProgress(); render(); };
  document.querySelectorAll("[data-rd]").forEach((b) => { b.onclick = () => { const r = state.progress.customRewards.find((x) => x.id === b.dataset.rd); state.progress.points -= r.cost; addRedeemHistory(`🎁 ${r.title}`, r.cost); saveProgress(); state.shopNotice = { type: "ok", text: `🎉 แลก "${r.title}" สำเร็จ!` }; render(); }; });
  document.querySelectorAll("[data-dr]").forEach((b) => { b.onclick = () => { state.progress.customRewards = state.progress.customRewards.filter((x) => x.id !== b.dataset.dr); saveProgress(); render(); }; });
}

export function renderSync() {
  const cfg = isFirebaseConfigured(), conn = cfg && !!state.syncCode;
  dom.appEl.innerHTML = `
    <div class="shop-header"><button type="button" class="pill-btn" id="btnBack">← กลับหน้าหลัก</button><span class="badge ${conn ? "done-tag" : ""}">${conn ? "✅ เชื่อมต่อแล้ว" : "ยังไม่เชื่อมต่อ"}</span></div>
    ${state.syncNotice ? `<div class="feedback ${state.syncNotice.type}">${escapeHtml(state.syncNotice.text)}</div>` : ""}
    <section class="shop-section">
      <h3>☁️ ซิงก์ข้ามเครื่อง (Windows ↔ Android)</h3>
      <div class="sync-status-card">
        <div><div class="log-name">${conn ? "เปิดใช้งานซิงก์อยู่" : "ยังไม่ได้เชื่อมคลาวด์"}</div><div class="log-meta">${conn && state.lastSyncAt ? `ซิงก์ล่าสุด ${formatSyncTime(state.lastSyncAt)}` : "กรอกรหัสเดียวกันทั้ง 2 เครื่องเพื่อเชื่อมแต้ม ปฏิทิน และคลังศัพท์"}</div></div>
        ${conn ? `<span class="sync-code-pill">${escapeHtml(state.syncCode)}</span>` : ""}
      </div>
      ${!cfg ? `<div class="feedback err">กรุณาใส่ลิงก์ Firebase ในไฟล์ <code>js/config.js</code> บรรทัดที่ 1 ก่อนครับ</div>` : !conn ? `
        <form id="scForm"><div class="sync-form-row"><input type="text" id="scIn" class="shop-input" placeholder="รหัสซิงก์ (อย่างน้อย 6 ตัว)" minlength="6" required /><button type="button" class="btn-buy secondary" id="btnGen">🎲 สุ่มรหัส</button></div><button type="submit" class="btn btn-primary">🔗 เชื่อมต่อและซิงก์</button></form>
      ` : `
        <div class="sync-btn-group"><button type="button" class="btn btn-primary" id="btnNow">🔄 ซิงก์เดี๋ยวนี้</button><button type="button" class="btn btn-outline" id="btnCp">📋 คัดลอกรหัส</button></div>
        <button type="button" class="link-btn" id="btnDc" style="margin-top:12px;">🔌 ตัดการเชื่อมต่อเครื่องนี้</button>
      `}
    </section>`;
  document.getElementById("btnBack").onclick = () => navigate("home");
  const g = document.getElementById("btnGen"); if (g) g.onclick = () => { document.getElementById("scIn").value = generateRandomSyncCode(); };
  const f = document.getElementById("scForm"); if (f) f.onsubmit = async (e) => { e.preventDefault(); saveSyncCode(document.getElementById("scIn").value); await syncWithCloud(true); };
  const n = document.getElementById("btnNow"); if (n) n.onclick = () => syncWithCloud(true);
  const c = document.getElementById("btnCp"); if (c) c.onclick = async () => { try { await navigator.clipboard.writeText(state.syncCode); state.syncNotice = { type: "ok", text: `คัดลอก "${state.syncCode}" แล้ว` }; render(); } catch (_) {} };
  const d = document.getElementById("btnDc"); if (d) d.onclick = () => { saveSyncCode(""); state.syncStatus = "idle"; state.lastSyncAt = 0; state.syncNotice = { type: "info", text: "ตัดการเชื่อมต่อแล้ว" }; render(); };
}
