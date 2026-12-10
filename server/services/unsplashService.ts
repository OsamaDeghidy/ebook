import fs from "fs";
import path from "path";

export interface UnsplashPhotoResult {
  id: string;
  url: string;
  thumbUrl: string;
  alt: string;
  photographer: string;
  photographerUrl: string;
}

const ARABIC_CURRICULUM_KEYWORD_MAP: Record<string, string> = {
  "كيمياء": "chemistry laboratory",
  "الذرة": "atom structure science",
  "ذرة": "atom science",
  "فيزياء": "physics electricity optics",
  "علوم": "science laboratory experiment",
  "أحياء": "biology nature cell",
  "خلية": "biology microscopic cell",
  "رياضيات": "mathematics calculus geometry",
  "جبر": "algebra mathematics",
  "هندسة": "geometry architecture",
  "حاسب": "computer programming coding",
  "كمبيوتر": "computer technology coding",
  "برمجة": "software code computer",
  "تكنولوجيا": "technology digital modern",
  "شبكات": "computer network cyber",
  "أمن سيبراني": "cybersecurity digital security",
  "بيانات": "big data technology analytics",
  "ذكاء اصطناعي": "artificial intelligence robot",
  "تاريخ": "history ancient egypt pyramid",
  "جغرافيا": "geography planet earth map",
  "دراسات": "egypt map geography history",
  "لغة عربية": "arabic calligraphy books",
  "نحو": "books reading literature",
  "قراءة": "books reading student library",
  "استماع": "headphones listening audio education",
  "بيئة": "environment nature green eco",
  "مناخ": "climate weather atmosphere",
  "تغير مناخي": "climate change planet weather",
  "فضاء": "space universe solar system stars",
  "طاقة": "renewable energy solar wind",
  "كهرباء": "electricity lightning power"
};

const queryCache = new Map<string, UnsplashPhotoResult[]>();

/**
 * Translates or maps Arabic educational topics into clean English keywords for Unsplash API.
 * Unsplash strictly requires English queries.
 */
export async function translateTopicToEnglishKeywords(
  topicArabic: string,
  aiClient?: any
): Promise<string> {
  if (!topicArabic || !topicArabic.trim()) return "education learning";
  const clean = topicArabic.trim().toLowerCase();

  // 1. Direct dictionary lookup
  for (const [arWord, enQuery] of Object.entries(ARABIC_CURRICULUM_KEYWORD_MAP)) {
    if (clean.includes(arWord)) {
      return enQuery;
    }
  }

  // 2. If it already contains English characters, extract them
  const englishMatches = clean.match(/[a-zA-Z]{3,}/g);
  if (englishMatches && englishMatches.length > 0) {
    return englishMatches.join(" ");
  }

  // 3. Fast fallback translation via AI if client provided
  if (aiClient) {
    try {
      const prompt = `Convert this Arabic educational topic into 2 to 3 concise English search keywords for finding stock photos on Unsplash.
Output ONLY the keywords separated by spaces (e.g. "smart climate technology"), no quotes, no explanations.
Arabic topic: "${topicArabic}"`;

      const res = await aiClient.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt
      });
      const enText = (res.text || "").trim().replace(/[^a-zA-Z0-9\s-]/g, "").slice(0, 50);
      if (enText && enText.length > 2) {
        return enText;
      }
    } catch {
      // Non-blocking fallback
    }
  }

  return "education classroom";
}

/**
 * Searches Unsplash for high-quality stock photography matching educational topics.
 */
export async function searchUnsplashPhotos(
  query: string,
  options?: {
    count?: number;
    orientation?: "landscape" | "portrait" | "squarish";
    aiClient?: any;
    accessKey?: string;
    skipTranslation?: boolean;
  }
): Promise<UnsplashPhotoResult[]> {
  const count = options?.count || 3;
  const orientation = options?.orientation || "landscape";
  const accessKey = options?.accessKey || process.env.UNSPLASH_ACCESS_KEY;

  if (!accessKey) {
    console.warn("[Unsplash Service] UNSPLASH_ACCESS_KEY is not set.");
    return [];
  }

  // Translate to English keywords if needed (Unsplash only understands English)
  const englishQuery = options?.skipTranslation
    ? query.replace(/[^a-zA-Z0-9\s-]/g, " ").trim() || "education learning"
    : await translateTopicToEnglishKeywords(query, options?.aiClient);
  const cacheKey = `${englishQuery}_${count}_${orientation}`;

  if (queryCache.has(cacheKey)) {
    return queryCache.get(cacheKey)!;
  }

  try {
    const url = `https://api.unsplash.com/search/photos?query=${encodeURIComponent(
      englishQuery
    )}&per_page=${count}&orientation=${orientation}&client_id=${accessKey}`;

    const res = await fetch(url, {
      headers: {
        "Accept-Version": "v1"
      }
    });

    if (!res.ok) {
      console.warn(`[Unsplash Service] API error: ${res.status} ${res.statusText}`);
      return [];
    }

    const data: any = await res.json();
    const results: any[] = Array.isArray(data?.results) ? data.results : [];

    const photos: UnsplashPhotoResult[] = results.map((item) => ({
      id: item.id,
      url: item.urls?.regular || item.urls?.full || item.urls?.small,
      thumbUrl: item.urls?.small || item.urls?.thumb,
      alt: item.alt_description || item.description || englishQuery,
      photographer: item.user?.name || "Unsplash Creator",
      photographerUrl: item.user?.links?.html || "https://unsplash.com"
    }));

    queryCache.set(cacheKey, photos);
    return photos;
  } catch (err: any) {
    console.warn("[Unsplash Service] Search failed:", err?.message || err);
    return [];
  }
}

/**
 * Generates a unique, content-matched English Unsplash cover URL for an Arabic/English booklet.
 * Uses Gemini to extract visual English photography keywords from the booklet's title,
 * description, category, and chapter titles, then selects a varied Unsplash photo.
 */
export async function findBookletUnsplashCover(
  meta: {
    title?: string;
    description?: string;
    category?: string;
    subcategory?: string;
    chapters?: Array<{ title?: string }>;
  },
  aiClient?: any
): Promise<string | null> {
  const title = (meta.title || "").trim();
  const description = (meta.description || "").trim();
  const category = (meta.subcategory || meta.category || "").trim();
  const chapterTitles = (meta.chapters || [])
    .slice(0, 4)
    .map((c) => (c?.title || "").trim())
    .filter(Boolean)
    .join(" | ");

  const rawContext = [title, category, chapterTitles, description.slice(0, 180)]
    .filter(Boolean)
    .join(" — ");

  let englishQuery = "";

  if (aiClient && rawContext) {
    try {
      const prompt = `You are selecting a cover photograph on Unsplash for an educational study booklet.
Unsplash ONLY understands English search queries.
Read the booklet details below and output ONLY 2 to 4 concrete, visual English search keywords that best match THIS specific booklet's topic (no Arabic, no quotes, no punctuation).
Examples:
- "الكيمياء العضوية - الهيدروكربونات" -> organic chemistry laboratory molecules
- "تاريخ الدولة العباسية" -> islamic architecture ancient manuscript
- "أساسيات البرمجة بلغة بايثون" -> python programming code laptop
- "الفيزياء الكهربائية والمغناطيسية" -> physics electricity circuit experiment

Booklet title: "${title}"
Subject/Category: "${category}"
Chapters: "${chapterTitles}"
Summary: "${description.slice(0, 180)}"`;

      const res = await aiClient.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt
      });
      const cleaned = (res.text || "")
        .trim()
        .replace(/[^a-zA-Z0-9\s-]/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 60);
      if (cleaned.length >= 3) {
        englishQuery = cleaned;
      }
    } catch (err: any) {
      console.warn("[Unsplash Cover] AI English keyword extraction fallback:", err?.message || err);
    }
  }

  if (!englishQuery) {
    englishQuery = await translateTopicToEnglishKeywords(rawContext || "education", aiClient);
  }

  console.log(`[Unsplash Cover] Searching Unsplash for "${title}" using English query: "${englishQuery}"`);

  let photos = await searchUnsplashPhotos(englishQuery, {
    count: 10,
    orientation: "landscape",
    skipTranslation: true
  });

  // Fallback to broader 2-word query if overly specific query returned no hits
  if (photos.length === 0) {
    const words = englishQuery.split(/\s+/).filter(Boolean);
    if (words.length > 2) {
      photos = await searchUnsplashPhotos(words.slice(0, 2).join(" "), {
        count: 8,
        orientation: "landscape",
        skipTranslation: true
      });
    }
  }

  if (photos.length === 0) {
    const fallbackQuery = await translateTopicToEnglishKeywords(category || title || "education", aiClient);
    photos = await searchUnsplashPhotos(fallbackQuery, {
      count: 8,
      orientation: "landscape",
      skipTranslation: true
    });
  }

  if (photos.length === 0) {
    photos = await searchUnsplashPhotos("modern education study", {
      count: 6,
      orientation: "landscape",
      skipTranslation: true
    });
  }

  if (photos.length === 0) return null;

  // Deterministic hash on title + chapters so different booklets pick distinct photos
  const seedStr = `${title}:${chapterTitles}:${Date.now() % 1000}`;
  let hash = 0;
  for (let i = 0; i < seedStr.length; i++) {
    hash = (hash * 31 + seedStr.charCodeAt(i)) >>> 0;
  }
  const chosen = photos[hash % photos.length];
  console.log(`[Unsplash Cover] Selected photo ${chosen.id} for "${title}": ${chosen.url}`);
  return chosen.url;
}
