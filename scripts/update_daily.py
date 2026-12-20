import html
import json
import os
import re
import ssl
import sys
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
OUTPUT_PATH = os.path.join(BASE_DIR, "daily.json")

RSS_FEEDS = [
    ("BBC World", "https://feeds.bbci.co.uk/news/world/rss.xml"),
    ("BBC Tech", "https://feeds.bbci.co.uk/news/technology/rss.xml"),
    ("NPR News", "https://feeds.npr.org/1001/rss.xml"),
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


def http_get_text(url, timeout=10):
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": "Mozilla/5.0 (compatible; EngQuest365Bot/1.0)",
            "Accept": "application/rss+xml, application/xml, application/json, text/xml, */*",
        },
    )
    with urllib.request.urlopen(req, timeout=timeout, context=SSL_CTX) as resp:
        return resp.read().decode("utf-8", errors="ignore")


def clean_text(raw):
    text = html.unescape(raw or "")
    text = re.sub(r"<[^>]+>", " ", text)
    text = re.sub(r"\s+", " ", text).strip()
    return text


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
                # เลือกข่าวที่มีคำอธิบายภาษาอังกฤษอ่านรู้เรื่อง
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
                break  # ดึงแหล่งละ 1 ข่าวเพื่อให้หัวข้อหลากหลาย
        except Exception as err:
            print(f"[WARN] ดึง RSS จาก {source_name} ไม่สำเร็จ: {err}")

    return articles


def translate_en_to_th(text):
    text = (text or "").strip()
    if not text:
        return ""
    # ใช้ Google Translate ฟรีก่อน (แม่นและไม่มีคำแปลขยะ)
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
    # สำรอง: MyMemory พร้อมกรองข้อความที่เป็นตัวเลข/เบอร์โทรออก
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


def build_lesson_with_gemini(article, date_str, idx, api_key):
    prompt = f"""You are an English teacher for Thai learners (A2-B1 level).
Convert this news snippet into ONE valid JSON object for an interactive English game.
News Source: {article['source']}
Headline: {article['title']}
Summary: {article['description']}

Return ONLY JSON (no markdown) matching this exact schema:
{{
  "id": "daily-{date_str}-{idx}",
  "isDaily": true,
  "source": "{article['source']}",
  "sourceUrl": "{article['link']}",
  "publishedDate": "{date_str}",
  "level": "B1",
  "topic": "Short English topic (3-5 words)",
  "topicTh": "สรุปหัวข้อข่าวภาษาไทยสั้นๆ",
  "root": "ONE MAIN KEYWORD IN UPPERCASE",
  "icon": "📰",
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
- "listenTasks" MUST have exactly 3 items, each "blankWord" MUST appear verbatim in "sentence" and be included in the 4 "options".
- "speakTasks" MUST have exactly 3 short, easy-to-speak sentences.
"""
    models_to_try = ["gemini-3.8-flash", "gemini-3.5-flash-lite", "gemini-3.6-flash"]
    payload = json.dumps(
        {
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {
                "responseMimeType": "application/json",
            },
        }
    ).encode("utf-8")

    last_err = None
    for model_name in models_to_try:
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
            lesson = json.loads(raw_text)
            if (
                isinstance(lesson.get("family"), list)
                and len(lesson["family"]) >= 3
                and isinstance(lesson.get("listenTasks"), list)
                and len(lesson["listenTasks"]) >= 2
                and isinstance(lesson.get("speakTasks"), list)
                and len(lesson["speakTasks"]) >= 2
            ):
                return lesson
            last_err = ValueError(f"{model_name}: JSON schema incomplete")
        except urllib.error.HTTPError as e:
            body = e.read().decode("utf-8", errors="ignore")[:200]
            last_err = RuntimeError(f"{model_name} HTTP {e.code}: {body}")
        except Exception as e:
            last_err = RuntimeError(f"{model_name}: {e}")

    raise last_err or ValueError("All Gemini models failed")



def build_lesson_free_fallback(article, date_str, idx):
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

    # เติมคำให้ครบ 4 คำหาก Dictionary หาได้น้อยกว่า 4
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

    # สร้างโจทย์ฟังเติมคำ 3 ข้อ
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

    # สร้างโจทย์ฝึกพูด 3 ประโยค (ตัดให้สั้นพูดง่าย)
    speak_candidates = []
    title_clean = article["title"].rstrip(".!?") + "."
    speak_candidates.append(title_clean)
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

    return {
        "id": f"daily-{date_str}-{idx}",
        "isDaily": True,
        "source": article["source"],
        "sourceUrl": article["link"],
        "publishedDate": date_str,
        "level": "B1",
        "topic": article["title"],
        "topicTh": title_th,
        "root": main_keyword,
        "icon": "📰",
        "rootMeaning": title_th,
        "newsSummary": f"{title_clean} {article['description']}",
        "newsSummaryTh": f"{title_th} — {desc_th}".strip(" —"),
        "rootTip": f"ข่าวอัปเดตประจำวันจาก {article['source']} ฝึกอ่านสรุปข่าวสั้นๆ แล้วกดฟังศัพท์สำคัญด้านล่างครับ",
        "family": family,
        "listenTasks": listen_tasks,
        "speakTasks": speak_tasks,
    }


def main():
    now_th = datetime.now(THAI_TZ)
    date_str = now_th.strftime("%Y-%m-%d")
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()

    print(f"[INFO] กำลังดึงข่าวภาษาอังกฤษประจำวันที่ {date_str} ...")
    articles = fetch_rss_articles(max_items=3)
    if not articles:
        print("[ERROR] ดึงข่าวไม่สำเร็จ (คงไฟล์ daily.json เดิมไว้)")
        sys.exit(0)

    lessons = []
    used_gemini = False

    for idx, art in enumerate(articles, start=1):
        print(f"  -> สร้างด่านที่ {idx}: [{art['source']}] {art['title'][:60]}...")
        lesson = None
        if api_key:
            try:
                lesson = build_lesson_with_gemini(art, date_str, idx, api_key)
                used_gemini = True
            except Exception as err:
                print(f"     [WARN] Gemini fallback -> ใช้โหมดฟรีมาตรฐาน ({err})")

        if not lesson:
            lesson = build_lesson_free_fallback(art, date_str, idx)
        lessons.append(lesson)

    output = {
        "updatedAt": date_str,
        "updatedAtIso": now_th.isoformat(timespec="seconds"),
        "generator": "rss-gemini" if used_gemini else "rss-free",
        "lessons": lessons,
    }

    with open(OUTPUT_PATH, "w", encoding="utf-8") as f:
        json.dump(output, f, ensure_ascii=False, indent=2)

    print(f"[DONE] บันทึก {len(lessons)} ด่านข่าวประจำวันลงไฟล์ daily.json เรียบร้อยแล้ว!")


if __name__ == "__main__":
    main()
