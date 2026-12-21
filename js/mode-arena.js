import {
  dom, state, sfx, dictCache, escapeHtml, formatThaiStress, formatThaiDate, isRecentDate,
  shuffleArray, normalizeToken, evaluateSpeech, replaceBlankInSentence, getLessonCategory,
  getAllArenaLessons, findArenaLessonById, speakText, stopAudioAndMic, startMicRecognition,
  fetchDictionaryInfo, playWordNativeThenExample, recordMistakeToSRS, recordActivityCompletion,
  saveCurrentSession, goHomePreservingProgress, navigate, render
} from "./core.js";

function formatBriefHtml(rawText) {
  const text = String(rawText || "").trim();
  if (!text) return "";
  const speakerRe = /(?:^|\s)([A-Z][a-zA-Z]{1,14}(?:\s[A-Z][a-zA-Z]{0,10})?):\s+/g;
  const matches = [...text.matchAll(speakerRe)];
  if (matches.length >= 2) {
    const lines = [];
    const lead = text.slice(0, matches[0].index).trim();
    if (lead) lines.push(`<div class="brief-en-text" style="margin-bottom:4px;">${escapeHtml(lead)}</div>`);
    for (let i = 0; i < matches.length; i++) {
      const m = matches[i];
      const speaker = m[1].trim();
      const start = m.index + m[0].length;
      const end = i + 1 < matches.length ? matches[i + 1].index : text.length;
      const speech = text.slice(start, end).trim();
      if (speech) {
        lines.push(
          `<div class="dialogue-line"><span class="dialogue-speaker">${escapeHtml(speaker)}</span><span class="dialogue-text">${escapeHtml(speech)}</span></div>`
        );
      }
    }
    if (lines.length) return `<div class="dialogue-list">${lines.join("")}</div>`;
  }
  return `<div class="brief-en-text">${escapeHtml(text)}</div>`;
}

export function startArenaLesson(id) {
  const l = findArenaLessonById(id);
  if (!l) return;
  stopAudioAndMic();
  state.lesson = l;
  state.expandedDictIdx = {}; state.audioSourceStatus = {};
  state.listenIdx = 0; state.listenAnswered = false; state.listenFirstTryClean = true; state.listenScore = 0;
  state.listenOptionsKey = ""; state.listenOptions = [];
  state.speakIdx = 0; state.speakPassed = false; state.speakAccuracyList = [];
  state.stage = "family";
  saveCurrentSession();
  render();
  window.scrollTo({ top: 0, behavior: "instant" });
}

export function startSurpriseArena() {
  const all = getAllArenaLessons();
  if (!all.length) return;
  const counts = all.map((l) => ({ id: l.id, count: state.progress.completedLessons[l.id]?.count || 0 }));
  const min = Math.min(...counts.map((c) => c.count));
  const cands = counts.filter((c) => c.count === min);
  startArenaLesson(cands[Math.floor(Math.random() * cands.length)].id);
}

export function setupSpeakItem(idx) {
  stopAudioAndMic();
  state.speakIdx = idx; state.speakPassed = false; state.lastTranscript = "";
  state.lastAccuracy = null; state.lastWordStatuses = null; state.lastSavedToSRS = false; state.useFallback = false;
  const words = state.lesson.speakTasks[idx].sentence.split(/\s+/).filter(Boolean);
  state.fallbackPool = shuffleArray(words.map((text, i) => ({ id: i, text, used: false })));
  state.fallbackSelected = [];
}

function buildCardHtml(l) {
  const cat = getLessonCategory(l);
  const info = state.progress.completedLessons[l.id];
  const isNew = cat !== "root" && isRecentDate(l.addedDate || l.publishedDate, 3);
  const cls = { daily: "daily-card", life: "life-card", media: "media-card", root: "" }[cat] || "";
  const bCls = { daily: "daily-tag", life: "life-tag", media: "media-tag", root: "" }[cat] || "";
  const bTxt = { daily: `📰 ${l.source || "ข่าว"} • ${l.level || "B1"}`, life: `💬 ชีวิต & งาน`, media: `🎬 หนัง & เพลง`, root: `${l.level || "A2"} • Word Family` }[cat];
  const img = l.imageUrl
    ? `<img class="lesson-thumb" src="${escapeHtml(l.imageUrl)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.display='none';if(this.nextElementSibling)this.nextElementSibling.style.display='grid';" /><div class="lesson-icon" style="display:none;">${l.icon || "📘"}</div>`
    : `<div class="lesson-icon">${l.icon || "📘"}</div>`;
  return `
    <div class="lesson-card ${cls} ${info ? "completed" : ""}" data-arena-id="${escapeHtml(l.id)}">
      <div class="lesson-left">${img}
        <div>
          <div class="badge-row"><span class="badge ${bCls}">${escapeHtml(bTxt)}</span>${isNew ? `<span class="badge new-tag">🆕 ใหม่</span>` : ""}${info ? `<span class="badge done-tag">✓ ${info.count} ครั้ง</span>` : ""}</div>
          <div class="lesson-title">${escapeHtml(cat === "root" ? `${l.root} (${l.rootMeaning})` : l.root)}</div>
          <div class="lesson-sub">${escapeHtml(l.topicTh || l.topic || "")}</div>
        </div>
      </div><span>▶</span>
    </div>`;
}

export function renderArenaHub() {
  const all = getAllArenaLessons();
  const life = state.packLessons.filter((l) => getLessonCategory(l) === "life");
  const media = state.packLessons.filter((l) => getLessonCategory(l) === "media");
  const tabs = [
    { id: "all", label: `✨ ทั้งหมด (${all.length})` },
    { id: "life", label: `💬 ชีวิต & งาน (${life.length})` },
    { id: "daily", label: `📰 ข่าววันนี้ (${state.dailyLessons.length})` },
    { id: "media", label: `🎬 หนัง & เพลง (${media.length})` },
    { id: "root", label: `📚 รากศัพท์ (${state.lessons.length})` },
  ];
  const map = { all, life, daily: state.dailyLessons, media, root: state.lessons };
  const list = map[state.activeCategory] || all;

  dom.appEl.innerHTML = `
    <div class="shop-header">
      <button type="button" class="pill-btn" id="btnBackHome">← กลับหน้าหลัก</button>
      ${state.dailyUpdatedAt ? `<span class="badge daily-tag">🕒 อัปเดต ${formatThaiDate(state.dailyUpdatedAt)}</span>` : ""}
    </div>
    <button class="surprise-btn" id="btnArenaSurprise" style="margin-top:0;margin-bottom:10px;">🎲 สุ่มด่านในสนามฝึกจริง</button>
    <div class="cat-tabs">${tabs.map((t) => `<button type="button" class="cat-tab ${state.activeCategory === t.id ? "active" : ""}" data-cat="${t.id}">${t.label}</button>`).join("")}</div>
    ${list.length ? `<section class="lesson-grid">${list.map(buildCardHtml).join("")}</section>`
                  : `<div class="empty-day-note">ยังไม่มีด่านในหมวดนี้ ระบบจะสร้างเพิ่มอัตโนมัติทุกเช้า 06:00 น. ครับ</div>`}
  `;
  document.getElementById("btnBackHome").onclick = () => navigate("home");
  document.getElementById("btnArenaSurprise").onclick = startSurpriseArena;
  document.querySelectorAll(".cat-tab").forEach((t) => { t.onclick = () => { state.activeCategory = t.dataset.cat; render(); }; });
  document.querySelectorAll("[data-arena-id]").forEach((c) => { c.onclick = () => startArenaLesson(c.dataset.arenaId); });
}

function stageHeader(n, label) {
  return `<div class="stage-header"><button class="pill-btn" id="btnPauseHome">⏸ พักไว้ก่อน</button><div class="step-dots"><span class="dot ${n >= 1 ? "active" : ""}"></span><span class="dot ${n >= 2 ? "active" : ""}"></span><span class="dot ${n >= 3 ? "active" : ""}"></span></div><span class="badge">${label}</span></div>`;
}

export function renderLessonFamily() {
  const l = state.lesson;
  if (!l) return navigate("arenaHub");
  const cat = getLessonCategory(l);
  const coverHtml = l.imageUrl ? `<figure class="cover-figure"><img class="cover-img" src="${escapeHtml(l.imageUrl)}" alt="" referrerpolicy="no-referrer" onerror="this.parentElement.style.display='none';" />${l.imageCredit ? `<figcaption class="cover-credit">${escapeHtml(l.imageCredit)}</figcaption>` : ""}</figure>` : "";
  const briefHtml = l.newsSummary
    ? `<div class="news-brief-box">
         ${formatBriefHtml(l.newsSummary)}
         ${l.newsSummaryTh ? `<div class="news-brief-th"><span class="th-badge">แปล</span>${escapeHtml(l.newsSummaryTh)}</div>` : ""}
         <div class="news-brief-actions">
           <button type="button" class="btn-mini" id="btnReadBrief">🔊 ฟังบทความ/บทสนทนา</button>
           ${l.sourceUrl ? `<a class="news-source-link" href="${escapeHtml(l.sourceUrl)}" target="_blank" rel="noopener">อ่านต้นฉบับ ↗</a>` : ""}
         </div>
       </div>`
    : "";

  dom.appEl.innerHTML = `
    <div class="card">
      ${stageHeader(1, "1/3 เรียนรู้ศัพท์")}
      ${coverHtml}
      <div class="root-banner"><div class="big-icon">${l.icon || "📘"}</div><h2>${escapeHtml(l.root)}</h2><p>${escapeHtml(cat === "root" ? `${l.rootMeaning} — ${l.topicTh}` : l.topicTh || l.rootMeaning)}</p></div>
      ${briefHtml}
      ${l.rootTip ? `<div class="root-tip-box">🧠 <strong>ทริค:</strong> ${escapeHtml(l.rootTip)}</div>` : ""}
      <div class="family-list">
        ${l.family.map((f, i) => {
          const open = state.expandedDictIdx[i];
          const tok = (String(f.word || "").trim().split(/\s+/)[0] || "").toLowerCase().replace(/[^a-z'-]/g, "");
          const cached = dictCache[tok];
          let dHtml = "";
          if (open) {
            if (!cached || (cached.ok && !cached.translatedLoaded)) dHtml = `<div class="dict-box">กำลังดึง Dictionary และแปลไทย...</div>`;
            else if (!cached.ok) dHtml = `<div class="dict-box">ไม่พบข้อมูลเพิ่มเติม</div>`;
            else dHtml = `<div class="dict-box">${cached.extraDef ? `<div class="dict-row"><div><strong>นิยาม:</strong> ${escapeHtml(cached.extraDef)}</div>${cached.extraDefTh ? `<div class="dict-th"><span class="th-badge">แปล</span>${escapeHtml(cached.extraDefTh)}</div>` : ""}</div>` : ""}${cached.extraExample ? `<div class="dict-row"><div class="dict-ex-head"><strong>ตัวอย่าง:</strong><button type="button" class="btn-mini" data-sex="${escapeHtml(cached.extraExample)}">🔊 ฟัง</button></div><div>"${escapeHtml(cached.extraExample)}"</div>${cached.extraExampleTh ? `<div class="dict-th"><span class="th-badge">แปล</span>${escapeHtml(cached.extraExampleTh)}</div>` : ""}</div>` : ""}</div>`;
          }
          return `
            <div class="word-item" data-widx="${i}">
              <div class="word-top"><div><span class="word-main">${escapeHtml(f.word)}</span><span class="word-pos">${escapeHtml(f.pos)}</span></div><div class="word-read-box">${f.thaiRead ? `<span class="word-thai-read">🔊 ${formatThaiStress(f.thaiRead)}</span>` : ""}<span class="word-ipa">${escapeHtml(f.ipa)}</span></div></div>
              <div class="word-meaning">${escapeHtml(f.meaning)}</div>
              <div class="word-example-box"><div class="word-example">"${escapeHtml(f.example)}"</div>${f.exampleTh ? `<div class="word-example-th"><span class="th-badge">แปล</span>${escapeHtml(f.exampleTh)}</div>` : ""}</div>
              ${f.tip ? `<div class="word-tip">💡 ${escapeHtml(f.tip)}</div>` : ""}
              <div class="word-footer-row"><span class="native-tag" id="ns-${i}">${state.audioSourceStatus[i] || ""}</span><button type="button" class="btn-mini" data-didx="${i}">${open ? "ซ่อน ▲" : "📖 Dictionary"}</button></div>
              ${dHtml}
            </div>`;
        }).join("")}
      </div>
      <button class="btn btn-primary" id="btnGoListen">พร้อมแล้ว → ไปด่าน 2/3 ฟังเติมคำ</button>
    </div>`;

  document.getElementById("btnPauseHome").onclick = goHomePreservingProgress;
  const rb = document.getElementById("btnReadBrief"); if (rb) rb.onclick = () => speakText(l.newsSummary);
  document.querySelectorAll("[data-widx]").forEach((el) => {
    el.onclick = () => {
      const i = Number(el.dataset.widx), f = l.family[i];
      playWordNativeThenExample(f.word, f.example, (st) => { state.audioSourceStatus[i] = st; const t = document.getElementById(`ns-${i}`); if (t) t.textContent = st; });
    };
  });
  document.querySelectorAll(".dict-box").forEach((b) => { b.onclick = (e) => e.stopPropagation(); });
  document.querySelectorAll("[data-sex]").forEach((b) => { b.onclick = (e) => { e.stopPropagation(); speakText(b.dataset.sex); }; });
  document.querySelectorAll("[data-didx]").forEach((b) => {
    b.onclick = async (e) => {
      e.stopPropagation();
      const i = Number(b.dataset.didx);
      state.expandedDictIdx[i] = !state.expandedDictIdx[i]; render();
      if (state.expandedDictIdx[i]) { await fetchDictionaryInfo(l.family[i].word, true); if (state.stage === "family") render(); }
    };
  });
  document.getElementById("btnGoListen").onclick = () => {
    sfx.pop();
    stopAudioAndMic(); state.stage = "listen"; state.listenIdx = 0; state.listenAnswered = false; state.listenFirstTryClean = true; state.listenScore = 0;
    state.listenOptionsKey = ""; state.listenOptions = [];
    saveCurrentSession(); render(); speakText(l.listenTasks[0].sentence);
  };
}

export function renderLessonListen() {
  const l = state.lesson, task = l.listenTasks[state.listenIdx];
  const optKey = `${l.id}:${state.listenIdx}`;
  if (state.listenOptionsKey !== optKey || !Array.isArray(state.listenOptions) || !state.listenOptions.length) {
    state.listenOptionsKey = optKey;
    state.listenOptions = shuffleArray(task.options || []);
  }

  const matchedFam = (l.family || []).find((f) => String(f.word || "").toLowerCase() === String(task.blankWord || "").toLowerCase());
  const readPill = matchedFam?.thaiRead ? `<div class="thai-read-pill">🔊 ${formatThaiStress(matchedFam.thaiRead)}</div>` : "";

  const sent = state.listenAnswered
    ? replaceBlankInSentence(task.sentence, task.blankWord, `<span class="word-hit">${escapeHtml(task.blankWord)}</span>`)
    : replaceBlankInSentence(task.sentence, task.blankWord, `<span class="blank-slot">_____</span>`);

  dom.appEl.innerHTML = `
    <div class="card">
      ${stageHeader(2, `2/3 ฟังเติมคำ (${state.listenIdx + 1}/${l.listenTasks.length})`)}
      <div class="sentence-box">${sent}</div>
      <div class="audio-row"><button class="btn btn-outline" id="btnLN">🔊 ฟัง (${state.speechRate}x)</button><button class="btn btn-outline" id="btnLS">🐢 ช้า (0.7x)</button></div>
      <div class="options-grid">${state.listenOptions.map((o) => `<button class="btn btn-option ${state.listenAnswered && o.toLowerCase() === task.blankWord.toLowerCase() ? "correct" : ""}" data-opt="${escapeHtml(o)}" ${state.listenAnswered ? "disabled" : ""}>${escapeHtml(o)}</button>`).join("")}</div>
      <div id="lFb">${state.listenAnswered ? `<div class="feedback ok"><strong>ถูกต้อง!</strong> — ${escapeHtml(task.thai)}${readPill}</div>` : ""}</div>
      <button class="btn btn-primary" id="btnLNext" ${state.listenAnswered ? "" : "disabled"}>${state.listenIdx + 1 < l.listenTasks.length ? "ข้อถัดไป →" : "ไปด่าน 3/3 ฝึกพูด →"}</button>
    </div>`;

  document.getElementById("btnPauseHome").onclick = goHomePreservingProgress;
  document.getElementById("btnLN").onclick = () => speakText(task.sentence);
  document.getElementById("btnLS").onclick = () => speakText(task.sentence, 0.7);
  document.querySelectorAll("[data-opt]").forEach((btn) => {
    btn.onclick = () => {
      if (btn.dataset.opt.toLowerCase() === task.blankWord.toLowerCase()) {
        state.listenAnswered = true; if (state.listenFirstTryClean) state.listenScore++;
        sfx.correct(state.listenScore || 1);
        saveCurrentSession(); speakText(task.sentence); render();
      } else {
        state.listenFirstTryClean = false; btn.classList.add("wrong", "shake"); btn.disabled = true;
        recordMistakeToSRS({ type: "listen", lessonId: l.id, root: l.root, idx: state.listenIdx, task });
        saveCurrentSession();
        document.getElementById("lFb").innerHTML = `<div class="feedback err">ยังไม่ตรง ลองฟังแล้วเลือกใหม่ (เก็บเข้า SRS แล้ว)</div>`;
      }
    };
  });
  document.getElementById("btnLNext").onclick = () => {
    if (state.listenIdx + 1 < l.listenTasks.length) {
      state.listenIdx++; state.listenAnswered = false; state.listenFirstTryClean = true;
      state.listenOptionsKey = ""; state.listenOptions = [];
      saveCurrentSession(); render(); speakText(l.listenTasks[state.listenIdx].sentence);
    } else {
      state.stage = "speak"; state.speakAccuracyList = []; setupSpeakItem(0); saveCurrentSession(); render();
    }
  };
}

export function renderLessonSpeak() {
  const l = state.lesson, task = l.speakTasks[state.speakIdx];
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const display = state.lastWordStatuses ? state.lastWordStatuses.map((w) => `<span class="${w.hit ? "word-hit" : "word-miss"}" data-sw="${escapeHtml(w.raw)}">${escapeHtml(w.raw)}</span>`).join(" ") : escapeHtml(task.sentence);
  const fb = state.lastAccuracy !== null && !state.useFallback
    ? `<div class="feedback ${state.lastAccuracy >= 80 ? "ok" : "err"}"><strong>ความแม่นยำ: ${state.lastAccuracy}%</strong> ${state.lastAccuracy >= 80 ? "— ผ่าน!" : "— ลองพูดใหม่ (เกณฑ์ 80%)"}<div style="font-size:0.84rem;margin-top:4px;">ที่ได้ยิน: "${escapeHtml(state.lastTranscript)}"</div></div>`
    : state.useFallback && state.speakPassed ? `<div class="feedback ok"><strong>เรียงประโยคถูกต้อง!</strong></div>` : "";

  dom.appEl.innerHTML = `
    <div class="card">
      ${stageHeader(3, `3/3 ฝึกพูด (${state.speakIdx + 1}/${l.speakTasks.length})`)}
      <div class="sentence-box"><div>${display}</div><div style="font-size:0.9rem;font-weight:400;color:var(--muted);margin-top:8px;"><span class="th-badge">แปล</span>${escapeHtml(task.thai)}</div></div>
      ${task.pronounceTip ? `<div class="speak-tip-box">🗣️ <strong>ทริค:</strong> ${escapeHtml(task.pronounceTip)}</div>` : ""}
      <div class="audio-row"><button class="btn btn-outline" id="btnSN">🔊 ตัวอย่าง (${state.speechRate}x)</button><button class="btn btn-outline" id="btnSS">🐢 ช้า (0.7x)</button></div>
      ${!state.useFallback ? `
        ${SR ? `<button class="btn btn-mic ${state.isRecording ? "recording" : ""}" id="btnSMic">${state.isRecording ? "🛑 กำลังฟัง..." : "🎙️ กดแล้วอ่านประโยคด้านบน"}</button>` : `<div class="feedback info">ไม่รองรับไมค์ ใช้โหมดเรียงคำด้านล่างครับ</div>`}
        ${fb}<button class="link-btn" id="btnSFb">สลับเป็นโหมดเรียงคำ</button>
      ` : `
        <div class="fallback-zone">${state.fallbackSelected.length ? state.fallbackSelected.map((x, i) => `<button class="word-chip" data-sel="${i}">${escapeHtml(x.text)}</button>`).join("") : `<span style="color:var(--muted);font-size:0.86rem;">แตะคำมาเรียง...</span>`}</div>
        <div class="chip-pool">${state.fallbackPool.map((x) => `<button class="word-chip ${x.used ? "used" : ""}" data-pool="${x.id}">${escapeHtml(x.text)}</button>`).join("")}</div>
        ${fb}<button class="link-btn" id="btnSFb">กลับไปใช้ไมค์</button>
      `}
      <button class="btn btn-primary" id="btnSNext" ${state.speakPassed ? "" : "disabled"}>${state.speakIdx + 1 < l.speakTasks.length ? "ประโยคถัดไป →" : "จบด่าน รับแต้ม 🎉"}</button>
    </div>`;

  document.getElementById("btnPauseHome").onclick = goHomePreservingProgress;
  document.getElementById("btnSN").onclick = () => speakText(task.sentence);
  document.getElementById("btnSS").onclick = () => speakText(task.sentence, 0.7);
  document.querySelectorAll("[data-sw]").forEach((el) => { el.onclick = () => playWordNativeThenExample(el.dataset.sw.replace(/[^a-zA-Z'-]/g, "")); });
  document.getElementById("btnSFb").onclick = () => { stopAudioAndMic(); state.useFallback = !state.useFallback; render(); };
  const mic = document.getElementById("btnSMic");
  if (mic && SR) mic.onclick = () => {
    startMicRecognition({
      onResult: (tr) => {
        const { accuracy, statuses } = evaluateSpeech(task.sentence, tr);
        state.lastTranscript = tr; state.lastAccuracy = accuracy; state.lastWordStatuses = statuses;
        if (accuracy >= 80) { state.speakPassed = true; sfx.correct(2); }
        else recordMistakeToSRS({ type: "speak", lessonId: l.id, root: l.root, idx: state.speakIdx, task });
        saveCurrentSession(); render();
      },
      onError: (e) => { state.lastTranscript = `(จับเสียงไม่สำเร็จ: ${e})`; state.lastAccuracy = 0; render(); },
      onEnd: () => render(),
    });
    render();
  };
  document.querySelectorAll("[data-pool]").forEach((b) => {
    b.onclick = () => {
      const it = state.fallbackPool.find((x) => x.id === Number(b.dataset.pool));
      if (!it || it.used) return;
      it.used = true; state.fallbackSelected.push(it);
      if (normalizeToken(state.fallbackSelected.map((x) => x.text).join(" ")) === normalizeToken(task.sentence)) {
        state.speakPassed = true; state.lastAccuracy = 100; sfx.correct(2); saveCurrentSession(); speakText(task.sentence);
      }
      render();
    };
  });
  document.querySelectorAll("[data-sel]").forEach((b) => {
    b.onclick = () => {
      if (state.speakPassed) return;
      const [rem] = state.fallbackSelected.splice(Number(b.dataset.sel), 1);
      const p = state.fallbackPool.find((x) => x.id === rem.id); if (p) p.used = false; render();
    };
  });
  document.getElementById("btnSNext").onclick = () => {
    state.speakAccuracyList.push(state.lastAccuracy ?? 100);
    if (state.speakIdx + 1 < l.speakTasks.length) { setupSpeakItem(state.speakIdx + 1); saveCurrentSession(); render(); }
    else {
      stopAudioAndMic();
      const avg = Math.round(state.speakAccuracyList.reduce((a, b) => a + b, 0) / state.speakAccuracyList.length);
      const earned = recordActivityCompletion({ id: l.id, root: l.root, rootMeaning: l.rootMeaning, icon: l.icon, listenScore: state.listenScore, listenTotal: l.listenTasks.length, avgSpeak: avg, basePoints: 20, missionKey: "arena", isArena: true });
      state.summaryData = { title: `เคลียร์ด่าน ${l.root} สำเร็จ!`, earned, stat2: `${state.listenScore}/${l.listenTasks.length}`, stat2Label: "ฟังถูกครั้งแรก", stat3: `${avg}%`, stat3Label: "พูดแม่นยำ", backStage: "arenaHub" };
      navigate("summary");
    }
  };
}

export function renderSummary() {
  const s = state.summaryData || { title: "ฝึกสำเร็จ!", earned: 0, stat2: "-", stat2Label: "", stat3: "-", stat3Label: "", backStage: "home" };
  dom.appEl.innerHTML = `
    <div class="card" style="text-align:center;">
      <div style="font-size:3rem;">🎉</div>
      <h2 style="margin:8px 0;">${escapeHtml(s.title)}</h2>
      <p style="color:var(--muted);">บันทึกแต้ม ช่องสีเขียว และอัปเดตแผนฝึกวันนี้เรียบร้อยแล้ว</p>
      <div class="summary-stats">
        <div class="stat-box"><div class="stat-val">+${s.earned}</div><div class="stat-label">แต้มที่ได้</div></div>
        <div class="stat-box"><div class="stat-val">${escapeHtml(s.stat2)}</div><div class="stat-label">${escapeHtml(s.stat2Label)}</div></div>
        <div class="stat-box"><div class="stat-val">${escapeHtml(s.stat3)}</div><div class="stat-label">${escapeHtml(s.stat3Label)}</div></div>
      </div>
      <button class="btn btn-primary" id="btnSumHome" style="margin-bottom:10px;">กลับหน้าหลัก ดูแผนฝึกวันนี้ 🎯</button>
      <button class="btn btn-outline" id="btnSumBack" style="width:100%;">ฝึกต่อในโหมดเดิม</button>
    </div>`;
  document.getElementById("btnSumHome").onclick = () => navigate("home");
  document.getElementById("btnSumBack").onclick = () => navigate(s.backStage || "home");
}
