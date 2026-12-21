import html
import json
import os
import random
import re
import ssl
import sys
import time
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
FOUNDATIONS_OUTPUT_PATH = os.path.join(BASE_DIR, "foundations.json")
VOCAB_OUTPUT_PATH = os.path.join(BASE_DIR, "core_vocab.json")

MAX_PACK_PER_CATEGORY = 60
MAX_FOUNDATIONS = 40
MAX_VOCAB_SETS = 100
MODELS_TO_TRY = ["gemini-3.8-flash", "gemini-3.5-flash-lite", "gemini-3.6-flash"]

RSS_FEEDS = [
    ("BBC World", "https://feeds.bbci.co.uk/news/world/rss.xml"),
    ("BBC Tech", "https://feeds.bbci.co.uk/news/technology/rss.xml"),
    ("NPR News", "https://feeds.npr.org/1001/rss.xml"),
]

# --- 1) คลังหัวข้อชีวิตประจำวัน & ทำงาน (packs.json: life) ---
LIFE_WORK_THEMES = [
    "Ordering food, drinks, and special requests at a restaurant or cafe",
    "Polite workplace chats, quick updates, and follow-up messages",
    "Scheduling, rescheduling, and confirming customer appointments politely",
    "Handling customer questions and solving minor service complaints calmly",
    "Making friendly small talk with foreign guests, clients, or coworkers",
    "Giving short progress updates and sharing simple ideas in a meeting",
    "Asking for clarification politely when someone speaks too fast",
    "Hotel check-in, check-out, and asking for room or Wi-Fi assistance",
    "Airport check-in, boarding gates, and asking for directions abroad",
    "Shopping, asking for sizes, prices, discounts, and receipts",
    "Politely saying no or declining an extra request at work",
    "Thanking teammates, giving compliments, and encouraging others",
    "Reporting a laptop, app, or internet issue clearly",
    "Talking about daily routines, workouts, meals, and sleep habits",
    "Explaining basic health symptoms at a pharmacy or clinic",
    "Negotiating deadlines and asking for extra time professionally",
    "Introducing yourself, your job role, and your hometown naturally",
    "Apologizing for a small delay or mistake and offering a fix",
    "Asking for and giving recommendations on local food or travel spots",
    "Ending a conversation, chat, or phone call politely and smoothly",
]

# --- 2) คลังหัวข้อหนัง ซีรีส์ & เพลงฮิต (packs.json: media) ---
MOVIE_SONG_THEMES = [
    "Movies: iconic friendly comeback lines and everyday humor from Hollywood comedies",
    "Songs: warm phrases about staying strong and moving forward from hit pop ballads",
    "Movies: natural expressions about love, care, and support from romantic films",
    "Series: clever workplace and teamwork idioms heard in modern TV dramas",
    "Songs: casual spoken contractions (wanna, gonna, gotta) commonly heard in pop songs",
    "Movies: motivational phrases about chasing dreams and never giving up",
    "Series: everyday emotional reactions (surprise, relief, disbelief) from sitcoms",
    "Songs: expressive idioms about time, memories, and new beginnings from indie & pop songs",
    "Movies: fun phrases about travel, adventure, and taking risks from feel-good films",
    "Series: polite sarcasm, teasing, and friendly banter from popular English series",
    "Movies: memorable short advice lines about friendship and trust from animated films",
    "Songs: everyday metaphors about light, rain, and feelings heard in classic hits",
]

# --- 3) หลักสูตรปูพื้นฐานเรียงลำดับ A1 -> A2 -> B1 (foundations.json) ---
FOUNDATION_CURRICULUM = [
    ("A1", "💬", "POLITE REQUESTS (WOULD YOU LIKE)", "ถามความต้องการและเสนอความช่วยเหลือแบบสุภาพ"),
    ("A1", "📍", "THERE IS / THERE ARE", "บอกสิ่งที่มีอยู่หรือตำแหน่งสถานที่ให้ถูก"),
    ("A1", "❓", "WH- QUESTIONS (WHAT / WHERE / WHEN)", "ตั้งคำถามพื้นฐานโดยไม่เรียงคำผิด"),
    ("A1", "🚫", "SAYING NO POLITELY (DON'T / CAN'T)", "ปฏิเสธและบอกสิ่งที่ทำไม่ได้อย่างเป็นธรรมชาติ"),
    ("A1", "🗓️", "IN / ON / AT FOR TIME & PLACE", "ใช้คำบุพบทบอกเวลาและสถานที่แบบจำง่าย"),
    ("A2", "🔄", "PAST TENSE STORYTELLING", "เล่าเรื่องที่เกิดขึ้นเมื่อวานหรือสัปดาห์ก่อนให้คล่อง"),
    ("A2", "⚖️", "COMPARING THINGS (-ER / MORE)", "เปรียบเทียบตัวเลือก ราคา และความสะดวก"),
    ("A2", "🤝", "MAKING SUGGESTIONS (HOW ABOUT / LET'S)", "ชวนคุยและเสนอไอเดียแบบไม่กดดัน"),
    ("A2", "⚡", "SHOULD / HAVE TO / MUST", "แนะนำและบอกสิ่งที่จำเป็นต้องทำในชีวิตจริง"),
    ("A2", "🧩", "CONNECTORS (BECAUSE / SO / BUT / ALTHOUGH)", "เชื่อม 2 ประโยคสั้นๆ ให้ฟังลื่นเป็นธรรมชาติ"),
    ("A2", "🎧", "FAST SPEECH: GONNA / WANNA / GOTTA", "จับเสียงย่อที่เจ้าของภาษาพูดเร็วจริง"),
    ("A2", "📞", "CHECKING UNDERSTANDING", "ทวนความเข้าใจเวลาคุยงานหรือนัดหมาย"),
    ("B1", "💭", "IF CLAUSES FOR REAL PLANS", "วางเงื่อนไขในชีวิตจริง (ถ้า... เดี๋ยวจะ...)"),
    ("B1", "⏳", "HAVE YOU EVER... (EXPERIENCE)", "ถามและเล่าประสบการณ์ที่เคยทำมาแล้ว"),
    ("B1", "🎯", "GIVING OPINIONS NATURALLY", "ออกความเห็นและเห็นด้วย/เห็นต่างอย่างสุภาพ"),
    ("B1", "🛠️", "PHRASAL VERBS AT WORK", "กริยาวลีใช้บ่อยในออฟฟิศ (figure out, follow up, set up)"),
    ("B1", "🛡️", "SOFTENING DIRECT STATEMENTS", "พูดติชมหรือขอแก้ปัญหาให้นุ่มนวลขึ้น"),
    ("B1", "🎬", "REACTING TO NEWS & STORIES", "คำอุทานและประโยครับมุกตอนฟังเพื่อนเล่าเรื่อง"),
]

# --- 4) หลักสูตรคลังศัพท์จำเป็นสำหรับเรียน & เกมทายคำ A1 -> B1 (core_vocab.json) ---
VOCAB_CURRICULUM = [
    ("A1", "⏰", "Time & Frequency", "ศัพท์บอกเวลาและความถี่ที่ใช้ทุกวัน"),
    ("A1", "😊", "Feelings & Moods", "ศัพท์บอกความรู้สึกและอารมณ์พื้นฐาน"),
    ("A1", "🍜", "Food & Cafe Orders", "ศัพท์สั่งอาหาร เครื่องดื่ม และรสชาติ"),
    ("A1", "🏠", "Home & Daily Routine", "ศัพท์กิจวัตรประจำวันและของใช้รอบตัว"),
    ("A1", "🚶", "Movement & Directions", "ศัพท์บอกทางและการเดินทางพื้นฐาน"),
    ("A1", "🛒", "Shopping & Money", "ศัพท์ซื้อของ ราคา ส่วนลด และการจ่ายเงิน"),
    ("A1", "👥", "People & Descriptions", "คำคุณศัพท์อธิบายลักษณะคนและสิ่งของ"),
    ("A1", "🌤️", "Weather & Plans", "ศัพท์สภาพอากาศและการนัดหมายทั่วไป"),
    ("A2", "📱", "Tech & Everyday Apps", "ศัพท์มือถือ แอป อินเทอร์เน็ต และปัญหาเทคนิค"),
    ("A2", "🏥", "Health & Wellness", "ศัพท์สุขภาพ อาการป่วย และการออกกำลังกาย"),
    ("A2", "🤝", "Customer Service Basics", "ศัพท์บริการลูกค้า การแนะนำ และแก้ปัญหา"),
    ("A2", "✈️", "Travel & Hotel", "ศัพท์ท่องเที่ยว สนามบิน และโรงแรม"),
    ("A2", "💬", "Conversation Starters", "คำที่ใช้เริ่มและต่อบทสนทนาให้ไม่เดดแอร์"),
    ("A2", "🎬", "Movies, Music & Free Time", "ศัพท์คุยเรื่องหนัง ซีรีส์ เพลง และงานอดิเรก"),
    ("A2", "📦", "Delivery & Online Orders", "ศัพท์สั่งของออนไลน์ พัสดุ และการติดตามสถานะ"),
    ("A2", "🎯", "Goals & Habits", "ศัพท์การวางเป้าหมาย นิสัย และการพัฒนาตัวเอง"),
    ("B1", "📊", "Office & Teamwork", "ศัพท์การทำงานเป็นทีม โปรเจกต์ และการประสานงาน"),
    ("B1", "🧠", "Thinking & Decisions", "ศัพท์การตัดสินใจ เปรียบเทียบ และแก้ปัญหา"),
    ("B1", "🔗", "Smooth Transitions", "คำเชื่อมระดับกลางที่ทำให้พูดดูโปรขึ้น"),
    ("B1", "📣", "Marketing & Social Media", "ศัพท์คอนเทนต์ โปรโมชัน และการสื่อสารออนไลน์"),
    ("B1", "⚖️", "Agreement & Negotiation", "ศัพท์การต่อรอง เงื่อนไข และข้อตกลง"),
    ("B1", "✨", "Expressive Adjectives", "คำขยายความให้คำพูดมีสีสันแทนคำว่า good/bad"),
]

# คำศัพท์ตั้งต้นที่มีอยู่ใน js/mode-vocab.js อยู่แล้ว (กันสร้างซ้ำ)
STARTER_VOCAB_WORDS = {
    "get", "make", "take", "have", "give",
    "need", "check", "wait", "find", "try",
    "confirm", "available", "schedule", "update", "prefer",
    "actually", "instead", "depend", "usually", "maybe",
}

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
BOT_UA = "EngQuest365Bot/2.0 (educational English app)"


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


def load_json_file(path, default_val):
    if not os.path.exists(path):
        return default_val
    try:
        with open(path, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception as err:
        print(f"[WARN] อ่านไฟล์ {os.path.basename(path)} เดิมไม่สำเร็จ: {err}")
        return default_val


def save_json_file(path, data):
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)


def fetch_image_for_query(query):
    q_clean = re.sub(r"[^a-zA-Z0-9\s-]", " ", str(query or "")).strip()
    q_clean = " ".join(q_clean.split()[:4])
    if not q_clean:
        return "", ""

    try:
        ov_url = "https://api.openverse.org/v1/images/?" + urllib.parse.urlencode(
            {"q": q_clean, "page_size": 6, "mature": "false", "aspect_ratio": "wide"}
        )
        data = json.loads(http_get_text(ov_url, timeout=8))
        for item in data.get("results") or []:
            thumb = item.get("thumbnail") or ""
            direct = item.get("url") or ""
            img_url = thumb if thumb.startswith("https://") else direct
            if not img_url.startswith("https://") or img_url.lower().endswith((".svg", ".tif", ".tiff")):
                continue
            creator = clean_text(item.get("creator") or "")
            lic = str(item.get("license") or "CC").upper()
            credit = f"Photo: {creator} ({lic})" if creator else f"Openverse ({lic})"
            return img_url, credit[:80]
    except Exception as err:
        print(f"     [IMG] Openverse skip ({q_clean}): {err}")

    try:
        wm_url = "https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode(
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
        data = json.loads(http_get_text(wm_url, timeout=8))
        for page in ((data.get("query") or {}).get("pages") or {}).values():
            infos = page.get("imageinfo") or []
            if not infos:
                continue
            info = infos[0]
            if (info.get("mime") or "") not in ("image/jpeg", "image/png", "image/webp"):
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
            url, data=payload, headers={"Content-Type": "application/json"}, method="POST"
        )
        try:
            with urllib.request.urlopen(req, timeout=60, context=SSL_CTX) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            raw_text = data["candidates"][0]["content"]["parts"][0]["text"].strip()
            raw_text = re.sub(r"^```(?:json)?\s*|\s*```$", "", raw_text, flags=re.IGNORECASE)
            parsed = json.loads(raw_text)
            if isinstance(parsed, dict):
                time.sleep(2)
                return parsed
            last_err = ValueError(f"{model_name}: response is not a JSON object")
        except urllib.error.HTTPError as e:
            body = e.read().decode("utf-8", errors="ignore")[:200]
            last_err = RuntimeError(f"{model_name} HTTP {e.code}: {body}")
        except Exception as e:
            last_err = RuntimeError(f"{model_name}: {e}")

    raise last_err or ValueError("All Gemini models failed")


def validate_arena_lesson(lesson):
    return (
        isinstance(lesson, dict)
        and isinstance(lesson.get("family"), list)
        and len(lesson["family"]) >= 3
        and isinstance(lesson.get("listenTasks"), list)
        and len(lesson["listenTasks"]) >= 2
        and isinstance(lesson.get("speakTasks"), list)
        and len(lesson["speakTasks"]) >= 2
    )


def sanitize_listen_options(lesson):
    for task in lesson.get("listenTasks") or []:
        bw = str(task.get("blankWord") or "").strip()
        opts = [str(o).strip() for o in (task.get("options") or []) if str(o).strip()]
        if bw and not any(o.lower() == bw.lower() for o in opts):
            opts.insert(0, bw)
        dedup = []
        seen = set()
        for o in opts:
            if o.lower() not in seen:
                seen.add(o.lower())
                dedup.append(o)
        random.shuffle(dedup)
        task["options"] = dedup[:4]


def fetch_rss_articles(max_items=3):
    articles = []
    seen_titles = set()
    for source_name, feed_url in RSS_FEEDS:
        if len(articles) >= max_items:
            break
        try:
            xml_text = http_get_text(feed_url, timeout=12)
            root = ET.fromstring(xml_text)
            for item in root.findall(".//item"):
                title = clean_text(item.findtext("title"))
                desc = clean_text(item.findtext("description"))
                link = clean_text(item.findtext("link"))
                if not title or len(title.split()) < 4 or title.lower() in seen_titles:
                    continue
                if len(desc.split()) < 8:
                    continue
                seen_titles.add(title.lower())
                articles.append({"source": source_name, "title": title, "description": desc, "link": link})
                break
        except Exception as err:
            print(f"[WARN] ดึง RSS จาก {source_name} ไม่สำเร็จ: {err}")
    return articles


def translate_en_to_th(text):
    text = (text or "").strip()
    if not text:
        return ""
    try:
        url = f"https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=th&dt=t&q={urllib.parse.quote(text[:450])}"
        data = json.loads(http_get_text(url, timeout=8))
        out = "".join([seg[0] for seg in (data[0] or []) if seg and seg[0]]).strip()
        if out and out.lower() != text.lower() and not re.fullmatch(r"[\d\s\-+()]+", out):
            return out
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
        ipa = entry.get("phonetic") or next((p.get("text") for p in (entry.get("phonetics") or []) if p.get("text")), "")
        pos, definition, example = "word", "", ""
        for m in entry.get("meanings") or []:
            cur_pos = m.get("partOfSpeech") or "word"
            for d in m.get("definitions") or []:
                if not definition and d.get("definition"):
                    pos, definition = cur_pos, d["definition"]
                if not example and d.get("example") and 5 <= len(d["example"].split()) <= 15:
                    example = d["example"]
            if definition and example:
                break
        pos_short = {"noun": "n.", "verb": "v.", "adjective": "adj.", "adverb": "adv."}.get(pos.lower(), pos[:4] + ".")
        return {"word": word, "pos": pos_short, "ipa": ipa or f"/{word}/", "definition": definition, "example": example}
    except Exception:
        return None


def extract_candidate_words(text):
    seen, result = set(), []
    for tok in re.findall(r"\b[a-zA-Z]{5,14}\b", text):
        w = tok.lower()
        if w not in STOPWORDS and w not in seen:
            seen.add(w)
            result.append(w)
    return result


def split_sentences(text):
    clean_parts = []
    for p in re.split(r"(?<=[.!?])\s+", text.strip()):
        p = p.strip()
        if 5 <= len(p.split()) <= 22:
            if p[-1] not in ".!?":
                p += "."
            clean_parts.append(p)
    return clean_parts


# ==============================================================================
# MODULE 1: DAILY NEWS (daily.json)
# ==============================================================================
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
  "imageQuery": "2-3 simple English nouns for a clean photo",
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
    if not validate_arena_lesson(lesson):
        raise ValueError("News JSON schema incomplete")
    lesson["id"] = f"daily-{date_str}-{idx}"
    lesson["category"] = "daily"
    lesson["categoryLabel"] = "ข่าวรายวัน"
    lesson["isDaily"] = True
    lesson["addedDate"] = date_str
    sanitize_listen_options(lesson)
    img_url, img_credit = fetch_image_for_query(lesson.get("imageQuery") or lesson.get("topic"))
    lesson["imageUrl"] = img_url
    lesson["imageCredit"] = img_credit
    return lesson


def build_news_lesson_free_fallback(article, date_str, idx):
    combined = f"{article['title']}. {article['description']}"
    candidates = extract_candidate_words(combined)
    family, used_words = [], set()
    for w in candidates:
        if len(family) >= 4:
            break
        info = lookup_dictionary(w)
        if not info or not info.get("definition"):
            continue
        used_words.add(w)
        ex_en = info["example"] or article["description"]
        family.append({
            "word": w, "pos": info["pos"], "ipa": info["ipa"], "thaiRead": "",
            "meaning": translate_en_to_th(w) or info["definition"],
            "example": ex_en, "exampleTh": translate_en_to_th(ex_en) or "",
            "tip": f"คำศัพท์จากข่าว {article['source']} วันนี้ แตะฟังเสียงแล้วพูดตามครับ",
        })
    for w in candidates:
        if len(family) >= 4:
            break
        if w in used_words:
            continue
        used_words.add(w)
        family.append({
            "word": w, "pos": "word", "ipa": f"/{w}/", "thaiRead": "",
            "meaning": translate_en_to_th(w) or "คำศัพท์สำคัญในข่าว",
            "example": article["title"], "exampleTh": translate_en_to_th(article["title"]) or "",
            "tip": "คำศัพท์จากพาดหัวข่าวประจำวัน",
        })
    word_pool = [f["word"] for f in family]
    while len(word_pool) < 4:
        word_pool.append(["report", "change", "global", "update"][len(word_pool)])
    source_sentences = split_sentences(combined)
    listen_tasks = []
    for f in family[:3]:
        sent = next((s for s in [f["example"]] + source_sentences if s and re.search(rf"\b{re.escape(f['word'])}\b", s, re.I)), None)
        if not sent or any(t["sentence"] == sent for t in listen_tasks):
            sent = f"Today's report talks about {f['word']} in the news."
        opts = list(word_pool[:4])
        random.shuffle(opts)
        listen_tasks.append({"sentence": sent, "blankWord": f["word"], "thai": translate_en_to_th(sent) or f["exampleTh"], "options": opts})
    speak_tasks = []
    for s in ([article["title"].rstrip(".!?") + "."] + source_sentences)[:3]:
        words = s.split()
        if len(words) > 15:
            s = " ".join(words[:12]).rstrip(",;:-") + "."
        speak_tasks.append({"sentence": s, "thai": translate_en_to_th(s) or "", "pronounceTip": "กดฟังเสียงช้า 0.7x แล้วเน้นออกเสียงท้ายคำให้ชัดครับ"})
    title_th = translate_en_to_th(article["title"]) or article["title"]
    main_kw = family[0]["word"].upper() if family else f"NEWS #{idx}"
    img_url, img_credit = fetch_image_for_query(main_kw)
    return {
        "id": f"daily-{date_str}-{idx}", "category": "daily", "categoryLabel": "ข่าวรายวัน", "isDaily": True,
        "source": article["source"], "sourceUrl": article["link"], "publishedDate": date_str, "addedDate": date_str,
        "level": "B1", "topic": article["title"], "topicTh": title_th, "root": main_kw, "icon": "📰",
        "imageUrl": img_url, "imageCredit": img_credit, "rootMeaning": title_th,
        "newsSummary": f"{article['title'].rstrip('.!?')}. {article['description']}",
        "newsSummaryTh": title_th, "rootTip": f"ข่าวประจำวันจาก {article['source']}",
        "family": family, "listenTasks": listen_tasks, "speakTasks": speak_tasks,
    }


def update_daily_news(now_th, date_str, api_key):
    print(f"[INFO] 1) อัปเดตข่าวประจำวัน (daily.json) วันที่ {date_str} ...")
    articles = fetch_rss_articles(max_items=3)
    if not articles:
        print("[WARN] ดึง RSS ไม่สำเร็จ (คง daily.json เดิมไว้)")
        return
    lessons, used_gemini = [], False
    for idx, art in enumerate(articles, start=1):
        print(f"  -> ข่าวที่ {idx}: [{art['source']}] {art['title'][:55]}...")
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
    save_json_file(DAILY_OUTPUT_PATH, {
        "updatedAt": date_str, "updatedAtIso": now_th.isoformat(timespec="seconds"),
        "generator": "rss-gemini" if used_gemini else "rss-free", "lessons": lessons,
    })
    print(f"[DONE] บันทึก daily.json ({len(lessons)} ด่านข่าว)")


# ==============================================================================
# MODULE 2: LIFE & WORK + MOVIES & SONGS (packs.json)
# ==============================================================================
def build_pack_lesson_with_gemini(category, theme, existing_titles, date_str, seq):
    avoid_list = ", ".join(existing_titles[-25:]) if existing_titles else "none"
    if category == "life":
        cat_label, default_icon, source_label = "ชีวิตประจำวัน & งาน", "💬", "Real-Life & Work"
        role_note = (
            "Create a practical everyday communication or general workplace English lesson "
            f"for Thai learners (A2-B1) on: {theme}. Use natural, high-frequency spoken phrases."
        )
    else:
        cat_label, default_icon, source_label = "หนัง & เพลง", "🎬", "Movies & Songs"
        role_note = (
            "Create a fun English lesson inspired by famous natural expressions, idioms, or short lines "
            f"commonly heard in movies, series, or popular songs on: {theme}. "
            "Use short educational expressions (never reproduce full copyrighted lyrics). "
            "In Thai, explain which movie/series/song vibe or real-life moment people use this phrase."
        )

    prompt = f"""You are a friendly English coach for Thai learners (A2-B1 level).
{role_note}
Avoid repeating these already-covered topics: [{avoid_list}].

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
  "root": "SHORT KEY PHRASE IN UPPERCASE (2-4 words max)",
  "icon": "{default_icon}",
  "imageQuery": "2-3 concrete English nouns for a real photo scene",
  "rootMeaning": "คำแปลหัวข้อหรือประโยคหลักเป็นไทยสั้นๆ",
  "newsSummary": "A short natural 2-3 sentence mini-dialogue or movie/song context in English.",
  "newsSummaryTh": "คำแปลบทสนทนาหรือบริบทเป็นภาษาไทย พร้อมบอกสถานการณ์ที่ใช้จริง",
  "rootTip": "ทริคจำหรือมารยาทการใช้ประโยคชุดนี้สำหรับคนไทย 1-2 ประโยค",
  "family": [
    {{
      "word": "key word or short phrase",
      "pos": "phrase/v./n./adj.",
      "ipa": "/.../",
      "thaiRead": "คำอ่านไทยใส่ *ครอบพยางค์เน้นหนัก*",
      "meaning": "ความหมายภาษาไทยที่เข้าใจง่าย",
      "example": "A natural spoken English sentence (6-12 words).",
      "exampleTh": "คำแปลประโยคตัวอย่างเป็นไทย",
      "tip": "ทริคการออกเสียงหรือจุดที่คนไทยมักใช้ผิดสั้นๆ"
    }}
  ],
  "listenTasks": [
    {{
      "sentence": "Natural English sentence containing blankWord verbatim (6-13 words).",
      "blankWord": "exact word or short phrase from sentence",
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
- "family" MUST have exactly 4 items.
- "listenTasks" MUST have exactly 3 items; "blankWord" MUST appear verbatim in "sentence" and inside "options".
- "speakTasks" MUST have exactly 3 short natural sentences.
"""
    lesson = call_gemini_json(prompt)
    if not validate_arena_lesson(lesson):
        raise ValueError(f"{category} schema incomplete")
    lesson["id"] = f"{category}-{date_str}-{seq}"
    lesson["category"] = category
    lesson["categoryLabel"] = cat_label
    lesson["isDaily"] = False
    lesson["addedDate"] = date_str
    lesson["icon"] = lesson.get("icon") or default_icon
    lesson["source"] = lesson.get("source") or source_label
    sanitize_listen_options(lesson)
    img_url, img_credit = fetch_image_for_query(lesson.get("imageQuery") or theme)
    lesson["imageUrl"] = img_url
    lesson["imageCredit"] = img_credit
    return lesson


def update_growing_packs(now_th, date_str, api_key):
    existing_doc = load_json_file(PACKS_OUTPUT_PATH, {"lessons": []})
    existing = existing_doc.get("lessons") if isinstance(existing_doc, dict) else []
    if not isinstance(existing, list):
        existing = []

    if not api_key:
        print("[WARN] ไม่มี GEMINI_API_KEY ข้าม packs.json")
        return

    print(f"[INFO] 2) อัปเดตด่านชีวิต & งาน / หนัง & เพลง (packs.json เดิม {len(existing)} ด่าน) ...")
    existing_titles = [f"{l.get('root', '')} - {l.get('topic', '')}" for l in existing]
    new_items = []

    for cat, pool in [("life", LIFE_WORK_THEMES), ("media", MOVIE_SONG_THEMES)]:
        cat_existing = [l for l in existing if l.get("category") == cat]
        today_count = sum(1 for l in cat_existing if l.get("addedDate") == date_str)
        target_today = 2 if len(cat_existing) == 0 else 1
        needed = max(0, target_today - today_count)
        if needed == 0:
            print(f"  -> หมวด {cat}: วันนี้สร้างครบแล้ว ({today_count} ด่าน)")
            continue
        for seq_off, theme in enumerate(random.sample(pool, k=min(needed, len(pool))), start=1):
            seq = today_count + seq_off
            print(f"  -> สร้างด่านหมวด {cat} #{seq}: {theme[:52]}...")
            try:
                lesson = build_pack_lesson_with_gemini(cat, theme, existing_titles, date_str, seq)
                new_items.append(lesson)
                existing_titles.append(f"{lesson.get('root', '')} - {lesson.get('topic', '')}")
            except Exception as err:
                print(f"     [WARN] ข้ามหมวด {cat}: {err}")

    combined = new_items + existing
    trimmed, counts = [], {}
    for item in combined:
        cat = item.get("category") or "life"
        counts[cat] = counts.get(cat, 0) + 1
        if counts[cat] <= MAX_PACK_PER_CATEGORY:
            trimmed.append(item)

    save_json_file(PACKS_OUTPUT_PATH, {
        "updatedAt": date_str, "updatedAtIso": now_th.isoformat(timespec="seconds"),
        "totalCount": len(trimmed), "lessons": trimmed,
    })
    print(f"[DONE] บันทึก packs.json (เพิ่มวันนี้ +{len(new_items)} / รวม {len(trimmed)} ด่าน)")


# ==============================================================================
# MODULE 3: GROWING FOUNDATIONS (foundations.json)
# ==============================================================================
def make_first_letter_hint(sentence):
    tokens = []
    for tok in str(sentence or "").split():
        m = re.match(r"^([A-Za-z])([A-Za-z']*)([^A-Za-z']*)$", tok)
        if m:
            tokens.append(m.group(1) + ("_" * len(m.group(2))) + m.group(3))
        else:
            tokens.append(tok)
    return " ".join(tokens)


def build_foundation_with_gemini(level, icon, title, title_th, step_num, existing_titles, date_str, seq):
    avoid_list = ", ".join(existing_titles[-20:]) if existing_titles else "none"
    prompt = f"""You are a practical English teacher for Thai beginners/intermediate learners.
Create ONE Foundation lesson for Thai learners to overcome freezing when speaking and missing connected speech.
Target Level: {level}
Topic Title: {title} ({title_th})
Avoid repeating these exact existing lessons: [{avoid_list}].

Return ONLY valid JSON (no markdown) matching this exact schema:
{{
  "id": "fd-{date_str}-{seq}",
  "step": {step_num},
  "level": "{level}",
  "icon": "{icon}",
  "addedDate": "{date_str}",
  "title": "{title}",
  "titleTh": "{title_th}",
  "formula": "Short 1-line Thai+English shortcut formula easy to remember",
  "wrongEx": "Common mistake Thai learners accidentally say in English",
  "rightEx": "Natural correct English sentence native speakers actually use",
  "ruleTip": "1-2 short friendly Thai sentences explaining why without heavy grammar jargon",
  "blindTasks": [
    {{
      "sentence": "Short natural spoken English sentence (5-10 words) using this pattern.",
      "thai": "คำแปลภาษาไทยที่ถูกต้องตรงความหมาย",
      "options": ["คำแปลภาษาไทยที่ถูกต้องตรงความหมาย", "คำแปลไทยตัวลวง 2", "คำแปลไทยตัวลวง 3", "คำแปลไทยตัวลวง 4"],
      "note": "อธิบายจุดเชื่อมเสียงหรือจุดสังเกตที่ทำให้คนไทยมักฟังไม่ทันเป็นภาษาไทยสั้นๆ"
    }}
  ],
  "recallTasks": [
    {{
      "thai": "โจทย์ภาษาไทยสั้นๆ ที่ผู้เรียนต้องลองนึกพูดเป็นภาษาอังกฤษเอง",
      "sentence": "Short natural English target answer (4-9 words).",
      "structureHint": "[หัวประโยค] + [___]",
      "firstLetterHint": "H__ a____ t___?",
      "tip": "ทริคออกเสียงหรือจุดเน้นสั้นๆ สำหรับคนไทย"
    }}
  ]
}}
Rules:
- "blindTasks" MUST have exactly 3 items; "thai" MUST match one of the 4 "options" verbatim.
- "recallTasks" MUST have exactly 3 short practical everyday sentences (no contractions that break speech-to-text, prefer clean words like "I am" or simple phrases).
"""
    item = call_gemini_json(prompt)
    blind = item.get("blindTasks")
    recall = item.get("recallTasks")
    if not isinstance(blind, list) or len(blind) < 2 or not isinstance(recall, list) or len(recall) < 2:
        raise ValueError("Foundation schema incomplete")

    for bt in blind:
        thai = str(bt.get("thai") or "").strip()
        opts = [str(o).strip() for o in (bt.get("options") or []) if str(o).strip()]
        if thai and thai not in opts:
            opts.insert(0, thai)
        dedup = list(dict.fromkeys(opts))
        random.shuffle(dedup)
        bt["thai"] = thai
        bt["options"] = dedup[:4]

    for rt in recall:
        sent = str(rt.get("sentence") or "").strip()
        if not rt.get("firstLetterHint"):
            rt["firstLetterHint"] = make_first_letter_hint(sent)

    item["id"] = f"fd-{date_str}-{seq}"
    item["step"] = step_num
    item["level"] = level
    item["icon"] = item.get("icon") or icon
    item["addedDate"] = date_str
    return item


def update_growing_foundations(now_th, date_str, api_key):
    doc = load_json_file(FOUNDATIONS_OUTPUT_PATH, {"lessons": []})
    existing = doc.get("lessons") if isinstance(doc, dict) else []
    if not isinstance(existing, list):
        existing = []

    if not api_key:
        print("[WARN] ไม่มี GEMINI_API_KEY ข้าม foundations.json")
        if not os.path.exists(FOUNDATIONS_OUTPUT_PATH):
            save_json_file(FOUNDATIONS_OUTPUT_PATH, {"updatedAt": date_str, "totalCount": len(existing), "lessons": existing})
        return

    if len(existing) >= MAX_FOUNDATIONS:
        print(f"[INFO] 3) foundations.json ครบ {MAX_FOUNDATIONS} บทแล้ว")
        return

    today_count = sum(1 for l in existing if l.get("addedDate") == date_str)
    target_today = 2 if len(existing) == 0 else 1
    needed = max(0, target_today - today_count)
    if needed == 0:
        print(f"[INFO] 3) foundations.json: วันนี้สร้างครบแล้ว ({today_count} บท)")
        return

    print(f"[INFO] 3) กำลังสร้างบทปูพื้นฐานเพิ่มลง foundations.json (เดิม {len(existing)} บท) ...")
    covered_titles = {str(l.get("title") or "").upper() for l in existing}
    existing_titles = [str(l.get("title") or "") for l in existing]

    new_items = []
    for seq_off in range(1, needed + 1):
        # เลือกบทถัดไปตามลำดับหลักสูตร A1 -> A2 -> B1 ที่ยังไม่ได้สร้าง
        next_topic = next((t for t in FOUNDATION_CURRICULUM if t[2].upper() not in covered_titles), None)
        if next_topic:
            level, icon, title, title_th = next_topic
        else:
            # หากครบหลักสูตรตั้งต้นแล้ว ให้วนสร้างบทประยุกต์ระดับ A2-B1 เพิ่ม
            level = random.choice(["A2", "B1"])
            icon = "🧱"
            title = f"PRACTICAL SPEAKING PATTERN #{len(existing) + len(new_items) + 5}"
            title_th = "โครงสร้างประโยคพูดโต้ตอบที่ใช้บ่อยในชีวิตจริง"

        step_num = 4 + len(existing) + len(new_items) + 1
        seq = today_count + seq_off
        print(f"  -> สร้างบทปูพื้นฐาน Step {step_num} [{level}]: {title}...")
        try:
            item = build_foundation_with_gemini(level, icon, title, title_th, step_num, existing_titles, date_str, seq)
            new_items.append(item)
            covered_titles.add(title.upper())
            existing_titles.append(item.get("title") or title)
        except Exception as err:
            print(f"     [WARN] สร้างบทปูพื้นฐานไม่สำเร็จ: {err}")

    all_lessons = existing + new_items
    save_json_file(FOUNDATIONS_OUTPUT_PATH, {
        "updatedAt": date_str,
        "updatedAtIso": now_th.isoformat(timespec="seconds"),
        "totalCount": len(all_lessons),
        "lessons": all_lessons,
    })
    print(f"[DONE] บันทึก foundations.json (เพิ่มวันนี้ +{len(new_items)} / รวม {len(all_lessons)} บท)")


# ==============================================================================
# MODULE 4: GROWING CORE VOCABULARY & GAME POOL (core_vocab.json)
# ==============================================================================
def build_vocab_set_with_gemini(level, icon, title, title_th, avoid_words, date_str, seq):
    avoid_sample = ", ".join(sorted(list(avoid_words))[-80:]) if avoid_words else "none"
    prompt = f"""You are an English vocabulary coach for Thai learners.
Create ONE high-frequency vocabulary set of EXACTLY 5 practical single English words for both learning and fast word-guessing games.
Level: {level}
Theme: {title} ({title_th})
NEVER reuse any of these already-included words: [{avoid_sample}].

Return ONLY valid JSON (no markdown) matching this exact schema:
{{
  "id": "vc-{date_str}-{seq}",
  "level": "{level}",
  "icon": "{icon}",
  "addedDate": "{date_str}",
  "title": "{title}",
  "titleTh": "{title_th}",
  "words": [
    {{
      "word": "singleword",
      "pos": "v./n./adj./adv.",
      "ipa": "/.../",
      "thaiRead": "คำอ่านไทยใส่ *ครอบพยางค์เน้นหนัก*",
      "meaning": "ความหมายภาษาไทยสั้นกระชับ ชัดเจน และไม่ซ้ำกับคำอื่นในชุด",
      "chunk": "2-3 word natural phrase using this word",
      "chunkTh": "คำแปลก้อนวลีภาษาไทย",
      "example": "Short natural spoken English sentence using this exact word (5-10 words).",
      "exampleTh": "คำแปลประโยคตัวอย่างเป็นไทย",
      "blankSent": "Same example sentence with the target word replaced by ____.",
      "tip": "ทริคจำหรือการออกเสียงสำหรับคนไทย 1 ประโยคสั้นๆ"
    }}
  ]
}}
Rules:
- "words" MUST have EXACTLY 5 useful, everyday SINGLE words (no spaces, no hyphens, lowercase).
- Each word MUST appear verbatim inside its "example", and "blankSent" MUST contain "____".
- Each "meaning" MUST be short (for quick quiz game buttons) and clearly distinct from the other 4 words.
"""
    vset = call_gemini_json(prompt)
    raw_words = vset.get("words")
    if not isinstance(raw_words, list) or len(raw_words) < 4:
        raise ValueError("Vocab set schema incomplete")

    cleaned_words = []
    seen_in_set = set()
    for w in raw_words:
        word_str = re.sub(r"[^a-zA-Z']", "", str(w.get("word") or "").strip().split()[0]).lower()
        if not word_str or len(word_str) < 2 or word_str in avoid_words or word_str in seen_in_set:
            continue
        seen_in_set.add(word_str)
        example = str(w.get("example") or "").strip()
        blank_sent = str(w.get("blankSent") or "").strip()
        if "____" not in blank_sent and example:
            blank_sent = re.sub(rf"\b{re.escape(word_str)}\b", "____", example, count=1, flags=re.IGNORECASE)
            if "____" not in blank_sent:
                blank_sent = f"Use the word ____ in context."
        cleaned_words.append({
            "word": word_str,
            "pos": str(w.get("pos") or "word").strip(),
            "ipa": str(w.get("ipa") or f"/{word_str}/").strip(),
            "thaiRead": str(w.get("thaiRead") or "").strip(),
            "meaning": str(w.get("meaning") or "").strip() or word_str,
            "chunk": str(w.get("chunk") or word_str).strip(),
            "chunkTh": str(w.get("chunkTh") or "").strip(),
            "example": example or f"I use {word_str} every day.",
            "exampleTh": str(w.get("exampleTh") or "").strip(),
            "blankSent": blank_sent,
            "tip": str(w.get("tip") or "").strip(),
        })
        if len(cleaned_words) >= 5:
            break

    if len(cleaned_words) < 3:
        raise ValueError("Too few valid unique words in set")

    return {
        "id": f"vc-{date_str}-{seq}",
        "level": level,
        "icon": vset.get("icon") or icon,
        "addedDate": date_str,
        "title": str(vset.get("title") or title).strip(),
        "titleTh": str(vset.get("titleTh") or title_th).strip(),
        "words": cleaned_words,
    }


def update_growing_vocab(now_th, date_str, api_key):
    doc = load_json_file(VOCAB_OUTPUT_PATH, {"sets": []})
    existing_sets = doc.get("sets") if isinstance(doc, dict) else []
    if not isinstance(existing_sets, list):
        existing_sets = []

    if not api_key:
        print("[WARN] ไม่มี GEMINI_API_KEY ข้าม core_vocab.json")
        if not os.path.exists(VOCAB_OUTPUT_PATH):
            save_json_file(VOCAB_OUTPUT_PATH, {"updatedAt": date_str, "totalSets": 0, "totalWords": 0, "sets": []})
        return

    if len(existing_sets) >= MAX_VOCAB_SETS:
        print(f"[INFO] 4) core_vocab.json ครบ {MAX_VOCAB_SETS} ชุดแล้ว")
        return

    today_count = sum(1 for s in existing_sets if s.get("addedDate") == date_str)
    target_today = 2 if len(existing_sets) == 0 else 1
    needed = max(0, target_today - today_count)
    if needed == 0:
        print(f"[INFO] 4) core_vocab.json: วันนี้สร้างครบแล้ว ({today_count} ชุด)")
        return

    avoid_words = set(STARTER_VOCAB_WORDS)
    covered_titles = set()
    for s in existing_sets:
        covered_titles.add(str(s.get("title") or "").upper())
        for w in s.get("words") or []:
            avoid_words.add(str(w.get("word") or "").lower())

    print(f"[INFO] 4) กำลังเพิ่มชุดศัพท์จำเป็นลง core_vocab.json (เดิม {len(existing_sets)} ชุด / {len(avoid_words)} คำ) ...")
    new_sets = []
    for seq_off in range(1, needed + 1):
        next_topic = next((t for t in VOCAB_CURRICULUM if t[2].upper() not in covered_titles), None)
        if next_topic:
            level, icon, title, title_th = next_topic
        else:
            level = random.choice(["A1", "A2", "B1"])
            icon = "🗂️"
            set_no = len(existing_sets) + len(new_sets) + 5
            title = f"Essential Daily Words #{set_no}"
            title_th = f"คลังศัพท์จำเป็นใช้บ่อยชุดที่ {set_no}"

        seq = today_count + seq_off
        print(f"  -> สร้างชุดศัพท์ [{level}] {title} (5 คำ)...")
        try:
            vset = build_vocab_set_with_gemini(level, icon, title, title_th, avoid_words, date_str, seq)
            new_sets.append(vset)
            covered_titles.add(vset["title"].upper())
            for w in vset["words"]:
                avoid_words.add(w["word"].lower())
        except Exception as err:
            print(f"     [WARN] สร้างชุดศัพท์ไม่สำเร็จ: {err}")

    all_sets = existing_sets + new_sets
    total_words = sum(len(s.get("words") or []) for s in all_sets)
    save_json_file(VOCAB_OUTPUT_PATH, {
        "updatedAt": date_str,
        "updatedAtIso": now_th.isoformat(timespec="seconds"),
        "totalSets": len(all_sets),
        "totalWords": total_words,
        "sets": all_sets,
    })
    print(f"[DONE] บันทึก core_vocab.json (เพิ่มวันนี้ +{len(new_sets)} ชุด / สะสม {total_words} คำใหม่)")


def main():
    now_th = datetime.now(THAI_TZ)
    date_str = now_th.strftime("%Y-%m-%d")
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()

    update_daily_news(now_th, date_str, api_key)
    update_growing_packs(now_th, date_str, api_key)
    update_growing_foundations(now_th, date_str, api_key)
    update_growing_vocab(now_th, date_str, api_key)


if __name__ == "__main__":
    main()
