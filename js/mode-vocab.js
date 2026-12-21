import {
  dom, state, sfx, escapeHtml, formatThaiStress, shuffleArray, normalizeToken,
  speakText, stopAudioAndMic, startMicRecognition, playWordNativeThenExample,
  preloadWordsAudio, registerCleanup, getAllVocabWords, recordActivityCompletion,
  saveProgress, navigate, render
} from "./core.js";

export const STARTER_VOCAB_SETS = [
  {
    id: "vc-01", level: "A1", icon: "⚡", title: "Power Verbs 1", titleTh: "กริยาตัวแม่ 5 คำ ใช้แทนศัพท์ยากได้เป็นร้อย",
    words: [
      { word: "get", pos: "v.", ipa: "/ɡet/", thaiRead: "*เก็ท*", meaning: "ได้รับ / เข้าใจ / ไปถึง", chunk: "get it / get home", chunkTh: "เข้าใจแล้ว / ถึงบ้าน", example: "I get what you mean.", exampleTh: "ฉันเข้าใจสิ่งที่คุณหมายถึง", blankSent: "I ____ what you mean.", tip: "ฝรั่งใช้ get it แทน understand บ่อยมากในชีวิตจริง" },
      { word: "make", pos: "v.", ipa: "/meɪk/", thaiRead: "*เมค*", meaning: "ทำ / สร้าง / ทำให้", chunk: "make a plan / make time", chunkTh: "วางแผน / หาเวลา", example: "Let's make a quick plan.", exampleTh: "มาวางแผนสั้นๆ กันเถอะ", blankSent: "Let's ____ a quick plan.", tip: "ใช้ make กับสิ่งที่สร้างขึ้นมาใหม่ เช่น make a decision, make coffee" },
      { word: "take", pos: "v.", ipa: "/teɪk/", thaiRead: "*เทค*", meaning: "เอา / ใช้เวลา / พาไป", chunk: "take a break / take time", chunkTh: "พักเบรก / ใช้เวลา", example: "Let's take a short break.", exampleTh: "พักเบรกสั้นๆ กันเถอะ", blankSent: "Let's ____ a short break.", tip: "take + เวลา แปลว่าใช้เวลา เช่น It takes ten minutes" },
      { word: "have", pos: "v.", ipa: "/hæv/", thaiRead: "*แฮฟว*", meaning: "มี / กิน / ประชุม", chunk: "have a look / have lunch", chunkTh: "ขอดูหน่อย / กินมื้อเที่ยง", example: "Can I have a quick look?", exampleTh: "ขอฉันดูแป๊บหนึ่งได้ไหม", blankSent: "Can I ____ a quick look?", tip: "เจ้าของภาษาใช้ have แทน eat/drink บ่อยมาก เช่น have dinner" },
      { word: "give", pos: "v.", ipa: "/ɡɪv/", thaiRead: "*กิฟว*", meaning: "ให้ / ลองทำ", chunk: "give it a try", chunkTh: "ลองทำดูสักตั้ง", example: "Let's give it a try!", exampleTh: "มาลองทำดูกันเถอะ!", blankSent: "Let's ____ it a try!", tip: "จำก้อน give it a try ไว้พูดตอนอยากลองอะไรใหม่ๆ" }
    ]
  },
  {
    id: "vc-02", level: "A1", icon: "🧭", title: "Daily Survival", titleTh: "คำเอาตัวรอดที่ใช้ทุกวัน",
    words: [
      { word: "need", pos: "v.", ipa: "/niːd/", thaiRead: "*นีด*", meaning: "ต้องการ / จำเป็นต้อง", chunk: "need help / need time", chunkTh: "ต้องการความช่วยเหลือ / ขอเวลา", example: "I need five more minutes.", exampleTh: "ฉันขอเวลาเพิ่มอีก 5 นาที", blankSent: "I ____ five more minutes.", tip: "ออกเสียง ด ท้ายคำเบาๆ (นีด) จะชัดกว่าพูดว่า นี" },
      { word: "check", pos: "v.", ipa: "/tʃek/", thaiRead: "*เช็ค*", meaning: "ตรวจสอบ / เช็กดู", chunk: "check this out / double check", chunkTh: "ดูนี่สิ / เช็กซ้ำอีกรอบ", example: "Let me double check that.", exampleTh: "ขอฉันเช็กซ้ำอีกทีนะ", blankSent: "Let me double ____ that.", tip: "double check เป็นคำที่ใช้บ่อยมากในที่ทำงาน" },
      { word: "wait", pos: "v.", ipa: "/weɪt/", thaiRead: "*เวท*", meaning: "รอ", chunk: "wait a moment / wait for", chunkTh: "รอสักครู่ / รอใครสักคน", example: "Please wait a moment.", exampleTh: "กรุณารอสักครู่นะครับ", blankSent: "Please ____ a moment.", tip: "ถ้าตามด้วยคนหรือสิ่งของต้องใส่ for เสมอ เช่น wait for me" },
      { word: "find", pos: "v.", ipa: "/faɪnd/", thaiRead: "*ไฟนด์*", meaning: "หาเจอ / ค้นพบ", chunk: "find out", chunkTh: "หาคำตอบ / สืบรู้", example: "I will find out for you.", exampleTh: "เดี๋ยวฉันไปหาคำตอบให้คุณนะ", blankSent: "I will ____ out for you.", tip: "find = หาเจอ ส่วน look for = กำลังมองหา" },
      { word: "try", pos: "v.", ipa: "/traɪ/", thaiRead: "*ทราย*", meaning: "พยายาม / ลอง", chunk: "try again / try my best", chunkTh: "ลองอีกครั้ง / ทำเต็มที่", example: "I will try my best.", exampleTh: "ฉันจะทำให้ดีที่สุด", blankSent: "I will ____ my best.", tip: "try + กริยา to แปลว่าพยายาม เช่น try to remember" }
    ]
  },
  {
    id: "vc-03", level: "A2", icon: "💼", title: "Work & Appointments", titleTh: "ศัพท์ทำงาน การนัดหมาย และบริการ",
    words: [
      { word: "confirm", pos: "v.", ipa: "/kənˈfɜːrm/", thaiRead: "เคิน-*เฟิร์ม*", meaning: "ยืนยัน", chunk: "confirm a booking", chunkTh: "ยืนยันการจองคิว", example: "Could you confirm your time?", exampleTh: "ช่วยยืนยันเวลาของคุณหน่อยได้ไหมครับ", blankSent: "Could you ____ your time?", tip: "เน้นพยางค์หลังว่า 'เฟิร์ม' (ไม่ใช่ คอน-เฟิร์ม เท่ากัน)" },
      { word: "available", pos: "adj.", ipa: "/əˈveɪ.lə.bəl/", thaiRead: "อะ-*เว้*-ละ-เบิล", meaning: "ว่าง / มีพร้อมให้บริการ", chunk: "Are you available?", chunkTh: "คุณว่างไหม", example: "Are you available at two?", exampleTh: "บ่ายสองคุณสะดวกไหมครับ", blankSent: "Are you ____ at two?", tip: "ใช้แทน free ได้สุภาพและเป็นมืออาชีพกว่ามากทั้งเรื่องคิวและสินค้า" },
      { word: "schedule", pos: "n./v.", ipa: "/ˈskedʒ.uːl/", thaiRead: "*สเก็ด*-จูล", meaning: "ตารางเวลา / นัดเวลา", chunk: "on schedule / tight schedule", chunkTh: "ตรงเวลา / ตารางแน่น", example: "Let me check my schedule.", exampleTh: "ขอผมเช็กตารางเวลาแป๊บนะครับ", blankSent: "Let me check my ____.", tip: "แบบอเมริกันออกเสียง สเก็ด-จูล แบบอังกฤษออกเสียง เช็ด-จูล ได้ทั้งคู่" },
      { word: "update", pos: "v./n.", ipa: "/ʌpˈdeɪt/", thaiRead: "อัพ-*เดท*", meaning: "แจ้งความคืบหน้า / อัปเดต", chunk: "quick update / keep updated", chunkTh: "อัปเดตสั้นๆ / แจ้งข่าวเรื่อยๆ", example: "I will update you soon.", exampleTh: "เดี๋ยวผมจะรีบอัปเดตให้ทราบครับ", blankSent: "I will ____ you soon.", tip: "ใช้ได้เลยว่า I'll keep you updated = เดี๋ยวมีอะไรคืบหน้าจะแจ้งเรื่อยๆ" },
      { word: "prefer", pos: "v.", ipa: "/prɪˈfɜːr/", thaiRead: "พริ-*เฟอร์*", meaning: "ชอบมากกว่า / สะดวกแบบ...มากกว่า", chunk: "prefer A to B", chunkTh: "ชอบ A มากกว่า B", example: "Which day do you prefer?", exampleTh: "คุณสะดวกวันไหนมากกว่าครับ", blankSent: "Which day do you ____?", tip: "ใช้ถามความชอบลูกค้าหรือเพื่อนร่วมงานได้สุภาพกว่า Do you want" }
    ]
  },
  {
    id: "vc-04", level: "B1", icon: "🔗", title: "Natural Glue Words", titleTh: "คำเชื่อม & คำเสริมให้พูดดูเป็นธรรมชาติ",
    words: [
      { word: "actually", pos: "adv.", ipa: "/ˈæk.tʃu.ə.li/", thaiRead: "*แอ็ค*-ชัว-ลี่", meaning: "จริงๆ แล้ว / อันที่จริง", chunk: "Actually, I think...", chunkTh: "จริงๆ แล้วฉันคิดว่า...", example: "Actually, I prefer tea.", exampleTh: "จริงๆ แล้วฉันชอบชามากกว่า", blankSent: "____, I prefer tea.", tip: "ใช้เกริ่นเวลากำลังจะแก้ความเข้าใจหรือบอกความจริงอย่างสุภาพ" },
      { word: "instead", pos: "adv.", ipa: "/ɪnˈsted/", thaiRead: "อิน-*สเต็ด*", meaning: "แทนที่ / แทน", chunk: "instead of", chunkTh: "แทนที่จะ...", example: "Let's meet tomorrow instead.", exampleTh: "ไว้เจอกันพรุ่งนี้แทนเถอะ", blankSent: "Let's meet tomorrow ____.", tip: "วางไว้ท้ายประโยคได้เลยไม่ต้องมี of แต่ถ้าตามด้วยคำนามให้ใส่ instead of" },
      { word: "depend", pos: "v.", ipa: "/dɪˈpend/", thaiRead: "ดิ-*เพนด์*", meaning: "ขึ้นอยู่กับ", chunk: "It depends / depend on", chunkTh: "แล้วแต่เลย / ขึ้นอยู่กับ", example: "It depends on the weather.", exampleTh: "มันขึ้นอยู่กับสภาพอากาศ", blankSent: "It ____ on the weather.", tip: "ตอบสั้นๆ ว่า It depends. (ก็แล้วแต่สถานการณ์นะ) ใช้บ่อยมาก!" },
      { word: "usually", pos: "adv.", ipa: "/ˈjuː.ʒu.ə.li/", thaiRead: "*ยู๊*-ชัว-ลี่", meaning: "โดยปกติ / ปกติแล้ว", chunk: "I usually...", chunkTh: "ปกติฉันจะ...", example: "I usually work out at night.", exampleTh: "ปกติฉันออกกำลังกายตอนเย็น", blankSent: "I ____ work out at night.", tip: "วางหน้ากริยาหลักเพื่อเล่ากิจวัตรประจำวันของตัวเอง" },
      { word: "maybe", pos: "adv.", ipa: "/ˈmeɪ.bi/", thaiRead: "*เม*-บี", meaning: "บางที / อาจจะ", chunk: "maybe later / maybe next time", chunkTh: "ไว้ทีหลังนะ / ไว้คราวหน้า", example: "Maybe we can try this one.", exampleTh: "บางทีเราอาจจะลองอันนี้ดูได้นะ", blankSent: "____ we can try this one.", tip: "เอาไว้เสนอไอเดียแบบนุ่มนวลไม่กดดันอีกฝ่าย" }
    ]
  },
  {
    id: "vc-05", level: "A1", icon: "🏃", title: "Everyday Actions", titleTh: "กริยาทำทุกวัน 5 คำ พูดเล่าเรื่องได้ทันที",
    words: [
      { word: "keep", pos: "v.", ipa: "/kiːp/", thaiRead: "*คีพ*", meaning: "เก็บไว้ / ทำต่อไปเรื่อยๆ", chunk: "keep going / keep in touch", chunkTh: "สู้ต่อไป / ติดต่อกันไว้นะ", example: "Keep going, you are doing great.", exampleTh: "ทำต่อไปเลย คุณทำได้ดีมาก", blankSent: "____ going, you are doing great.", tip: "keep + V.ing แปลว่าทำสิ่งนั้นต่อเนื่องไม่หยุด" },
      { word: "bring", pos: "v.", ipa: "/brɪŋ/", thaiRead: "*บริง*", meaning: "พามา / เอามาด้วย", chunk: "bring it along", chunkTh: "พกติดตัวมาด้วย", example: "Please bring your ID card.", exampleTh: "กรุณานำบัตรประชาชนมาด้วยนะครับ", blankSent: "Please ____ your ID card.", tip: "bring = เอามาหาคนพูด ส่วน take = เอาออกไปจากคนพูด" },
      { word: "leave", pos: "v.", ipa: "/liːv/", thaiRead: "*ลีฟว*", meaning: "ออกจาก / ทิ้งไว้ / ฝากไว้", chunk: "leave a message", chunkTh: "ฝากข้อความไว้", example: "You can leave a message here.", exampleTh: "คุณฝากข้อความไว้ตรงนี้ได้เลย", blankSent: "You can ____ a message here.", tip: "ลากเสียงสระอีให้ยาว (ลีฟว) เพื่อไม่ให้ปนกับ live (อาศัยอยู่)" },
      { word: "send", pos: "v.", ipa: "/send/", thaiRead: "*เซนด์*", meaning: "ส่ง (ข้อความ/ไฟล์/ของ)", chunk: "send over / send a link", chunkTh: "ส่งมาให้ / ส่งลิงก์", example: "I will send the details soon.", exampleTh: "เดี๋ยวผมส่งรายละเอียดไปให้ครับ", blankSent: "I will ____ the details soon.", tip: "ออกเสียง ด ท้ายคำเบาๆ (เซนด์) แยกจาก scent/cent" },
      { word: "ask", pos: "v.", ipa: "/æsk/", thaiRead: "*แอสค์*", meaning: "ถาม / ขอ", chunk: "ask for help", chunkTh: "ขอความช่วยเหลือ", example: "Feel free to ask anytime.", exampleTh: "ถามได้ตลอดเลยนะครับไม่ต้องเกรงใจ", blankSent: "Feel free to ____ anytime.", tip: "ask for + สิ่งของ แปลว่าขอสิ่งนั้น เช่น ask for directions" }
    ]
  },
  {
    id: "vc-06", level: "A1", icon: "🗣️", title: "Quick Reactions", titleTh: "คำตอบรับสั้นๆ ใช้โต้ตอบไวใน 1 วินาที",
    words: [
      { word: "sure", pos: "adj.", ipa: "/ʃʊr/", thaiRead: "*ชัวร์*", meaning: "แน่นอน / ได้เลย / แน่ใจ", chunk: "for sure / make sure", chunkTh: "แน่นอนอยู่แล้ว / เช็กให้ชัวร์", example: "Make sure you lock the door.", exampleTh: "เช็กให้ชัวร์นะว่าล็อกประตูแล้ว", blankSent: "Make ____ you lock the door.", tip: "ตอบรับคำขอแบบเป็นกันเองด้วยคำว่า Sure! แทน Yes ได้เลย" },
      { word: "fine", pos: "adj.", ipa: "/faɪn/", thaiRead: "*ไฟน์*", meaning: "โอเค / สบายดี / ไม่มีปัญหา", chunk: "That is fine", chunkTh: "แบบนั้นโอเคเลย", example: "Any time tomorrow is fine.", exampleTh: "พรุ่งนี้กี่โมงก็สะดวกหมดเลย", blankSent: "Any time tomorrow is ____.", tip: "ออกเสียง น ปิดท้ายคำชัดๆ (ไฟน์)" },
      { word: "busy", pos: "adj.", ipa: "/ˈbɪz.i/", thaiRead: "*บิ๊*-ซี่", meaning: "ยุ่ง / ไม่ว่าง / คนเยอะ", chunk: "a bit busy", chunkTh: "ยุ่งนิดหน่อย", example: "The shop is quite busy today.", exampleTh: "วันนี้ที่ร้านคนค่อนข้างเยอะเลย", blankSent: "The shop is quite ____ today.", tip: "ระวังอย่าอ่าน บู-ซี่ คำนี้ออกเสียงว่า บิ๊-ซี่" },
      { word: "late", pos: "adj./adv.", ipa: "/leɪt/", thaiRead: "*เลท*", meaning: "สาย / ดึก / ช้ากว่ากำหนด", chunk: "running late", chunkTh: "กำลังจะไปสายแล้ว", example: "Sorry, I am running late.", exampleTh: "ขอโทษนะ ฉันกำลังจะไปสายนิดหน่อย", blankSent: "Sorry, I am running ____.", tip: "จำก้อน running late ไว้ส่งแชทบอกเพื่อนหรือลูกค้าได้เลย" },
      { word: "ready", pos: "adj.", ipa: "/ˈred.i/", thaiRead: "*เร้ด*-ดี้", meaning: "พร้อมแล้ว", chunk: "ready to order", chunkTh: "พร้อมสั่งอาหารแล้ว", example: "Your room is ready now.", exampleTh: "ห้องของคุณพร้อมเข้าพักแล้วครับ", blankSent: "Your room is ____ now.", tip: "ใช้คู่กับ is/am/are เสมอ (Are you ready?)" }
    ]
  },
  {
    id: "vc-07", level: "A2", icon: "💬", title: "Real-Life Talk", titleTh: "ศัพท์คุยเล่นและสื่อสารจริงแบบเจ้าของภาษา",
    words: [
      { word: "mind", pos: "v./n.", ipa: "/maɪnd/", thaiRead: "*ไมนด์*", meaning: "ถือสา / รังเกียจ / จิตใจ", chunk: "Do you mind if... / Never mind", chunkTh: "จะว่าอะไรไหมถ้า... / ไม่เป็นไรช่างเถอะ", example: "Never mind, I can fix it.", exampleTh: "ไม่เป็นไร เดี๋ยวฉันแก้เองได้", blankSent: "Never ____, I can fix it.", tip: "ถ้าคนถาม Do you mind? แล้วเราไม่ว่าอะไร ให้ตอบ No, not at all! (ไม่รังเกียจเลย)" },
      { word: "matter", pos: "v./n.", ipa: "/ˈmæt.ər/", thaiRead: "*แม็ท*-เทอร์", meaning: "สำคัญ / เรื่องราว / เป็นปัญหา", chunk: "It does not matter", chunkTh: "ไม่เป็นไร / ไม่สำคัญหรอก", example: "What is the matter with it?", exampleTh: "มันมีปัญหาอะไรหรือเปล่า", blankSent: "What is the ____ with it?", tip: "พูดปลอบเพื่อนว่า It doesn't matter = ช่างเถอะ ไม่เป็นไรหรอก" },
      { word: "mean", pos: "v.", ipa: "/miːn/", thaiRead: "*มีน*", meaning: "หมายความว่า / ตั้งใจจะสื่อ", chunk: "I mean... / What do you mean?", chunkTh: "คือฉันหมายถึง... / คุณหมายความว่ายังไง", example: "What do you mean by that?", exampleTh: "ที่คุณพูดเมื่อกี้หมายความว่ายังไงนะ", blankSent: "What do you ____ by that?", tip: "ใช้คำว่า I mean... เป็นคำเชื่อมตอนอยากอธิบายขยายความเพิ่ม" },
      { word: "bother", pos: "v.", ipa: "/ˈbɑː.ðər/", thaiRead: "*บ๊อ*-เดอร์", meaning: "รบกวน / กังวลใจ", chunk: "Sorry to bother you", chunkTh: "ขอโทษที่รบกวนนะครับ", example: "Sorry to bother you right now.", exampleTh: "ขอโทษที่มารบกวนตอนนี้นะครับ", blankSent: "Sorry to ____ you right now.", tip: "ใช้เปิดบทสนทนาก่อนทักถามคนอื่นจะดูสุภาพมาก" },
      { word: "suppose", pos: "v.", ipa: "/səˈpoʊz/", thaiRead: "ซะ-*โพส*", meaning: "คาดว่า / สมมติว่า / ควรจะ", chunk: "be supposed to", chunkTh: "ควรจะ / ตามกำหนดแล้วต้อง...", example: "It is supposed to rain tonight.", exampleTh: "คืนนี้ตามพยากรณ์บอกว่าฝนน่าจะตก", blankSent: "It is ____ to rain tonight.", tip: "เน้นพยางค์หลังว่า โพส ใช้เล่าแผนหรือสิ่งที่ควรจะเป็น" }
    ]
  },
  {
    id: "vc-08", level: "A2", icon: "🏢", title: "Smooth Work & Service", titleTh: "ศัพท์ประสานงาน บริการ และดูแลลูกค้า",
    words: [
      { word: "arrange", pos: "v.", ipa: "/əˈreɪndʒ/", thaiRead: "อะ-*เรนจ์*", meaning: "จัดเตรียม / นัดหมายจัดการให้", chunk: "arrange a meeting", chunkTh: "นัดประชุม / จัดคิวให้", example: "I will arrange everything for you.", exampleTh: "เดี๋ยวผมจัดการเตรียมทุกอย่างให้ครับ", blankSent: "I will ____ everything for you.", tip: "ใช้เวลาจะบอกลูกค้าหรือทีมว่าเดี๋ยวเราจัดการให้เรียบร้อย" },
      { word: "recommend", pos: "v.", ipa: "/ˌrek.əˈmend/", thaiRead: "เร็ก-เคอะ-*เมนด์*", meaning: "แนะนำ (สิ่งที่ดีให้)", chunk: "highly recommend", chunkTh: "แนะนำสุดๆ เลย", example: "Which option do you recommend?", exampleTh: "คุณแนะนำตัวเลือกไหนดีครับ", blankSent: "Which option do you ____?", tip: "เน้นพยางค์สุดท้ายว่า เมนด์ ใช้ได้ทั้งร้านอาหารและแนะนำบริการ" },
      { word: "prepare", pos: "v.", ipa: "/prɪˈper/", thaiRead: "พริ-*แพร์*", meaning: "เตรียมพร้อม / จัดเตรียม", chunk: "prepare for", chunkTh: "เตรียมตัวสำหรับ...", example: "Let me prepare the room first.", exampleTh: "ขอผมเตรียมห้องให้เรียบร้อยก่อนนะครับ", blankSent: "Let me ____ the room first.", tip: "เน้นพยางค์หลังว่า แพร์ ไม่ใช่ พรี-แพร์ เท่ากัน" },
      { word: "remind", pos: "v.", ipa: "/rɪˈmaɪnd/", thaiRead: "ริ-*ไมนด์*", meaning: "เตือนความจำ / ทำให้นึกถึง", chunk: "remind me to...", chunkTh: "ช่วยเตือนฉันให้...หน่อย", example: "Please remind me before noon.", exampleTh: "ช่วยเตือนฉันก่อนเที่ยงหน่อยนะ", blankSent: "Please ____ me before noon.", tip: "remind = เตือนใครสักคน ส่วน remember = จำได้เอง" },
      { word: "handle", pos: "v.", ipa: "/ˈhæn.dəl/", thaiRead: "*แฮน*-เดิล", meaning: "รับมือ / จัดการดูแล", chunk: "I can handle it", chunkTh: "ฉันจัดการเองได้สบายมาก", example: "Do not worry, I can handle it.", exampleTh: "ไม่ต้องห่วง เดี๋ยวฉันจัดการเอง", blankSent: "Do not worry, I can ____ it.", tip: "คำนี้ทำให้ดูเป็นมืออาชีพมากเวลาอาสาช่วยแก้ปัญหา" }
    ]
  },
  {
    id: "vc-09", level: "A2", icon: "🎬", title: "Movie & Series Vibes", titleTh: "คำฮิตที่ได้ยินแทบทุกเรื่องในหนังและซิทคอม",
    words: [
      { word: "seriously", pos: "adv.", ipa: "/ˈsɪr.i.əs.li/", thaiRead: "*เซียร์*-เรียส-ลี่", meaning: "จริงดิ / อย่างจริงจัง", chunk: "Seriously?", chunkTh: "พูดจริงดิ? / เอาจริงเหรอ?", example: "Seriously, that was so funny.", exampleTh: "เอาจริงนะ เมื่อกี้ตลกมาก", blankSent: "____, that was so funny.", tip: "ขึ้นเสียงสูงตอนท้าย (Seriously?) ใช้แซวหรือแปลกใจได้บ่อยมาก" },
      { word: "honestly", pos: "adv.", ipa: "/ˈɑː.nɪst.li/", thaiRead: "*ออ*-นิสท-ลี่", meaning: "พูดตรงๆ เลยนะ / ตามตรง", chunk: "Honestly, I think...", chunkTh: "พูดตรงๆ นะ ฉันว่า...", example: "Honestly, I have no idea.", exampleTh: "พูดตรงๆ เลย ฉันไม่มีไอเดียเลย", blankSent: "____, I have no idea.", tip: "ตัว h ไม่ออกเสียง! อ่านว่า ออ-นิสท-ลี่ (ไม่ใช่ ฮอ-เนส)" },
      { word: "totally", pos: "adv.", ipa: "/ˈtoʊ.təl.i/", thaiRead: "*โท้*-เทิล-ลี่", meaning: "สุดๆ ไปเลย / เห็นด้วยร้อยเปอร์เซ็นต์", chunk: "I totally agree", chunkTh: "เห็นด้วยสุดๆ เลย", example: "I totally forgot about that.", exampleTh: "ฉันลืมเรื่องนั้นไปสนิทเลย", blankSent: "I ____ forgot about that.", tip: "ใช้ขยายความรู้สึกแทนคำว่า very ได้ธรรมชาติแบบวัยรุ่นฝรั่ง" },
      { word: "awkward", pos: "adj.", ipa: "/ˈɔːk.wərd/", thaiRead: "*อ๊อค*-เวิร์ด", meaning: "กระอักกระอ่วน / เขินๆ เดดแอร์", chunk: "awkward silence", chunkTh: "ความเงียบแบบเดดแอร์", example: "That was a bit awkward.", exampleTh: "เมื่อกี้ออกจะเดดแอร์นิดหน่อยนะ", blankSent: "That was a bit ____.", tip: "ได้ยินบ่อยมากในหนังรอมคอมและซิทคอมเวลาเกิดจังหวะหน้าแตก" },
      { word: "chill", pos: "v./adj.", ipa: "/tʃɪl/", thaiRead: "*ชิล*", meaning: "ผ่อนคลาย / สบายๆ / ใจเย็นๆ", chunk: "just chill / chill out", chunkTh: "พักผ่อนสบายๆ / ใจเย็นลงหน่อย", example: "Let's just chill at home tonight.", exampleTh: "คืนนี้พักผ่อนชิลๆ อยู่บ้านกันเถอะ", blankSent: "Let's just ____ at home tonight.", tip: "นอกจากแปลว่าเย็นแล้ว ในหนังใช้แปลว่าพักผ่อนหรือใจเย็นๆ" }
    ]
  },
  {
    id: "vc-10", level: "B1", icon: "🧠", title: "Expressing Ideas", titleTh: "ศัพท์อธิบายความคิดและแก้ปัญหาให้ดูโปร",
    words: [
      { word: "consider", pos: "v.", ipa: "/kənˈsɪd.ər/", thaiRead: "เคิน-*ซิ้*-เดอร์", meaning: "พิจารณา / ลองเก็บไปคิดดู", chunk: "consider trying", chunkTh: "ลองพิจารณาทำดู", example: "We should consider this option.", exampleTh: "เราควรลองพิจารณาตัวเลือกนี้ดูนะ", blankSent: "We should ____ this option.", tip: "เน้นพยางค์กลางว่า ซิ้ ตามด้วย V.ing ได้เลย (เช่น consider moving)" },
      { word: "realize", pos: "v.", ipa: "/ˈriː.ə.laɪz/", thaiRead: "*เรีย*-ไลซ์", meaning: "เพิ่งนึกขึ้นได้ / ตระหนักรู้", chunk: "just realized", chunkTh: "เพิ่งมานึกขึ้นได้เมื่อกี้", example: "I just realized I left my keys.", exampleTh: "ฉันเพิ่งนึกขึ้นได้ว่าลืมกุญแจไว้", blankSent: "I just ____ I left my keys.", tip: "ใช้บ่อยมากเวลาเพิ่งสังเกตเห็นหรือเพิ่งอ๋อเรื่องบางอย่าง" },
      { word: "improve", pos: "v.", ipa: "/ɪmˈpruːv/", thaiRead: "อิม-*พรูฟว*", meaning: "พัฒนาให้ดีขึ้น / ปรับปรุง", chunk: "improve my English", chunkTh: "พัฒนาภาษาอังกฤษของฉัน", example: "Daily practice will improve your skills.", exampleTh: "การฝึกทุกวันจะช่วยพัฒนาทักษะของคุณ", blankSent: "Daily practice will ____ your skills.", tip: "เน้นพยางค์หลังว่า พรูฟว ใช้เล่าเป้าหมายการพัฒนาตัวเองได้ดีมาก" },
      { word: "manage", pos: "v.", ipa: "/ˈmæn.ɪdʒ/", thaiRead: "*แม*-นิจ", meaning: "บริหารจัดการ / ทำจนสำเร็จได้", chunk: "manage time / manage to", chunkTh: "บริหารเวลา / จัดการจนผ่านไปได้", example: "How do you manage your time?", exampleTh: "คุณบริหารเวลายังไงเหรอ", blankSent: "How do you ____ your time?", tip: "ลงท้ายเสียง จ เบาๆ (แม-นิจ)" },
      { word: "explain", pos: "v.", ipa: "/ɪkˈspleɪn/", thaiRead: "อิค-*สเพลน*", meaning: "อธิบาย", chunk: "explain clearly", chunkTh: "อธิบายให้ชัดเจน", example: "Could you explain that again?", exampleTh: "ช่วยอธิบายตรงนั้นอีกรอบได้ไหมครับ", blankSent: "Could you ____ that again?", tip: "ถ้าบอกอธิบายให้ใครฟังต้องมี to เสมอ เช่น explain it to me" }
    ]
  }
];

// --- Anti-Repeat Tracking Across Rounds & Blitz Deck ---
const recentGameWords = new Set();
let blitzTimerId = null;

function stopBlitzTimer() {
  if (blitzTimerId) { clearInterval(blitzTimerId); blitzTimerId = null; }
}
registerCleanup(stopBlitzTimer);

function drawFreshWords(pool, count) {
  let fresh = pool.filter((w) => !recentGameWords.has(w.word.toLowerCase()));
  if (fresh.length < count) {
    recentGameWords.clear();
    fresh = [...pool];
  }
  const picked = shuffleArray(fresh).slice(0, Math.min(count, fresh.length));
  picked.forEach((w) => recentGameWords.add(w.word.toLowerCase()));
  return picked;
}

function recordWordOutcome(wordStr, hit) {
  const k = wordStr.toLowerCase();
  const prev = state.progress.masteredWords[k] || { hits: 0, misses: 0, lastSeen: "" };
  state.progress.masteredWords[k] = {
    hits: hit ? prev.hits + 1 : prev.hits,
    misses: hit ? prev.misses : prev.misses + 1,
    lastSeen: new Date().toISOString().slice(0, 10),
  };
  saveProgress();
}

export function startVocabSet(setId) {
  const set = state.vocabSets.find((s) => s.id === setId);
  if (!set) return;
  stopAudioAndMic();
  state.vocab = { set, step: "cards", idx: 0, earScore: 0, pullScore: 0, answered: false, clean: true, options: [], showHint: false, lastFeedback: null };
  navigate("vocabStudy");
}

export function startNextVocabSet(level = "A2") {
  const list = state.vocabSets;
  if (!list.length) return navigate("vocabHub");
  const unplayedLvl = list.find((s) => s.level === level && !state.progress.completedVocabSets[s.id]);
  const unplayedAny = list.find((s) => !state.progress.completedVocabSets[s.id]);
  startVocabSet((unplayedLvl || unplayedAny || list[0]).id);
}

function buildEarOptions(targetWord, allPool) {
  const others = shuffleArray(
    allPool.filter((w) => w.word.toLowerCase() !== targetWord.word.toLowerCase() && w.meaning !== targetWord.meaning)
  ).slice(0, 3).map((w) => w.meaning);
  return shuffleArray([targetWord.meaning, ...others]);
}

function buildEngOptions(targetWord, allPool) {
  const others = shuffleArray(allPool.filter((w) => w.word.toLowerCase() !== targetWord.word.toLowerCase())).slice(0, 3).map((w) => w.word);
  return shuffleArray([targetWord.word, ...others]);
}

export function startVocabGame(mode = "ear") {
  const all = getAllVocabWords();
  if (all.length < 4) return navigate("vocabHub");
  let pool = all;
  if (mode === "weak") {
    const weak = all.filter((w) => {
      const st = state.progress.masteredWords[w.word.toLowerCase()];
      return !st || st.misses > 0 || st.hits < 2;
    });
    pool = weak.length >= 4 ? weak : all;
  }
  const queue = drawFreshWords(pool, 8);
  stopAudioAndMic();
  preloadWordsAudio(queue.map((w) => w.word));
  state.vocabGame = {
    mode, queue, idx: 0, score: 0, combo: 0, maxCombo: 0,
    answered: false, clean: true, showHint: false, feedback: null,
    options: buildEarOptions(queue[0], all),
  };
  navigate("vocabGame");
  if (mode === "ear" || mode === "weak") speakText(queue[0].word);
}

// --- Speed Blitz 60s with Deck Shuffle (Zero Repeats until full cycle) ---
function refillBlitzDeck(b) {
  const prevWord = b.current ? b.current.word : "";
  const deck = shuffleArray(b.allWords);
  if (deck.length > 1 && deck[0].word === prevWord) {
    const swapIdx = 1 + Math.floor(Math.random() * (deck.length - 1));
    [deck[0], deck[swapIdx]] = [deck[swapIdx], deck[0]];
  }
  b.deck = deck;
}

function pickNextBlitzQuestion(b) {
  if (!b.deck || b.deck.length === 0) refillBlitzDeck(b);
  const next = b.deck.shift();
  const dir = Math.random() < 0.55 ? "en2th" : "th2en";
  b.current = next;
  b.dir = dir;
  b.options = dir === "en2th" ? buildEarOptions(next, b.allWords) : buildEngOptions(next, b.allWords);
  b.answer = dir === "en2th" ? next.meaning : next.word;
  b.locked = false;
}

export function startVocabBlitz() {
  const all = getAllVocabWords();
  if (all.length < 4) return navigate("vocabHub");
  stopBlitzTimer();
  stopAudioAndMic();
  const b = {
    allWords: all,
    deck: [],
    timeLeft: 60.0,
    maxTime: 60.0,
    score: 0,
    correctCount: 0,
    combo: 0,
    maxCombo: 0,
    lastTickSec: 11,
    finished: false,
    bonusText: "",
    current: null,
    dir: "en2th",
    options: [],
    answer: "",
    locked: false,
  };
  pickNextBlitzQuestion(b);
  state.vocabBlitz = b;
  navigate("vocabBlitz");

  let lastTs = performance.now();
  blitzTimerId = setInterval(() => {
    if (!state.vocabBlitz || state.stage !== "vocabBlitz" || state.vocabBlitz.finished) {
      stopBlitzTimer();
      return;
    }
    const now = performance.now();
    const dt = (now - lastTs) / 1000;
    lastTs = now;
    b.timeLeft = Math.max(0, b.timeLeft - dt);

    const ceilSec = Math.ceil(b.timeLeft);
    if (ceilSec <= 10 && ceilSec > 0 && ceilSec < b.lastTickSec) {
      b.lastTickSec = ceilSec;
      sfx.tick();
    }

    const tEl = document.getElementById("blitzTimeText");
    const barEl = document.getElementById("blitzBarFill");
    if (tEl) {
      tEl.textContent = `⏱️ ${b.timeLeft.toFixed(1)}s`;
      tEl.classList.toggle("urgent", b.timeLeft <= 10);
    }
    if (barEl) {
      barEl.style.width = `${Math.min(100, (b.timeLeft / b.maxTime) * 100)}%`;
      barEl.classList.toggle("urgent", b.timeLeft <= 10);
    }

    if (b.timeLeft <= 0) finishVocabBlitz();
  }, 100);
}

function finishVocabBlitz() {
  stopBlitzTimer();
  const b = state.vocabBlitz;
  if (!b || b.finished) return;
  b.finished = true;

  const isNewRecord = b.score > (state.progress.blitzHighScore || 0);
  if (isNewRecord) state.progress.blitzHighScore = b.score;
  if (b.correctCount > (state.progress.blitzBestCorrect || 0)) state.progress.blitzBestCorrect = b.correctCount;

  const basePts = 15 + Math.min(20, Math.floor(b.correctCount / 2));
  const earned = recordActivityCompletion({
    id: "game-blitz",
    root: "⚡ Speed Blitz 60 วิ",
    rootMeaning: `${b.score} คะแนน (${b.correctCount} คำ)`,
    icon: "⚡",
    listenScore: b.correctCount,
    listenTotal: Math.max(1, b.correctCount),
    avgSpeak: Math.min(100, b.correctCount * 8),
    basePoints: basePts,
    missionKey: "vocabGame",
  });

  state.summaryData = {
    title: isNewRecord ? `🏆 สถิติใหม่ Speed Blitz: ${b.score} คะแนน!` : `⚡ จบรอบ Speed Blitz: ${b.score} คะแนน`,
    earned,
    stat2: `${b.correctCount} คำ`,
    stat2Label: "ตอบถูกใน 60 วิ",
    stat3: `×${b.maxCombo}`,
    stat3Label: `Combo สูงสุด (สถิติ: ${state.progress.blitzHighScore})`,
    backStage: "vocabHub",
  };
  navigate("summary");
}

function paintBlitzQuestionOnly() {
  const b = state.vocabBlitz;
  const area = document.getElementById("blitzQuestionArea");
  const scoreEl = document.getElementById("blitzScoreVal");
  const comboEl = document.getElementById("blitzComboVal");
  if (!b || !area) return;

  if (scoreEl) scoreEl.textContent = `⭐ ${b.score}`;
  if (comboEl) comboEl.innerHTML = `🔥 ×${b.combo}${b.bonusText ? `<span class="blitz-bonus-pop">${b.bonusText}</span>` : ""}`;

  const w = b.current;
  const isEn2Th = b.dir === "en2th";
  area.innerHTML = `
    <div class="blitz-card">
      <div class="blitz-sub">${isEn2Th ? "คำนี้แปลว่าอะไร? (รีบแตะให้ไว!)" : "ภาษาอังกฤษคือคำว่าอะไร?"}</div>
      <div class="blitz-prompt">${escapeHtml(isEn2Th ? w.word : w.meaning)}</div>
      ${isEn2Th && w.thaiRead ? `<div class="thai-read-pill" style="margin-bottom:4px;">🔊 ${formatThaiStress(w.thaiRead)}</div>` : ""}
      <div class="blitz-sub">${isEn2Th ? `${escapeHtml(w.pos)} • ${escapeHtml(w.chunk)}` : `บริบท: ${escapeHtml(w.blankSent)}`}</div>
      ${isEn2Th ? `<button type="button" class="btn-mini" id="btnBlitzSpeak" style="margin-top:8px;">🔊 ฟังเสียง</button>` : ""}
    </div>
    <div class="options-grid" style="grid-template-columns:${isEn2Th ? "1fr" : "1fr 1fr"};">
      ${b.options.map((opt) => `<button type="button" class="btn btn-option" data-blopt="${escapeHtml(opt)}">${escapeHtml(opt)}</button>`).join("")}
    </div>
  `;

  const sp = document.getElementById("btnBlitzSpeak");
  if (sp) sp.onclick = () => speakText(w.word, 1.05);

  area.querySelectorAll("[data-blopt]").forEach((btn) => {
    btn.onclick = () => {
      if (b.locked || b.finished) return;
      if (btn.dataset.blopt === b.answer) {
        b.locked = true;
        b.correctCount++;
        b.combo++;
        b.maxCombo = Math.max(b.maxCombo, b.combo);
        b.score += 10 + Math.min(b.combo, 5) * 2;
        btn.classList.add("correct");
        recordWordOutcome(w.word, true);

        if (b.combo > 0 && b.combo % 5 === 0) {
          b.timeLeft = Math.min(b.maxTime, b.timeLeft + 3);
          b.bonusText = "+3s!";
          sfx.bonus();
        } else {
          b.bonusText = "";
          sfx.correct(b.combo);
        }

        if (scoreEl) scoreEl.textContent = `⭐ ${b.score}`;
        if (comboEl) comboEl.innerHTML = `🔥 ×${b.combo}${b.bonusText ? `<span class="blitz-bonus-pop">${b.bonusText}</span>` : ""}`;

        setTimeout(() => {
          if (!state.vocabBlitz || state.vocabBlitz.finished || state.stage !== "vocabBlitz") return;
          pickNextBlitzQuestion(b);
          paintBlitzQuestionOnly();
        }, 220);
      } else {
        b.combo = 0;
        b.bonusText = "";
        btn.classList.add("wrong", "shake");
        btn.disabled = true;
        sfx.wrong();
        recordWordOutcome(w.word, false);
        if (comboEl) comboEl.innerHTML = `🔥 ×0`;
      }
    };
  });
}

export function renderVocabBlitz() {
  const b = state.vocabBlitz;
  if (!b) return navigate("vocabHub");
  dom.appEl.innerHTML = `
    <div class="card">
      <div class="blitz-top">
        <button type="button" class="pill-btn" id="btnExitBlitz">✕ ออก</button>
        <span class="blitz-timer-pill" id="blitzTimeText">⏱️ ${b.timeLeft.toFixed(1)}s</span>
        <span class="combo-badge" id="blitzComboVal">🔥 ×${b.combo}</span>
        <span class="badge done-tag" id="blitzScoreVal">⭐ ${b.score}</span>
      </div>
      <div class="blitz-bar-wrap"><div class="blitz-bar-fill" id="blitzBarFill" style="width:${(b.timeLeft / b.maxTime) * 100}%"></div></div>
      <div id="blitzQuestionArea"></div>
      <p style="text-align:center;font-size:0.78rem;color:var(--muted);margin-top:12px;">💡 สับไพ่ไม่ซ้ำคำ (${b.allWords.length} คำในคลัง) • ถูกติดกันทุก 5 ข้อ รับ +3 วินาที • สถิติสูงสุด: <strong>${state.progress.blitzHighScore || 0}</strong></p>
    </div>
  `;
  document.getElementById("btnExitBlitz").onclick = () => { stopBlitzTimer(); navigate("vocabHub"); };
  paintBlitzQuestionOnly();
}

export function renderVocabHub() {
  const allWords = getAllVocabWords();
  const activeCount = allWords.filter((w) => (state.progress.masteredWords[w.word.toLowerCase()]?.hits || 0) >= 1).length;
  const pct = allWords.length ? Math.round((activeCount / allWords.length) * 100) : 0;

  dom.appEl.innerHTML = `
    <div class="shop-header">
      <button type="button" class="pill-btn" id="btnBackHome">← กลับหน้าหลัก</button>
      <span class="badge warn-tag">🗂️ Active Words: ${activeCount}/${allWords.length} คำ</span>
    </div>

    <section class="shop-section">
      <h3>📊 คลังศัพท์ที่ใช้ได้จริง (Active Vocabulary)</h3>
      <div class="vocab-progress-bar"><div class="vocab-progress-fill" style="width:${pct}%"></div></div>
      <p class="shop-desc" style="margin-bottom:0;">คล่องแล้ว <strong>${activeCount} จาก ${allWords.length} คำ</strong> (${pct}%) • สถิติ Speed Blitz สูงสุด: <strong>${state.progress.blitzHighScore || 0} คะแนน</strong></p>
    </section>

    <div class="section-title">🎮 เกมทายคำ & ฝึกความไว (สับไพ่ไม่ซ้ำคำ)</div>
    <section class="game-grid">
      <button type="button" class="game-tile blitz-tile" id="playGameBlitz">
        <div class="game-tile-icon">⚡</div>
        <div class="game-tile-title">Speed Blitz 60 วิ</div>
        <div class="game-tile-sub">แข่งความไวดึงศัพท์ใน 1 นาที (5 Combo = +3วิ)</div>
      </button>
      <button type="button" class="game-tile" id="playGameEar">
        <div class="game-tile-icon">🎧</div>
        <div class="game-tile-title">ทายศัพท์จากเสียง</div>
        <div class="game-tile-sub">ฟังเสียงปิดตัวหนังสือ เลือกคำแปลไทยให้ไว</div>
      </button>
      <button type="button" class="game-tile" id="playGameRecall">
        <div class="game-tile-icon">🎯</div>
        <div class="game-tile-title">เห็นไทย ทายอังกฤษ</div>
        <div class="game-tile-sub">ฝึกดึงคำจากหัว (พูดใส่ไมค์ หรือ พิมพ์ตอบ)</div>
      </button>
      <button type="button" class="game-tile" id="playGameWeak">
        <div class="game-tile-icon">🔄</div>
        <div class="game-tile-title">ซ้อมคำที่ยังไม่แม่น</div>
        <div class="game-tile-sub">ดึงคำที่เคยตอบผิดหรือยังไม่คล่องมาซ้อมซ้ำ</div>
      </button>
    </section>

    <div class="section-title">📚 เรียนชุดศัพท์จำเป็น (${state.vocabSets.length} ชุด • จำยกก้อน)</div>
    <section class="lesson-grid">
      ${state.vocabSets.map((s) => {
        const done = state.progress.completedVocabSets[s.id] || 0;
        return `
          <div class="lesson-card ${done ? "completed" : ""}" data-vc-id="${escapeHtml(s.id)}">
            <div class="lesson-left">
              <div class="lesson-icon" style="background:var(--warning-soft);">${s.icon || "🗂️"}</div>
              <div>
                <div class="badge-row">
                  <span class="badge warn-tag">${escapeHtml(s.level)} • ${s.words.length} คำ</span>
                  ${done ? `<span class="badge done-tag">✓ เรียนแล้ว ${done} ครั้ง</span>` : ""}
                </div>
                <div class="lesson-title">${escapeHtml(s.title)}</div>
                <div class="lesson-sub">${escapeHtml(s.titleTh)}</div>
              </div>
            </div>
            <span>▶</span>
          </div>`;
      }).join("")}
    </section>
  `;

  document.getElementById("btnBackHome").onclick = () => navigate("home");
  document.getElementById("playGameBlitz").onclick = startVocabBlitz;
  document.getElementById("playGameEar").onclick = () => startVocabGame("ear");
  document.getElementById("playGameRecall").onclick = () => startVocabGame("recall");
  document.getElementById("playGameWeak").onclick = () => startVocabGame("weak");
  document.querySelectorAll("[data-vc-id]").forEach((el) => { el.onclick = () => startVocabSet(el.dataset.vcId); });
}

export function renderVocabStudy() {
  const v = state.vocab;
  if (!v) return navigate("vocabHub");
  const s = v.set;

  if (v.step === "cards") {
    dom.appEl.innerHTML = `
      <div class="card">
        <div class="stage-header">
          <button class="pill-btn" id="btnVcBack">← หน้ารวมศัพท์</button>
          <div class="step-dots"><span class="dot active"></span><span class="dot"></span><span class="dot"></span></div>
          <span class="badge warn-tag">1/3 จำยกก้อน</span>
        </div>
        <div class="root-banner">
          <div class="big-icon">${s.icon || "🗂️"}</div>
          <h2>${escapeHtml(s.title)}</h2>
          <p>${escapeHtml(s.titleTh)}</p>
        </div>
        <p style="font-size:0.86rem;color:var(--muted);margin-bottom:10px;">แตะการ์ดเพื่อฟังเสียงอ่าน และจำคู่ <strong>ก้อนวลีที่ใช้จริง</strong> ด้านล่างครับ:</p>
        <div class="family-list">
          ${s.words.map((w, i) => `
            <div class="word-item" data-vw="${i}">
              <div class="word-top">
                <div><span class="word-main">${escapeHtml(w.word)}</span><span class="word-pos">${escapeHtml(w.pos)}</span></div>
                <div class="word-read-box">
                  ${w.thaiRead ? `<span class="word-thai-read">🔊 ${formatThaiStress(w.thaiRead)}</span>` : ""}
                  <span class="word-ipa">${escapeHtml(w.ipa)}</span>
                </div>
              </div>
              <div class="word-meaning">${escapeHtml(w.meaning)}</div>
              <div class="word-example-box">
                <div class="word-example">🔗 <strong>ก้อนใช้จริง:</strong> ${escapeHtml(w.chunk)} (${escapeHtml(w.chunkTh)})</div>
                <div class="word-example-th"><span class="th-badge">ตัวอย่าง</span>"${escapeHtml(w.example)}" — ${escapeHtml(w.exampleTh)}</div>
              </div>
              ${w.tip ? `<div class="word-tip">💡 ${escapeHtml(w.tip)}</div>` : ""}
            </div>
          `).join("")}
        </div>
        <button class="btn btn-primary" id="btnVcGoEar">พร้อมแล้ว → ไปด่าน 2/3 ฟังปุ๊บเก็ตปั๊บ 🎧</button>
      </div>`;
    document.getElementById("btnVcBack").onclick = () => navigate("vocabHub");
    document.querySelectorAll("[data-vw]").forEach((el) => {
      el.onclick = () => { const w = s.words[Number(el.dataset.vw)]; playWordNativeThenExample(w.word, w.example); };
    });
    document.getElementById("btnVcGoEar").onclick = () => {
      sfx.pop();
      v.step = "ear"; v.idx = 0; v.answered = false; v.clean = true; v.earScore = 0;
      v.options = buildEarOptions(s.words[0], getAllVocabWords());
      render(); speakText(s.words[0].word);
    };
    return;
  }

  if (v.step === "ear") {
    const w = s.words[v.idx];
    dom.appEl.innerHTML = `
      <div class="card">
        <div class="stage-header">
          <button class="pill-btn" id="btnVcBack">← หน้ารวมศัพท์</button>
          <div class="step-dots"><span class="dot active"></span><span class="dot active"></span><span class="dot"></span></div>
          <span class="badge warn-tag">2/3 ฟังทายความหมาย (${v.idx + 1}/${s.words.length})</span>
        </div>
        <div class="blind-box">
          ${v.answered
            ? `<div style="font-size:1.5rem;font-weight:800;color:var(--primary-dark);">${escapeHtml(w.word)}</div>
               ${w.thaiRead ? `<div class="thai-read-pill">🔊 ${formatThaiStress(w.thaiRead)} ${escapeHtml(w.ipa || "")}</div>` : ""}
               <div style="color:var(--muted);margin-top:6px;">${escapeHtml(w.chunk)}</div>`
            : `<div style="font-size:2rem;">🎧</div><div style="font-weight:700;margin-top:4px;">ฟังเสียงคำศัพท์แล้วเลือกความหมายภาษาไทย</div>`}
        </div>
        <div class="audio-row">
          <button class="btn btn-outline" id="btnVEarPlay">🔊 ฟังคำศัพท์</button>
          <button class="btn btn-outline" id="btnVEarEx">💬 ฟังในประโยค</button>
        </div>
        <div class="options-grid" style="grid-template-columns:1fr;">
          ${v.options.map((opt) => `<button class="btn btn-option ${v.answered && opt === w.meaning ? "correct" : ""}" data-veopt="${escapeHtml(opt)}" ${v.answered ? "disabled" : ""}>${escapeHtml(opt)}</button>`).join("")}
        </div>
        <div id="veFb">${v.answered ? `<div class="feedback ok"><strong>ถูกต้อง!</strong> "${escapeHtml(w.example)}" <div style="margin-top:4px;"><span class="th-badge">แปล</span>${escapeHtml(w.exampleTh)}</div></div>` : ""}</div>
        <button class="btn btn-primary" id="btnVENext" ${v.answered ? "" : "disabled"}>
          ${v.idx + 1 < s.words.length ? "คำถัดไป →" : "ไปด่าน 3/3 เห็นไทย นึกคำอังกฤษ 🎯"}
        </button>
      </div>`;
    document.getElementById("btnVcBack").onclick = () => navigate("vocabHub");
    document.getElementById("btnVEarPlay").onclick = () => playWordNativeThenExample(w.word);
    document.getElementById("btnVEarEx").onclick = () => speakText(w.example);
    document.querySelectorAll("[data-veopt]").forEach((btn) => {
      btn.onclick = () => {
        if (btn.dataset.veopt === w.meaning) {
          v.answered = true; if (v.clean) v.earScore++;
          sfx.correct(v.earScore);
          speakText(w.example); render();
        } else {
          v.clean = false; btn.classList.add("wrong", "shake"); btn.disabled = true;
          sfx.wrong(); recordWordOutcome(w.word, false);
          document.getElementById("veFb").innerHTML = `<div class="feedback err">ยังไม่ตรง ลองกดฟังในประโยคเพื่อเดาจากบริบทครับ</div>`;
        }
      };
    });
    document.getElementById("btnVENext").onclick = () => {
      if (v.idx + 1 < s.words.length) {
        v.idx++; v.answered = false; v.clean = true;
        v.options = buildEarOptions(s.words[v.idx], getAllVocabWords());
        render(); speakText(s.words[v.idx].word);
      } else {
        v.step = "pull"; v.idx = 0; v.answered = false; v.clean = true; v.showHint = false; v.lastFeedback = null; v.pullScore = 0;
        render();
      }
    };
    return;
  }

  const w = s.words[v.idx];
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const maskedHint = w.word[0] + "_".repeat(Math.max(1, w.word.length - 1)) + ` (${w.word.length} ตัวอักษร)`;
  const readTag = w.thaiRead ? ` <span class="thai-read-pill" style="margin-top:0;">🔊 ${formatThaiStress(w.thaiRead)}</span>` : "";

  dom.appEl.innerHTML = `
    <div class="card">
      <div class="stage-header">
        <button class="pill-btn" id="btnVcBack">← หน้ารวมศัพท์</button>
        <div class="step-dots"><span class="dot active"></span><span class="dot active"></span><span class="dot active"></span></div>
        <span class="badge warn-tag">3/3 ดึงศัพท์จากหัว (${v.idx + 1}/${s.words.length})</span>
      </div>
      <div class="thai-prompt-box">
        <div style="font-size:0.82rem;font-weight:700;">คำศัพท์ภาษาอังกฤษที่แปลว่า...</div>
        <div class="thai-prompt-main">${escapeHtml(w.meaning)}</div>
        <div style="font-size:0.86rem;margin-top:6px;">บริบท: <strong>${escapeHtml(w.blankSent)}</strong> (${escapeHtml(w.exampleTh)})</div>
      </div>

      ${v.showHint ? `<div class="hint-reveal">💡 ใบ้: <strong>${escapeHtml(maskedHint)}</strong> | ก้อนวลี: ${escapeHtml(w.chunkTh)}</div>` : ""}

      <form class="active-input-row" id="pullForm">
        <input type="text" id="pullInput" class="shop-input" placeholder="พิมพ์คำภาษาอังกฤษที่นี่..." autocomplete="off" ${v.answered ? "disabled" : ""} />
        <button type="submit" class="btn-buy" ${v.answered ? "disabled" : ""}>ตรวจคำ</button>
      </form>

      ${SR && !v.answered ? `<button type="button" class="btn btn-mic ${state.isRecording ? "recording" : ""}" id="btnPullMic">${state.isRecording ? "🛑 กำลังฟัง..." : "🎙️ หรือกดพูดคำศัพท์ใส่ไมค์"}</button>` : ""}

      ${!v.answered ? `<div class="hint-row"><button type="button" class="btn-mini" id="btnPullHint">💡 ขอคำใบ้ตัวอักษรแรก</button><button type="button" class="btn-mini" id="btnPullReveal">👀 ยอมแพ้ ดูเฉลย</button></div>` : ""}

      ${v.lastFeedback ? `<div class="feedback ${v.lastFeedback.type}">${v.lastFeedback.html}</div>` : ""}

      <button class="btn btn-primary" id="btnPullNext" ${v.answered ? "" : "disabled"}>
        ${v.idx + 1 < s.words.length ? "คำถัดไป →" : "จบชุดศัพท์ รับแต้ม & บันทึกคลังคำ 🎉"}
      </button>
    </div>`;

  const checkAnswer = (raw) => {
    const clean = normalizeToken(raw);
    const target = normalizeToken(w.word);
    if (clean === target || (clean.includes(target) && target.length >= 3)) {
      v.answered = true;
      if (v.clean) { v.pullScore++; recordWordOutcome(w.word, true); }
      sfx.correct(v.pullScore);
      v.lastFeedback = { type: "ok", html: `<strong>ถูกต้อง! (${escapeHtml(w.word)})</strong>${readTag}<div style="margin-top:4px;">"${escapeHtml(w.example)}"</div>` };
      speakText(w.example);
      render();
    } else {
      v.clean = false; sfx.wrong(); recordWordOutcome(w.word, false);
      v.lastFeedback = { type: "err", html: `ยังไม่ตรง ("${escapeHtml(raw)}") ลองอีกครั้งหรือกดขอคำใบ้ครับ` };
      render();
    }
  };

  document.getElementById("btnVcBack").onclick = () => navigate("vocabHub");
  document.getElementById("pullForm").onsubmit = (e) => { e.preventDefault(); const val = document.getElementById("pullInput").value.trim(); if (val) checkAnswer(val); };
  const btnMic = document.getElementById("btnPullMic");
  if (btnMic && SR) {
    btnMic.onclick = () => {
      startMicRecognition({
        onResult: (tr) => checkAnswer(tr),
        onError: (err) => { v.lastFeedback = { type: "err", html: `จับเสียงไม่สำเร็จ (${err}) ลองพิมพ์ตอบแทนได้ครับ` }; render(); },
        onEnd: () => render(),
      });
      render();
    };
  }
  const btnH = document.getElementById("btnPullHint");
  if (btnH) btnH.onclick = () => { v.showHint = true; render(); };
  const btnRev = document.getElementById("btnPullReveal");
  if (btnRev) btnRev.onclick = () => {
    v.clean = false; v.answered = true; sfx.wrong(); recordWordOutcome(w.word, false);
    v.lastFeedback = { type: "info", html: `เฉลยคือ <strong>${escapeHtml(w.word)}</strong>${readTag} (${escapeHtml(w.chunk)}) — ลองฟังแล้วออกเสียงตามนะครับ` };
    speakText(`${w.word}. ${w.example}`); render();
  };
  document.getElementById("btnPullNext").onclick = () => {
    if (v.idx + 1 < s.words.length) {
      v.idx++; v.answered = false; v.clean = true; v.showHint = false; v.lastFeedback = null; render();
    } else {
      stopAudioAndMic();
      state.progress.completedVocabSets[s.id] = (state.progress.completedVocabSets[s.id] || 0) + 1;
      const earned = recordActivityCompletion({
        id: s.id, root: s.title, rootMeaning: s.titleTh, icon: s.icon || "🗂️",
        listenScore: v.earScore, listenTotal: s.words.length, avgSpeak: Math.round((v.pullScore / s.words.length) * 100),
        basePoints: 20, missionKey: "vocab",
      });
      state.summaryData = { title: `เก็บศัพท์ชุด ${s.title} สำเร็จ!`, earned, stat2: `${v.earScore}/${s.words.length}`, stat2Label: "ฟังถูกครั้งแรก", stat3: `${v.pullScore}/${s.words.length}`, stat3Label: "นึกคำเองได้", backStage: "vocabHub" };
      navigate("summary");
    }
  };
}

// --- VOCAB GAMES (EAR QUIZ / ACTIVE RECALL / WEAK WORDS) ---
export function renderVocabGame() {
  const g = state.vocabGame;
  if (!g) return navigate("vocabHub");
  const w = g.queue[g.idx];
  const titles = { ear: "🎧 เกมทายศัพท์จากเสียง", recall: "🎯 เกมเห็นไทย ทายอังกฤษ", weak: "🔄 เกมซ้อมคำที่ยังไม่แม่น" };
  const isRecall = g.mode === "recall";
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const readTag = w.thaiRead ? ` <span class="thai-read-pill" style="margin-top:0;">🔊 ${formatThaiStress(w.thaiRead)}</span>` : "";

  dom.appEl.innerHTML = `
    <div class="card">
      <div class="stage-header">
        <button class="pill-btn" id="btnGBack">← ออกเกม</button>
        <span class="combo-badge" id="gComboPill">🔥 Combo ×${g.combo}</span>
        <span class="badge">${g.idx + 1}/${g.queue.length}</span>
      </div>
      <div style="text-align:center;font-weight:800;margin-bottom:10px;">${titles[g.mode]}</div>

      ${!isRecall ? `
        <div class="blind-box">
          ${g.answered
            ? `<div style="font-size:1.45rem;font-weight:800;color:var(--primary-dark);">${escapeHtml(w.word)}</div>
               ${w.thaiRead ? `<div class="thai-read-pill">🔊 ${formatThaiStress(w.thaiRead)}</div>` : ""}
               <div style="font-size:0.86rem;color:var(--muted);margin-top:6px;">${escapeHtml(w.chunk)}</div>`
            : `<div style="font-size:2rem;">🎧</div><div style="font-weight:700;">ฟังเสียงแล้วรีบทายความหมาย!</div>`}
        </div>
        <div class="audio-row">
          <button class="btn btn-outline" id="btnGPlay">🔊 ฟังคำศัพท์</button>
          <button class="btn btn-outline" id="btnGPlayEx">💬 ฟังประโยคใบ้</button>
        </div>
        <div class="options-grid" style="grid-template-columns:1fr;">
          ${g.options.map((opt) => `<button class="btn btn-option ${g.answered && opt === w.meaning ? "correct" : ""}" data-gopt="${escapeHtml(opt)}" ${g.answered ? "disabled" : ""}>${escapeHtml(opt)}</button>`).join("")}
        </div>
      ` : `
        <div class="thai-prompt-box">
          <div style="font-size:0.82rem;">ภาษาอังกฤษคือคำว่าอะไร?</div>
          <div class="thai-prompt-main">${escapeHtml(w.meaning)}</div>
          <div style="font-size:0.85rem;margin-top:6px;">${escapeHtml(w.blankSent)}</div>
        </div>
        ${g.showHint ? `<div class="hint-reveal">💡 ขึ้นต้นด้วย <strong>${escapeHtml(w.word[0].toUpperCase())}</strong> (${w.word.length} ตัว) • ก้อนวลี: ${escapeHtml(w.chunkTh)}</div>` : ""}
        <form class="active-input-row" id="gRecallForm">
          <input type="text" id="gRecallInput" class="shop-input" placeholder="พิมพ์คำอังกฤษ..." autocomplete="off" ${g.answered ? "disabled" : ""} />
          <button type="submit" class="btn-buy" ${g.answered ? "disabled" : ""}>ตอบ</button>
        </form>
        ${SR && !g.answered ? `<button type="button" class="btn btn-mic ${state.isRecording ? "recording" : ""}" id="btnGMic">${state.isRecording ? "🛑 กำลังฟัง..." : "🎙️ พูดคำตอบใส่ไมค์"}</button>` : ""}
        ${!g.answered ? `<div class="hint-row"><button type="button" class="btn-mini" id="btnGHint">💡 ขอคำใบ้</button><button type="button" class="btn-mini" id="btnGSkip">👀 ดูเฉลย</button></div>` : ""}
      `}

      <div id="gFeedbackBox">${g.feedback ? `<div class="feedback ${g.feedback.type}">${g.feedback.html}</div>` : ""}</div>
      <button class="btn btn-primary" id="btnGNext" ${g.answered ? "" : "disabled"}>
        ${g.idx + 1 < g.queue.length ? "ข้อถัดไป →" : "จบเกม สรุปคะแนน 🎉"}
      </button>
    </div>`;

  document.getElementById("btnGBack").onclick = () => navigate("vocabHub");

  const handleCorrect = () => {
    g.answered = true;
    if (g.clean) { g.score++; g.combo++; g.maxCombo = Math.max(g.maxCombo, g.combo); recordWordOutcome(w.word, true); }
    sfx.correct(Math.max(1, g.combo));
    g.feedback = { type: "ok", html: `<strong>แม่นมาก!</strong> ${escapeHtml(w.word)}${readTag} = ${escapeHtml(w.meaning)} (${escapeHtml(w.chunk)})` };
    speakText(w.example);
    render();
  };

  if (!isRecall) {
    document.getElementById("btnGPlay").onclick = () => playWordNativeThenExample(w.word);
    document.getElementById("btnGPlayEx").onclick = () => speakText(w.example);
    document.querySelectorAll("[data-gopt]").forEach((btn) => {
      btn.onclick = () => {
        if (btn.dataset.gopt === w.meaning) handleCorrect();
        else {
          g.clean = false; g.combo = 0; btn.classList.add("wrong", "shake"); btn.disabled = true;
          sfx.wrong(); recordWordOutcome(w.word, false);
          const cp = document.getElementById("gComboPill"); if (cp) cp.textContent = "🔥 Combo ×0";
          const fb = document.getElementById("gFeedbackBox"); if (fb) fb.innerHTML = `<div class="feedback err">ยังไม่ใช่ ลองฟังอีกรอบครับ</div>`;
        }
      };
    });
  } else {
    const check = (val) => {
      const c = normalizeToken(val), t = normalizeToken(w.word);
      if (c === t || (c.includes(t) && t.length >= 3)) handleCorrect();
      else {
        g.clean = false; g.combo = 0; sfx.wrong(); recordWordOutcome(w.word, false);
        g.feedback = { type: "err", html: `ยังไม่ตรง ("${escapeHtml(val)}") ลองใหม่หรือขอคำใบ้ครับ` };
        render();
      }
    };
    document.getElementById("gRecallForm").onsubmit = (e) => { e.preventDefault(); const v = document.getElementById("gRecallInput").value.trim(); if (v) check(v); };
    const bMic = document.getElementById("btnGMic");
    if (bMic && SR) bMic.onclick = () => { startMicRecognition({ onResult: check, onError: (e) => { g.feedback = { type: "err", html: `จับเสียงไม่สำเร็จ (${e})` }; render(); }, onEnd: () => render() }); render(); };
    const bH = document.getElementById("btnGHint"); if (bH) bH.onclick = () => { g.showHint = true; render(); };
    const bS = document.getElementById("btnGSkip"); if (bS) bS.onclick = () => {
      g.clean = false; g.combo = 0; g.answered = true; sfx.wrong(); recordWordOutcome(w.word, false);
      g.feedback = { type: "info", html: `เฉลย: <strong>${escapeHtml(w.word)}</strong>${readTag} — "${escapeHtml(w.example)}"` };
      speakText(w.word); render();
    };
  }

  document.getElementById("btnGNext").onclick = () => {
    if (g.idx + 1 < g.queue.length) {
      g.idx++; g.answered = false; g.clean = true; g.showHint = false; g.feedback = null;
      g.options = buildEarOptions(g.queue[g.idx], getAllVocabWords());
      render();
      if (!isRecall) speakText(g.queue[g.idx].word);
    } else {
      stopAudioAndMic();
      const pct = Math.round((g.score / g.queue.length) * 100);
      const earned = recordActivityCompletion({
        id: `game-${g.mode}`, root: titles[g.mode], rootMeaning: `ถูก ${g.score}/${g.queue.length}`, icon: "🎮",
        listenScore: g.score, listenTotal: g.queue.length, avgSpeak: pct, basePoints: 15, missionKey: "vocabGame",
      });
      state.summaryData = { title: `${titles[g.mode]} จบรอบ!`, earned, stat2: `${g.score}/${g.queue.length}`, stat2Label: "ตอบถูกในครั้งแรก", stat3: `×${g.maxCombo}`, stat3Label: "Combo สูงสุด", backStage: "vocabHub" };
      navigate("summary");
    }
  };
}
