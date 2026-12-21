import html
import json
import os
import random
import re
import ssl
import sys
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone

try:
    sys.stdout.reconfigure(encoding="utf-8")
except Exception:
    pass

THAI_TZ = timezone(timedelta(hours=7))
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DAILY_OUTPUT_PATH = os.path.join(BASE_DIR, "daily.json")
PACKS_OUTPUT_PATH = os.path.join(BASE_DIR, "packs.json")

MAX_PACK_PER_CATEGORY = 60
MODELS_TO_TRY = ["gemini-3.8-flash", "gemini-3.5-flash-lite", "gemini-3.6-flash"]

RSS_FEEDS = [
    ("BBC World", "https://feeds.bbci.co.uk/news/world/rss.xml"),
    ("BBC Tech", "https://feeds.bbci.co.uk/news/technology/rss.xml"),
    ("NPR News", "https://feeds.npr.org/1001/rss.xml"),
]

LIFE_WORK_THEMES = [
    "Ordering coffee, food, and special dietary requests at a cafe",
    "Polite workplace emails, Slack/LINE messages, and quick follow-ups",
    "Scheduling, rescheduling, and confirming appointments politely",
    "Handling customer questions, requests, and service complaints calmly",
    "Making small talk with foreign colleagues, clients, or travelers",
    "Giving updates and sharing ideas in a short team meeting",
    "Asking for clarification when someone speaks too fast in English",
    "Hotel check-in, check-out, and asking for room assistance",
    "Airport check-in, immigration, and asking for directions",
    "Shopping, asking for sizes, discounts, and returning items",
    "Politely declining an invitation or saying no at work without being rude",
    "Giving praise, thanking teammates, and encouraging others",
    "Explaining a tech or Wi-Fi problem and asking IT for help",
    "Talking about daily routines, exercise, and healthy habits",
    "Describing symptoms at a pharmacy or clinic",
    "Negotiating deadlines and asking for more time professionally",
    "Introducing yourself and your job role naturally",
    "Apologizing for a mistake and offering a quick solution",
    "Asking for recommendations on restaurants, movies, or travel spots",
    "Ending a conversation or phone call politely and smoothly",
]

MOVIE_SONG_THEMES = [
    "Iconic conversational expressions and comeback lines from Hollywood comedy and sitcoms",
    "Warm everyday phrases about love, friendship, and support from romantic movies",
    "Motivational quotes and perseverance idioms inspired by classic drama films",
    "Casual slang and natural spoken contractions heard in popular pop songs",
    "Memorable phrases about chasing dreams and new beginnings from inspirational movies",
    "Playful expressions about travel, adventure, and freedom from feel-good films",
    "Heartfelt phrases about moving on and staying strong from hit English ballads",
    "Clever workplace and teamwork idioms often heard in business or tech series",
    "Everyday emotional expressions (surprise, relief, excitement) from animated movies",
    "Real-life idioms about time, second chances, and choices from sci-fi and fantasy films",
]

STOPWORDS = {
    "about", "after", "again", "against", "almost", "already", "also", "always",
    "among", "another", "around", "because", "before", "being", "between", "both",
    "could", "during", "every", "first", "found", "from", "going", "great", "have",
    "having", "inside", "into", "just", "known", "large", "later", "least", "like",
    "local", "made", "make", "makes", "making", "many", "might", "more", "most",
    "much", "must", "near", "need", "never", "news", "next", "often", "only",
    "other", "others", "over", "part", "people", "place", "point", "right", "said",
    "same", "says", "second", "several", "should", "show", "since", "small", "some",
    "state", "still", "such", "take", "taken", "than", "that", "their", "them",
    "then", "there", "these", "they", "thing", "think", "this", "those", "three",
    "through", "time", "today", "told", "under", "until", "very", "want", "water",
    "week", "well", "were", "what", "when", "where", "which", "while", "will",
    "with", "within", "without", "work", "world", "would", "year", "years", "your",
}

SSL_CTX = ssl.create_default_context()
BOT_UA = "EngQuest365Bot/1.0 (https://eng-quest-365.netlify.app; educational app)"


def http_get_text(url, timeout=10, user_agent=BOT_UA):
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": user_agent,
            "Accept": "application/json, application/rss+xml, application/xml, text/xml, */*",
        },
    )
    with urllib.request.urlopen(req, timeout=timeout, context=SSL_CTX) as resp:
        return resp.read().decode("utf-8", errors="ignore")


def clean_text(raw):
    text = html.unescape(raw or "")
    text = re.sub(r"<[^>]+>", " ", text)
    text = re.sub(r"\s+", " ", text).strip()
    return text


def fetch_image_for_query(query):
    """ค้นหาภาพประกอบลิขสิทธิ์เปิดฟรีอัตโนมัติ (Openverse -> Wikimedia Commons)"""
    q_clean = re.sub(r"[^a-zA-Z0-9\s-]", " ", str(query or "")).strip()
    q_clean = " ".join(q_clean.split()[:4])
    if not q_clean:
        return "", ""

    # 1) Openverse API (ไม่ต้องใช้ API Key, มี thumbnail CDN และ attribution)
    try:
        ov_url = (
            "https://api.openverse.org/v1/images/?"
            + urllib.parse.urlencode(
                {
                    "q": q_clean,
                    "page_size": 6,
                    "mature": "false",
                    "aspect_ratio": "wide",
                }
            )
        )
        data = json.loads(http_get_text(ov_url, timeout=8))
        results = data.get("results") or []
        for item in results:
            thumb = item.get("thumbnail") or ""
            direct = item.get("url") or ""
            img_url = thumb if thumb.startswith("https://") else direct
            if not img_url.startswith("https://"):
                continue
            if img_url.lower().endswith((".svg", ".tif", ".tiff")):
                continue
            creator = clean_text(item.get("creator") or "")
            lic = str(item.get("license") or "CC").upper()
            credit = f"Photo: {creator} ({lic})" if creator else f"Openverse ({lic})"
            return img_url, credit[:80]
    except Exception as err:
        print(f"     [IMG] Openverse skip ({q_clean}): {err}")

    # 2) Fallback: Wikimedia Commons API (ไม่ต้องใช้ API Key, ใช้ User-Agent ที่ถูกต้อง)
    try:
        wm_url = (
            "https://commons.wikimedia.org/w/api.php?"
            + urllib.parse.urlencode(
                {
                    "action": "query",
                    "generator": "search",
                    "gsrnamespace": 6,
                    "gsrsearch": f"{q_clean} filetype:bitmap",
                    "gsrlimit": 5,
                    "prop": "imageinfo",
                    "iiprop": "url|mime|extmetadata",
                    "iiurlwidth": 640,
                    "format": "json",
                }
            )
        )
        data = json.loads(http_get_text(wm_url, timeout=8))
        pages = (data.get("query") or {}).get("pages") or {}
        for page in pages.values():
            infos = page.get("imageinfo") or []
            if not infos:
                continue
            info = infos[0]
            mime = info.get("mime") or ""
            if mime not in ("image/jpeg", "image/png", "image/webp"):
                continue
            thumb = info.get("thumburl") or info.get("url") or ""
            if not thumb.startswith("https://"):
                continue
            meta = info.get("extmetadata") or {}
            artist = clean_text((meta.get("Artist") or {}).get("value") or "")
            lic = clean_text((meta.get("LicenseShortName") or {}).get("value") or "CC")
            credit = f"Photo: {artist} ({lic})" if artist else f"Wikimedia ({lic})"
            return thumb, credit[:80]
    except Exception as err:
        print(f"     [IMG] Wikimedia skip ({q_clean}): {err}")

    return "", ""


def call_gemini_json(prompt):
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not api_key:
        raise ValueError("Missing GEMINI_API_KEY")

    payload = json.dumps(
        {
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {"responseMimeType": "application/json"},
        }
    ).encode("utf-8")

    last_err = None
    for model_name in MODELS_TO_TRY:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:generateContent?key={urllib.parse.quote(api_key)}"
        req = urllib.request.Request(
            url,
            data=payload,
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=60, context=SSL_CTX) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            raw_text = data["candidates"][0]["content"]["parts"][0]["text"].strip()
            raw_text = re.sub(r"^```(?:json)?\s*|\s*```$", "", raw_text, flags=re.IGNORECASE)
            parsed = json.loads(raw_text)
            if isinstance(parsed, dict):
                return parsed
            last_err = ValueError(f"{model_name}: response is not a JSON object")
        except urllib.error.HTTPError as e:
            body = e.read().decode("utf-8", errors="ignore")[:200]
            last_err = RuntimeError(f"{model_name} HTTP {e.code}: {body}")
        except Exception as e:
            last_err = RuntimeError(f"{model_name}: {e}")

    raise last_err or ValueError("All Gemini models failed")


def validate_lesson_schema(lesson):
    return (
        isinstance(lesson, dict)
        and isinstance(lesson.get("family"), list)
        and len(lesson["family"]) >= 3
        and isinstance(lesson.get("listenTasks"), list)
        and len(lesson["listenTasks"]) >= 2
        and isinstance(lesson.get("speakTasks"), list)
        and len(lesson["speakTasks"]) >= 2
    )


def fetch_rss_articles(max_items=3):
    articles = []
    seen_titles = set()

    for source_name, feed_url in RSS_FEEDS:
        if len(articles) >= max_items:
            break
        try:
            xml_text = http_get_text(feed_url, timeout=12)
            root = ET.fromstring(xml_text)
            items = root.findall(".//item")
            for item in items:
                title = clean_text(item.findtext("title"))
                desc = clean_text(item.findtext("description"))
                link = clean_text(item.findtext("link"))
                if not title or len(title.split()) < 4:
                    continue
                if title.lower() in seen_titles:
                    continue
                if len(desc.split()) < 8:
                    continue
                seen_titles.add(title.lower())
                articles.append(
                    {
                        "source": source_name,
                        "title": title,
                        "description": desc,
                        "link": link,
                    }
                )
                break
        except Exception as err:
            print(f"[WARN] ดึง RSS จาก {source_name} ไม่สำเร็จ: {err}")

    return articles


def translate_en_to_th(text):
    text = (text or "").strip()
    if not text:
        return ""
    try:
        q = urllib.parse.quote(text[:450])
        url = f"https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=th&dt=t&q={q}"
        data = json.loads(http_get_text(url, timeout=8))
        parts = [seg[0] for seg in (data[0] or []) if seg and seg[0]]
        out = "".join(parts).strip()
        if out and out.lower() != text.lower() and not re.fullmatch(r"[\d\s\-+()]+", out):
            return out
    except Exception:
        pass
    try:
        q = urllib.parse.quote(text[:450])
        url = f"https://api.mymemory.translated.net/get?q={q}&langpair=en|th"
        data = json.loads(http_get_text(url, timeout=8))
        out = (data.get("responseData") or {}).get("translatedText") or ""
        if (
            out
            and out.lower() != text.lower()
            and "MYMEMORY WARNING" not in out.upper()
            and not re.fullmatch(r"[\d\s\-+()]+", out)
        ):
            return out.strip()
    except Exception:
        pass
    return ""


def lookup_dictionary(word):
    try:
        url = f"https://api.dictionaryapi.dev/api/v2/entries/en/{urllib.parse.quote(word)}"
        data = json.loads(http_get_text(url, timeout=6))
        if not isinstance(data, list) or not data:
            return None
        entry = data[0]
        ipa = entry.get("phonetic") or ""
        if not ipa:
            for p in entry.get("phonetics") or []:
                if p.get("text"):
                    ipa = p["text"]
                    break

        pos = "word"
        definition = ""
        example = ""
        for m in entry.get("meanings") or []:
            cur_pos = m.get("partOfSpeech") or "word"
            for d in m.get("definitions") or []:
                if not definition and d.get("definition"):
                    pos = cur_pos
                    definition = d["definition"]
                if not example and d.get("example"):
                    ex_words = len(d["example"].split())
                    if 5 <= ex_words <= 15:
                        example = d["example"]
            if definition and example:
                break

        pos_short = {
            "noun": "n.",
            "verb": "v.",
            "adjective": "adj.",
            "adverb": "adv.",
        }.get(pos.lower(), pos[:4] + ".")

        return {
            "word": word,
            "pos": pos_short,
            "ipa": ipa or f"/{word}/",
            "definition": definition,
            "example": example,
        }
    except Exception:
        return None


def extract_candidate_words(text):
    tokens = re.findall(r"\b[a-zA-Z]{5,14}\b", text)
    seen = set()
    result = []
    for tok in tokens:
        w = tok.lower()
        if w in STOPWORDS or w in seen:
            continue
        seen.add(w)
        result.append(w)
    return result


def split_sentences(text):
    parts = re.split(r"(?<=[.!?])\s+", text.strip())
    clean_parts = []
    for p in parts:
        p = p.strip()
        words = p.split()
        if 5 <= len(words) <= 22:
            if p[-1] not in ".!?":
                p += "."
            clean_parts.append(p)
    return clean_parts


def build_news_lesson_with_gemini(article, date_str, idx):
    prompt = f"""You are an English teacher for Thai learners (A2-B1 level).
Convert this news snippet into ONE valid JSON object for an interactive English game.
News Source: {article['source']}
Headline: {article['title']}
Summary: {article['description']}

Return ONLY JSON (no markdown) matching this exact schema:
{{
  "id": "daily-{date_str}-{idx}",
  "category": "daily",
  "categoryLabel": "ข่าวรายวัน",
  "isDaily": true,
  "source": "{article['source']}",
  "sourceUrl": "{article['link']}",
  "publishedDate": "{date_str}",
  "addedDate": "{date_str}",
  "level": "B1",
  "topic": "Short English topic (3-5 words)",
  "topicTh": "สรุปหัวข้อข่าวภาษาไทยสั้นๆ",
  "root": "ONE MAIN KEYWORD IN UPPERCASE",
  "icon": "📰",
  "imageQuery": "2-3 simple English nouns for a clean photo (e.g. smartphone technology, city street)",
  "rootMeaning": "คำแปลหัวข้อข่าวสั้นๆ",
  "newsSummary": "2-3 simple A2-B1 English sentences summarizing the news clearly.",
  "newsSummaryTh": "คำแปลสรุปข่าวเป็นภาษาไทยที่อ่านเข้าใจง่าย",
  "rootTip": "ทริคการอ่านข่าวหรือจำคำศัพท์สำคัญในข่าวนี้สำหรับคนไทย 1 ประโยค",
  "family": [
    {{
      "word": "keyword1",
      "pos": "n./v./adj.",
      "ipa": "/.../",
      "thaiRead": "คำอ่านไทยใส่ *ครอบพยางค์เน้นหนัก*",
      "meaning": "ความหมายภาษาไทยสั้นๆ",
      "example": "A natural daily-life English sentence using keyword1 (7-12 words).",
      "exampleTh": "คำแปลประโยคตัวอย่างเป็นไทย",
      "tip": "ทริคจำหรือการออกเสียงสำหรับคนไทยสั้นๆ"
    }}
  ],
  "listenTasks": [
    {{
      "sentence": "Clean English sentence containing blankWord (7-13 words).",
      "blankWord": "keyword1",
      "thai": "คำแปลภาษาไทย",
      "options": ["keyword1", "keyword2", "keyword3", "keyword4"]
    }}
  ],
  "speakTasks": [
    {{
      "sentence": "Short natural English sentence about this news (6-11 words).",
      "thai": "คำแปลภาษาไทย",
      "pronounceTip": "ทริคออกเสียงท้ายคำหรือเน้นเสียงให้ชัดสำหรับคนไทย"
    }}
  ]
}}
Rules:
- "family" MUST have exactly 4 useful English words from or related to the news.
- "listenTasks" MUST have exactly 3 items, each "blankWord" MUST be a single word appearing verbatim in "sentence" and included in the 4 "options".
- "speakTasks" MUST have exactly 3 short, easy-to-speak sentences.
"""
    lesson = call_gemini_json(prompt)
    if not validate_lesson_schema(lesson):
        raise ValueError("News JSON schema incomplete")
    lesson["category"] = "daily"
    lesson["categoryLabel"] = "ข่าวรายวัน"
    lesson["isDaily"] = True
    lesson["addedDate"] = date_str
    img_url, img_credit = fetch_image_for_query(lesson.get("imageQuery") or lesson.get("topic"))
    lesson["imageUrl"] = img_url
    lesson["imageCredit"] = img_credit
    return lesson


def build_news_lesson_free_fallback(article, date_str, idx):
    combined = f"{article['title']}. {article['description']}"
    candidates = extract_candidate_words(combined)

    family = []
    used_words = set()
    for w in candidates:
        if len(family) >= 4:
            break
        info = lookup_dictionary(w)
        if not info or not info.get("definition"):
            continue
        used_words.add(w)
        meaning_th = translate_en_to_th(w) or translate_en_to_th(info["definition"]) or info["definition"]
        example_en = info["example"] or article["description"]
        example_th = translate_en_to_th(example_en) or "แตะปุ่มดู Dictionary เพื่อดูรายละเอียดเพิ่ม"
        family.append(
            {
                "word": w,
                "pos": info["pos"],
                "ipa": info["ipa"],
                "thaiRead": "",
                "meaning": meaning_th,
                "example": example_en,
                "exampleTh": example_th,
                "tip": f"คำนี้พบในข่าว {article['source']} วันนี้ แตะการ์ดเพื่อฟังเสียงเจ้าของภาษาแท้และออกเสียงตาม",
            }
        )

    for w in candidates:
        if len(family) >= 4:
            break
        if w in used_words:
            continue
        used_words.add(w)
        family.append(
            {
                "word": w,
                "pos": "word",
                "ipa": f"/{w}/",
                "thaiRead": "",
                "meaning": translate_en_to_th(w) or "คำศัพท์สำคัญในข่าว",
                "example": article["title"],
                "exampleTh": translate_en_to_th(article["title"]) or "",
                "tip": "คำศัพท์จากพาดหัวข่าวประจำวัน ลองฟังเสียงและจำคู่บริบทข่าวครับ",
            }
        )

    word_pool = [f["word"] for f in family]
    while len(word_pool) < 4:
        word_pool.append(["report", "change", "global", "update"][len(word_pool)])

    listen_tasks = []
    source_sentences = split_sentences(combined)
    for f in family:
        if len(listen_tasks) >= 3:
            break
        target_sent = None
        for s in [f["example"]] + source_sentences:
            if s and re.search(rf"\b{re.escape(f['word'])}\b", s, flags=re.IGNORECASE):
                target_sent = s
                break
        if not target_sent:
            target_sent = f"Today's news mentions the word {f['word']}."
        if any(t["sentence"] == target_sent for t in listen_tasks):
            target_sent = f"This report talks about {f['word']} in the news."

        listen_tasks.append(
            {
                "sentence": target_sent,
                "blankWord": f["word"],
                "thai": translate_en_to_th(target_sent) or f["exampleTh"],
                "options": list(word_pool[:4]),
            }
        )

    speak_candidates = [article["title"].rstrip(".!?") + "."]
    for s in source_sentences:
        if s not in speak_candidates:
            speak_candidates.append(s)
    for f in family:
        if f["example"] and f["example"] not in speak_candidates:
            speak_candidates.append(f["example"])

    speak_tasks = []
    for s in speak_candidates:
        if len(speak_tasks) >= 3:
            break
        words = s.split()
        if len(words) > 15:
            s = " ".join(words[:12]).rstrip(",;:-") + "."
        speak_tasks.append(
            {
                "sentence": s,
                "thai": translate_en_to_th(s) or "ลองฟังตัวอย่างแล้วพูดตามจังหวะครับ",
                "pronounceTip": "กดฟังเสียงตัวอย่างช้าพิเศษ (0.7x) 1 รอบ แล้วเน้นออกเสียงท้ายคำให้ชัดก่อนพูดใส่ไมค์",
            }
        )

    title_th = translate_en_to_th(article["title"]) or article["title"]
    desc_th = translate_en_to_th(article["description"]) or ""
    main_keyword = family[0]["word"].upper() if family else f"NEWS #{idx}"
    img_url, img_credit = fetch_image_for_query(main_keyword)

    return {
        "id": f"daily-{date_str}-{idx}",
        "category": "daily",
        "categoryLabel": "ข่าวรายวัน",
        "isDaily": True,
        "source": article["source"],
        "sourceUrl": article["link"],
        "publishedDate": date_str,
        "addedDate": date_str,
        "level": "B1",
        "topic": article["title"],
        "topicTh": title_th,
        "root": main_keyword,
        "icon": "📰",
        "imageUrl": img_url,
        "imageCredit": img_credit,
        "rootMeaning": title_th,
        "newsSummary": f"{article['title'].rstrip('.!?')}. {article['description']}",
        "newsSummaryTh": f"{title_th} — {desc_th}".strip(" —"),
        "rootTip": f"ข่าวอัปเดตประจำวันจาก {article['source']} ฝึกอ่านสรุปข่าวสั้นๆ แล้วกดฟังศัพท์สำคัญด้านล่างครับ",
        "family": family,
        "listenTasks": listen_tasks,
        "speakTasks": speak_tasks,
    }


def build_pack_lesson_with_gemini(category, theme, existing_titles, date_str, seq):
    avoid_list = ", ".join(existing_titles[-20:]) if existing_titles else "none"

    if category == "life":
        cat_label = "ชีวิตประจำวัน & งาน"
        default_icon = "💬"
        role_note = (
            "Create a practical everyday communication or general workplace English lesson "
            f"for Thai learners (A2-B1) based on this theme: {theme}. "
            "Focus on natural, high-frequency expressions people actually speak at work or in daily life."
        )
        source_label = "Real-Life & Work"
    else:
        cat_label = "หนัง & เพลง"
        default_icon = "🎬"
        role_note = (
            "Create a fun English lesson inspired by famous natural phrases, idioms, or short conversational quotes "
            f"commonly heard in movies, TV series, or hit songs based on this theme: {theme}. "
            "Use short, iconic educational phrases (do NOT reproduce full copyrighted song lyrics). "
            "Mention in Thai which movie/series/song vibe or real-life situation this expression fits."
        )
        source_label = "Movies & Songs"

    prompt = f"""You are a friendly English coach for Thai learners (A2-B1 level).
{role_note}
Avoid repeating these already-covered titles: [{avoid_list}].

Return ONLY valid JSON (no markdown) matching this exact schema:
{{
  "id": "{category}-{date_str}-{seq}",
  "category": "{category}",
  "categoryLabel": "{cat_label}",
  "isDaily": false,
  "source": "{source_label}",
  "addedDate": "{date_str}",
  "level": "A2-B1",
  "topic": "Short catchy English title (3-6 words)",
  "topicTh": "ชื่อสถานการณ์หรือหัวข้อภาษาไทยน่าสนใจ",
  "root": "SHORT KEY PHRASE OR THEME IN UPPERCASE (2-4 words max)",
  "icon": "{default_icon}",
  "imageQuery": "2-3 concrete English nouns for a real photo scene (e.g. coffee shop barista, cinema theater, office desk meeting, headphones music)",
  "rootMeaning": "คำแปลหัวข้อหรือประโยคหลักเป็นไทยสั้นๆ",
  "newsSummary": "A short, natural 2-3 sentence mini-dialogue or movie/song scene in English showing these phrases in action.",
  "newsSummaryTh": "คำแปลบทสนทนาหรือบริบทฉากเป็นภาษาไทย พร้อมบอกสถานการณ์ที่เอาไปใช้จริงได้",
  "rootTip": "ทริคจำหรือมารยาทการใช้ประโยคชุดนี้ให้ดูเป็นธรรมชาติแบบเจ้าของภาษาสำหรับคนไทย 1-2 ประโยค",
  "family": [
    {{
      "word": "key word or short 2-word phrase",
      "pos": "phrase/v./n./adj.",
      "ipa": "/.../",
      "thaiRead": "คำอ่านไทยใส่ *ครอบพยางค์เน้นหนัก*",
      "meaning": "ความหมายภาษาไทยที่เข้าใจง่าย",
      "example": "A natural spoken English sentence using this expression (6-12 words).",
      "exampleTh": "คำแปลประโยคตัวอย่างเป็นไทย",
      "tip": "ทริคการออกเสียงหรือจุดที่คนไทยมักใช้ผิดสั้นๆ"
    }}
  ],
  "listenTasks": [
    {{
      "sentence": "Natural English sentence containing blankWord verbatim (6-13 words).",
      "blankWord": "single word or exact short phrase from sentence",
      "thai": "คำแปลภาษาไทย",
      "options": ["correct_answer", "distractor2", "distractor3", "distractor4"]
    }}
  ],
  "speakTasks": [
    {{
      "sentence": "Useful natural English sentence to practice speaking (6-11 words).",
      "thai": "คำแปลภาษาไทย",
      "pronounceTip": "ทริคออกเสียงท้ายคำ เสียงเชื่อม หรือจังหวะสูงต่ำสำหรับคนไทย"
    }}
  ]
}}
Rules:
- "family" MUST have exactly 4 useful words or short everyday phrases.
- "listenTasks" MUST have exactly 3 items; each "blankWord" MUST appear verbatim inside "sentence" and MUST be included in the 4 "options".
- "speakTasks" MUST have exactly 3 short, natural sentences great for shadowing and voice recognition.
"""
    lesson = call_gemini_json(prompt)
    if not validate_lesson_schema(lesson):
        raise ValueError(f"{category} JSON schema incomplete")

    lesson["id"] = f"{category}-{date_str}-{seq}"
    lesson["category"] = category
    lesson["categoryLabel"] = cat_label
    lesson["isDaily"] = False
    lesson["addedDate"] = date_str
    if not lesson.get("icon"):
        lesson["icon"] = default_icon
    if not lesson.get("source"):
        lesson["source"] = source_label

    img_url, img_credit = fetch_image_for_query(lesson.get("imageQuery") or theme)
    lesson["imageUrl"] = img_url
    lesson["imageCredit"] = img_credit
    return lesson


def load_existing_packs():
    if not os.path.exists(PACKS_OUTPUT_PATH):
        return []
    try:
        with open(PACKS_OUTPUT_PATH, "r", encoding="utf-8") as f:
            data = json.load(f)
        if isinstance(data, dict) and isinstance(data.get("lessons"), list):
            return data["lessons"]
    except Exception as err:
        print(f"[WARN] อ่าน packs.json เดิมไม่สำเร็จ: {err}")
    return []


def update_daily_news(now_th, date_str, api_key):
    print(f"[INFO] 1) กำลังดึงข่าวภาษาอังกฤษประจำวันที่ {date_str} ...")
    articles = fetch_rss_articles(max_items=3)
    if not articles:
        print("[WARN] ดึงข่าวไม่สำเร็จ (คงไฟล์ daily.json เดิมไว้)")
        return

    lessons = []
    used_gemini = False
    for idx, art in enumerate(articles, start=1):
        print(f"  -> ข่าวที่ {idx}: [{art['source']}] {art['title'][:58]}...")
        lesson = None
        if api_key:
            try:
                lesson = build_news_lesson_with_gemini(art, date_str, idx)
                used_gemini = True
            except Exception as err:
                print(f"     [WARN] Gemini news fallback ({err})")
        if not lesson:
            lesson = build_news_lesson_free_fallback(art, date_str, idx)
        lessons.append(lesson)

    output = {
        "updatedAt": date_str,
        "updatedAtIso": now_th.isoformat(timespec="seconds"),
        "generator": "rss-gemini" if used_gemini else "rss-free",
        "lessons": lessons,
    }
    with open(DAILY_OUTPUT_PATH, "w", encoding="utf-8") as f:
        json.dump(output, f, ensure_ascii=False, indent=2)
    print(f"[DONE] อัปเดต daily.json ({len(lessons)} ด่านข่าว) เรียบร้อย!")


def update_growing_packs(now_th, date_str, api_key):
    existing = load_existing_packs()
    if not api_key:
        print("[WARN] ไม่มี GEMINI_API_KEY ข้ามการสร้างด่านหมวดชีวิตประจำวันและหนัง/เพลง")
        if not os.path.exists(PACKS_OUTPUT_PATH):
            with open(PACKS_OUTPUT_PATH, "w", encoding="utf-8") as f:
                json.dump({"updatedAt": date_str, "lessons": existing}, f, ensure_ascii=False, indent=2)
        return

    print(f"[INFO] 2) กำลังเพิ่มด่านสะสมอัตโนมัติลง packs.json (เดิมมี {len(existing)} ด่าน) ...")
    existing_titles = [f"{l.get('root', '')} - {l.get('topic', '')}" for l in existing]

    new_items = []
    for cat, pool in [("life", LIFE_WORK_THEMES), ("media", MOVIE_SONG_THEMES)]:
        cat_existing = [l for l in existing if l.get("category") == cat]
        today_count = sum(1 for l in cat_existing if l.get("addedDate") == date_str)

        # รอบแรกที่ยังไม่มีด่านในหมวดนั้นเลย ให้สร้างตั้งต้น 2 ด่าน; วันถัดไปเพิ่มวันละ 1 ด่านอัตโนมัติ
        target_today = 2 if len(cat_existing) == 0 else 1
        needed = max(0, target_today - today_count)
        if needed == 0:
            print(f"  -> หมวด {cat}: วันนี้สร้างครบโควตาแล้ว ({today_count} ด่าน)")
            continue

        chosen_themes = random.sample(pool, k=min(needed, len(pool)))
        for seq_offset, theme in enumerate(chosen_themes, start=1):
            seq = today_count + seq_offset
            print(f"  -> สร้างด่านใหม่หมวด {cat} #{seq}: {theme[:55]}...")
            try:
                lesson = build_pack_lesson_with_gemini(cat, theme, existing_titles, date_str, seq)
                new_items.append(lesson)
                existing_titles.append(f"{lesson.get('root', '')} - {lesson.get('topic', '')}")
            except Exception as err:
                print(f"     [WARN] สร้างด่านหมวด {cat} ไม่สำเร็จ: {err}")

    # นำด่านใหม่ล่าสุดวางไว้ด้านบนสุด และจำกัดไม่ให้เกิน MAX_PACK_PER_CATEGORY ต่อหมวด
    combined = new_items + existing
    trimmed = []
    counts_by_cat = {}
    for item in combined:
        cat = item.get("category") or "life"
        counts_by_cat[cat] = counts_by_cat.get(cat, 0) + 1
        if counts_by_cat[cat] <= MAX_PACK_PER_CATEGORY:
            trimmed.append(item)

    output = {
        "updatedAt": date_str,
        "updatedAtIso": now_th.isoformat(timespec="seconds"),
        "totalCount": len(trimmed),
        "lessons": trimmed,
    }
    with open(PACKS_OUTPUT_PATH, "w", encoding="utf-8") as f:
        json.dump(output, f, ensure_ascii=False, indent=2)
    print(f"[DONE] บันทึก packs.json เรียบร้อย! (เพิ่มใหม่วันนี้ {len(new_items)} ด่าน / สะสมทั้งหมด {len(trimmed)} ด่าน)")


def main():
    now_th = datetime.now(THAI_TZ)
    date_str = now_th.strftime("%Y-%m-%d")
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()

    update_daily_news(now_th, date_str, api_key)
    update_growing_packs(now_th, date_str, api_key)


if __name__ == "__main__":
    main()
