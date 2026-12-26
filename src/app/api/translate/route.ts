import { NextResponse } from 'next/server';

// Server-side in-memory translation cache (persists across requests)
const SERVER_CACHE = new Map<string, string>();

// Google's plain "pa" is Gurmukhi script; the app's "pa" entry is Shahmukhi.
const GOOGLE_LANG: Record<string, string> = { pa: 'pa-Arab', 'pa-IN': 'pa' };

async function fetchFromGoogle(text: string, targetLang: string, sourceLang: 'de' | 'en'): Promise<string[] | null> {
  const clients = ['gtx', 'dict-chrome-ex'];

  for (let attempt = 0; attempt < 3; attempt++) {
    const client = clients[attempt % clients.length];
    try {
      const url = `https://translate.googleapis.com/translate_a/single?client=${client}&sl=${sourceLang}&tl=${GOOGLE_LANG[targetLang] ?? targetLang}&dt=t&q=${encodeURIComponent(text)}`;
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
        },
      });

      if (response.ok) {
        const data = await response.json();
        const combined = data[0].map((item: any) => item[0]).join('');
        return combined.split('\n');
      }

      if (response.status === 429) {
        // Rate limited — back off before retrying with alternative client
        await new Promise((resolve) => setTimeout(resolve, 300 * (attempt + 1)));
      }
    } catch {
      // Continue to next attempt
    }
  }

  return null;
}

// One result per line, or null for lines that could not be translated.
// If Google merges or splits lines, the results no longer line up, so retry in halves.
async function translateLines(lines: string[], targetLang: string, sourceLang: 'de' | 'en'): Promise<(string | null)[]> {
  const translated = await fetchFromGoogle(lines.join('\n'), targetLang, sourceLang);
  if (!translated) return lines.map(() => null);
  if (translated.length === lines.length) return translated;
  if (lines.length === 1) return [translated.join(' ')];

  const middle = Math.ceil(lines.length / 2);
  return [
    ...(await translateLines(lines.slice(0, middle), targetLang, sourceLang)),
    ...(await translateLines(lines.slice(middle), targetLang, sourceLang)),
  ];
}

export async function POST(request: Request) {
  try {
    const { text, targetLang, sourceLang: requestedSource } = await request.json();
    const sourceLang = requestedSource === 'en' ? 'en' : 'de';

    if (!text || !targetLang) {
      return NextResponse.json({ error: 'Missing text or targetLang' }, { status: 400 });
    }

    const lines: string[] = text.split('\n');
    const results: (string | null)[] = new Array(lines.length);
    const uncachedIndices: number[] = [];
    const uncachedLines: string[] = [];

    // Step 1: Check server cache
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const key = `${sourceLang}:${targetLang}:${line.trim()}`;
      if (SERVER_CACHE.has(key)) {
        results[i] = SERVER_CACHE.get(key)!;
      } else {
        uncachedIndices.push(i);
        uncachedLines.push(line);
      }
    }

    // Step 2: Fetch any missing translations from Google Translate
    if (uncachedLines.length > 0) {
      const translated = await translateLines(uncachedLines, targetLang, sourceLang);

      // In some languages Google returns "to trek / wander / hike" untranslated, but handles "to trek".
      const compact = (value: string) => value.toLowerCase().replace(/\s/g, '');
      const skipped = uncachedLines
        .map((_, pos) => pos)
        .filter(pos => uncachedLines[pos].includes(' / ') && compact(translated[pos] ?? '') === compact(uncachedLines[pos]));
      if (skipped.length > 0) {
        const retried = await translateLines(skipped.map(pos => uncachedLines[pos].split(' / ')[0]), targetLang, sourceLang);
        skipped.forEach((pos, i) => { translated[pos] = retried[i]; });
      }

      uncachedIndices.forEach((origIdx, pos) => {
        const line = translated[pos]?.trim() || null;
        if (line) SERVER_CACHE.set(`${sourceLang}:${targetLang}:${lines[origIdx].trim()}`, line);
        // null tells the client this line failed, so it does not cache the original as a translation
        results[origIdx] = line;
      });
    }

    return NextResponse.json({ translatedLines: results });
  } catch (error) {
    console.error('Translation API Route Error:', error);
    // Return original text rather than a 500 error to avoid breaking the client UI
    return NextResponse.json({ translatedLines: [] }, { status: 200 });
  }
}
