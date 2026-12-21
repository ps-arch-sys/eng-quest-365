import { LEVEL_PLANS, THAI_MONTHS, WELCOME_KEY } from "./config.js";
import {
  dom, state, sfx, escapeHtml, getLocalDateKey, formatThaiDate, calculateStreak,
  getSRSStats, getAllArenaLessons, getAllVocabWords, findArenaLessonById,
  getBadges, shareStatsWithFriends, saveProgress, clearSavedSession, navigate, render
} from "./core.js";
import { startNextFoundation } from "./mode-foundation.js";
import { startNextVocabSet, startVocabGame, startVocabBlitz } from "./mode-vocab.js";
import { startArenaLesson, startSurpriseArena } from "./mode-arena.js";
import { startSRSSession, resumeSavedSession } from "./mode-extras.js";

function buildCalendarHtml() {
  const year = state.calendarYear, month = state.calendarMonth, todayKey = getLocalDateKey();
  const frozenSet = new Set(state.progress.frozenDates);
  const firstDay = new Date(year, month, 1).getDay();
  const days = new Date(year, month + 1, 0).getDate();
  const cells = Array.from({ length: firstDay }, () => `<div class="cal-empty"></div>`);
  for (let d = 1; d <= days; d++) {
    const key = getLocalDateKey(new Date(year, month, d));
    const count = state.progress.history[key] || 0;
    const isFrozen = frozenSet.has(key) && count === 0;
    const lvl = count >= 3 ? "lvl-3" : count === 2 ? "lvl-2" : count === 1 ? "lvl-1" : isFrozen ? "frozen" : "";
    const badge = count > 0 ? `<span class="cal-badge">${count === 1 ? "✓" : `×${count}`}</span>` : isFrozen ? `<span class="cal-badge">❄️</span>` : "";
    cells.push(`<button type="button" class="cal-day ${lvl} ${key === todayKey ? "today" : ""} ${key === state.selectedDateKey ? "selected" : ""} ${key > todayKey ? "future" : ""}" data-date="${key}"><span class="cal-num">${d}</span>${badge}</button>`);
  }
  return cells.join("");
}

function buildDayDetailHtml() {
  const key = state.selectedDateKey, todayKey = getLocalDateKey();
  const isToday = key === todayKey, isFuture = key > todayKey;
  const isFrozen = state.progress.frozenDates.includes(key);
  const totalCount = state.progress.history[key] || 0;
  const logs = state.progress.dailyLogs[key] || [];
  let body = "";
  if (isFuture) body = `<div class="empty-day-note">ยังไม่ถึงวันที่ ${formatThaiDate(key)}</div>`;
  else if (totalCount === 0 && isFrozen) body = `<div class="empty-day-note">❄️ ป้องกันด้วย Streak Freeze แล้ว</div>`;
  else if (totalCount === 0) body = `<div class="empty-day-note">${isToday ? "วันนี้ยังไม่ได้ฝึก เริ่มจากแผนฝึกด้านล่างได้เลยครับ" : "ไม่มีบันทึกการฝึกในวันนี้"}</div>`;
  else {
    body = `<div class="log-list">${logs.map((it) => {
      const canReplay = it.lessonId && !!findArenaLessonById(it.lessonId);
      return `<div class="log-item"><div class="log-left"><div class="log-icon">${it.icon || "📘"}</div><div><div class="log-name">${escapeHtml(it.root)} ${it.rootMeaning ? `(${escapeHtml(it.rootMeaning)})` : ""}</div><div class="log-meta">เวลา ${it.time} น. • +${it.points} แต้ม</div></div></div>${canReplay ? `<button type="button" class="btn-mini" data-replay-id="${escapeHtml(it.lessonId)}">เล่นซ้ำ</button>` : ""}</div>`;
    }).join("")}</div>`;
  }
  return `<div class="day-detail"><div class="day-detail-head"><span class="day-detail-title">📌 ${formatThaiDate(key)} ${isToday ? "(วันนี้)" : ""}</span><span class="badge">${totalCount > 0 ? `ฝึกแล้ว ${totalCount} รอบ` : "ยังไม่ฝึก"}</span></div>${body}</div>`;
}

function paintCalendarContainer() {
  const wrap = document.getElementById("calContainer");
  const toggleArrow = document.getElementById("calToggleArrow");
  if (!wrap) return;
  if (toggleArrow) toggleArrow.textContent = state.calendarOpen ? "ซ่อน ▲" : "ดูปฏิทิน ▼";
  if (!state.calendarOpen) { wrap.innerHTML = ""; return; }

  const monthLabel = `${THAI_MONTHS[state.calendarMonth]} ${state.calendarYear + 543}`;
  wrap.innerHTML = `
    <div class="calendar-box" style="margin-top:12px;">
      <div class="cal-nav">
        <div class="cal-nav-left">
          <button type="button" class="cal-nav-btn" id="btnPrevMonth">‹</button>
          <span class="cal-month-title">${monthLabel}</span>
          <button type="button" class="cal-nav-btn" id="btnNextMonth">›</button>
        </div>
        <button type="button" class="cal-nav-btn" id="btnJumpToday">วันนี้</button>
      </div>
      <div class="cal-weekdays"><span>อา.</span><span>จ.</span><span>อ.</span><span>พ.</span><span>พฤ.</span><span>ศ.</span><span>ส.</span></div>
      <div class="cal-grid">${buildCalendarHtml()}</div>
      <div class="cal-legend">
        <span class="legend-item"><span class="legend-dot"></span>ยังไม่ฝึก</span>
        <span class="legend-item"><span class="legend-dot lvl-1"></span>1</span>
        <span class="legend-item"><span class="legend-dot lvl-2"></span>2</span>
        <span class="legend-item"><span class="legend-dot lvl-3"></span>3+</span>
        <span class="legend-item"><span class="legend-dot frozen"></span>Freeze</span>
      </div>
      ${buildDayDetailHtml()}
    </div>`;

  document.getElementById("btnPrevMonth").onclick = () => { if (--state.calendarMonth < 0) { state.calendarMonth = 11; state.calendarYear--; } paintCalendarContainer(); };
  document.getElementById("btnNextMonth").onclick = () => { if (++state.calendarMonth > 11) { state.calendarMonth = 0; state.calendarYear++; } paintCalendarContainer(); };
  document.getElementById("btnJumpToday").onclick = () => { const n = new Date(); state.calendarYear = n.getFullYear(); state.calendarMonth = n.getMonth(); state.selectedDateKey = getLocalDateKey(n); paintCalendarContainer(); };
  wrap.querySelectorAll(".cal-day").forEach((b) => { b.onclick = () => { state.selectedDateKey = b.dataset.date; paintCalendarContainer(); }; });
  wrap.querySelectorAll("[data-replay-id]").forEach((b) => { b.onclick = () => startArenaLesson(b.dataset.replayId); });
}

function runMissionAction(action) {
  const lvl = state.progress.userLevel;
  if (action === "srs") return startSRSSession(true);
  if (action === "nextFoundation") return startNextFoundation(lvl);
  if (action === "nextVocab") return startNextVocabSet(lvl);
  if (action === "vocabGameEar") return startVocabGame("ear");
  if (action === "vocabGameRecall") return startVocabGame("recall");
  if (action === "vocabGameWeak") return startVocabGame("weak");
  if (action === "vocabBlitz") return startVocabBlitz();
  if (action === "arenaLife") { state.activeCategory = "life"; return navigate("arenaHub"); }
  if (action === "arenaMediaOrDaily") { state.activeCategory = "daily"; return navigate("arenaHub"); }
  return navigate("arenaHub");
}

export function renderHome() {
  const streak = calculateStreak(state.progress.history, state.progress.frozenDates);
  const todayKey = getLocalDateKey();
  const todayCount = state.progress.history[todayKey] || 0;
  const totalGreenDays = Object.values(state.progress.history).filter((c) => c > 0).length;

  const lvl = state.progress.userLevel || "A2";
  const plan = LEVEL_PLANS[lvl] || LEVEL_PLANS.A2;
  const doneToday = state.progress.dailyMissions[todayKey] || {};
  const srs = getSRSStats();

  const missions = [];
  if (srs.due.length > 0) {
    missions.push({ key: "srs", icon: "🧠", title: `ทบทวนคำติดขัดที่ถึงกำหนด (${srs.due.length} ข้อ)`, sub: "วอร์มสมอง 1 นาที ก่อนเรียนเรื่องใหม่ (+5 ⭐/ข้อ)", action: "srs", done: !!doneToday.srs });
  }
  plan.missions.forEach((m) => missions.push({ ...m, done: !!doneToday[m.key] }));
  const doneCount = missions.filter((m) => m.done).length;

  const totalWords = getAllVocabWords().length;
  const activeWordCount = Object.values(state.progress.masteredWords).filter((w) => (w.hits || 0) >= 1).length;
  const doneFoundCount = Object.keys(state.progress.completedFoundations).length;
  const badges = getBadges();
  const unlockedBadges = badges.filter((b) => b.unlocked).length;

  const welcomeHtml = !state.welcomeDismissed && totalGreenDays === 0 ? `
    <section class="welcome-card">
      <div class="welcome-head">
        <span class="welcome-title">👋 ยินดีต้อนรับสู่ EngQuest 365</span>
        <button type="button" class="panel-close" id="btnDismissWelcome">✕</button>
      </div>
      <ul class="welcome-list">
        <li>เลือกระดับที่เหมาะกับตัวเองด้านล่าง แล้วทำตาม <strong>แผนฝึกวันนี้</strong> ทีละข้อ</li>
        <li>ทำแค่ 1 รอบก็ได้ช่องสีเขียว + แต้มสะสม (กดปุ่ม <strong>☁️ ซิงก์</strong> เพื่อเก็บข้อมูลข้ามเครื่อง)</li>
      </ul>
    </section>` : "";

  const resumeHtml = state.savedSession ? `
    <section class="resume-card">
      <div class="resume-info">
        <div class="resume-title">⏸️ มีด่านที่เล่นค้างไว้: ${escapeHtml(state.savedSession.kind === "srs" ? "ทบทวน SRS" : state.savedSession.root || "")}</div>
        <div class="resume-sub">กดเล่นต่อจากจุดเดิมได้ทันที ไม่ต้องเริ่มใหม่</div>
      </div>
      <div class="resume-actions">
        <button type="button" class="btn-buy" id="btnResumeSession">▶ ทำต่อเลย</button>
        <button type="button" class="btn-del" id="btnDiscardSession" title="ยกเลิก">✕</button>
      </div>
    </section>` : "";

  dom.appEl.innerHTML = `
    ${welcomeHtml}
    ${resumeHtml}

    <section class="dashboard-card">
      <div class="stats-row">
        <div class="mini-stat">
          <div class="mini-stat-val">🔥 ${streak}</div>
          <div class="mini-stat-label">Streak (วันติดกัน)</div>
          ${state.progress.streakFreezes > 0 ? `<div class="mini-stat-hint">❄️ Freeze ×${state.progress.streakFreezes}</div>` : ""}
        </div>
        <div class="mini-stat clickable" id="statOpenShop">
          <div class="mini-stat-val">⭐ ${state.progress.points}</div>
          <div class="mini-stat-label">แต้มสะสม</div>
          <div class="mini-stat-hint">🛍️ แลกรางวัล ›</div>
        </div>
        <div class="mini-stat clickable" id="statOpenVocab">
          <div class="mini-stat-val">🗂️ ${activeWordCount}</div>
          <div class="mini-stat-label">ศัพท์ที่ใช้ได้จริง</div>
          <div class="mini-stat-hint">จาก ${totalWords} คำ ›</div>
        </div>
      </div>

      ${state.autoFreezeNotice ? `<div class="status-banner ice">${state.autoFreezeNotice}</div>` : ""}

      <button type="button" class="cal-toggle-btn" id="btnToggleCalendar">
        <span>${todayCount > 0 ? `✅ วันนี้เช็กอินแล้ว (${todayCount} รอบ)` : "⏳ วันนี้ยังไม่ได้เช็กอิน"} • 📅 ปฏิทิน (${totalGreenDays} วัน)</span>
        <span id="calToggleArrow">${state.calendarOpen ? "ซ่อน ▲" : "ดูปฏิทิน ▼"}</span>
      </button>
      <div id="calContainer"></div>
    </section>

    <section class="guide-card">
      <div class="guide-head">
        <strong style="font-size:1.02rem;">🎯 แผนฝึกวันนี้ (ทำตามทีละขั้น)</strong>
        <span class="badge ${doneCount === missions.length ? "done-tag" : "warn-tag"}">สำเร็จ ${doneCount}/${missions.length}</span>
      </div>
      <div class="level-pills">
        ${Object.entries(LEVEL_PLANS).map(([k, p]) => `<button type="button" class="level-pill ${lvl === k ? "active" : ""}" data-set-level="${k}">${p.label}</button>`).join("")}
      </div>
      <p style="font-size:0.82rem;color:var(--muted);margin-bottom:10px;">${escapeHtml(plan.desc)}</p>
      <div class="mission-list">
        ${missions.map((m) => `
          <div class="mission-item ${m.done ? "done" : ""}" data-mission-action="${m.action}">
            <div class="mission-left">
              <span class="mission-check">${m.done ? "✅" : m.icon}</span>
              <div>
                <div class="mission-title">${escapeHtml(m.title)}</div>
                <div class="mission-sub">${escapeHtml(m.sub)}</div>
              </div>
            </div>
            <span class="btn-mini">${m.done ? "ฝึกอีก" : "เริ่ม ▶"}</span>
          </div>
        `).join("")}
      </div>
    </section>

    <div class="section-title">เลือกโหมดฝึกตามลำดับขั้น (Step-by-Step)</div>
    <section class="mode-ladder">
      <div class="mode-card" id="goFoundation">
        <div class="lesson-left">
          <div class="lesson-icon">🧱</div>
          <div>
            <div class="badge-row">
              <span class="badge">ขั้นที่ 1 • แนะนำเริ่มตรงนี้</span>
              <span class="badge done-tag">ผ่านแล้ว ${doneFoundCount}/${state.foundations.length} บท</span>
            </div>
            <div class="lesson-title">ปูพื้นฐาน & ฝึกนึกประโยคเอง</div>
            <div class="lesson-sub">สูตรลัดโครงสร้าง + ฟังปิดซับ + เห็นไทยพูดอังกฤษ</div>
          </div>
        </div>
        <span>▶</span>
      </div>

      <div class="mode-card m-vocab" id="goVocab">
        <div class="lesson-left">
          <div class="lesson-icon" style="background:var(--warning-soft);">🗂️</div>
          <div>
            <div class="badge-row">
              <span class="badge warn-tag">ขั้นที่ 2 • ศัพท์ + Speed Blitz 60 วิ</span>
              <span class="badge">คล่องแล้ว ${activeWordCount}/${totalWords} คำ</span>
            </div>
            <div class="lesson-title">ศัพท์จำเป็น & เกมทายคำ</div>
            <div class="lesson-sub">จำยกก้อน + Speed Blitz 60 วิ + ทายเสียง + นึกอังกฤษ</div>
          </div>
        </div>
        <span>▶</span>
      </div>

      <div class="mode-card m-arena" id="goArena">
        <div class="lesson-left">
          <div class="lesson-icon" style="background:var(--ice-bg);">🌍</div>
          <div>
            <div class="badge-row">
              <span class="badge daily-tag">ขั้นที่ 3 • อัปเดตใหม่ทุกเช้า</span>
              <span class="badge">${getAllArenaLessons().length} ด่าน</span>
            </div>
            <div class="lesson-title">สนามฝึกจริง (ข่าว / ชีวิต & งาน / หนัง & เพลง)</div>
            <div class="lesson-sub">ฝึกฟังและพูดกับสถานการณ์จริง + คลัง Word Family</div>
          </div>
        </div>
        <span>▶</span>
      </div>
    </section>

    <section class="badges-card">
      <div class="badges-head">
        <strong style="font-size:0.94rem;">🏅 ป้ายความสำเร็จ (${unlockedBadges}/${badges.length})</strong>
        <button type="button" class="btn-mini" id="btnShareStats">📤 แชร์สถิติอวดเพื่อน</button>
      </div>
      <div class="badges-row">
        ${badges.map((b) => `<span class="badge-chip ${b.unlocked ? "" : "locked"}" title="${escapeHtml(b.desc)}">${b.icon} ${escapeHtml(b.label)}</span>`).join("")}
      </div>
    </section>

    <section class="srs-card">
      <div class="srs-head">
        <span class="srs-title">🧠 คลังทบทวนคำติดขัด (Leitner SRS)</span>
        <span class="badge ${srs.due.length > 0 ? "warn-tag" : ""}">${srs.due.length > 0 ? `ถึงกำหนด ${srs.due.length} ข้อ` : `ในคลัง ${srs.total} ข้อ`}</span>
      </div>
      ${srs.total === 0
        ? `<div class="empty-day-note" style="margin-bottom:0;">คำหรือประโยคที่ตอบผิด/พูดไม่ผ่านจะมาอยู่ในนี้เพื่อให้วนซ้อมจนจำแม่นครับ</div>`
        : `<div class="srs-actions" style="margin-top:8px;">
            ${srs.due.length > 0 ? `<button type="button" class="btn btn-primary" id="btnStartSRSDue">🧠 ทบทวนวันนี้ (${srs.due.length} ข้อ)</button>` : ""}
            <button type="button" class="btn ${srs.due.length > 0 ? "btn-outline" : "btn-primary"}" id="btnStartSRSAll">⚡ ซ้อมทั้งหมด (${srs.active.length || srs.total} ข้อ)</button>
          </div>`}
    </section>

    <button class="surprise-btn" id="btnSurprise">🎲 Surprise Me — สุ่มด่านสนามฝึกจริงทันที</button>
  `;

  paintCalendarContainer();

  const btnW = document.getElementById("btnDismissWelcome");
  if (btnW) btnW.onclick = () => { state.welcomeDismissed = true; localStorage.setItem(WELCOME_KEY, "1"); render(); };
  const btnRes = document.getElementById("btnResumeSession");
  if (btnRes) btnRes.onclick = resumeSavedSession;
  const btnDis = document.getElementById("btnDiscardSession");
  if (btnDis) btnDis.onclick = () => { clearSavedSession(); render(); };

  document.getElementById("statOpenShop").onclick = () => navigate("shop");
  document.getElementById("statOpenVocab").onclick = () => navigate("vocabHub");
  document.getElementById("btnToggleCalendar").onclick = () => { state.calendarOpen = !state.calendarOpen; sfx.pop(); paintCalendarContainer(); };
  document.getElementById("btnShareStats").onclick = shareStatsWithFriends;

  document.querySelectorAll("[data-set-level]").forEach((b) => {
    b.onclick = () => { state.progress.userLevel = b.dataset.setLevel; sfx.pop(); saveProgress(); render(); };
  });
  document.querySelectorAll("[data-mission-action]").forEach((el) => {
    el.onclick = () => runMissionAction(el.dataset.missionAction);
  });

  document.getElementById("goFoundation").onclick = () => navigate("foundationHub");
  document.getElementById("goVocab").onclick = () => navigate("vocabHub");
  document.getElementById("goArena").onclick = () => navigate("arenaHub");
  const sDue = document.getElementById("btnStartSRSDue");
  if (sDue) sDue.onclick = () => startSRSSession(true);
  const sAll = document.getElementById("btnStartSRSAll");
  if (sAll) sAll.onclick = () => startSRSSession(false);
  document.getElementById("btnSurprise").onclick = startSurpriseArena;
}
