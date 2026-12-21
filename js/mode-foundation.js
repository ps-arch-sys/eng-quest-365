import {
  dom, state, sfx, escapeHtml, formatThaiStress, shuffleArray, normalizeToken, evaluateSpeech,
  speakText, stopAudioAndMic, startMicRecognition, playWordNativeThenExample,
  recordMistakeToSRS, recordActivityCompletion, navigate, render
} from "./core.js";

export const STARTER_FOUNDATIONS = [
  {
    id: "fd-01", step: 1, level: "A1", icon: "🦴",
    title: "IS / AM / ARE vs DO / DOES",
    titleTh: "แก้บั๊กอันดับ 1 ของคนไทย: เลือกใช้ Be กับ Do ให้ถูก",
    formula: "มีกริยาแสดงอาการ → ใช้ Do/Does | บอกสภาพ/ความรู้สึก → ใช้ Is/Am/Are",
    wrongEx: "Do you ready? / I am agree.",
    rightEx: "Are you ready? / I agree.",
    ruleTip: "ready (พร้อม) เป็นสภาพ/คำคุณศัพท์ จึงใช้ Are ส่วน agree (เห็นด้วย) เป็นกริยาอยู่แล้ว พูด I agree ได้เลยไม่ต้องใส่ am ครับ",
    blindTasks: [
      { sentence: "Are you ready to go?", thaiRead: "อา-ยู *เร้ด*-ดี้-เทอะ *โก*", thai: "คุณพร้อมจะไปหรือยัง", options: ["คุณพร้อมจะไปหรือยัง", "คุณอยากไปไหน", "คุณเพิ่งกลับมาจากไหน", "คุณกำลังยุ่งอยู่ไหม"], note: "สังเกตเสียงรวบ 'Are you' → อา-ยู และ 'ready to' → เร้ด-ดี้-เทอะ" },
      { sentence: "Do you work around here?", thaiRead: "ดู-ยู *เวิร์ค* อะ-*ราวด์* เฮียร์", thai: "คุณทำงานแถวนี้หรือเปล่า", options: ["คุณทำงานแถวนี้หรือเปล่า", "คุณอยู่บ้านคนเดียวไหม", "วันนี้คุณเลิกงานกี่โมง", "งานนี้ยากเกินไปไหม"], note: "work เป็นกริยา จึงขึ้นต้นคำถามด้วย Do you (ออกเสียงเร็วๆ ว่า ดู-ยู / ดะ-ยู)" },
      { sentence: "I am not sure about that.", thaiRead: "ไอ แอม น็อท *ชัวร์* อะ-*เบ้าท์* แดท", thai: "ฉันไม่ค่อยแน่ใจเรื่องนั้นเลย", options: ["ฉันไม่ค่อยแน่ใจเรื่องนั้นเลย", "ฉันไม่ชอบเรื่องนั้นเลย", "ฉันไม่ได้ทำเรื่องนั้น", "ฉันเข้าใจเรื่องนั้นดี"], note: "sure (แน่ใจ) เป็นสภาพ จึงปฏิเสธด้วย am not (ไม่ใช้ I don't sure)" }
    ],
    recallTasks: [
      { thai: "คุณพร้อมหรือยัง?", sentence: "Are you ready?", thaiRead: "อา-ยู *เร้ด*-ดี้", structureHint: "[Are you] + [สภาพ]?", firstLetterHint: "A__ y__ r____?", tip: "ขึ้นเสียงสูงท้ายคำว่า ready? เพราะเป็นคำถาม Yes/No" },
      { thai: "คุณชอบกาแฟไหม?", sentence: "Do you like coffee?", thaiRead: "ดู-ยู *ไลค์* *คอฟ*-ฟี่", structureHint: "[Do you] + [กริยา] + [คำนาม]?", firstLetterHint: "D_ y__ l___ c_____?", tip: "like เป็นกริยาแสดงอาการ จึงใช้ Do you" },
      { thai: "ฉันไม่แน่ใจ", sentence: "I am not sure.", thaiRead: "ไอ แอม น็อท *ชัวร์*", structureHint: "[I am not] + [สภาพ]", firstLetterHint: "I a_ n__ s___.", tip: "พูดสั้นๆ ว่า I'm not sure หรือ I am not sure ก็ผ่านทั้งคู่ครับ" }
    ]
  },
  {
    id: "fd-02", step: 2, level: "A1", icon: "🚀",
    title: "INSTANT STARTERS",
    titleTh: "หัวประโยคสำเร็จรูป พูดได้ทันทีไม่ต้องเรียงไวยากรณ์ใหม่",
    formula: "Can I + [กริยา]? (ขอทำเอง) | Could you + [กริยา]? (ขอให้คนอื่นช่วย)",
    wrongEx: "Give me water. (ฟังดูสั่งเกินไป)",
    rightEx: "Can I have some water? / Could you help me?",
    ruleTip: "จำแค่หัวประโยคให้ติดปาก พอนึกจะพูดให้ปล่อยหัวประโยคออกมาก่อน แล้วค่อยเติมคำศัพท์ 1–2 คำข้างหลังครับ",
    blindTasks: [
      { sentence: "Can I have the menu, please?", thaiRead: "แคน-ไน แฮฟว เดอะ *เม*-นู พลีส", thai: "ขอเมนูหน่อยได้ไหมครับ", options: ["ขอเมนูหน่อยได้ไหมครับ", "เก็บเงินเลยได้ไหมครับ", "มีโต๊ะว่างไหมครับ", "อันนี้ราคาเท่าไหร่ครับ"], note: "Can I มักรวบเสียงเป็น 'แคน-ไน'" },
      { sentence: "Could you speak a bit slower?", thaiRead: "คุด-จู *สปีค* อะ-บิท *สโล*-เออร์", thai: "ช่วยพูดช้าลงอีกนิดได้ไหมครับ", options: ["ช่วยพูดช้าลงอีกนิดได้ไหมครับ", "ช่วยเขียนให้ดูหน่อยได้ไหม", "คุณพูดภาษาไทยได้ไหม", "ช่วยส่งไฟล์นี้ให้หน่อย"], note: "Could you รวบเสียงเป็น 'คุด-จู' ใช้ได้บ่อยมากเวลาฟังฝรั่งไม่ทัน!" },
      { sentence: "I need to check my schedule.", thaiRead: "ไอ *นีด*-เทอะ *เช็ค* มาย *สเก็ด*-จูล", thai: "ฉันต้องเช็กตารางเวลาของฉันก่อน", options: ["ฉันต้องเช็กตารางเวลาของฉันก่อน", "ฉันลืมตารางนัดวันนี้", "ตารางงานวันนี้ว่างมาก", "ฉันอยากเปลี่ยนเวลานัด"], note: "need to อ่านเชื่อมไหลๆ ว่า 'นีด-เทอะ'" }
    ],
    recallTasks: [
      { thai: "ช่วยฉันหน่อยได้ไหม?", sentence: "Could you help me?", thaiRead: "คุด-จู *เฮลพ์* มี", structureHint: "[Could you] + [กริยา] + me?", firstLetterHint: "C____ y__ h___ m_?", tip: "ออกเสียง พ เบาๆ ท้ายคำว่า help" },
      { thai: "ขอเมนูหน่อยได้ไหม?", sentence: "Can I have the menu?", thaiRead: "แคน-ไน แฮฟว เดอะ *เม*-นู", structureHint: "[Can I have] + the [คำนาม]?", firstLetterHint: "C__ I h___ t__ m___?", tip: "จำก้อน Can I have... เอาไว้ใช้สั่งของได้ทุกอย่าง" },
      { thai: "ฉันต้องไปเดี๋ยวนี้แล้ว", sentence: "I need to go now.", thaiRead: "ไอ *นีด*-เทอะ *โก* นาว", structureHint: "[I need to] + [กริยา] + now", firstLetterHint: "I n___ t_ g_ n__.", tip: "I need to ใช้เวลาบอกความจำเป็นในชีวิตประจำวันได้ตลอด" }
    ]
  },
  {
    id: "fd-03", step: 3, level: "A2", icon: "⏱️",
    title: "3 CORE TENSES (80% OF LIFE)",
    titleTh: "เล่าเรื่องคล่องด้วย 3 กาลหลัก: ตอนนี้ / เมื่อวาน / พรุ่งนี้",
    formula: "กำลังทำ: I'm + V.ing | เมื่อวาน: Did you + V.1? / V.2 | แผน: I'm going to + V.1",
    wrongEx: "Yesterday I go to the gym. / Did you went?",
    rightEx: "Yesterday I went to the gym. / Did you go?",
    ruleTip: "กฎเหล็กอดีต: ถ้ามี Did มาช่วยถามแล้ว กริยาตัวหลังให้กลับไปเป็นช่อง 1 เสมอ (Did you go? ไม่ใช่ Did you went?)",
    blindTasks: [
      { sentence: "I am working on it right now.", thaiRead: "ไอ แอม *เวิร์ค*-กิ้ง-ออน-นิท *ไรท์* นาว", thai: "ฉันกำลังจัดการเรื่องนี้อยู่ตอนนี้เลย", options: ["ฉันกำลังจัดการเรื่องนี้อยู่ตอนนี้เลย", "ฉันทำเรื่องนี้เสร็จเมื่อวานแล้ว", "ฉันจะเริ่มทำเรื่องนี้พรุ่งนี้", "ฉันยังไม่เข้าใจเรื่องนี้"], note: "working on it เชื่อมเสียงเป็น 'เวิร์ค-กิ้ง-ออน-นิท'" },
      { sentence: "Did you get my message yesterday?", thaiRead: "ดิด-จู *เก็ท* มาย *เมส*-เสจ *เยส*-เทอร์-เดย์", thai: "เมื่อวานคุณได้รับข้อความฉันไหม", options: ["เมื่อวานคุณได้รับข้อความฉันไหม", "คุณส่งข้อความมาตอนไหน", "พรุ่งนี้ช่วยส่งข้อความมานะ", "ฉันยังไม่ได้อ่านข้อความเลย"], note: "Did you ฝรั่งรวบเป็น 'ดิด-จู' ไวมาก ลองฟังช้าๆ แล้วจับจังหวะครับ" },
      { sentence: "I am going to call them tomorrow.", thaiRead: "ไอ แอม *โก*-อิ้ง-เทอะ *คอล* เด็ม ทู-*มอร์*-โร่ว", thai: "พรุ่งนี้ฉันตั้งใจว่าจะโทรหาพวกเขา", options: ["พรุ่งนี้ฉันตั้งใจว่าจะโทรหาพวกเขา", "เมื่อวานพวกเขาโทรมาหาฉัน", "ตอนนี้ฉันกำลังคุยสายอยู่", "ฉันไม่อยากโทรหาพวกเขาเลย"], note: "going to ในภาษาพูดจริงมักย่อเป็น 'กอน-นา' (gonna)" }
    ],
    recallTasks: [
      { thai: "เมื่อวานคุณไปไหนมา?", sentence: "Where did you go yesterday?", thaiRead: "*แวร์* ดิด-จู *โก* *เยส*-เทอร์-เดย์", structureHint: "Where + [did you] + [V.1] + yesterday?", firstLetterHint: "W____ d__ y__ g_ y________?", tip: "หลัง did you ใช้ go ช่อง 1 เสมอ" },
      { thai: "ฉันกำลังรอคุณอยู่", sentence: "I am waiting for you.", thaiRead: "ไอ แอม *เวท*-ติ้ง ฟอร์ ยู", structureHint: "[I am] + [V.ing] + for you", firstLetterHint: "I a_ w______ f__ y__.", tip: "อย่าลืมคำว่า for หลัง wait เวลาตามด้วยคน" },
      { thai: "ฉันจะลองดูพรุ่งนี้", sentence: "I am going to try tomorrow.", thaiRead: "ไอ แอม *โก*-อิ้ง-เทอะ *ทราย* ทู-*มอร์*-โร่ว", structureHint: "[I am going to] + [V.1] + tomorrow", firstLetterHint: "I a_ g____ t_ t__ t_______.", tip: "ออกเสียง try (ทราย) ชัดๆ และเน้นพยางค์กลางของ to-MOR-row" }
    ]
  },
  {
    id: "fd-04", step: 4, level: "A2", icon: "🎧",
    title: "FAST EARS & TIME BUYERS",
    titleTh: "จับเสียงเชื่อมที่ทำให้ 'เอ๊ะ' + ประโยคซื้อเวลาตอนนึกไม่ทัน",
    formula: "นึกไม่ทันอย่าเงียบ! ใช้: Let me think... / Could you say that again?",
    wrongEx: "(เงียบไปเลยเวลาฟังไม่ทัน หรือนึกศัพท์ไม่ออก)",
    rightEx: "Let me think for a second. / Sorry, could you say that again?",
    ruleTip: "แค่มีคำซื้อเวลา 2–3 ประโยคติดปาก สมองจะมีเวลา 3–5 วินาทีให้นึกคำตอบโดยไม่รู้สึกเกร็งครับ",
    blindTasks: [
      { sentence: "Let me check it out first.", thaiRead: "เล็ท-มี *เช็ค*-กิท-เอาท์ *เฟิร์สท*", thai: "ขอฉันลองเช็กดูอันนี้ก่อนนะ", options: ["ขอฉันลองเช็กดูอันนี้ก่อนนะ", "ออกไปข้างนอกกันเถอะ", "ฉันเช็กเรียบร้อยแล้ว", "ช่วยปิดอันนี้ให้หน่อย"], note: "check it out รวบเป็น 3 พยางค์ไวๆ ว่า 'เช็ค-กิท-เอาท์'" },
      { sentence: "Sorry, could you say that again?", thaiRead: "*ซอร์*-รี่ คุด-จู *เซย์* แดท-ทะ-*เกน*", thai: "ขอโทษครับ ช่วยพูดอีกครั้งได้ไหม", options: ["ขอโทษครับ ช่วยพูดอีกครั้งได้ไหม", "ขอโทษครับ ฉันมาสายไปหน่อย", "คุณหมายความว่ายังไงนะ", "ไว้คุยกันใหม่รอบหน้านะ"], note: "say that again เชื่อมเสียงตรง that+again เป็น 'แดท-ทะ-เกน'" },
      { sentence: "Wait a second, let me think.", thaiRead: "*เวท*-ทะ-*เซ็ค*-เคินด เล็ท-มี *ธิงค์*", thai: "รอแป๊บหนึ่งนะ ขอฉันคิดก่อน", options: ["รอแป๊บหนึ่งนะ ขอฉันคิดก่อน", "ไม่ต้องรอฉันนะ ไปก่อนเลย", "ฉันคิดออกแล้วเมื่อกี้", "ขอเวลาอีกสองวันนะ"], note: "Wait a second รวบเสียงเป็น 'เวท-ทะ-เซ็ค-เคินด'" }
    ],
    recallTasks: [
      { thai: "ขอฉันคิดสักแป๊บนะ", sentence: "Let me think for a second.", thaiRead: "เล็ท-มี *ธิงค์* ฟอร์-อะ-*เซ็ค*-เคินด", structureHint: "[Let me think] + for a second", firstLetterHint: "L__ m_ t____ f__ a s_____.", tip: "think แลบลิ้นแตะฟันบนเบาๆ เพื่อไม่ให้เพี้ยนเป็น sink" },
      { thai: "ช่วยพูดอีกครั้งได้ไหม?", sentence: "Could you say that again?", thaiRead: "คุด-จู *เซย์* แดท-ทะ-*เกน*", structureHint: "[Could you] + say that again?", firstLetterHint: "C____ y__ s__ t___ a____?", tip: "ประโยคทองคำเวลาฟังฝรั่งไม่ทัน ใช้ได้สุภาพทุกสถานการณ์" },
      { thai: "ฉันจะลองดูมันก่อน", sentence: "Let me check it out.", thaiRead: "เล็ท-มี *เช็ค*-กิท-เอาท์", structureHint: "[Let me] + check it out", firstLetterHint: "L__ m_ c____ i_ o__.", tip: "ลองพูดเชื่อมเร็วๆ เป็น เล็ท-มี-เช็ค-กิท-เอาท์" }
    ]
  }
];

export function startFoundationLesson(id) {
  const item = state.foundations.find((f) => f.id === id);
  if (!item) return;
  stopAudioAndMic();
  state.foundation = {
    item, step: "rule",
    idx: 0, answered: false, clean: true,
    blindScore: 0, blindOptions: [], speakAccList: [],
    hintLevel: 0, useBlocks: false,
    pool: [], selected: [],
    lastAcc: null, lastTrans: "", lastStatuses: null, passed: false,
  };
  navigate("foundationPlay");
}

export function startNextFoundation(level = "A2") {
  const list = state.foundations;
  if (!list.length) return navigate("foundationHub");
  const unplayedLevel = list.find((f) => f.level === level && !state.progress.completedFoundations[f.id]);
  const unplayedAny = list.find((f) => !state.progress.completedFoundations[f.id]);
  startFoundationLesson((unplayedLevel || unplayedAny || list[0]).id);
}

function setupBlindTask(fd, idx) {
  fd.idx = idx;
  fd.answered = false;
  fd.clean = true;
  const task = fd.item.blindTasks[idx];
  fd.blindOptions = shuffleArray(task.options || []);
}

function setupRecallTask(fd, idx) {
  stopAudioAndMic();
  fd.idx = idx;
  fd.hintLevel = 0;
  fd.useBlocks = false;
  fd.passed = false;
  fd.clean = true;
  fd.lastAcc = null;
  fd.lastTrans = "";
  fd.lastStatuses = null;
  const words = fd.item.recallTasks[idx].sentence.split(/\s+/).filter(Boolean);
  fd.pool = shuffleArray(words.map((text, i) => ({ id: i, text, used: false })));
  fd.selected = [];
}

export function renderFoundationHub() {
  const lvl = state.progress.userLevel;
  dom.appEl.innerHTML = `
    <div class="shop-header">
      <button type="button" class="pill-btn" id="btnBackHome">← กลับหน้าหลัก</button>
      <span class="badge">🧱 โหมดปูพื้นฐาน (${state.foundations.length} บท)</span>
    </div>
    <section class="shop-section">
      <h3>🧱 บันไดปูพื้นฐาน & ฝึกนึกประโยคเอง</h3>
      <p class="shop-desc">ทุกบทออกแบบ 3 ขั้น: <strong>สูตรลัด 30 วิ → ฟังปิดซับจับเสียงเชื่อม → เห็นโจทย์ไทยแล้วนึกพูดอังกฤษเอง</strong> (เรียงจากง่ายไปยาก)</p>
      <button type="button" class="btn btn-primary" id="btnStartNextFd">▶ เรียนบทถัดไปที่แนะนำ (${lvl})</button>
    </section>
    <section class="lesson-grid">
      ${state.foundations.map((f, i) => {
        const count = state.progress.completedFoundations[f.id] || 0;
        return `
          <div class="lesson-card ${count ? "completed" : ""}" data-fd-id="${escapeHtml(f.id)}">
            <div class="lesson-left">
              <div class="lesson-icon">${f.icon || "🧱"}</div>
              <div>
                <div class="badge-row">
                  <span class="badge">บทที่ ${f.step || i + 1} • ${escapeHtml(f.level)}</span>
                  ${count ? `<span class="badge done-tag">✓ ผ่านแล้ว ${count} ครั้ง</span>` : ""}
                </div>
                <div class="lesson-title">${escapeHtml(f.title)}</div>
                <div class="lesson-sub">${escapeHtml(f.titleTh)}</div>
              </div>
            </div>
            <span>▶</span>
          </div>`;
      }).join("")}
    </section>
  `;
  document.getElementById("btnBackHome").onclick = () => navigate("home");
  document.getElementById("btnStartNextFd").onclick = () => startNextFoundation(lvl);
  document.querySelectorAll("[data-fd-id]").forEach((el) => { el.onclick = () => startFoundationLesson(el.dataset.fdId); });
}

export function renderFoundationPlay() {
  const fd = state.foundation;
  if (!fd) return navigate("foundationHub");
  const it = fd.item;

  // --- STEP 1: MICRO-RULE ---
  if (fd.step === "rule") {
    dom.appEl.innerHTML = `
      <div class="card">
        <div class="stage-header">
          <button class="pill-btn" id="btnFdBack">← หน้ารวมบท</button>
          <div class="step-dots"><span class="dot active"></span><span class="dot"></span><span class="dot"></span></div>
          <span class="badge">1/3 สูตรลัด 30 วิ</span>
        </div>
        <div class="root-banner">
          <div class="big-icon">${it.icon || "🧱"}</div>
          <h2>${escapeHtml(it.title)}</h2>
          <p>${escapeHtml(it.titleTh)}</p>
        </div>
        <div class="formula-banner">${escapeHtml(it.formula)}</div>
        <div class="compare-grid">
          <div class="compare-box wrong"><strong>❌ ที่คนไทยมักเผลอพูด:</strong> ${escapeHtml(it.wrongEx)}</div>
          <div class="compare-box right">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
              <div><strong>✅ ที่เจ้าของภาษาใช้จริง:</strong> ${escapeHtml(it.rightEx)}</div>
              <button type="button" class="btn-mini" id="btnPlayRight">🔊 ฟังเสียง</button>
            </div>
          </div>
        </div>
        <div class="root-tip-box">💡 <strong>จำง่ายๆ:</strong> ${escapeHtml(it.ruleTip)}</div>
        <button class="btn btn-primary" id="btnGoBlind">เข้าใจแล้ว → ไปขั้นที่ 2 ฟังปิดซับ 🎧</button>
      </div>`;
    document.getElementById("btnFdBack").onclick = () => navigate("foundationHub");
    document.getElementById("btnPlayRight").onclick = () => speakText(it.rightEx.replace(/\s*\/\s*/g, ". "));
    document.getElementById("btnGoBlind").onclick = () => {
      sfx.pop();
      fd.step = "blind"; fd.blindScore = 0;
      setupBlindTask(fd, 0);
      render();
      speakText(it.blindTasks[0].sentence);
    };
    return;
  }

  // --- STEP 2: BLIND LISTENING (SHUFFLED OPTIONS) ---
  if (fd.step === "blind") {
    const task = it.blindTasks[fd.idx];
    if (!fd.blindOptions?.length) fd.blindOptions = shuffleArray(task.options || []);
    dom.appEl.innerHTML = `
      <div class="card">
        <div class="stage-header">
          <button class="pill-btn" id="btnFdBack">← หน้ารวมบท</button>
          <div class="step-dots"><span class="dot active"></span><span class="dot active"></span><span class="dot"></span></div>
          <span class="badge">2/3 ฟังปิดซับ (${fd.idx + 1}/${it.blindTasks.length})</span>
        </div>
        <div class="blind-box">
          ${fd.answered
            ? `<div style="font-size:1.15rem;font-weight:800;color:var(--primary-dark);">${escapeHtml(task.sentence)}</div>
               ${task.thaiRead ? `<div class="thai-read-pill">🔊 ${formatThaiStress(task.thaiRead)}</div>` : ""}
               <div style="font-size:0.9rem;color:var(--muted);margin-top:8px;"><span class="th-badge">แปล</span>${escapeHtml(task.thai)}</div>`
            : `<div style="font-size:2rem;">🎧</div>
               <div style="font-weight:700;margin-top:4px;">ซ่อนข้อความอังกฤษไว้ก่อน — ฟังแล้วเลือกความหมายที่ได้ยิน</div>`}
        </div>
        <div class="audio-row">
          <button class="btn btn-outline" id="btnBlindPlay">🔊 ฟังเสียง (${state.speechRate}x)</button>
          <button class="btn btn-outline" id="btnBlindSlow">🐢 ฟังช้า (0.7x)</button>
        </div>
        <div class="options-grid" style="grid-template-columns:1fr;">
          ${fd.blindOptions.map((opt) => `
            <button class="btn btn-option ${fd.answered && opt === task.thai ? "correct" : ""}" data-bopt="${escapeHtml(opt)}" ${fd.answered ? "disabled" : ""}>${escapeHtml(opt)}</button>
          `).join("")}
        </div>
        <div id="blindFb">
          ${fd.answered ? `<div class="feedback ok"><strong>จุดสังเกตเสียง:</strong> ${escapeHtml(task.note)}</div>` : ""}
        </div>
        <button class="btn btn-primary" id="btnBlindNext" ${fd.answered ? "" : "disabled"}>
          ${fd.idx + 1 < it.blindTasks.length ? "ข้อถัดไป →" : "ไปขั้นที่ 3 ฝึกนึกและพูดเอง 🎙️"}
        </button>
      </div>`;
    document.getElementById("btnFdBack").onclick = () => navigate("foundationHub");
    document.getElementById("btnBlindPlay").onclick = () => speakText(task.sentence);
    document.getElementById("btnBlindSlow").onclick = () => speakText(task.sentence, 0.7);
    document.querySelectorAll("[data-bopt]").forEach((btn) => {
      btn.onclick = () => {
        if (btn.dataset.bopt === task.thai) {
          fd.answered = true;
          if (fd.clean) fd.blindScore++;
          sfx.correct(fd.blindScore || 1);
          speakText(task.sentence);
          render();
        } else {
          fd.clean = false; btn.classList.add("wrong", "shake"); btn.disabled = true;
          sfx.wrong();
          document.getElementById("blindFb").innerHTML = `<div class="feedback err">ยังไม่ตรง ลองกดฟังช้า (0.7x) อีกทีครับ</div>`;
        }
      };
    });
    document.getElementById("btnBlindNext").onclick = () => {
      if (fd.idx + 1 < it.blindTasks.length) {
        setupBlindTask(fd, fd.idx + 1);
        render();
        speakText(it.blindTasks[fd.idx].sentence);
      } else {
        fd.step = "recall"; fd.speakAccList = [];
        setupRecallTask(fd, 0); render();
      }
    };
    return;
  }

  // --- STEP 3: ACTIVE RECALL & SPEAK (THAI -> ENGLISH) ---
  const task = it.recallTasks[fd.idx];
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const hintBox = fd.hintLevel === 1
    ? `<div class="hint-reveal">💡 ใบ้ขั้น 1 (โครงสร้าง): ${escapeHtml(task.structureHint)}</div>`
    : fd.hintLevel >= 2
      ? `<div class="hint-reveal">💡 ใบ้ขั้น 2 (ตัวอักษรแรก): ${escapeHtml(task.firstLetterHint)}</div>`
      : "";

  const revealedHtml = fd.lastStatuses
    ? `<div class="sentence-box" style="margin-top:8px;"><div>${fd.lastStatuses.map((w) => `<span class="${w.hit ? "word-hit" : "word-miss"}" data-sw="${escapeHtml(w.raw)}">${escapeHtml(w.raw)}</span>`).join(" ")}</div>${task.thaiRead ? `<div class="thai-read-pill">🔊 ${formatThaiStress(task.thaiRead)}</div>` : ""}</div>`
    : fd.passed
      ? `<div class="sentence-box"><div>${escapeHtml(task.sentence)}</div>${task.thaiRead ? `<div class="thai-read-pill">🔊 ${formatThaiStress(task.thaiRead)}</div>` : ""}</div>`
      : "";

  let fbHtml = "";
  if (fd.lastAcc !== null && !fd.useBlocks) {
    const ok = fd.lastAcc >= 80;
    fbHtml = `<div class="feedback ${ok ? "ok" : "err"}"><strong>ความแม่นยำ: ${fd.lastAcc}%</strong> ${ok ? "— เยี่ยมมาก พูดได้เองแล้ว!" : "— ลองกดใบ้หรือฟังเสียงแล้วพูดใหม่ (เกณฑ์ 80%)"}<div style="font-size:0.84rem;margin-top:4px;">ที่ได้ยิน: "${escapeHtml(fd.lastTrans)}"</div></div>`;
  } else if (fd.useBlocks && fd.passed) {
    fbHtml = `<div class="feedback ok"><strong>เรียงประโยคถูกต้อง!</strong> ลองออกเสียงตาม 1 รอบก่อนไปข้อถัดไปครับ</div>`;
  }

  dom.appEl.innerHTML = `
    <div class="card">
      <div class="stage-header">
        <button class="pill-btn" id="btnFdBack">← หน้ารวมบท</button>
        <div class="step-dots"><span class="dot active"></span><span class="dot active"></span><span class="dot active"></span></div>
        <span class="badge">3/3 นึกพูดเอง (${fd.idx + 1}/${it.recallTasks.length})</span>
      </div>
      <div class="thai-prompt-box">
        <div style="font-size:0.82rem;font-weight:700;">ถ้าอยากพูดเป็นภาษาอังกฤษว่า...</div>
        <div class="thai-prompt-main">"${escapeHtml(task.thai)}"</div>
      </div>
      ${hintBox}
      ${revealedHtml}
      ${task.tip ? `<div class="speak-tip-box">🗣️ <strong>Tip:</strong> ${escapeHtml(task.tip)}</div>` : ""}

      <div class="hint-row">
        <button type="button" class="btn-mini" id="btnHint1">💡 ใบ้โครงสร้าง</button>
        <button type="button" class="btn-mini" id="btnHint2">🔤 ใบ้ตัวอักษรแรก</button>
        <button type="button" class="btn-mini" id="btnHearAns">🔊 แอบฟังเฉลย</button>
      </div>

      ${!fd.useBlocks ? `
        ${SR ? `<button class="btn btn-mic ${state.isRecording ? "recording" : ""}" id="btnFdMic">${state.isRecording ? "🛑 กำลังฟัง... (แตะหยุด)" : "🎙️ กดแล้วพูดประโยคอังกฤษเองเลย"}</button>`
             : `<div class="feedback info">อุปกรณ์ไม่รองรับไมค์ ใช้โหมดเรียงคำด้านล่างแทนได้ครับ</div>`}
        ${fbHtml}
        <button class="link-btn" id="btnToggleBlocks">ยังไม่มั่นใจ / ไม่สะดวกใช้ไมค์? สลับเป็นเรียงก้อนคำ</button>
      ` : `
        <div class="fallback-zone">${fd.selected.length ? fd.selected.map((w, i) => `<button class="word-chip" data-fsel="${i}">${escapeHtml(w.text)}</button>`).join("") : `<span style="color:var(--muted);font-size:0.86rem;">แตะก้อนคำมาเรียงเป็นประโยค...</span>`}</div>
        <div class="chip-pool">${fd.pool.map((w) => `<button class="word-chip ${w.used ? "used" : ""}" data-fpool="${w.id}">${escapeHtml(w.text)}</button>`).join("")}</div>
        ${fbHtml}
        <button class="link-btn" id="btnToggleBlocks">กลับไปใช้โหมดพูดผ่านไมค์</button>
      `}

      <button class="btn btn-primary" id="btnFdNext" ${fd.passed ? "" : "disabled"}>
        ${fd.idx + 1 < it.recallTasks.length ? "ข้อถัดไป →" : "จบบทปูพื้นฐาน รับแต้ม 🎉"}
      </button>
    </div>`;

  document.getElementById("btnFdBack").onclick = () => navigate("foundationHub");
  document.getElementById("btnHint1").onclick = () => { fd.hintLevel = Math.max(fd.hintLevel, 1); render(); };
  document.getElementById("btnHint2").onclick = () => { fd.hintLevel = 2; fd.clean = false; render(); };
  document.getElementById("btnHearAns").onclick = () => { fd.clean = false; speakText(task.sentence, 0.85); };
  document.getElementById("btnToggleBlocks").onclick = () => { stopAudioAndMic(); fd.useBlocks = !fd.useBlocks; render(); };
  document.querySelectorAll("[data-sw]").forEach((el) => { el.onclick = () => playWordNativeThenExample(el.dataset.sw.replace(/[^a-zA-Z'-]/g, "")); });

  const btnMic = document.getElementById("btnFdMic");
  if (btnMic && SR) {
    btnMic.onclick = () => {
      startMicRecognition({
        onResult: (transcript) => {
          const { accuracy, statuses } = evaluateSpeech(task.sentence, transcript);
          fd.lastTrans = transcript; fd.lastAcc = accuracy; fd.lastStatuses = statuses;
          if (accuracy >= 80) { fd.passed = true; sfx.correct(2); }
          else { fd.clean = false; recordMistakeToSRS({ type: "speak", lessonId: it.id, root: it.title, idx: fd.idx, task }); }
          render();
        },
        onError: (err) => { fd.lastTrans = `(จับเสียงไม่สำเร็จ: ${err})`; fd.lastAcc = 0; render(); },
        onEnd: () => render(),
      });
      render();
    };
  }

  document.querySelectorAll("[data-fpool]").forEach((btn) => {
    btn.onclick = () => {
      const w = fd.pool.find((x) => x.id === Number(btn.dataset.fpool));
      if (!w || w.used) return;
      w.used = true; fd.selected.push(w);
      if (normalizeToken(fd.selected.map((x) => x.text).join(" ")) === normalizeToken(task.sentence)) {
        fd.passed = true; fd.lastAcc = 100; sfx.correct(2); speakText(task.sentence);
      }
      render();
    };
  });
  document.querySelectorAll("[data-fsel]").forEach((btn) => {
    btn.onclick = () => {
      if (fd.passed) return;
      const [rem] = fd.selected.splice(Number(btn.dataset.fsel), 1);
      const p = fd.pool.find((x) => x.id === rem.id); if (p) p.used = false;
      render();
    };
  });

  document.getElementById("btnFdNext").onclick = () => {
    fd.speakAccList.push(fd.lastAcc ?? 100);
    if (fd.idx + 1 < it.recallTasks.length) { setupRecallTask(fd, fd.idx + 1); render(); }
    else {
      stopAudioAndMic();
      const avg = Math.round(fd.speakAccList.reduce((a, b) => a + b, 0) / fd.speakAccList.length);
      state.progress.completedFoundations[it.id] = (state.progress.completedFoundations[it.id] || 0) + 1;
      const earned = recordActivityCompletion({
        id: it.id, root: it.title, rootMeaning: it.titleTh, icon: it.icon || "🧱",
        listenScore: fd.blindScore, listenTotal: it.blindTasks.length, avgSpeak: avg,
        basePoints: 25, missionKey: "foundation",
      });
      state.summaryData = { title: `จบบทปูพื้นฐาน: ${it.title}`, earned, stat2: `${fd.blindScore}/${it.blindTasks.length}`, stat2Label: "ฟังปิดซับถูก", stat3: `${avg}%`, stat3Label: "นึกพูดแม่นยำ", backStage: "foundationHub" };
      navigate("summary");
    }
  };
}
